// Lernquest Extra-Pakete: exercises on one topic that belong to no lesson. Kinds: Grammatik, Wortschatz and, since
// 06.12.2026, „Eigenes Material“ (any subject: a worksheet, a text, photos or a PDF the teacher brings, with her
// instructions for Claude). Each subject and grade gets up to three regions behind the modules on the map,
// „Grammatik-Turm“, „Wortschatz-Wald“ and „Entdecker-Insel“; each released package is a station there. The package
// reuses the lesson's path (buildPaket, Fragenpool, sending): an Extra-Paket is shown to them as a lesson in a module
// of its own, its pictures as image blocks of one page, so „Punkte im Bild“ and „Bild wählen“ work as for a lesson.
import { DEFAULT_TOPIC_ICON } from '../topicIcons';
import { EXTRA_ANLEITUNG_MAX, EXTRA_BILDER_MAX, EXTRA_MATERIAL_MAX, type ExtraArt, type ExtraPaket, type Lesson, type Library, type Module } from '../library/types';
import type { Page } from '../model/types';
import { BILD_KEY, buildPaket, KARTE_KEY } from './paket';
import type { Paket, PoolEintrag } from './types';

export const EXTRA_ARTEN: Record<ExtraArt, { region: string; icon: string; nummer: number; name: string }> = {
  grammatik: { region: 'Grammatik-Turm', icon: 'castle', nummer: 1001, name: 'Grammatik' },
  wortschatz: { region: 'Wortschatz-Wald', icon: 'trees', nummer: 1002, name: 'Wortschatz' },
  // The teacher's own material in any subject: an island to explore (the beach world with its lighthouse on the map).
  thema: { region: 'Entdecker-Insel', icon: 'compass', nummer: 1003, name: 'Eigenes Material' },
};

/** Packages of an Extra-Paket are stored on the server under this key (instead of a lesson id; at most 64 chars). */
export const extraStunde = (e: Pick<ExtraPaket, 'id'>) => `extra-${e.id}`;
export const istExtraStunde = (stunde: string) => stunde.startsWith('extra-');
/** The region (module) of the Extra-Pakete of one kind in a subject and grade. */
export const extraModulId = (e: Pick<ExtraPaket, 'subject' | 'grade' | 'art'>) => `extra-${e.art}-${e.grade}-${e.subject}`;
export const istExtraModul = (id: string) => id.startsWith('extra-');

/** The Extra-Pakete of the same region as `e` (same subject, grade and kind), oldest first. */
export const gleicheRegion = (alle: ExtraPaket[], e: ExtraPaket) =>
  alle.filter((x) => x.subject === e.subject && x.grade === e.grade && x.art === e.art).sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));

/** The station number of `e` in its region (1, 2, …). */
export const extraNummer = (alle: ExtraPaket[], e: ExtraPaket) => Math.max(1, gleicheRegion(alle, e).findIndex((x) => x.id === e.id) + 1);

/**
 * The page that carries the package's pictures, one image block each („Bild 1“, „Bild 2“ …), so bilderDerStunde,
 * bilderFuerClaude and „Punkte im Bild“ find them as on a worksheet. No task and no help card: only the Fragenpool's
 * released exercises go to the class (buildPaket), help cards come from Merksatz, Grammatik- and Hinweis-Box only.
 */
export function materialSeiten(e: Pick<ExtraPaket, 'id' | 'bilder'>): Page[] {
  const bilder = e.bilder ?? [];
  if (!bilder.length) return [];
  return [
    {
      title: 'Material',
      kicker: '',
      type: 'uebung',
      form: 'allein',
      nameField: 'aus',
      blocks: bilder.map((id, i) => ({ id: `${e.id}-bild-${i + 1}`, type: 'image', span: 12, props: { image: id, caption: `Bild ${i + 1}` } })),
    },
  ];
}

/** The Extra-Paket as a module and a lesson (its pages: only the material's pictures), for the Fragenpool and buildPaket. */
export function extraAlsStunde(e: ExtraPaket, alle: ExtraPaket[] = [e]): { modul: Module; stunde: Lesson } {
  const a = EXTRA_ARTEN[e.art];
  const modul: Module = {
    id: extraModulId(e),
    subject: e.subject,
    grade: e.grade,
    number: a.nummer,
    title: a.region,
    icon: a.icon || DEFAULT_TOPIC_ICON,
    description: '',
    competences: [],
    lang: e.lang,
    help: true,
    textbook: '',
    weeks: 0,
    start: '',
    updatedAt: e.updatedAt,
  };
  const stunde: Lesson = {
    id: extraStunde(e),
    moduleId: modul.id,
    number: extraNummer(alle, e),
    title: e.title,
    textbook: '',
    plan: '',
    role: '',
    competences: [],
    slides: [],
    slideDesign: 'organisch',
    boards: [],
    doc: { icon: modul.icon, lang: e.lang, help: true, footer: '', code: '', pages: materialSeiten(e) },
    ...(e.pool ? { pool: e.pool } : {}),
    ...(e.poolHilfe ? { poolHilfe: e.poolHilfe } : {}),
    updatedAt: e.updatedAt,
  };
  return { modul, stunde };
}

/**
 * The Lernpaket of an Extra-Paket: its released exercises and help cards. `freigeschaltet`: the Extra-Pakete of the
 * class (the region shows only those, no locked stations: an Extra-Paket is never „not yet in class“).
 */
export function buildExtraPaket(e: ExtraPaket, alle: ExtraPaket[], freigeschaltet: readonly string[] = [e.id]): Paket {
  const { modul, stunde } = extraAlsStunde(e, alle);
  const p = buildPaket(modul, stunde, [stunde]);
  const stunden = gleicheRegion(alle, e)
    .filter((x) => x.id === e.id || freigeschaltet.includes(x.id))
    .map((x) => ({ nummer: extraNummer(alle, x), titel: x.title }));
  return { ...p, modul: { ...p.modul, stunden } };
}

/** „a“, „a und b“, „a, b und c“. */
const aufzaehlen = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} und ${xs[xs.length - 1]}`);

const AUFTRAG: Record<ExtraArt, string> = {
  grammatik: 'Übe die Grammatik des Themas: Formen bilden, Regeln anwenden, Fehler finden, Sätze bauen. Die Lernkarten erklären die Regel mit Beispielen.',
  wortschatz: 'Übe die Wörter des Wortfelds: Bedeutung, Schreibung, passende Wörter im Satz, Ober- und Unterbegriffe. Die Lernkarten zeigen die Wörter in Gruppen.',
  thema:
    'Bau die Übungen nur aus dem Material der Lehrkraft (Text und Bilder): Frag nichts ab, was dort nicht steht. Die Kinder sehen das Material in der App nicht: Jede Frage muss ohne das Blatt lösbar sein; was sie dafür brauchen (eine Zahl, ein Ort, ein kurzes Zitat), steht in der Frage selbst. Auf dem Stand der Klassenstufe, in der Sprache des Fachs. Die Lernkarten („So geht’s“) fassen die wichtigsten Fakten und Begriffe des Materials kurz zusammen.',
};

/**
 * What Claude writes from instead of the lesson's sheets: the topic, the words, the teacher's instructions and
 * material (06.12.2026). The pictures go along as the lesson's pictures (materialSeiten; poolPrompt says how).
 */
export function extraInhalt(e: ExtraPaket): string {
  const a = EXTRA_ARTEN[e.art];
  const words = e.words.trim();
  const material = e.material?.trim().slice(0, EXTRA_MATERIAL_MAX) ?? '';
  const anleitung = e.anleitung?.trim().slice(0, EXTRA_ANLEITUNG_MAX) ?? '';
  const bilder = e.bilder?.length ?? 0;
  const grundlage = ['das Thema', ...(words ? ['die Wortliste'] : []), ...(material ? ['das Material'] : []), ...(bilder ? ['die Bilder des Materials'] : [])];
  const out = [
    `Extra-Paket ${a.name} (ohne Stunde): Grundlage ist nur ${aufzaehlen(grundlage)} unten, auf dem Stand von Klasse ${e.grade}.`,
    `Thema: ${e.title.trim() || '(ohne Titel)'}`,
    AUFTRAG[e.art],
  ];
  if (e.art !== 'thema' && (material || bilder)) out.push('Das Material der Lehrkraft gibt Beispiele, Wörter und Sätze vor: Nimm sie als Grundlage.');
  if (anleitung) out.push('', '## Anleitung der Lehrkraft (gilt vor den allgemeinen Regeln zu Formaten und Aufbau, nicht vor „Ohne das Blatt lösbar“)', anleitung);
  if (material) out.push('', '## Material der Lehrkraft', material);
  if (words) out.push('', '## Wortliste', words.slice(0, 4000));
  return out.join('\n');
}

/** The package with the teacher's material: text and instructions within their limits (empty = none), at most
 *  EXTRA_BILDER_MAX pictures, each once. */
export function mitMaterial(e: ExtraPaket, m: { material?: string; anleitung?: string; bilder?: readonly string[] }): ExtraPaket {
  const { material: _m, anleitung: _a, bilder: _b, ...rest } = e;
  const material = (m.material ?? '').slice(0, EXTRA_MATERIAL_MAX);
  const anleitung = (m.anleitung ?? '').slice(0, EXTRA_ANLEITUNG_MAX);
  const bilder = [...new Set(m.bilder ?? [])].slice(0, EXTRA_BILDER_MAX);
  return { ...rest, ...(material.trim() ? { material } : {}), ...(anleitung.trim() ? { anleitung } : {}), ...(bilder.length ? { bilder } : {}) };
}

/** Pictures the exercises of a pool show („Punkte im Bild“, „Bild wählen“): they must stay in the package. */
export function bilderInAufgaben(pool: readonly PoolEintrag[] | undefined): Set<string> {
  const out = new Set<string>();
  for (const { u } of pool ?? []) {
    if (u.art === 'punkt' && u.bild.startsWith(KARTE_KEY)) out.add(u.bild.slice(KARTE_KEY.length));
    if (u.art === 'bild') for (const b of u.bilder) if (b.startsWith(BILD_KEY)) out.add(b.slice(BILD_KEY.length));
  }
  return out;
}

/** All pictures of the Extra-Pakete, for the sync, backups and the clean-up of unused pictures. */
export const extraBilder = (extras: readonly ExtraPaket[] | undefined): string[] => (extras ?? []).flatMap((e) => e.bilder ?? []);

/** Subjects and grades of the library an Extra-Paket can belong to (each once, by subject then grade). */
export function extraZiele(lib: Pick<Library, 'modules'>): { subject: string; grade: number; lang: 'de' | 'en' }[] {
  const out = new Map<string, { subject: string; grade: number; lang: 'de' | 'en' }>();
  for (const m of lib.modules) {
    if (!m.subject || !m.grade) continue;
    const k = `${m.subject}|${m.grade}`;
    const alt = out.get(k);
    out.set(k, { subject: m.subject, grade: m.grade, lang: alt?.lang === 'en' || m.lang === 'en' ? 'en' : 'de' });
  }
  return [...out.values()].sort((a, b) => a.subject.localeCompare(b.subject, 'de') || a.grade - b.grade);
}

/** The package moved to another subject and grade (created there by mistake): its exercises come along, the language
 *  follows the target (English if a module there is English). Unlock it there anew; lock it in the old class first. */
export function extraVerschieben(e: ExtraPaket, ziel: { subject: string; grade: number; lang: 'de' | 'en' }, now = Date.now()): ExtraPaket {
  return { ...e, subject: ziel.subject, grade: ziel.grade, lang: ziel.lang, updatedAt: now };
}

/** A new Extra-Paket (the topic is typed in, or a vocabulary list fills `words`; material with mitMaterial). */
export function newExtra(subject: string, grade: number, art: ExtraArt, title: string, words = '', lang: 'de' | 'en' = 'de', now = Date.now()): ExtraPaket {
  return { id: 'x' + Math.random().toString(36).slice(2, 10), subject, grade, art, title: title.trim(), words, lang, createdAt: now, updatedAt: now };
}

/**
 * The library with the Extra-Pakete unlocked in a class (`stunden`) as modules (one per region) and lessons without
 * pages, behind the real ones. For the teacher's views that work on `lib.lessons` and `klasse.stunden` (Auswertung,
 * „Wiederholen sofort“, Kartenfrage, Bosskampf).
 */
export function mitExtras(lib: Library, stunden: readonly string[]): Library {
  const alle = lib.extras ?? [];
  const frei = alle.filter((e) => stunden.includes(extraStunde(e)));
  if (!frei.length) return lib;
  const module = new Map<string, Module>();
  const lessons: Lesson[] = [];
  for (const e of frei) {
    const { modul, stunde } = extraAlsStunde(e, alle);
    if (!module.has(modul.id)) module.set(modul.id, modul);
    lessons.push(stunde);
  }
  return { ...lib, modules: [...lib.modules, ...module.values()], lessons: [...lib.lessons, ...lessons] };
}

/** How a region is named in the teacher's lists: „Deutsch 5 · Modul 3: Brüche“, an Extra-Region „Deutsch 5 · Grammatik-Turm“ or
 *  „Erdkunde 7 · Entdecker-Insel“. */
export const regionLabel = (m: Pick<Module, 'id' | 'subject' | 'grade' | 'number' | 'title'>) =>
  istExtraModul(m.id) ? `${m.subject} ${m.grade} · ${m.title}` : `${m.subject} ${m.grade} · Modul ${m.number}: ${m.title}`;
