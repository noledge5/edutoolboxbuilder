// The library: subjects and grades hold modules (topics); a module holds lessons (Stunden)
// and a competence grid (Kompetenzraster). Each lesson is one worksheet document.
import type { Handout } from '../share/assignment';
import type { Board, InkColor, Paper, Stroke } from '../model/ink';
import type { ModuleLook } from '../model/look';
import type { Slide, SlideDesign } from '../model/slides';
import type { Block, Doc, Lang } from '../model/types';
import type { Lernkarte, PoolEintrag } from '../lernquest/types';

export const GRADES = [5, 6, 7, 8, 9, 10] as const;

/** One row of the competence grid: a competence with "Ich kann …" descriptions for the three levels. */
export interface Competence {
  id: string;
  /** The competence or area, e.g. "Den Treibhauseffekt erklären". */
  area: string;
  /** Niveau G (grundlegend), M (mittel), E (erweitert). */
  g: string;
  m: string;
  e: string;
  /** Lessons where it is worked on, e.g. "2, 3". */
  lessons: string;
  /** Area of the Bildungsplan, e.g. "Leseverstehen"; groups the rows of the printed grid. */
  domain: string;
}

/** A word of a Wortfeld: English = German, with an example sentence if wanted ('' = none). */
export interface FieldWord {
  en: string;
  de: string;
  example: string;
}

/** A named group of words of a module (CONTEXT.md: Wortfeld), e.g. „family“. */
export interface WordField {
  id: string;
  name: string;
  words: FieldWord[];
}

export interface Module {
  id: string;
  subject: string;
  grade: number;
  /** Module number within subject and grade: "Modul 1". */
  number: number;
  title: string;
  /** Topic icon, shown in every header band of the module's worksheets. */
  icon: string;
  /** Short description for the content overview. */
  description: string;
  competences: Competence[];
  /** Language of the worksheets: labels on the sheet, quotation marks, spell check. */
  lang: Lang;
  /** Show the German help under task instructions (English modules). */
  help: boolean;
  /** Textbook reference, e.g. "Green Line 1, Unit 2, S. 34–51". */
  textbook: string;
  /** Subject design of its sheets and slides (absent: follows the subject). */
  look?: ModuleLook;
  /** Canva presentation whose style new presentations of this module follow (overrides the subject's). */
  canvaTemplate?: string;
  /** Planned length in school weeks, for the year plan (0 = not planned). */
  weeks: number;
  /** Monday of the first week ("2026-09-14"); empty = right after the previous module. */
  start: string;
  /** The module's Wortfelder (absent = none yet). */
  wordFields?: WordField[];
  /** Files and links in the module's Materialpool (absent = none yet); taken-out lessons lie there too (`takenOut`). */
  material?: Material[];
  /** Who changed it last (the name in the settings, ADR 0002), shown in a gemeinsames Curriculum. */
  changedBy?: string;
  updatedAt: number;
}

export type MaterialKind = 'bild' | 'audio' | 'pdf' | 'link' | 'aufgabe';

/** A file, a link or a task (blocks of a worksheet) in a module's Materialpool (CONTEXT.md): not a lesson, but at
 *  hand for one. */
export interface Material {
  id: string;
  kind: MaterialKind;
  /** What the pool shows: the file name without its ending, or the title of a link. */
  name: string;
  /** The stored file (an id in the device's store, like a picture); '' for a link. */
  file: string;
  /** Address of a link. */
  url: string;
  /** MIME type and size in bytes of a file. */
  type: string;
  size: number;
  /** Length of an audio file in seconds (0 = not known). */
  seconds: number;
  /** When it came into the pool. */
  at: number;
  /** A task: its blocks (one or several, as they stood on the sheet) and where it came from („Stunde 3: …“). */
  blocks?: Block[];
  from?: string;
}

/** What a lesson does in its module: the steps of a unit planned from its end. */
export type LessonRole = 'einstieg' | 'erarbeitung' | 'uebung' | 'anwendung' | 'wiederholung' | 'leistung' | 'rueckgabe' | 'projekt';

export interface Lesson {
  id: string;
  moduleId: string;
  /** Lesson number within the module: "Stunde 2". */
  number: number;
  title: string;
  /** Pages in the textbook and workbook, e.g. "SB S. 36–37, WB S. 20". */
  textbook: string;
  /** Planning note from the year plan: what the lesson is about while it is not worked out yet. */
  plan: string;
  /** What the lesson does in its module (from the module or year plan); '' = not said. */
  role: LessonRole | '';
  /** Ids of the module's competences the lesson works on (planned lessons; worked-out ones link tasks). */
  competences: string[];
  doc: Doc;
  /** Presentation slides of the lesson (16:9). */
  slides: Slide[];
  /** Design of the slides ("organisch" is the design of the worksheets). */
  slideDesign: SlideDesign;
  /** Tafelbilder: what was written on the slides while presenting, kept to show again or print (newest first). */
  boards: Board[];
  /** The lesson's presentation in Canva (Runde 9: new presentations are made there). */
  canvaUrl?: string;
  /** Lernquest (Stufe 5): the KI-Fragenpool, exercises Claude wrote from the lesson; released ones go to the class. */
  pool?: PoolEintrag[];
  /** Help cards („So geht's“) the KI-Fragenpool wrote for the lesson (Stufe E); they go to the class with the package. */
  poolHilfe?: Lernkarte[];
  /** When the lesson was taken out of its module's order into the module's Materialpool (CONTEXT.md); absent = one of
   *  the module's lessons. A taken-out lesson keeps its last number, the place it goes back to. */
  takenOut?: number;
  /** Who changed it last (the name in the settings, ADR 0002), shown in a gemeinsames Curriculum. */
  changedBy?: string;
  updatedAt: number;
}

/** What a Figur of a Figurenrunde is: a person, an animal or a place the stories happen at. */
export type FigurArt = 'person' | 'tier' | 'ort';

/**
 * A Figur of a curriculum's Figurenrunde (CONTEXT.md), like the children of an English textbook: she leads through the
 * year and appears in texts, pictures and listenings. What she is like, looks like and sounds like is her Figurenbogen.
 * Part of the curriculum (subject and grade), so in a gemeinsames Curriculum everybody uses the same Figuren. The
 * texts about her are English: they go into English texts and into prompts for pictures and voices.
 */
export interface Figur {
  id: string;
  subject: string;
  grade: number;
  /** Place in the Figurenrunde (smaller first). */
  order: number;
  art: FigurArt;
  /** As texts call her: „Lena Weber“, „Mr Evans“, „Biscuit“, „Seaview School, Brighton“. */
  name: string;
  /** One line under the name: „11, new in Brighton (from Stuttgart)“. */
  role: string;
  /** The Steckbrief: family, home, hobbies, character, what texts may tell about her. */
  about: string;
  /** How she talks in texts and listenings: tone, words she likes. */
  speech: string;
  /** How she looks in every picture, for the image model: fixed and exact. */
  looks: string;
  /** A few sentences she introduces herself with; the sample text for her voice. */
  intro: string;
  /** Her voice for the speech program the teacher makes the voices in (Lehrkraft 11.12.2026): age, accent, pitch, pace. */
  voice: string;
  /** Name of her voice in that program, so everybody picks the same one. */
  voiceName: string;
  /** Stored files: the portrait (reference of every picture of her), the Figurenbogen with her views, and a sample
   *  of her voice made in the speech program; '' = none yet. */
  portrait: string;
  sheet: string;
  sample: string;
  /** Who changed it last (the name in the settings, ADR 0002), shown in a gemeinsames Curriculum. */
  changedBy?: string;
  updatedAt: number;
}

/** Lernquest: a package of exercises on one topic (Grammatik, Wortschatz or the teacher's own material) that belongs to
 *  no lesson. Claude writes the exercises from the topic, the words of a vocabulary list and the material she brings
 *  (text, pictures of worksheets or maps, her instructions); the teacher checks them like the KI-Fragenpool. */
export interface ExtraPaket {
  id: string;
  subject: string;
  grade: number;
  art: ExtraArt;
  /** The topic, e.g. „simple past“ or „Wortfeld Wetter“; it is also the station's name. */
  title: string;
  /** Words from a vocabulary list (one per line, „englisch = deutsch“), '' when the topic is enough. */
  words: string;
  /** Text the teacher pasted from a worksheet or any other source (06.12.2026); absent = none. */
  material?: string;
  /** Her instructions for Claude („Fragen zu den Klimazonen, Karte lesen üben, keine Paare“); absent = none. */
  anleitung?: string;
  /** Pictures of the material (worksheet pages, maps, photos): ids of the image store, synced like a lesson's. */
  bilder?: string[];
  lang: Lang;
  pool?: PoolEintrag[];
  poolHilfe?: Lernkarte[];
  createdAt: number;
  updatedAt: number;
}

/** 'thema' („Eigenes Material“, 06.12.2026): any subject, built only from the material the teacher brings. */
export type ExtraArt = 'grammatik' | 'wortschatz' | 'thema';

/** Limits of an Extra-Paket's material: longer text is cut when read, more pictures are left out. */
export const EXTRA_MATERIAL_MAX = 15000;
export const EXTRA_ANLEITUNG_MAX = 2000;
export const EXTRA_BILDER_MAX = 8;

export interface Settings {
  /** Subjects shown on the overview, also those without modules yet. */
  subjects: string[];
  /** Start of the footer of new worksheets, e.g. "Kuhl · Grafen-von-Zimmern-Realschule"; the subject is added. */
  footerBase: string;
  /** School year with holidays, for the year plan. */
  schoolYear: SchoolYear | null;
  /** Colour of each subject in the app, a token ramp ("accent-3"); subjects without one get a default. */
  subjectColors: Record<string, string>;
  /** The teacher's own principles for every lesson ("Ich-Du-Wir, Hausaufgabe immer auf der Folie"); go to Claude. */
  principles: string;
  /** About the class of a subject and grade (key `classKey`), without names: level, DaZ, LRS …; goes to Claude. */
  classProfiles: Record<string, string>;
  /** Canva presentation per subject whose style new presentations follow (see `Module.canvaTemplate`). */
  canvaTemplates?: Record<string, string>;
  /** The teacher's name as colleagues see it in a gemeinsames Curriculum („geändert von …“); '' or absent = not set. */
  name?: string;
  /** When the settings last changed (for the Mac ↔ iPad sync); 0 = never. */
  updatedAt: number;
}

export interface Holiday {
  name: string;
  /** First and last day, "2026-10-26". */
  from: string;
  to: string;
}

export interface SchoolYear {
  /** "2026/27" */
  name: string;
  /** First and last day of school. */
  start: string;
  end: string;
  holidays: Holiday[];
}

/** Deleted modules and lessons, kept on this device for a while (see `TRASH_DAYS`). */
export interface TrashEntry {
  id: string;
  /** Time of deletion. */
  at: number;
  /** A deleted module (with its lessons), or null for a single lesson. */
  module: Module | null;
  lessons: Lesson[];
}

/** An earlier state of a lesson, kept on this device (see `addVersion`). */
export interface LessonVersion {
  at: number;
  /** Why it was kept: '' while working, else e.g. "Vor dem Abgleich". */
  reason: string;
  lesson: Lesson;
}

/** How far the class got in a held lesson. */
export type Geschafft = 'ja' | 'teilweise' | 'nein';

/**
 * The Nachbereitung of a held lesson (CONTEXT.md): geschafft or not and a short note on what went well and what stays
 * open. One per lesson, kept up to date (classes are not told apart). Private to the teacher (ADR 0002): its own entry
 * in the library and the sync; the next lesson shows it at the top and the KI knows it.
 */
export interface Nachbereitung {
  /** `nb-<lessonId>`: the same on every device, so two devices write the same entry. */
  id: string;
  lessonId: string;
  status: Geschafft | '';
  note: string;
  /** When it was written (about when the lesson was held). */
  at: number;
  updatedAt: number;
}

/**
 * Meine Fassung (CONTEXT.md): the teacher's own version of a lesson of a gemeinsames Curriculum, for her class only.
 * Its own entry, like the Nachbereitung: private (ADR 0002), never in the shared room, a Stundenpaket or a plan file.
 * The shared lesson keeps everything else (title, plan, competences, Lernquest).
 */
export interface MeineFassung {
  /** `mf-<lessonId>`: the same on every device of the teacher. */
  id: string;
  lessonId: string;
  doc: Doc;
  slides: Slide[];
  slideDesign: SlideDesign;
  boards: Board[];
  /** The shared lesson's `updatedAt` the teacher has seen (when she made it, or „Gesehen“ since): a newer change by a
   *  colleague is pointed out. */
  seen: number;
  updatedAt: number;
}

/** Where something written on a page hangs (S2, Leitentscheidung 4 in docs/plan-unterricht.md): a block of the sheet
 *  (its id) and the offset from its top left corner in page pixels, because Safari and Chrome break text a little
 *  differently. Slides need none (their layout does not move). */
export interface Anchor {
  block: string;
  dx: number;
  dy: number;
}

/** A stroke of a Mitschrift: as on the slides, with an anchor where the page can move. */
export interface MitschriftStroke extends Stroke {
  anchor?: Anchor;
}

/** A floating text box on a page (S7 brings the typing; the format holds it from the start). */
export interface TextBox {
  id: string;
  /** Top left corner and width in page pixels. */
  x: number;
  y: number;
  w: number;
  text: string;
  size: 'normal' | 'gross' | 'sehr-gross';
  color: InkColor;
  anchor?: Anchor;
}

/** A picture put on a page (S9 brings putting them in; the format holds them from the start). */
export interface PageImage {
  id: string;
  /** The stored file, like a picture of a sheet. */
  file: string;
  x: number;
  y: number;
  w: number;
  h: number;
  anchor?: Anchor;
}

/** A page of a Mitschrift: a slide written on, or a Tafel (a blank page put in between). Later also sheet, PDF and
 *  photo pages. */
export type MitschriftPageKind = 'folie' | 'tafel';

export interface MitschriftPage {
  id: string;
  kind: MitschriftPageKind;
  /** The slide written on (kind 'folie'). */
  slideId: string;
  /** A Tafel: the page it comes after ('' = before the first slide). */
  after: string;
  paper: Paper;
  /** Its own size in page pixels (a slide and a Tafel: 1920 × 1080). */
  w: number;
  h: number;
  strokes: MitschriftStroke[];
  texts: TextBox[];
  images: PageImage[];
}

/**
 * A Mitschrift (CONTEXT.md): what came into being in one lesson while presenting, written on the slides and on Tafeln.
 * One entry per session, saved while it goes on. Private (ADR 0002): its own entry in the library and in the sync of
 * the teacher's own devices, never in the lesson, the shared room, a Stundenpaket or a plan file.
 */
export interface Mitschrift {
  /** `ms-<random>`. */
  id: string;
  lessonId: string;
  /** Free, e.g. „7a“ (no class tracking). */
  name: string;
  /** Version of the format; a reader leaves out what is newer than it knows. */
  v: number;
  startedAt: number;
  /** When the teacher ended it; 0 while it goes on (or presenting broke off: „Weiter, wo du warst“). */
  endedAt: number;
  /** The page shown last, to go on there. */
  at: string;
  /** The device it was written on (`thisDevice`); „Weiter, wo du warst?“ asks only there. */
  device: string;
  /** The slides as they were shown, so the strokes stay where they were written when the lesson changes later. */
  snapshot: { slides: Slide[]; slideDesign: SlideDesign; mine: boolean };
  pages: MitschriftPage[];
  updatedAt: number;
}

export interface Library {
  settings: Settings;
  modules: Module[];
  lessons: Lesson[];
  /** Tasks handed out digitally (with their private keys, so both devices can read the results). */
  handouts: Handout[];
  /** Lernquest Extra-Pakete (Grammatik, Wortschatz) without a lesson; older libraries have none. */
  extras?: ExtraPaket[];
  /** The teacher's Nachbereitung of held lessons, one per lesson (private: never shared, never in a Stundenpaket). */
  reviews?: Nachbereitung[];
  /** Meine Fassung of lessons of gemeinsame Curricula, at most one per lesson (private like the Nachbereitung). */
  mine?: MeineFassung[];
  /** The Figuren of the curricula's Figurenrunden; older libraries have none. */
  figuren?: Figur[];
  /** Mitschriften of presented lessons (private like the Nachbereitung); older libraries have none. */
  mitschriften?: Mitschrift[];
  /** Deleted modules and lessons (id → time of deletion), so a sync does not bring them back. */
  deleted: Record<string, number>;
}
