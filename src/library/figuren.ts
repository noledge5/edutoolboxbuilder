// The Figurenrunde of a curriculum (CONTEXT.md): recurring people, a pet and a place, like those of an English
// textbook, who lead the children through the year and appear in texts, pictures and listenings (Wunsch 11.12.2026).
// Each has a Figurenbogen: what she is like, how she looks in every picture (a realistic portrait and a sheet with her
// views, made by the image model and sent along as reference with every new picture of her) and how she sounds (a voice
// the teacher makes in a speech program outside the Baukasten, with a sample).
import { uid } from '../model/ops';
import { hasProposal } from './figurenrunde';
import type { Figur, FigurArt, Library } from './types';

export const FIGUR_ARTEN: { v: FigurArt; l: string }[] = [
  { v: 'person', l: 'Person' },
  { v: 'tier', l: 'Tier' },
  { v: 'ort', l: 'Ort' },
];

/** Longest texts of a Figurenbogen (longer ones are cut when read). */
export const FIGUR_MAX = { name: 60, role: 120, about: 2000, speech: 600, looks: 1200, intro: 600, voice: 600, voiceName: 120 } as const;

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const text = (x: unknown, max: number) => (typeof x === 'string' ? x.trim().slice(0, max) : '');
/** Ids of the file store (as a lesson's pictures: no paths, no URLs). */
const FILE_ID = /^[\w-]{1,64}$/;
const fileId = (x: unknown) => (typeof x === 'string' && FILE_ID.test(x) ? x : '');

/** A Figur as stored, synced or in a file; null when it does not hold up. */
export function readFigur(raw: unknown): Figur | null {
  if (!isObj(raw) || typeof raw.id !== 'string' || !raw.id) return null;
  // Not cut: the subject is the curriculum's (as a module's), names longer than 60 characters included.
  const subject = typeof raw.subject === 'string' ? raw.subject.trim() : '';
  const grade = Number(raw.grade);
  if (!subject || !Number.isInteger(grade)) return null;
  const order = Number(raw.order);
  const changedBy = text(raw.changedBy, 80);
  return {
    id: raw.id,
    subject,
    grade,
    order: Number.isFinite(order) ? order : 0,
    art: raw.art === 'tier' || raw.art === 'ort' ? raw.art : 'person',
    name: text(raw.name, FIGUR_MAX.name),
    role: text(raw.role, FIGUR_MAX.role),
    about: text(raw.about, FIGUR_MAX.about),
    speech: text(raw.speech, FIGUR_MAX.speech),
    looks: text(raw.looks, FIGUR_MAX.looks),
    intro: text(raw.intro, FIGUR_MAX.intro),
    voice: text(raw.voice, FIGUR_MAX.voice),
    voiceName: text(raw.voiceName, FIGUR_MAX.voiceName),
    portrait: fileId(raw.portrait),
    sheet: fileId(raw.sheet),
    sample: fileId(raw.sample),
    ...(changedBy ? { changedBy } : {}),
    updatedAt: Number(raw.updatedAt) || 0,
  };
}

export const readFiguren = (raw: unknown): Figur[] => (Array.isArray(raw) ? raw.map(readFigur).filter((f): f is Figur => f !== null) : []);

/** The Figurenrunde of a curriculum, in its order. */
export const figurenOf = (lib: Pick<Library, 'figuren'>, subject: string, grade: number): Figur[] =>
  (lib.figuren ?? []).filter((f) => f.subject === subject && f.grade === grade).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'de'));

/** The stored files of Figuren (pictures and voice samples), for the sync, the backup and the clean-up. */
export const figurFiles = (list: readonly Figur[] | undefined): string[] => (list ?? []).flatMap((f) => [f.portrait, f.sheet, f.sample].filter(Boolean));

/** The place after the last Figur of a Figurenrunde. */
export const nextOrder = (list: readonly Figur[]) => list.reduce((n, f) => Math.max(n, f.order + 1), 0);

export function newFigur(subject: string, grade: number, order: number, now = Date.now()): Figur {
  return { id: uid(), subject, grade, order, art: 'person', name: '', role: '', about: '', speech: '', looks: '', intro: '', voice: '', voiceName: '', portrait: '', sheet: '', sample: '', updatedAt: now };
}

/** „Neue Figur“ while she has no name. */
export const figurName = (f: Pick<Figur, 'name' | 'art'>) => f.name.trim() || (f.art === 'ort' ? 'Neuer Ort' : f.art === 'tier' ? 'Neues Tier' : 'Neue Figur');

/** Two letters for a Figur without a picture: „LW“, „ME“ (Mr Evans), „B“. */
export function initials(name: string): string {
  const words = name.replace(/^(Mr|Mrs|Ms|Miss|Dr)\.?\s+/, (t) => t[0] + ' ').split(/[\s,&]+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[words.length - 1][0] : (words[0] ?? '?').slice(0, 1)).toUpperCase();
}

const TITLE = /^(Mr|Mrs|Ms|Miss|Dr)\.?\s+/;

/** What texts call a Figur: the whole name, the first name („Lena“), a teacher by title and last name („Mr Evans“), a
 *  place by each of its parts („Seaview School“, „Brighton“). */
export function callNames(f: Pick<Figur, 'name' | 'art'>): string[] {
  const name = f.name.trim();
  if (!name) return [];
  if (f.art === 'ort') return [...new Set([name, ...name.split(/\s*(?:,|&|\band\b)\s*/).map((s) => s.trim()).filter((s) => s.length > 2)])];
  const words = name.split(/\s+/);
  if (TITLE.test(name)) return [...new Set([name, `${words[0]} ${words[words.length - 1]}`])];
  return [...new Set([name, words[0]])];
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The Figuren a text speaks of, by their names (as written: „biscuit“ is a biscuit; „Lenas“ and „Lena's“ are Lena). */
export function figurenIn(text: string, list: readonly Figur[]): Figur[] {
  return list.filter((f) =>
    callNames(f).some((n) => new RegExp(`(?<![\\p{L}\\p{N}])${escape(n)}(?:'s|’s|s)?(?![\\p{L}\\p{N}])`, 'u').test(text)),
  );
}

/** Whether the Figurenrunde of a curriculum gets a link in the sidebar and on the class board: it has Figuren, or Claude
 *  has a proposal for it (Englisch 5). Other curricula start one from the year plan („Mehr“). */
export const showsFiguren = (lib: Pick<Library, 'figuren'>, subject: string, grade: number) => figurenOf(lib, subject, grade).length > 0 || hasProposal(subject, grade);

/** The pictures of a Figurenbogen: the portrait, then the views made with it as reference. */
export type FigurBild = 'portrait' | 'sheet';

/** What a picture of a Figur is called: a place has a picture („Bild“), a person or an animal a portrait. */
export const bildName = (which: FigurBild, art: FigurArt) => (which === 'sheet' ? 'Ansichten' : art === 'ort' ? 'Bild' : 'Porträt');

/** The pictures still missing, per Figur in the order they are made (the views need the portrait first). */
export function picturesToMake(list: readonly Figur[]): { id: string; todo: FigurBild[] }[] {
  return list
    .map((f) => ({ id: f.id, todo: [...(f.portrait ? [] : (['portrait'] as const)), ...(f.sheet ? [] : (['sheet'] as const))] }))
    .filter((x) => x.todo.length > 0);
}

/** What the teacher pastes into her speech program to make the voice of a Figur: who, how she sounds, the sample text. */
export function voiceText(f: Figur): string {
  return [
    `${figurName(f)}${f.role.trim() ? ` (${f.role.trim()})` : ''}`,
    f.voice.trim() ? `Voice: ${f.voice.trim()}` : '',
    f.speech.trim() ? `Way of speaking: ${f.speech.trim()}` : '',
    f.intro.trim() ? `Sample text: ${f.intro.trim()}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

const NO_TEXT = 'No text, no letters, no numbers, no logos, no watermark.';

/** The portrait of a Figur (realistic, Lehrkraft 11.12.2026): the reference of all her pictures. */
export function portraitPrompt(f: Figur): string {
  const looks = f.looks.trim() || f.name;
  if (f.art === 'ort') return `Realistic photograph for a school textbook: ${looks}. Daytime, friendly weather, wide view, natural colours, no people in the foreground. ${NO_TEXT}`;
  if (f.art === 'tier') return `Realistic photograph for a school textbook: ${looks}. Sitting and looking into the camera, soft daylight, plain light-grey background, sharp focus. ${NO_TEXT}`;
  return `Realistic photograph for a school textbook: head-and-shoulders portrait of a fictional character, ${looks}. Free-time clothes. Friendly, natural expression, looking into the camera, soft daylight, plain light-grey studio background, sharp focus, true-to-life colours. ${NO_TEXT}`;
}

/** The Figurenbogen: her views on one picture, made with the portrait as reference so she stays the same. */
export function sheetPrompt(f: Figur): string {
  const looks = f.looks.trim() || f.name;
  if (f.art === 'ort')
    return `Reference sheet for a school textbook, realistic photographs. The same place as in the reference picture: ${looks}. Three views side by side on one picture: a wide view, a closer view of the entrance, a view from inside. Same buildings, colours and details in every view. ${NO_TEXT}`;
  if (f.art === 'tier')
    return `Reference sheet for a school textbook, realistic photographic style. The same animal as in the reference picture: ${looks}. On one plain light-grey background: four full views side by side (front, side, back, lying down) and two close-ups of the head (happy, curious). Same markings and collar in every view. ${NO_TEXT}`;
  return `Character reference sheet for a school textbook, realistic photographic style. The same person as in the reference picture: ${looks}. On one plain light-grey background: four full-body views side by side (front, three-quarter, side, back) in free-time clothes, and three head close-ups (happy, surprised, thinking). Same face, hair, body and clothes in every view, even soft light. ${NO_TEXT}`;
}

/** Shape of a Figur's portrait: square for people and animals, wide for a place. */
export const portraitAspect = (f: Pick<Figur, 'art'>) => (f.art === 'ort' ? ('16:9' as const) : ('1:1' as const));

/**
 * What a picture prompt says about the Figuren in it: their reference pictures go along in this order, so the image
 * model keeps their faces, hair, clothes and the place as they are.
 */
export function figurenInPicture(list: readonly Figur[]): string {
  if (!list.length) return '';
  const lines = list.map((f, k) => `${k + 1}. ${figurName(f)}${f.looks.trim() ? `: ${f.looks.trim()}` : ''}`);
  return `These recurring characters and places of the textbook appear in the picture. Keep each one exactly as in the reference pictures and descriptions (same face, hair, body, clothes and colours): ${lines.join(' ')}`;
}
