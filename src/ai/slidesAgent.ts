// Folien-Agent, Schritt 2 (09.12.2026): the slides built with the key on this device, without the chat. Claude asks
// first what only the teacher knows (up to three questions, each with a suggestion), builds the slides, the Baukasten
// sets in the pictures (the lesson's own come from Claude by id; then free pictures from Openverse or Wikimedia
// Commons with their source, then made by an image model if the teacher wants), draws the slides as pictures and
// shows them to Claude, which improves what would not work in the room. The requests are the chat's (`slides.ts`);
// the system prompt is the section „Folien“ of the same Anleitung the chat project has.
import { claudeInstructions } from '../claude/instructions';
import { DocFormatError } from '../model/normalize';
import type { Slide, SlideDesign } from '../model/slides';
import type { Doc } from '../model/types';
import { AiError } from './client';
import { buildSlidesPrompt, leanSlide, rules, sheetBrief, slidesFromAnswer, slidesPrompt, where, type PlanAnswer, type SlidesAiContext, type SlidesAiMode } from './slides';

export type ClaudeImage = { type: 'image/jpeg' | 'image/png'; data: string };

/** The instructions for the agent: how to plan and the section „Folien“ of the Anleitung, answering only in JSON. */
let system = '';
export function slidesSystem(): string {
  if (system) return system;
  const sections = claudeInstructions().split(/\n(?=## )/);
  const section = (h: string) => sections.find((s) => s.startsWith(`## ${h}`))?.trim() ?? '';
  return (system = [
    'Du arbeitest als erfahrene Lehrkraft und Unterrichtsplanerin für eine Kollegin an einer Realschule in Baden-Württemberg: didaktisch, methodisch und medial auf der Höhe, mit Blick für echte Klassen. Hier baust du direkt im Arbeitsblatt-Baukasten die Folien zu einer Stunde, die die Klasse an der Wand sieht (Beamer, digitale Tafel).',
    section('Wie du planst'),
    // Packages are the chat's way of bringing slides in; here the answer is the JSON the request names.
    section('Folien').replace(/ ?Folien für eine vorhandene Stunde:[^\n]*/, ''),
    'Du antwortest immer nur mit dem JSON, das die Anfrage nennt, ohne Text davor oder danach.',
  ]
    .filter(Boolean)
    .join('\n\n'));
}

export interface PlanQuestion {
  question: string;
  suggestion: string;
}

const str = (x: unknown) => (typeof x === 'string' ? x.trim() : '');
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** Claude's questions before building: at most three, each with its suggestion. */
export function questionsFromAnswer(raw: unknown): PlanQuestion[] {
  const list = isObj(raw) && Array.isArray(raw.questions) ? raw.questions : Array.isArray(raw) ? raw : null;
  if (!list) throw new DocFormatError('In der Antwort fehlen die Fragen ("questions").');
  return list
    .map((q) => (typeof q === 'string' ? { question: q.trim(), suggestion: '' } : isObj(q) ? { question: str(q.question), suggestion: str(q.suggestion) } : null))
    .filter((q): q is PlanQuestion => !!q?.question)
    .slice(0, 3);
}

/** What the Baukasten saw on the drawn slides: per slide what is cut off or runs off the slide, and the pictures
 *  (null where the browser could not draw them). */
export interface Looked {
  problems: string[][];
  images: ClaudeImage[] | null;
}

const measured = (problems: string[][]) => problems.flatMap((list, k) => list.map((p) => `Folie ${k + 1}: ${p}`));

/** The request for Claude's look at its own slides: the slides as pictures (and JSON), what was measured, the sheet.
 *  `found`: pictures the Baukasten searched (only those may be swapped; the lesson's own stay); `refill`: it sets in
 *  new ones (else the teacher does). */
export function checkSlidesPrompt(slides: Slide[], doc: Doc, c: SlidesAiContext, looked: { problems: string[][]; pictures: boolean }, o: { found: string[]; refill: boolean } = { found: [], refill: true }): string {
  const found = measured(looked.problems);
  const sheet = sheetBrief(doc);
  const pictures = !o.refill
    ? '- Bilder setzt die Lehrkraft selbst ein: Lass `image` und `source`, wie sie sind; fehlt ein Bild, stimmen `search` und `describe`.'
    : `- Jedes Bild passt zum Inhalt und zur Klasse. ${o.found.length ? `Passt eines der Bilder, die der Baukasten gesucht hat (${o.found.map((id) => `\`${id}\``).join(', ')}), nicht (falsches Motiv, schlechte Qualität, unpassend für das Alter), setz \`image\` leer und schreib neue \`search\`-Wörter und \`describe\`; der Baukasten sucht dann ein neues. ` : ''}Bilder des Blatts und des Materialpools bleiben, auch mit Text darin.`;
  return [
    `Du hast die Folien der Stunde ${where(c)} gebaut. ${looked.pictures ? `Oben siehst du sie als Bilder, Folie 1 bis ${slides.length} der Reihe nach, so wie sie an der Wand erscheinen (was auf Klick kommt, ist schon aufgedeckt; Abdeckungen sind weggenommen).` : 'Bilder der Folien gibt es auf diesem Gerät nicht; prüfe am JSON und an dem, was der Baukasten gemessen hat.'} Sieh sie dir an wie eine erfahrene Kollegin, bevor die Stunde läuft, und bessere nach, was im Raum nicht funktioniert; was gut ist, bleibt, wie es ist:`,
    [
      '- Von hinten lesbar: wenig Text, große Schrift, nichts abgeschnitten oder überdeckt; lange Texte gehören aufs Blatt.',
      pictures,
      '- Die Folien folgen dem Stundenverlauf, die Folienarten wechseln, Lösungen und Merksatz stimmen mit dem Blatt.',
    ].join('\n'),
    rules(c),
    found.length ? `Der Baukasten hat gemessen:\n${found.map((p) => `- ${p}`).join('\n')}` : '',
    'Antworte nur mit einem JSON-Codeblock `{"findings": ["Folie 3: …"], "slides": […]}`: in `findings` je ein kurzer deutscher Satz zu dem, was du änderst; in `slides` alle Folien in der neuen Fassung (Bilder mit `image` und `source` übernimmst du, wo sie passen). Ist alles gut: `{"findings": [], "slides": null}`.',
    'Die Folien:',
    JSON.stringify(slides.map(leanSlide)),
    sheet ? `Das Blatt (gekürzt):\n${sheet}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');
}

/** Claude's look: what it changed and, if it changed something, all slides. Pictures it keeps keep their source line. */
export function checkFromAnswer(raw: unknown, old: Slide[], doc: Doc, pool: string[]): { findings: string[]; slides: Slide[] | null; notes: string[] } {
  if (!isObj(raw)) throw new DocFormatError('Die Prüfung der Folien ließ sich nicht lesen.');
  const findings = (Array.isArray(raw.findings) ? raw.findings : []).map(str).filter(Boolean);
  if (!Array.isArray(raw.slides) || !raw.slides.length) return { findings, slides: null, notes: [] };
  const made = slidesFromAnswer({ slides: raw.slides }, old, doc, pool);
  // The source line belongs to the picture (its licence): kept as it was, gone with the picture.
  const source = new Map(old.filter((s) => s.image).map((s) => [s.image, s.source]));
  for (const s of made.slides) s.source = s.image ? (source.get(s.image) ?? s.source) : '';
  return { findings, slides: made.slides, notes: made.notes };
}

export type AgentStage = 'build' | 'images' | 'look' | 'check' | 'fix';

export interface AgentDeps {
  /** One request to Claude with this device's key; resolves the JSON of the answer and what it cost. */
  ask(r: { what: string; user: string; images?: ClaudeImage[]; maxTokens: number; effort: 'low' | 'medium' | 'high' }): Promise<{ json: unknown; usd: number }>;
  /** Sets in the pictures still missing; never throws (what failed is a note). */
  fillImages(slides: Slide[]): Promise<{ slides: Slide[]; notes: string[]; usd: number }>;
  /** Draws the slides (in the design Claude chose, if it did): what is cut off and, with `pictures`, the slides as
   *  pictures. */
  look(slides: Slide[], pictures: boolean, design?: SlideDesign): Promise<Looked>;
  stage(s: AgentStage): void;
}

export interface AgentInput {
  mode: SlidesAiMode;
  doc: Doc;
  context: SlidesAiContext;
  wish: string;
  answers: PlanAnswer[];
  /** The slides there are (reworked, or replaced). */
  old: Slide[];
  /** Picture ids of the Materialpool. */
  pool: string[];
  /** The Baukasten sets in missing pictures (else the teacher does). */
  refill: boolean;
}

export interface AgentResult {
  slides: Slide[];
  design?: SlideDesign;
  /** Hints on reading and on the pictures. */
  notes: string[];
  /** What Claude changed after looking at its slides. */
  findings: string[];
  /** What is still cut off ("Folie 3: …"). */
  problems: string[];
  usd: number;
  /** Claude has looked at the slides; else why not (stopped, failed). */
  checked: boolean;
  unchecked?: string;
}

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * Build, set in the pictures, look, improve once. A failed build ends the run (the error goes to the teacher); a
 * failed or stopped look keeps the built slides, marked as not checked. Cost: Claude's requests and made pictures.
 */
export async function runSlidesAgent(i: AgentInput, d: AgentDeps): Promise<AgentResult> {
  let usd = 0;
  d.stage('build');
  const first = i.mode === 'build' ? buildSlidesPrompt(i.doc, i.context, i.wish, { answers: i.answers }) : slidesPrompt(i.old, i.doc, i.context, i.wish, true);
  // Room for Claude's thinking besides the slides (the answer streams, so a large limit costs no waiting).
  const built = await d.ask({ what: i.mode === 'build' ? 'Folien bauen' : 'Folien überarbeiten', user: first, maxTokens: 48000, effort: 'medium' });
  usd += built.usd;
  const made = slidesFromAnswer(built.json, i.old, i.doc, i.pool);
  let notes = [...made.notes];
  d.stage('images');
  let filled = await d.fillImages(made.slides);
  usd += filled.usd;
  notes.push(...filled.notes);
  let slides = filled.slides;
  const own = new Set(made.slides.map((s) => s.image).filter(Boolean));
  const found = [...new Set(slides.map((s) => s.image).filter((id) => id && !own.has(id)))];
  const findings: string[] = [];
  let problems: string[][] = [];
  let checked = false;
  let unchecked = '';
  try {
    d.stage('look');
    const looked = await d.look(slides, true, made.design);
    problems = looked.problems;
    d.stage('check');
    const answer = await d.ask({
      what: 'Folien ansehen und nachbessern',
      user: checkSlidesPrompt(slides, i.doc, i.context, { problems: looked.problems, pictures: !!looked.images }, { found, refill: i.refill }),
      ...(looked.images?.length ? { images: looked.images } : {}),
      maxTokens: 48000,
      effort: 'medium',
    });
    usd += answer.usd;
    const r = checkFromAnswer(answer.json, slides, i.doc, i.pool);
    findings.push(...r.findings);
    checked = true;
    if (r.slides) {
      // From here on the new slides count (the notes and measurements of the first ones no longer fit them).
      d.stage('fix');
      slides = r.slides;
      notes = [...r.notes];
      problems = [];
      filled = await d.fillImages(slides);
      usd += filled.usd;
      notes.push(...filled.notes);
      slides = filled.slides;
      problems = (await d.look(slides, false, made.design)).problems;
    }
  } catch (e) {
    if (e instanceof AiError && e.spent) usd += e.spent.usd;
    if (!checked) unchecked = e instanceof AiError && e.kind === 'abort' ? 'Abgebrochen.' : message(e);
    else notes.push(`Nach dem Nachbessern: ${message(e)}`);
  }
  return { slides, ...(made.design ? { design: made.design } : {}), notes, findings, problems: measured(problems), usd, checked, ...(unchecked ? { unchecked } : {}) };
}
