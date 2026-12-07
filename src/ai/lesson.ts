// Working out a lesson with Claude: the request (with the lesson's place in the year plan) and reading the answer,
// a Stundenpaket with this one lesson, back into the module (its competences keep their ids).
import { roleLabel } from '../library/planning';
import { PACKAGE_FORMAT, PACKAGE_VERSION, readPackage } from '../library/package';
import type { Competence, Lesson, Module } from '../library/types';
import { DocFormatError } from '../model/normalize';
import type { Doc, Page } from '../model/types';
import { isObj } from '../model/text';
import { materialsOf } from './context';
import { VERSION_NOTE } from '../claude/instructions';

/**
 * full: teacher page and sheets in one go. sheet: one more sheet for the lesson that is there, after the teacher's
 * wishes. revise: the lesson as it is, changed after the teacher's wishes.
 */
export type LessonMode = 'full' | 'sheet' | 'revise';

export const isTeacherPage = (p: Page) => p.type === 'lehrkraft';
export const hasBlocks = (p: Page) => p.blocks.length > 0;

/** Pages as in a Stundenpaket: blocks without ids. */
export const packagePages = (pages: Page[]) => pages.map((p) => ({ ...p, blocks: p.blocks.map(({ type, span, props }) => ({ type, span, props })) }));

const TASK: Record<LessonMode, string> = {
  full:
    'Arbeite die Stunde aus. Denk zuerst wie eine erfahrene Lehrkraft über diese Klasse und diese Stunde nach (siehe „Wie du planst“): Was ist die Kernidee, was geht mit diesen Schülerinnen und Schülern in 45 Minuten, was ist lernwirksam? Dann die Seite „Für die Lehrkraft“ (Ziel in einem Satz, Einstieg, ein kurzer Lernweg als roter Faden, grober Verlauf) und so viele Schülerseiten, wie die Stunde braucht, die dem Lernweg folgen. Auf die Schülerseiten kommt nur, was die Schüler zum Arbeiten brauchen.',
  sheet:
    'Die Stunde steht schon (unten). Baue dazu ein weiteres Arbeitsblatt nach den Wünschen der Lehrkraft: eine Schülerseite, bei Bedarf mit Rückseite. Es passt zum Lernweg der Stunde (vertieft, übt oder führt ihn weiter), nutzt ihr Material (M1, M2 …) oder bringt eigenes Material mit der nächsten freien Nummer mit und nennt es in den Aufträgen. Gib im Paket nur die neuen Seiten aus, ohne die vorhandenen.',
  revise:
    'Die Stunde ist schon ausgearbeitet (unten). Überarbeite sie nach den Wünschen der Lehrkraft; behalte, was nicht betroffen ist, möglichst wörtlich. Gib die ganze Stunde mit allen Seiten zurück.',
};

/** What the teacher sets for a Klassenarbeit (a lesson with the role `leistung`, worked out as a whole). */
export interface ExamOptions {
  /** Working time in minutes. */
  minutes: 45 | 90;
  /** Ids of the module's competences the test covers. */
  competences: string[];
  /** One sheet with versions for the levels G, M and E instead of one for all. */
  levels: boolean;
  /** The grade scale (Notenschlüssel) at the end. */
  gradeScale: boolean;
}

/** A Klassenarbeit, test or other Leistungsnachweis. */
export const isExam = (l: Lesson) => l.role === 'leistung';

/** The settings a Klassenarbeit starts with: the competences it is planned for, else the whole grid. */
export function examDefaults(m: Module, l: Lesson): ExamOptions {
  const own = l.competences.filter((id) => m.competences.some((c) => c.id === id));
  return { minutes: 45, competences: own.length ? own : m.competences.map((c) => c.id), levels: false, gradeScale: true };
}

const EXAM_TASK =
  'Erstelle die Klassenarbeit dieser Stunde aus dem Kompetenzraster. Geprüft wird nur, was die Klasse in den Stunden davor erarbeitet und geübt hat (siehe „Stunden davor“ und „Kompetenzen bis hierher“), und nur mit den Kompetenzen unter „Vorgaben für die Klassenarbeit“; kein neuer Stoff. ' +
  'Die Schülerseiten haben den Blatt-Typ `test` mit `nameField` `"klasse"`. Die Aufgaben steigen vom Einfachen zum Schweren, die Punkte verteilen sich etwa 40/40/20 auf AFB I, II und III; jede Aufgabe hat `points` (in Englisch Inhalt und Sprache: `points` und `langPoints`) und ist über `competence` mit ihrer Kompetenz verknüpft. Aufträge beginnen mit einem Operator und sind ohne Rückfrage lösbar; keine Tipps (`tip` leer) und keine Sozialform. Material (M1 …) nur, wo eine Aufgabe es braucht, etwa ein Diagramm oder ein Text für AFB II und III. ' +
  'Die Seite „Für die Lehrkraft“ enthält: was geprüft wird (jede Kompetenz mit ihren Aufgaben und Punkten), den Erwartungshorizont je Aufgabe mit Punkten und AFB, Hinweise zur Korrektur (Teilpunkte, typische Fehler) und die Punktsumme.';

/** The teacher's settings for a Klassenarbeit, as Claude reads them. */
export function examText(m: Module, o: ExamOptions): string {
  // none chosen: the whole grid
  const comps = o.competences.length ? o.competences.flatMap((id) => m.competences.filter((c) => c.id === id)) : m.competences;
  return [
    '## Vorgaben für die Klassenarbeit',
    `- Bearbeitungszeit: ${o.minutes} Minuten. Plane etwa ${o.minutes} Punkte (ungefähr einen Punkt pro Minute) und nur so viele Aufgaben, wie in der Zeit gut zu schaffen sind.`,
    comps.length
      ? `- Geprüfte Kompetenzen (nur diese; jede mit mindestens einer Aufgabe verknüpft): ${comps.map((c) => `\`${c.id}\` ${c.area}`).join('; ')}`
      : '- Geprüfte Kompetenzen: das Modul hat noch kein Kompetenzraster; lege die Kompetenzen an, die die Stunden davor erarbeitet haben.',
    o.levels
      ? '- Niveaus: ein Blatt mit den Fassungen G, M und E. Aufgaben, die für alle gleich sind, bekommen kein `level`; wo sich die Niveaus unterscheiden, steht je eine Aufgabe mit `level` "1", "2" und "3" zum selben Inhalt mit derselben Punktzahl, damit jede Fassung gleich viele Punkte hat. Der Baukasten druckt daraus die drei Fassungen.'
      : '- Niveaus: eine Fassung für alle, Aufgaben ohne `level`.',
    o.gradeScale ? '- Notenschlüssel: als letzter Baustein der letzten Schülerseite (`gradescale`); er zählt die Punkte selbst.' : '- Kein Notenschlüssel auf dem Blatt.',
  ].join('\n');
}

/**
 * The request for one lesson. `context` is `lessonContext()`; `chat`: for pasting into a Claude project. `exam`: the
 * settings of a Klassenarbeit (only for working out the whole lesson).
 */
export function lessonPrompt(m: Module, l: Lesson, context: string, mode: LessonMode, chat = false, exam?: ExamOptions): string {
  const out: string[] = [];
  const asExam = mode === 'full' && exam ? exam : null;
  const task = asExam ? EXAM_TASK : TASK[mode];
  if (chat) {
    out.push(`Bitte nach der Anleitung „Arbeitsblatt-Baukasten“ (im Projektwissen oder als Datei angehängt): ${task}`);
    out.push(
      '',
      mode === 'revise'
        ? 'Ist ein Wunsch unklar, frag kurz nach (höchstens zwei Fragen), sonst überarbeite gleich.'
        : context.includes('- Wünsche der Lehrkraft:')
          ? 'Meine Wünsche stehen unten. Frag nur, was danach noch offen ist (höchstens zwei Fragen, jede mit deinem Vorschlag); dann fasse die Stunde in 3–4 Zeilen zusammen und baue nach meinem „ok“. Mit „bau einfach“ entscheidest du selbst.'
          : '**Frag mich zuerst aus** (siehe „Erst fragen, dann bauen“): eine Frage nach der anderen, jede mit deinem Vorschlag; erst nach meinem „ok“ zur Zusammenfassung baust du. Mit „bau einfach“ entscheidest du selbst.',
      '',
      VERSION_NOTE,
    );
  }
  else
    out.push(
      'Du arbeitest diesmal direkt im Baukasten, nicht im Chat: Es gibt keine Rückfragen und keine Dateien. Entscheide selbst, was fehlt, im Sinne der Anleitung.',
      '',
      `**Auftrag:** ${task}`,
    );
  if (mode !== 'revise')
    out.push(
      '',
      `Halte dich an „Wie du planst“ und die „Festen Regeln“, besonders „Vom Einfachen zum Schweren“ und „Anschluss an die Stunden davor“${l.role ? `. Die Stunde hat im Modul die Rolle „${roleLabel(l.role)}“ (siehe „Rolle der Stunde“)` : ''}. Plane den Platz nach „Platz auf der Seite“.`,
    );
  out.push(
    '',
    `**Form der Antwort:** genau ein JSON-Codeblock mit einem Stundenpaket („${PACKAGE_FORMAT}“, Version ${PACKAGE_VERSION}) und darin genau einem Modul (subject „${m.subject}“, grade ${m.grade}, number ${m.number}, title „${m.title}“) mit genau dieser einen Stunde (\`"number": ${l.number}\`, title „${l.title}“). ` +
      (m.competences.length
        ? 'Das Kompetenzraster gibt es schon: verknüpfe Aufgaben über `competence` mit den IDs unten und schreib in `competences` nur neue Kompetenzen, falls wirklich eine fehlt (mit eigener ID). '
        : 'Das Modul hat noch kein Kompetenzraster: lege in `competences` die Kompetenzen an, an denen diese Stunde arbeitet, und verknüpfe die Aufgaben damit. ') +
      'Keine Folien (`slides`): Die baut ein eigener Schritt aus Blatt und Lernweg, wenn das Blatt fertig ist. ' +
      (m.grade <= 6
        ? 'Klasse ' + m.grade + ': Mach die Schülerseiten anschaulich (siehe „Klasse 5 und 6: anschaulich“): auf jeder Seite mindestens ein Bild mit `describe`, Bilder auch in den Aufgaben, abwechslungsreiche Aufgabenformen. '
        : '') +
      (chat ? 'Gib das Paket als Codeblock im Chat aus, keine Datei.' : 'Kein Text vor oder nach dem Codeblock.'),
    '',
    ...(asExam ? [examText(m, asExam), ''] : []),
    context,
  );
  const pages = l.doc.pages.filter(hasBlocks);
  if (mode === 'sheet') {
    const mats = materialsOf(l.doc);
    const next = `M${mats.length ? Math.max(...mats.map((x) => Number(x.slice(1)))) + 1 : 1}`;
    out.push('', mats.length ? `Material, das es schon gibt: ${mats.join(', ')}; neues Material beginnt bei ${next}.` : 'Die Stunde hat noch kein nummeriertes Material; neues beginnt bei M1.');
  }
  if (mode === 'sheet' || mode === 'revise') out.push('', '## Die Stunde, wie sie jetzt ist', '```json', JSON.stringify(packagePages(pages)), '```');
  return out.join('\n');
}


export interface LessonDraft {
  /** The worksheet to apply: the pages Claude made, merged with what stays (by mode). */
  doc: Doc;
  /** The pages Claude made (for the preview). */
  made: Page[];
  /** New competences Claude added to the module's grid. */
  added: Competence[];
  /** Image id → data URL (pictures Claude drew, e.g. SVG); store before applying. */
  images: Record<string, string>;
  notes: string[];
}


/** The lesson object in Claude's answer: a package, a module with lessons, a lesson, or bare pages. */
function lessonIn(raw: unknown, number: number): { lesson: Record<string, unknown>; competences: unknown[]; images: unknown } {
  if (!isObj(raw)) throw new DocFormatError('Die Antwort ist kein Stundenpaket.');
  const mod = Array.isArray(raw.modules) ? raw.modules.find(isObj) : isObj(raw.module) ? { ...raw.module, lessons: raw.lessons } : Array.isArray(raw.lessons) ? raw : null;
  const competences = isObj(mod) && Array.isArray(mod.competences) ? mod.competences : [];
  if (Array.isArray(raw.pages)) return { lesson: raw, competences, images: raw.images };
  const lessons = (isObj(mod) && Array.isArray(mod.lessons) ? mod.lessons : []).filter(isObj);
  const withPages = lessons.filter((x) => Array.isArray(x.pages) && x.pages.length > 0);
  const lesson = withPages.find((x) => Number(x.number) === number) ?? withPages[0];
  if (!lesson) throw new DocFormatError('In der Antwort fehlt die ausgearbeitete Stunde (eine Stunde mit "pages").');
  return { lesson, competences, images: raw.images };
}

/**
 * Reads Claude's answer for lesson `l` of module `m` (whose worksheet is `current`). The module's competences keep
 * their ids; new ones come back in `added`. Throws a DocFormatError with a German message.
 */
export function lessonFromAnswer(raw: unknown, m: Module, l: Lesson, current: Doc, mode: LessonMode): LessonDraft {
  const found = lessonIn(raw, l.number);
  const known = new Set(m.competences.map((c) => c.id));
  const extra = found.competences.filter((c) => isObj(c) && !known.has(String(c.id ?? '')) && !m.competences.some((k) => k.area && k.area === String(c.area ?? '')));
  const parsed = readPackage({
    format: PACKAGE_FORMAT,
    version: PACKAGE_VERSION,
    images: found.images,
    modules: [
      {
        subject: m.subject,
        grade: m.grade,
        number: m.number,
        title: m.title,
        icon: m.icon,
        lang: m.lang,
        help: m.help,
        competences: [...m.competences, ...extra],
        lessons: [{ ...found.lesson, number: l.number, title: l.title, slides: undefined }],
      },
    ],
  });
  const pm = parsed.modules[0];
  const pl = pm.lessons[0];
  // readPackage gave the competences fresh ids, in order: the module's own first, then the new ones.
  const ids = new Map(pm.module.competences.map((c, i) => [c.id, i < m.competences.length ? m.competences[i].id : c.id]));
  for (const p of pl.doc.pages) for (const b of p.blocks) if (b.props.competence) b.props.competence = ids.get(String(b.props.competence)) ?? '';
  const added = pm.module.competences.slice(m.competences.length);

  const notes = [...parsed.notes];
  let made = pl.doc.pages.filter(hasBlocks);
  const teacher = current.pages.filter((p) => hasBlocks(p) && isTeacherPage(p));
  const sheets = current.pages.filter((p) => hasBlocks(p) && !isTeacherPage(p));
  let pages: Page[];
  if (mode === 'sheet') {
    if (made.some((p) => !isTeacherPage(p))) made = made.filter((p) => !isTeacherPage(p));
    pages = [...teacher, ...sheets, ...made];
  } else pages = made;
  if (!made.length) throw new DocFormatError('Die Stunde in der Antwort hat keine Seiten mit Inhalt.');
  return { doc: { ...current, pages }, made, added, images: parsed.images, notes };
}
