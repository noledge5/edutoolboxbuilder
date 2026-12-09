// „Mit KI bauen: Folien“ (ADR 0003; Folien-Agent, Schritt 1 vom 09.12.2026): the presentation of a lesson whose sheets
// are done, through the chat like the rest of „Mit KI bauen“ (the request is copied for the Claude project with its
// Anleitung, which has the section „Folien“; the answer is pasted back). "build": new slides from the whole lesson (the
// teacher page with Lernweg and Stundenverlauf, the sheets with their material, the lesson's place in the year plan,
// recall questions of earlier lessons); "rework": the slides there are, after the teacher's wish. Pictures: the sheet's
// and the Materialpool's own (by id); for others Claude writes search words and a description to fill in later.
import { VERSION_NOTE } from '../claude/instructions';
import { blockText } from '../library/search';
import { BLOCK_TYPES } from '../model/blockTypes';
import { DocFormatError } from '../model/normalize';
import { isSlideDesign, normalizeSlides, type Slide, type SlideDesign } from '../model/slides';
import type { Doc, Lang } from '../model/types';

export type SlidesAiMode = 'build' | 'rework';

export interface SlidesAiContext {
  subject: string;
  grade: number;
  /** Module title. */
  topic: string;
  lessonTitle: string;
  lang: Lang;
  /** English modules: German help is switched on (a small German line under instructions is fine). */
  help: boolean;
  /** The lesson in its year plan, the lessons around it and the teacher's Nachbereitung ('' without). */
  plan: string;
  /** The class profile and the teacher's principles, '' without. */
  notes: string;
  /** Questions from earlier lessons for a recall phase, if the course has one. */
  recall?: { q: string; a: string; where: string }[];
  /** Pictures in the module's Materialpool (an image id and its name). */
  pool?: { id: string; name: string }[];
}

/** The pictures of the sheet (image blocks, hooks) that slides may show: id → caption. */
export function sheetImages(doc: Doc): Map<string, string> {
  const out = new Map<string, string>();
  for (const p of doc.pages) for (const b of p.blocks) if (typeof b.props.image === 'string' && b.props.image) out.set(b.props.image, String(b.props.caption ?? b.props.impulse ?? ''));
  return out;
}

/** The pages of the lesson for the request: only what is filled in and differs from a block's defaults. */
const leanPages = (doc: Doc) =>
  doc.pages
    .filter((p) => p.blocks.length)
    .map((p) => ({
      title: p.title,
      type: p.type,
      ...(p.back ? { back: true } : {}),
      blocks: p.blocks.map((b) => ({ type: b.type, ...Object.fromEntries(Object.entries(b.props).filter(([k, v]) => v !== '' && v !== BLOCK_TYPES[b.type].defaults[k])) })),
    }));

const where = (c: SlidesAiContext) => `„${c.lessonTitle}“ (${c.subject}, Klasse ${c.grade}, Modul „${c.topic}“)`;

/** The year-plan context without what only building a lesson needs (the Kompetenzraster with its ids: competences
 *  never go on slides). */
export const planForSlides = (plan: string) =>
  plan
    .split(/\n(?=## )/)
    .filter((s) => !/^## Kompetenzraster/.test(s.trimStart()))
    .join('\n')
    .trim();

/** What every slide request says: the role of the slides, the language, what never goes on a slide. */
const rules = (c: SlidesAiContext) =>
  [
    'Die Präsentation trägt die Phasen im Plenum: Einstieg, Arbeitsaufträge (kurz, mit Zeit und Sozialform), Besprechung mit den Lösungen auf Klick, Sicherung mit dem Merksatz. In den Arbeitsphasen arbeitet die Klasse auf dem Blatt; die Folie zeigt dann nur den Auftrag. Material (M1, M2 …), das alle gemeinsam ansehen, zeigst du groß.',
    c.lang === 'en'
      ? `Englische Stunde: Die Folien sind auf Englisch (Arbeitssprache), einfach und mit Bildhilfen; ${c.help ? 'Deutsch nur als kleine Hilfe unter einem Auftrag' : 'kein Deutsch auf den Folien'}. Die Sprechernotizen sind auf Deutsch.`
      : '',
    'Nie auf eine Folie: Niveau (G, M, E), Sterne oder „Profi“, Kompetenzen und Lernziele in Lehrersprache, Ablaufpläne. Lösungen und Merksatz wie auf dem Blatt.',
  ]
    .filter(Boolean)
    .join('\n');

const imageLines = (doc: Doc, c: SlidesAiContext) => {
  const sheet = [...sheetImages(doc)];
  return [
    sheet.length ? `Bilder des Blatts (\`image\` mit ID): ${sheet.map(([id, cap]) => `\`${id}\`${cap ? ` ${cap}` : ''}`).join(', ')}.` : '',
    c.pool?.length ? `Bilder im Materialpool des Moduls (\`image\` mit ID): ${c.pool.map((x) => `\`${x.id}\` ${x.name}`).join(', ')}.` : '',
    'Für jedes andere Bild schreibst du \`search\` (englische Suchwörter) und \`describe\` (Bildbeschreibung); die Lehrkraft setzt es danach ein.',
  ]
    .filter(Boolean)
    .join('\n');
};

/** The request for new slides from the whole lesson (the Anleitung is in the chat project). */
export function buildSlidesPrompt(doc: Doc, c: SlidesAiContext, wish: string): string {
  const pages = leanPages(doc);
  const start = pages.length
    ? 'Das Blatt ist fertig. Lies zuerst die Seite „Für die Lehrkraft“ (Lernweg, Stundenverlauf, Einstieg) und die Blätter mit ihrem Material: Die Folien folgen diesem Stundenverlauf.'
    : 'Ein Blatt gibt es noch nicht: Plane die Folien aus der Planung der Stunde unten (Jahresplan, Lehrwerk, Stunden davor und danach); was die Klasse bearbeitet, steht dann auf den Auftragsfolien.';
  return [
    VERSION_NOTE,
    `Bitte nach der Anleitung „Arbeitsblatt-Baukasten“ (Abschnitt „Folien“): Gestalte die Präsentation der Stunde ${where(c)}. ${start} Überleg, wie die Stunde mit dieser Klasse im Raum am besten läuft, und nimm so viele Folien, wie sie braucht, aus dem Werkzeugkasten; gleiche Folienarten nicht hintereinander.`,
    'Bevor du baust, frag mich kurz, was nur ich weiß (höchstens drei Fragen, eine nach der anderen, jede mit deinem Vorschlag, den ich mit „ok“ übernehme), etwa zum Einstieg oder was an der Wand passieren soll. Sage ich „bau einfach“, baust du gleich. Schreib dann in die Notizen der ersten Folie in zwei Sätzen deine Idee.',
    rules(c),
    imageLines(doc, c),
    c.recall?.length ? `Abruffragen früherer Stunden (für einen kurzen Rückblick, wenn er passt): ${c.recall.map((r) => `${r.q} | ${r.a}`).join(' · ')}` : '',
    wish.trim() ? `Wunsch der Lehrkraft: ${wish.trim()}` : '',
    c.notes,
    planForSlides(c.plan),
    `Wenn du baust, antworte nur mit einem JSON-Codeblock \`{"slides": […]}\` (dazu \`"slideDesign"\` nur, wenn ich ein Design nenne).${pages.length ? ' Die Stunde:' : ''}`,
    pages.length ? JSON.stringify(pages) : '',
  ]
    .filter(Boolean)
    .join('\n\n');
}

/** A slide without what Claude does not need (ids, empty fields). */
const leanSlide = (s: Slide) =>
  Object.fromEntries(Object.entries(s).filter(([k, v]) => k !== 'id' && v !== '' && v !== false && v !== 0 && !(Array.isArray(v) && !v.length) && !(typeof v === 'object' && v && !Array.isArray(v) && !Object.keys(v).length)));

/** The request to rework the slides there are. */
export function slidesPrompt(slides: Slide[], doc: Doc, c: SlidesAiContext, wish: string): string {
  const sheet = doc.pages
    .map((p, i) => `### Seite ${i + 1}: ${p.title}\n${p.blocks.map((b) => `- ${BLOCK_TYPES[b.type].label}: ${blockText(b).join(' / ').slice(0, 300)}`).join('\n')}`)
    .join('\n');
  return [
    VERSION_NOTE,
    `Bitte nach der Anleitung „Arbeitsblatt-Baukasten“ (Abschnitt „Folien“): Überarbeite die Folien der Stunde ${where(c)}, damit sie abwechslungsreich sind und zur Klasse passen. Inhalte, Aufgaben und Lösungen bleiben; Art, Wortlaut, Bilder und Schritte dürfen sich ändern; Folien mit \`image\` behalten ihr Bild.`,
    rules(c),
    imageLines(doc, c),
    wish.trim() ? `Wunsch der Lehrkraft: ${wish.trim()}` : '',
    c.notes,
    'Antworte nur mit einem JSON-Codeblock `{"slides": […]}`. Die Folien bisher:',
    JSON.stringify(slides.map(leanSlide)),
    'Das Arbeitsblatt (gekürzt):',
    sheet,
  ]
    .filter(Boolean)
    .join('\n\n');
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** The slides in an answer: `{"slides": […]}`, a bare list, or a Stundenpaket with this lesson (as the Anleitung
 *  describes slides for an existing lesson). */
function slidesIn(raw: unknown): { list: unknown[]; design: unknown } | null {
  if (Array.isArray(raw)) return { list: raw, design: '' };
  if (!isObj(raw)) return null;
  if (Array.isArray(raw.slides)) return { list: raw.slides, design: raw.slideDesign };
  const lessons = [...(Array.isArray(raw.lessons) ? raw.lessons : []), ...(Array.isArray(raw.modules) ? raw.modules.flatMap((m) => (isObj(m) && Array.isArray(m.lessons) ? m.lessons : [])) : [])];
  const l = lessons.find((x) => isObj(x) && Array.isArray(x.slides) && x.slides.length);
  return isObj(l) ? { list: l.slides as unknown[], design: l.slideDesign } : null;
}

/** Claude's slides; pictures only the old slides' own, the sheet's or the Materialpool's (Claude cannot make new ones). */
export function slidesFromAnswer(raw: unknown, old: Slide[], doc?: Doc, pool: string[] = []): { slides: Slide[]; notes: string[]; design?: SlideDesign } {
  const found = slidesIn(raw);
  if (!found || !found.list.length) throw new DocFormatError('In der Antwort fehlen die Folien ("slides").');
  const notes: string[] = [];
  const slides = normalizeSlides(found.list, (t) => notes.push(t));
  if (!slides.length) throw new DocFormatError('In der Antwort steht keine Folie, die der Baukasten lesen kann.');
  const images = new Set([...old.flatMap((s) => [s.image, ...s.elements.map((e) => e.image ?? '')]), ...(doc ? sheetImages(doc).keys() : []), ...pool].filter(Boolean));
  for (const s of slides) {
    if (s.image && !images.has(s.image)) s.image = '';
    for (const e of s.elements) if (e.image && !images.has(e.image)) e.image = '';
  }
  return { slides, notes, ...(isSlideDesign(found.design) ? { design: found.design } : {}) };
}
