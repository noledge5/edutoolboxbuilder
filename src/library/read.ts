// Reading library entries from storage, backup files and other devices: older data gets defaults for newer fields.
import { readModuleLook } from '../model/look';
import { normalizeBoards } from '../model/ink';
import { normalizeDoc } from '../model/normalize';
import { isSlideDesign, normalizeSlides } from '../model/slides';
import type { Lang } from '../model/types';
import type { AssignmentPage, Handout } from '../share/assignment';
import { isLessonRole } from './planning';
import { readSubjectColors } from './subjectColor';
import { EXTRA_ANLEITUNG_MAX, EXTRA_BILDER_MAX, EXTRA_MATERIAL_MAX, type Competence, type ExtraPaket, type Holiday, type Lesson, type LessonVersion, type Module, type SchoolYear, type Settings, type TrashEntry } from './types';
import { isObj } from '../model/text';
import { readPool } from '../lernquest/fragenpool';
import { readLernkarte } from '../lernquest/paket';
import { readWordFields } from './wordfields';
import { readMaterial } from './material';
import type { Lernkarte } from '../lernquest/types';

const str = (x: unknown): string => (typeof x === 'string' ? x : typeof x === 'number' ? String(x) : '');
const int = (x: unknown, fallback = 0): number => {
  const n = typeof x === 'number' ? x : parseInt(str(x), 10);
  return Number.isFinite(n) ? Math.round(n) : fallback;
};
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export const readLang = (x: unknown): Lang => (x === 'en' ? 'en' : 'de');

/** A teacher's name as typed („Frau Weber“, „Anna“): one line, at most 40 characters. */
export const personName = (x: unknown): string => str(x).replace(/\s+/g, ' ').trim().slice(0, 40);

/** Who changed a module or lesson last, only when known. */
const changedByOf = (x: unknown): { changedBy?: string } => (personName(x) ? { changedBy: personName(x) } : {});

/** "2026-10-26", or "26.10.2026" as teachers write it; anything else becomes "". */
export function readDay(x: unknown): string {
  const s = str(x).trim();
  if (DAY.test(s)) return s;
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(s);
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : '';
}

export function readCompetence(raw: unknown): Competence | null {
  if (!isObj(raw)) return null;
  return {
    id: str(raw.id),
    area: str(raw.area),
    g: str(raw.g),
    m: str(raw.m),
    e: str(raw.e),
    lessons: Array.isArray(raw.lessons) ? raw.lessons.map(str).join(', ') : str(raw.lessons),
    domain: str(raw.domain),
  };
}

/** A Canva design link ("https://www.canva.com/design/…"), else ''. Only Canva, so a synced file cannot plant other links. */
export function canvaLink(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  try {
    const u = new URL(raw.trim());
    return u.protocol === 'https:' && (u.hostname === 'www.canva.com' || u.hostname === 'canva.com') && u.pathname.startsWith('/design/') ? u.href : '';
  } catch {
    return '';
  }
}

export function readModule(raw: unknown): Module | null {
  if (!isObj(raw) || typeof raw.id !== 'string') return null;
  return {
    id: raw.id,
    subject: str(raw.subject),
    grade: int(raw.grade, 5),
    number: int(raw.number, 1),
    title: str(raw.title),
    icon: str(raw.icon),
    description: str(raw.description),
    competences: Array.isArray(raw.competences) ? raw.competences.map(readCompetence).filter((c): c is Competence => c !== null) : [],
    lang: readLang(raw.lang),
    help: raw.help !== false,
    textbook: str(raw.textbook),
    weeks: Math.max(0, int(raw.weeks)),
    start: readDay(raw.start),
    ...(readModuleLook(raw.look) ? { look: readModuleLook(raw.look) } : {}),
    ...(canvaLink(raw.canvaTemplate) ? { canvaTemplate: canvaLink(raw.canvaTemplate) } : {}),
    ...(Array.isArray(raw.wordFields) ? { wordFields: readWordFields(raw.wordFields) } : {}),
    ...(Array.isArray(raw.material) ? { material: readMaterial(raw.material) } : {}),
    ...changedByOf(raw.changedBy),
    updatedAt: Number(raw.updatedAt) || 0,
  };
}

export function readLesson(raw: unknown): Lesson | null {
  if (!isObj(raw) || typeof raw.id !== 'string' || typeof raw.moduleId !== 'string') return null;
  try {
    return {
      id: raw.id,
      moduleId: raw.moduleId,
      number: int(raw.number, 1),
      title: str(raw.title),
      textbook: str(raw.textbook),
      plan: str(raw.plan),
      role: isLessonRole(raw.role) ? raw.role : '',
      competences: Array.isArray(raw.competences) ? raw.competences.filter((x): x is string => typeof x === 'string' && x !== '') : [],
      doc: normalizeDoc(raw.doc),
      slides: normalizeSlides(raw.slides),
      slideDesign: isSlideDesign(raw.slideDesign) ? raw.slideDesign : 'organisch',
      boards: normalizeBoards(raw.boards),
      ...(canvaLink(raw.canvaUrl) ? { canvaUrl: canvaLink(raw.canvaUrl) } : {}),
      ...poolOf(raw.pool),
      ...poolHilfeOf(raw.poolHilfe),
      ...(Number(raw.takenOut) > 0 ? { takenOut: Number(raw.takenOut) } : {}),
      ...changedByOf(raw.changedBy),
      updatedAt: Number(raw.updatedAt) || 0,
    };
  } catch {
    return null;
  }
}

/** The help cards the KI-Fragenpool wrote, only when there are some. */
function poolHilfeOf(raw: unknown): { poolHilfe?: Lernkarte[] } {
  const k = Array.isArray(raw) ? raw.map(readLernkarte).filter((x): x is Lernkarte => !!x).slice(0, 4) : [];
  return k.length ? { poolHilfe: k } : {};
}

/** The lesson's Lernquest pool, only when it has one (older lessons stay as they were). */
function poolOf(raw: unknown): { pool?: Lesson['pool'] } {
  const pool = readPool(raw);
  return pool.length ? { pool } : {};
}

/** A handed-out assignment as stored or synced; its pages are checked like a worksheet. */
export function readHandout(raw: unknown): Handout | null {
  if (!isObj(raw) || typeof raw.id !== 'string' || !isObj(raw.privateKey) || !Array.isArray(raw.pages)) return null;
  try {
    const doc = normalizeDoc({ pages: raw.pages });
    const pages: AssignmentPage[] = doc.pages.map((p) => ({ title: p.title, kicker: p.kicker, type: p.type, blocks: p.blocks }));
    return {
      id: raw.id,
      lessonId: str(raw.lessonId),
      title: str(raw.title),
      mode: raw.mode === 'test' || raw.mode === 'loesung' ? raw.mode : 'uebung',
      url: str(raw.url),
      pages,
      privateKey: raw.privateKey as JsonWebKey,
      createdAt: Number(raw.createdAt) || 0,
      updatedAt: Number(raw.updatedAt) || 0,
    };
  } catch {
    return null;
  }
}

export const readHandouts = (raw: unknown): Handout[] => (Array.isArray(raw) ? raw.map(readHandout).filter((h): h is Handout => h !== null) : []);

export function readHoliday(raw: unknown): Holiday | null {
  if (!isObj(raw)) return null;
  const from = readDay(raw.from);
  const to = readDay(raw.to) || from;
  return from ? { name: str(raw.name), from, to: to < from ? from : to } : null;
}

export function readSchoolYear(raw: unknown): SchoolYear | null {
  if (!isObj(raw)) return null;
  const start = readDay(raw.start);
  const end = readDay(raw.end);
  if (!start || !end || end < start) return null;
  const holidays = (Array.isArray(raw.holidays) ? raw.holidays.map(readHoliday) : []).filter((h): h is Holiday => h !== null).sort((a, b) => a.from.localeCompare(b.from));
  return { name: str(raw.name), start, end, holidays };
}

/** Settings of older versions or other devices, completed with defaults. */
export function readSettings(raw: unknown): Settings {
  const s = isObj(raw) ? raw : {};
  return {
    subjects: Array.isArray(s.subjects) ? s.subjects.filter((x): x is string => typeof x === 'string') : [],
    footerBase: typeof s.footerBase === 'string' ? s.footerBase : '',
    schoolYear: readSchoolYear(s.schoolYear),
    subjectColors: readSubjectColors(s.subjectColors),
    principles: typeof s.principles === 'string' ? s.principles : '',
    classProfiles: isObj(s.classProfiles) ? Object.fromEntries(Object.entries(s.classProfiles).filter((e): e is [string, string] => typeof e[1] === 'string' && e[1].trim() !== '')) : {},
    ...(isObj(s.canvaTemplates) ? { canvaTemplates: Object.fromEntries(Object.entries(s.canvaTemplates).flatMap(([k, v]) => (canvaLink(v) ? [[k, canvaLink(v)]] : []))) } : {}),
    ...(personName(s.name) ? { name: personName(s.name) } : {}),
    updatedAt: Number(s.updatedAt) || 0,
  };
}

/** The trash as stored; broken entries are left out. */
export function readTrash(raw: unknown): TrashEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((e): TrashEntry[] => {
    if (!isObj(e) || typeof e.id !== 'string' || !Array.isArray(e.lessons)) return [];
    const lessons = e.lessons.map(readLesson).filter((l): l is Lesson => l !== null);
    const module = e.module ? readModule(e.module) : null;
    if (!module && !lessons.length) return [];
    return [{ id: e.id, at: Number(e.at) || 0, module, lessons }];
  });
}

/** Earlier versions of a lesson as stored. */
export function readVersions(raw: unknown): LessonVersion[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((v): LessonVersion[] => {
    const lesson = isObj(v) ? readLesson(v.lesson) : null;
    return lesson && isObj(v) ? [{ at: Number(v.at) || 0, reason: typeof v.reason === 'string' ? v.reason : '', lesson }] : [];
  });
}

export function readDeleted(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (isObj(raw)) for (const [k, v] of Object.entries(raw)) if (typeof v === 'number') out[k] = v;
  return out;
}

/** Ids of the image store an Extra-Paket's pictures may have (as a lesson's: no paths, no URLs). */
const BILD_ID = /^[\w-]{1,64}$/;

/** A Lernquest Extra-Paket as stored or synced (null when it does not hold up). Older ones without material read as
 *  before; material, instructions and pictures only when there are some (cut to their limits). */
export function readExtra(raw: unknown): ExtraPaket | null {
  if (!isObj(raw) || typeof raw.id !== 'string' || !raw.id) return null;
  const grade = Number(raw.grade);
  const subject = str(raw.subject).trim();
  if (!subject || !Number.isInteger(grade)) return null;
  const material = str(raw.material).slice(0, EXTRA_MATERIAL_MAX);
  const anleitung = str(raw.anleitung).slice(0, EXTRA_ANLEITUNG_MAX);
  const bilder = Array.isArray(raw.bilder) ? [...new Set(raw.bilder.filter((x): x is string => typeof x === 'string' && BILD_ID.test(x)))].slice(0, EXTRA_BILDER_MAX) : [];
  return {
    id: raw.id,
    subject,
    grade,
    art: raw.art === 'wortschatz' || raw.art === 'thema' ? raw.art : 'grammatik',
    title: str(raw.title).slice(0, 120),
    words: str(raw.words).slice(0, 4000),
    ...(material.trim() ? { material } : {}),
    ...(anleitung.trim() ? { anleitung } : {}),
    ...(bilder.length ? { bilder } : {}),
    lang: raw.lang === 'en' ? 'en' : 'de',
    ...poolOf(raw.pool),
    ...poolHilfeOf(raw.poolHilfe),
    createdAt: Number(raw.createdAt) || 0,
    updatedAt: Number(raw.updatedAt) || 0,
  };
}

export const readExtras = (raw: unknown): ExtraPaket[] => (Array.isArray(raw) ? raw.map(readExtra).filter((e): e is ExtraPaket => e !== null) : []);
