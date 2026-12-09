// What Claude is told about a lesson's place in the school year: subject, grade and module with its competences, the
// school week (and holidays around it), the lessons before (what they did) and after (what they are to do).
import { rows, str, flat, clip } from '../model/text';
import type { Doc } from '../model/types';
import { isWorkedOut, lessonsOf } from '../library/model';
import type { Lesson, Library, Module } from '../library/types';
import { roleLabel } from '../library/planning';
import { addDays, dayText, planModules, schoolWeeks, type PlanWeek } from '../library/yearplan';
import { classNotes } from './classNotes';
import { vocabOf } from '../model/language';
import { matNumber } from '../model/coherence';
import { fieldsContext, fieldsOf } from '../library/wordfields';
import { lessonBefore, reviewOf, reviewText } from '../library/nachbereitung';


/** The week a lesson falls in, from the year plan: its module's school weeks shared out among its lessons. */
export function lessonWeek(lib: Library, m: Module, l: Lesson): { week: PlanWeek; before: string; after: string } | null {
  const year = lib.settings.schoolYear;
  if (!year || m.weeks <= 0) return null;
  const weeks = schoolWeeks(year);
  const planned = planModules(
    lib.modules.filter((x) => x.subject === m.subject && x.grade === m.grade),
    weeks,
  ).find((p) => p.module.id === m.id);
  if (!planned) return null;
  const own = weeks.map((w, i) => ({ w, i })).filter(({ w, i }) => i >= planned.first && i <= planned.last && !w.holiday && w.days > 0);
  if (!own.length) return null;
  const lessons = lessonsOf(lib, m.id);
  const k = Math.max(0, lessons.findIndex((x) => x.id === l.id));
  const at = own[Math.min(own.length - 1, Math.floor((k * own.length) / Math.max(1, lessons.length)))];
  return { week: at.w, before: weeks[at.i - 1]?.holiday ?? '', after: weeks[at.i + 1]?.holiday ?? '' };
}

/** " · Übung" after a lesson's title (or ", Übung" inside brackets), '' without a role. */
const roleOf = (l: Lesson, sep = ' · ') => (l.role ? sep + roleLabel(l.role) : '');

/** The module's competences a lesson works on, by name with their id. */
const compNames = (m: Module, l: Lesson) =>
  l.competences
    .map((id) => m.competences.find((c) => c.id === id))
    .filter((c) => !!c)
    .map((c) => `\`${c.id}\` ${c.area}`)
    .join(' · ');

/** What a worked-out lesson did, in one line for Claude. Its hook and task types stay out on purpose (Runde 9): no pressure to vary. */
export function lessonSummary(doc: Doc): string {
  const all = doc.pages.flatMap((p) => p.blocks);
  const goal = flat(str(all.find((b) => b.type === 'goal')?.props.goal));
  const merksatz = all.filter((b) => b.type === 'merksatz').map((b) => flat(str(b.props.text).replace(/\[\[(.*?)\]\]/g, '$1')));
  const recall = rows(all.find((b) => b.type === 'recall')?.props.items)
    .map(([q = '']) => flat(q))
    .filter(Boolean);
  return [
    goal && `Ziel: ${clip(goal)}`,
    merksatz.length && `Merksatz: ${clip(merksatz.join(' / '), 220)}`,
    recall.length && `Abruffragen: ${clip(recall.join(' · '), 220)}`,
  ]
    .filter(Boolean)
    .join('; ');
}

/**
 * Terms a worked-out lesson brought in: its Wortspeicher, the gaps of its Merksatz, **bold** words, picture labels and
 * the words of its vocabulary lists. For "Was die Klasse schon kennt": the next lessons use them instead of starting over.
 */
export function lessonTerms(doc: Doc): string[] {
  const out: string[] = [];
  const add = (t: string) => {
    const w = flat(t).replace(/^[-–•*\s]+|[.,;:!?\s]+$/g, '');
    if (w && w.length <= 40 && !out.some((x) => x.toLowerCase() === w.toLowerCase())) out.push(w);
  };
  for (const b of doc.pages.filter((p) => p.type !== 'lehrkraft').flatMap((p) => p.blocks)) {
    if (b.type === 'wordbank') str(b.props.words).split('\n').forEach(add);
    if (b.type === 'merksatz') for (const m of str(b.props.text).matchAll(/\[\[(.*?)\]\]/g)) m[1].split('/').forEach(add);
    if (b.type === 'image') str(b.props.labels).split('\n').forEach(add);
    for (const v of Object.values(b.props)) if (typeof v === 'string') for (const m of v.matchAll(/\*\*(.+?)\*\*/g)) add(m[1]);
  }
  for (const w of vocabOf([doc])) add(w.en);
  return out.slice(0, 30);
}

/** The materials a worksheet already numbers (M1, M2 …), in order. */
export function materialsOf(doc: Doc): string[] {
  const out: string[] = [];
  for (const b of doc.pages.flatMap((p) => p.blocks)) {
    const n = matNumber(str(b.props.mat));
    if (n && !out.includes(n)) out.push(n);
  }
  return out.sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
}

/**
 * The lesson in its year plan, as Markdown for Claude. `wishes` are the teacher's words for this lesson.
 * The competence ids are the module's own: tasks link to them.
 */
export function lessonContext(lib: Library, m: Module, l: Lesson, wishes = ''): string {
  const lessons = lessonsOf(lib, m.id);
  const before = lessons.filter((x) => x.number < l.number);
  const after = lessons.filter((x) => x.number > l.number);
  const when = lessonWeek(lib, m, l);
  const out: string[] = [];
  out.push('## Die Stunde im Jahresplan');
  out.push(`- Fach: ${m.subject} · Klasse ${m.grade} · Sprache der Arbeitsblätter: ${m.lang === 'en' ? 'Englisch (`"lang": "en"`)' : 'Deutsch'}${m.lang === 'en' ? ` · deutsche Hilfe: ${m.help ? 'ja' : 'nein'}` : ''}`);
  out.push(`- Modul ${m.number}: „${m.title}“${m.description ? ` – ${flat(m.description)}` : ''}${m.weeks ? ` (${m.weeks} Schulwochen)` : ''}`);
  if (m.textbook) out.push(`- Lehrwerk: ${m.textbook}`);
  out.push(`- Diese Stunde: Stunde ${l.number} von ${Math.max(lessons.length, ...lessons.map((x) => x.number))}, „${l.title}“${l.textbook ? ` (${l.textbook})` : ''}`);
  if (l.role) out.push(`- Rolle der Stunde im Modul: ${roleLabel(l.role)}`);
  if (l.plan.trim()) out.push(`- Planungsnotiz: ${flat(l.plan)}`);
  const own = compNames(m, l);
  if (own) out.push(`- Kompetenzen dieser Stunde: ${own}`);
  if (when) {
    const w = when.week;
    out.push(
      `- Voraussichtlich in KW ${w.kw} (${dayText(w.monday)} bis ${dayText(addDays(w.monday, 4), true)})${when.before ? `, direkt nach den ${when.before}` : ''}${when.after ? `, direkt vor den ${when.after}` : ''}`,
    );
  }
  if (wishes.trim()) out.push(`- Wünsche der Lehrkraft: ${flat(wishes)}`);

  out.push('', '## Kompetenzraster des Moduls (verwende genau diese `id` für `competence`)');
  if (m.competences.length)
    for (const c of m.competences) out.push(`- \`${c.id}\` · ${c.area}${c.domain ? ` (${c.domain})` : ''} · G: ${flat(c.g)} · M: ${flat(c.m)} · E: ${flat(c.e)}`);
  else out.push('- (noch keins; lege passende Kompetenzen an)');

  const fields = fieldsContext(fieldsOf(m));
  if (fields.length) out.push('', '## Wortfelder des Moduls (der Wortschatz, den die Stunden einführen und üben)', ...fields);

  const notes = classNotes(lib.settings, m.subject, m.grade);
  if (notes) out.push('', notes);

  out.push('', '## Die Stunden davor');
  if (!before.length) out.push('- Keine, dies ist die erste Stunde des Moduls.');
  for (const x of before)
    out.push(isWorkedOut(x) ? `- Stunde ${x.number} „${x.title}“${roleOf(x)}: ${lessonSummary(x.doc) || 'ausgearbeitet'}` : `- Stunde ${x.number} „${x.title}“ (geplant${roleOf(x, ', ')})${x.plan ? `: ${clip(flat(x.plan))}` : ''}`);

  // The teacher's Nachbereitung of the lessons held so far: what the class got through and what stays open.
  const prev = lessonBefore(lib, l);
  const held = [...(prev && prev.moduleId !== m.id ? [prev] : []), ...before]
    .map((x) => ({ x, r: reviewOf(lib, x.id) }))
    .filter((h) => h.r);
  const ownReview = reviewOf(lib, l.id);
  if (held.length || ownReview) {
    out.push('', '## Nachbereitung der Lehrkraft (wie die gehaltenen Stunden liefen)');
    for (const { x, r } of held) out.push(`- ${x.moduleId === m.id ? '' : 'Vorheriges Modul, '}Stunde ${x.number} „${x.title}“: ${clip(reviewText(r!), 400)}`);
    if (ownReview) out.push(`- Diese Stunde, als sie zuletzt gehalten wurde: ${clip(reviewText(ownReview), 400)}`);
    const open = prev && reviewOf(lib, prev.id);
    if (open && (open.status === 'teilweise' || open.status === 'nein'))
      out.push('- Die Stunde davor wurde nicht ganz geschafft: Greife das Offene am Anfang dieser Stunde auf und plane die Zeit dafür ein, statt es zu übergehen.');
  }

  // Where each competence stands before this lesson: worked on in which lessons, in which role.
  const progress = m.competences
    .map((c) => {
      const uses = before.filter((x) => x.competences.includes(c.id)).map((x) => `${x.role ? roleLabel(x.role) : 'Arbeit'} in Stunde ${x.number}`);
      const today = l.competences.includes(c.id);
      if (!uses.length && !today) return '';
      return `- \`${c.id}\` ${c.area}: ${uses.length ? uses.join(', ') : 'noch nicht bearbeitet'}${today ? (uses.length ? ' → heute weiterführen (üben, anwenden, vertiefen), nicht neu einführen' : ' → heute zum ersten Mal') : ''}`;
    })
    .filter(Boolean);
  if (progress.length) out.push('', '## Kompetenzen bis hierher', ...progress);

  const known = before.filter(isWorkedOut).flatMap((x) => lessonTerms(x.doc).map((t) => ({ t, n: x.number })));
  if (known.length) {
    out.push('', '## Was die Klasse schon kennt (wieder benutzen, nicht neu einführen)');
    for (const x of before.filter(isWorkedOut)) {
      const terms = lessonTerms(x.doc);
      if (terms.length) out.push(`- aus Stunde ${x.number}: ${clip(terms.join(', '), 300)}`);
    }
  }

  out.push('', '## Die Stunden danach');
  if (!after.length) out.push('- Keine, dies ist die letzte Stunde des Moduls.');
  for (const x of after) out.push(`- Stunde ${x.number} „${x.title}“${roleOf(x)}${x.plan ? `: ${clip(flat(x.plan))}` : ''}${isWorkedOut(x) ? ' (schon ausgearbeitet)' : ''}`);
  return out.join('\n');
}
