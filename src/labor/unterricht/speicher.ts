// Labor Unterricht: everything is kept on this device as it happens, in its own IndexedDB database
// ("unterricht-labor"), never in the Baukasten's: the ink after every stroke, where the view stood, the opened PDFs
// (their bytes), what was typed (also in text boxes), the pictures and photo pages (their bytes as Blobs, under
// `bild:<datei>`) and the checklist. Reloading restores it ("Weiter, wo du warst"); "Neu beginnen" clears the open sheet.
// Since stage 9 every worksheet has a state of its own (`stand:<lesson>`; the example keeps `stand`), and a sheet written
// on is kept as it was (`fest:<lesson>`, blaetter.ts).
import { createStore, del, delMany, get, getMany, keys, set } from 'idb-keyval';
import { festLesen, type Blatt } from './blaetter';
import { eingabenLesen, type Eingaben } from './eingaben';
import { antwortenLesen, type Antworten } from './pruefliste';
import { STUFEN, textfelderLesen, type Stufe, type Textfelder } from './textfelder';
import { bildDateien, bilderLesen, type Bilder } from './bilder';
import { fotoDatei, VORLAGEN, type OffeneTafel, type OffenesFoto, type OffenesPdf, type Vorlage } from './seiten';
import { ALTE_BREITEN, ALTE_GLAETTUNG, BAND_BREITE, BAND_FARBEN, BAND_MUSTER, eigeneFarbe, LASER_FARBEN, LASER_GROESSE, LASER_SPUR, MARKER_FARBEN, MARKER_SPANNE, RADIERER_GROESSE, STIFT_BREITE, STIFT_FARBEN, TEXT_GROESSE, TEXT_SCHRIFTEN, tinteLesen, tinteSpeichern, type BandMuster, type Spanne, type TextSchrift, type Tinte, type Werkzeug } from './tinte';

const db = createStore('unterricht-labor', 'stand');

export interface StiftWahl {
  werkzeug: Werkzeug;
  /** A colour of the palette, or one of its own (`#rrggbb`). */
  stiftFarbe: string;
  /** Page units (STIFT_BREITE). */
  stiftBreite: number;
  /** The pen's smoothing and stabilisation, 0 … 100 (glaetten.ts). */
  glaettung: number;
  stabil: number;
  markerFarbe: string;
  markerBreite: number;
  markerGlaettung: number;
  markerStabil: number;
  /** Holding the pencil still at the end of a stroke makes it a clean line, circle or rectangle. */
  formen: boolean;
  /** A colour of the tape palette, or one of its own. */
  bandFarbe: string;
  bandBreite: number;
  bandMuster: BandMuster;
  /** A strip along the pencil, or an area (a rectangle from corner to corner). */
  bandForm: 'streifen' | 'flaeche';
  /** A strip snaps to level, upright and 45° when it is close. */
  bandEinrasten: boolean;
  /** Typed text (stage 3.2): a pen colour or one of its own, size in percent of the sheet's, face, style. */
  textFarbe: string;
  textGroesse: number;
  textSchrift: TextSchrift;
  textFett: boolean;
  textKursiv: boolean;
  /** In gaps and cells: from the left or in the middle. */
  textMitte: boolean;
  /** The keyboard's spelling check and corrections (off: what is typed stays as typed, for language tasks). */
  textKorrektur: boolean;
  /** The size of a new text box (stage 5): the last one chosen. */
  textfeldStufe: Stufe;
  /** The laser: a dot with a trail, or a spotlight that darkens the rest of the screen. */
  laserArt: 'punkt' | 'spot';
  laserFarbe: string;
  /** Radius of the dot in screen px; the spotlight grows with it. */
  laserGroesse: number;
  /** How long the trail stays, ms (0: only the dot). */
  laserSpur: number;
  /** The eraser's radius in screen px. */
  radiererGroesse: number;
  /** What the eraser takes: everything, only the pen's or only the marker's strokes. */
  radiererNur: 'alles' | 'stift' | 'marker';
  /** With "alles": shut tapes go too. */
  radiererBaender: boolean;
  /** The tool last chosen from the menu (text, laser, tape, picture): the bar shows it in its slot ("Werkzeuge: Zuletzt"). */
  zuletzt: 'text' | 'laser' | 'band' | 'bild';
}

export const STIFT_STANDARD: StiftWahl = {
  werkzeug: 'stift',
  stiftFarbe: STIFT_FARBEN[0].v,
  stiftBreite: STIFT_BREITE.std,
  glaettung: 35,
  stabil: 0,
  markerFarbe: MARKER_FARBEN[0].v,
  markerBreite: MARKER_SPANNE.std,
  markerGlaettung: 50,
  markerStabil: 0,
  formen: true,
  bandFarbe: BAND_FARBEN[0].v,
  bandBreite: BAND_BREITE.std,
  bandMuster: 'streifen',
  bandForm: 'streifen',
  bandEinrasten: true,
  textFarbe: 'blau',
  textGroesse: TEXT_GROESSE.std,
  textSchrift: 'blatt',
  textFett: false,
  textKursiv: false,
  textMitte: false,
  textKorrektur: false,
  textfeldStufe: 'mittel',
  laserArt: 'punkt',
  laserFarbe: LASER_FARBEN[0].v,
  laserGroesse: LASER_GROESSE.std,
  laserSpur: LASER_SPUR.std,
  radiererGroesse: RADIERER_GROESSE.std,
  radiererNur: 'alles',
  radiererBaender: true,
  zuletzt: 'text',
};

/** Where the view stood: a page, how far down it (world units at the top of the view), the zoom. */
export interface Ansicht {
  seite: string;
  y: number;
  /** Zoom as a multiple of "Breite einpassen". */
  faktor: number;
  eingepasst: boolean;
}

export interface Stand {
  tinte: Tinte;
  /** Typed text by page and place (stage 2). */
  eingaben: Eingaben;
  /** Text boxes anywhere on a page (stage 5). */
  textfelder: Textfelder;
  /** Pictures on the pages (stage 6). */
  bilder: Bilder;
  /** Photos taken as pages (stage 6). */
  fotos: OffenesFoto[];
  /** Boards added after the first, with their template (stage 7). */
  tafeln: OffeneTafel[];
  aufgedeckt: string[];
  pdfs: OffenesPdf[];
  ansicht: Ansicht | null;
  stift: StiftWahl;
  /** "Mit dem Finger schreiben"; null: not chosen (on until a pencil was seen). */
  finger: boolean | null;
  stiftGesehen: boolean;
}

export const LEERER_STAND: Stand = { tinte: {}, eingaben: {}, textfelder: {}, bilder: {}, fotos: [], tafeln: [], aufgedeckt: [], pdfs: [], ansicht: null, stift: STIFT_STANDARD, finger: null, stiftGesehen: false };

const WERKZEUGE: Werkzeug[] = ['stift', 'marker', 'radierer', 'laser', 'text', 'band', 'bild', 'lasso'];
const IM_MENUE: StiftWahl['zuletzt'][] = ['text', 'laser', 'band', 'bild'];
const istObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);

/** A stored state read back leniently: what cannot be read takes its default. */
export function standLesen(raw: unknown): Stand {
  if (!istObj(raw)) return LEERER_STAND;
  const s = istObj(raw.stift) ? raw.stift : {};
  const wahl = (liste: { v: string }[], v: unknown, std: string) => (liste.some((x) => x.v === v) ? String(v) : std);
  // a number in its range; a name from before the sliders becomes its number
  const zahl = (v: unknown, sp: Spanne, alt: Record<string, number> = {}) => {
    const n = typeof v === 'string' && v in alt ? alt[v] : typeof v === 'number' ? v : NaN;
    return Number.isFinite(n) ? Math.min(sp.max, Math.max(sp.min, n)) : sp.std;
  };
  const ja = (v: unknown, std: boolean) => (typeof v === 'boolean' ? v : std);
  const prozent = (v: unknown, std: number) => zahl(v, { min: 0, max: 100, std }, ALTE_GLAETTUNG);
  const pdfs = Array.isArray(raw.pdfs)
    ? raw.pdfs.filter(
        (p): p is OffenesPdf =>
          istObj(p) && typeof p.id === 'string' && typeof p.name === 'string' && Array.isArray(p.groessen) && p.groessen.length > 0 && p.groessen.every((g) => Array.isArray(g) && g.length === 2 && g.every((n) => Number.isFinite(n) && n > 0)),
      )
    : [];
  const fotos = Array.isArray(raw.fotos)
    ? raw.fotos.filter((f): f is OffenesFoto => istObj(f) && typeof f.id === 'string' && !!f.id && typeof f.name === 'string' && [f.b, f.h].every((n) => typeof n === 'number' && Number.isFinite(n) && n > 0))
    : [];
  const tafeln = Array.isArray(raw.tafeln) ? raw.tafeln.filter((t): t is OffeneTafel => istObj(t) && typeof t.id === 'string' && /^[a-z0-9]+$/i.test(t.id)) : [];
  const a = raw.ansicht;
  const ansicht =
    istObj(a) && typeof a.seite === 'string' && Number.isFinite(a.y) && Number.isFinite(a.faktor) && (a.faktor as number) > 0
      ? { seite: a.seite, y: a.y as number, faktor: a.faktor as number, eingepasst: a.eingepasst === true }
      : null;
  return {
    tinte: tinteLesen(raw.tinte),
    eingaben: eingabenLesen(raw.eingaben),
    textfelder: textfelderLesen(raw.textfelder),
    bilder: bilderLesen(raw.bilder),
    fotos: fotos.filter((f, i) => fotos.findIndex((x) => x.id === f.id) === i).map((f) => ({ id: f.id, name: f.name, b: f.b, h: f.h, ...(typeof f.datei === 'string' && f.datei && f.datei !== f.id ? { datei: f.datei } : {}) })),
    tafeln: tafeln.filter((t, i) => tafeln.findIndex((x) => x.id === t.id) === i).map((t) => ({ id: t.id, vorlage: VORLAGEN.some((v) => v.v === t.vorlage) ? (t.vorlage as Vorlage) : 'leer' })),
    aufgedeckt: Array.isArray(raw.aufgedeckt) ? raw.aufgedeckt.filter((x): x is string => typeof x === 'string') : [],
    pdfs,
    ansicht,
    stift: {
      werkzeug: WERKZEUGE.includes(s.werkzeug as Werkzeug) ? (s.werkzeug as Werkzeug) : 'stift',
      stiftFarbe: eigeneFarbe(s.stiftFarbe) ? s.stiftFarbe.toLowerCase() : wahl(STIFT_FARBEN, s.stiftFarbe, STIFT_STANDARD.stiftFarbe),
      stiftBreite: zahl(s.stiftBreite, STIFT_BREITE, ALTE_BREITEN),
      glaettung: prozent(s.glaettung, STIFT_STANDARD.glaettung),
      stabil: prozent(s.stabil, STIFT_STANDARD.stabil),
      markerFarbe: wahl(MARKER_FARBEN, s.markerFarbe, STIFT_STANDARD.markerFarbe),
      markerBreite: zahl(s.markerBreite, MARKER_SPANNE),
      markerGlaettung: prozent(s.markerGlaettung, STIFT_STANDARD.markerGlaettung),
      markerStabil: prozent(s.markerStabil, STIFT_STANDARD.markerStabil),
      formen: typeof s.formen === 'boolean' ? s.formen : STIFT_STANDARD.formen,
      bandFarbe: eigeneFarbe(s.bandFarbe) ? s.bandFarbe.toLowerCase() : wahl(BAND_FARBEN, s.bandFarbe, STIFT_STANDARD.bandFarbe),
      bandBreite: zahl(s.bandBreite, BAND_BREITE, ALTE_BREITEN),
      bandMuster: wahl(BAND_MUSTER, s.bandMuster, STIFT_STANDARD.bandMuster) as BandMuster,
      bandForm: s.bandForm === 'flaeche' ? 'flaeche' : 'streifen',
      bandEinrasten: ja(s.bandEinrasten, STIFT_STANDARD.bandEinrasten),
      textFarbe: eigeneFarbe(s.textFarbe) ? s.textFarbe.toLowerCase() : wahl(STIFT_FARBEN, s.textFarbe, STIFT_STANDARD.textFarbe),
      textGroesse: zahl(s.textGroesse, TEXT_GROESSE),
      textSchrift: wahl(TEXT_SCHRIFTEN, s.textSchrift, STIFT_STANDARD.textSchrift) as TextSchrift,
      textFett: ja(s.textFett, STIFT_STANDARD.textFett),
      textKursiv: ja(s.textKursiv, STIFT_STANDARD.textKursiv),
      textMitte: ja(s.textMitte, STIFT_STANDARD.textMitte),
      textKorrektur: ja(s.textKorrektur, STIFT_STANDARD.textKorrektur),
      textfeldStufe: wahl(STUFEN, s.textfeldStufe, STIFT_STANDARD.textfeldStufe) as Stufe,
      laserArt: s.laserArt === 'spot' ? 'spot' : 'punkt',
      laserFarbe: wahl(LASER_FARBEN, s.laserFarbe, STIFT_STANDARD.laserFarbe),
      laserGroesse: zahl(s.laserGroesse, LASER_GROESSE),
      laserSpur: zahl(s.laserSpur, LASER_SPUR),
      radiererGroesse: zahl(s.radiererGroesse, RADIERER_GROESSE),
      radiererNur: s.radiererNur === 'stift' || s.radiererNur === 'marker' ? s.radiererNur : 'alles',
      radiererBaender: ja(s.radiererBaender, STIFT_STANDARD.radiererBaender),
      zuletzt: IM_MENUE.includes(s.zuletzt as StiftWahl['zuletzt']) ? (s.zuletzt as StiftWahl['zuletzt']) : STIFT_STANDARD.zuletzt,
    },
    finger: typeof raw.finger === 'boolean' ? raw.finger : null,
    stiftGesehen: raw.stiftGesehen === true,
  };
}

export const standSpeichern = (s: Stand) => ({ ...s, tinte: tinteSpeichern(s.tinte) });

/** Where the state of a sheet lies; null: the example sheet. */
export const standSchluessel = (blatt: string | null) => (blatt === null ? 'stand' : `stand:${blatt}`);

export async function ladeStand(blatt: string | null): Promise<Stand | null> {
  const raw = await get<unknown>(standSchluessel(blatt), db);
  return raw == null ? null : standLesen(raw);
}

export const speichereStand = (blatt: string | null, s: Stand) => set(standSchluessel(blatt), standSpeichern(s), db);

/** The states of all sheets on this device, by their keys. */
async function alleStaende(): Promise<Map<string, Stand>> {
  const k = (await keys<string>(db)).filter((x) => typeof x === 'string' && (x === 'stand' || x.startsWith('stand:')));
  const v = await getMany<unknown>(k, db);
  return new Map(k.map((x, i) => [x, standLesen(v[i])]));
}

const aufSeiten = (s: Stand, welche: (seite: string) => boolean) =>
  [s.tinte, s.eingaben, s.textfelder, s.bilder].some((o) => Object.entries(o).some(([seite, x]) => welche(seite) && (Array.isArray(x) ? x.length : Object.keys(x).length) > 0));

/** Whether something lies on the worksheet's own pages (not only on boards, PDFs or photo pages beside them). */
export const blattBeschrieben = (s: Stand) => aufSeiten(s, (seite) => /^(blatt|loesung)-/.test(seite));

/** Whether anything of the teacher's lies here, on the sheet or beside it. */
export const hatInhalt = (s: Stand) => aufSeiten(s, () => true) || s.pdfs.length + s.fotos.length + s.tafeln.length > 0;

/** The lessons with something on their sheets or beside them. */
export async function beschriebeneBlaetter(): Promise<Set<string>> {
  return new Set([...(await alleStaende())].flatMap(([k, s]) => (k !== 'stand' && hatInhalt(s) ? [k.slice(6)] : [])));
}

/** The open worksheet (a lesson's id); null: the example. */
export async function ladeOffenes(): Promise<string | null> {
  const id = await get<unknown>('offen', db);
  return typeof id === 'string' && id ? id : null;
}
export const merkeOffenes = (blatt: string | null) => (blatt === null ? del('offen', db) : set('offen', blatt, db));

/** The sheet as it was written on. */
export const ladeFestes = async (blatt: string) => festLesen(await get<unknown>(`fest:${blatt}`, db));
export const speichereFestes = (blatt: string, b: Blatt) => set(`fest:${blatt}`, b, db);

export const ladePdf = (id: string) => get<ArrayBuffer>(`pdf:${id}`, db);
export const speicherePdf = (id: string, bytes: ArrayBuffer) => set(`pdf:${id}`, bytes, db);
export const loeschePdf = (id: string) => del(`pdf:${id}`, db);

// stored as bytes with their type, not as a Blob: WebKit lost Blobs in IndexedDB across a reload (labor check 21.12.)
export async function ladeBild(datei: string): Promise<Blob | undefined> {
  const v = await get<unknown>(`bild:${datei}`, db);
  if (v instanceof Blob) return v;
  if (v && typeof v === 'object' && (v as { daten?: unknown }).daten instanceof ArrayBuffer) {
    const { typ, daten } = v as { typ?: unknown; daten: ArrayBuffer };
    return new Blob([daten], { type: typeof typ === 'string' ? typ : 'image/jpeg' });
  }
  return undefined;
}
export const speichereBild = async (datei: string, blob: Blob) => set(`bild:${datei}`, { typ: blob.type, daten: await blob.arrayBuffer() }, db);
export const loescheBild = (datei: string) => del(`bild:${datei}`, db);

/** The pictures whose bytes are on this device. */
export async function gespeicherteBilder(): Promise<Set<string>> {
  const alle = await keys(db);
  return new Set(alle.flatMap((k) => (typeof k === 'string' && k.startsWith('bild:') ? [k.slice(5)] : [])));
}

/** Bytes no image and no photo page of any sheet uses any more (deleted, or left when the page went away) are given back. */
export async function bilderAufraeumen(da: Set<string>) {
  const benutzt = new Set([...(await alleStaende()).values()].flatMap((s) => [...benutzteBilder(s)]));
  for (const d of da) if (!benutzt.has(d)) await loescheBild(d).catch(() => {});
}

/** The PDFs whose bytes are on this device. */
export async function gespeichertePdfs(): Promise<Set<string>> {
  const alle = await keys(db);
  return new Set(alle.flatMap((k) => (typeof k === 'string' && k.startsWith('pdf:') ? [k.slice(4)] : [])));
}

/** A stored state without the pages whose ids start with one of these: their ink, text, pictures and a view on them go. */
function ohneSeitenVon(s: Stand, weg: string[]): Stand {
  // each ends in '-': `pdf-x-` takes `pdf-x-0`, `foto-x-` takes `foto-x` (never `foto-xy`)
  const fehlt = (seite: string) => weg.some((w) => (seite + '-').startsWith(w));
  const ohne = <T,>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).filter(([k]) => !fehlt(k)));
  return {
    ...s,
    tinte: ohne(s.tinte),
    eingaben: ohne(s.eingaben),
    textfelder: ohne(s.textfelder),
    bilder: ohne(s.bilder),
    aufgedeckt: s.aufgedeckt.filter((k) => !fehlt(k)),
    ansicht: s.ansicht && fehlt(s.ansicht.seite) ? null : s.ansicht,
  };
}

/**
 * A stored state without the PDFs whose bytes are missing (the device had no room when one was opened): their pages,
 * their ink and a view on them go too, instead of coming back as pages that cannot be shown.
 */
export function ohneFehlendePdfs(s: Stand, da: Set<string>): Stand {
  const weg = s.pdfs.filter((p) => !da.has(p.id)).map((p) => `pdf-${p.id}-`);
  if (!weg.length) return s;
  return { ...ohneSeitenVon(s, weg), pdfs: s.pdfs.filter((p) => da.has(p.id)) };
}

/**
 * The same for pictures (stage 6): an image whose bytes are missing is left out, a photo page without its photo goes
 * with everything on it.
 */
export function ohneFehlendeBilder(s: Stand, da: Set<string>): Stand {
  const fotoWeg = s.fotos.filter((f) => !da.has(fotoDatei(f)));
  const bildWeg = Object.values(s.bilder).some((l) => l.some((b) => !da.has(b.datei)));
  if (!fotoWeg.length && !bildWeg) return s;
  const r = fotoWeg.length ? ohneSeitenVon(s, fotoWeg.map((f) => `foto-${f.id}-`)) : s;
  const bilder = Object.fromEntries(
    Object.entries(r.bilder)
      .map(([k, l]) => [k, l.filter((b) => da.has(b.datei))] as const)
      .filter(([, l]) => l.length),
  );
  return { ...r, bilder, fotos: s.fotos.filter((f) => da.has(fotoDatei(f))) };
}

/** The keys of picture bytes a state uses: its images' and its photo pages'. */
export const benutzteBilder = (s: Stand) => new Set([...bildDateien(s.bilder), ...s.fotos.map(fotoDatei)]);

/**
 * Answers to the items the teacher confirmed on 21.12.2026 (plan 1 to 23) leave the checklist; they are kept once under
 * their own key, so a note not yet sent is not lost when the new list is saved over them.
 */
const ALTE_ANTWORTEN = 'antworten-bis-23';

export async function ladeAntworten(): Promise<Antworten> {
  const roh = await get<unknown>('antworten', db);
  if (roh && typeof roh === 'object' && Object.keys(roh).some((k) => +k < 24) && !(await get(ALTE_ANTWORTEN, db))) await set(ALTE_ANTWORTEN, roh, db);
  return antwortenLesen(roh);
}
export const speichereAntworten = (a: Antworten) => set('antworten', a, db);

/**
 * Where the view stands is also kept in localStorage: written at once, so a reload right after scrolling or zooming
 * still comes back there (an IndexedDB write started while the page goes away may be dropped).
 */
const ansichtSchluessel = (blatt: string | null) => 'unterricht-labor:ansicht' + (blatt === null ? '' : `:${blatt}`);

export function ansichtMerken(blatt: string | null, a: Ansicht | null) {
  try {
    if (a) localStorage.setItem(ansichtSchluessel(blatt), JSON.stringify(a));
    else localStorage.removeItem(ansichtSchluessel(blatt));
  } catch {
    // private mode or full: IndexedDB still has it
  }
}

export function ansichtLesen(blatt: string | null): Ansicht | null {
  try {
    const raw = localStorage.getItem(ansichtSchluessel(blatt));
    return raw ? standLesen({ ansicht: JSON.parse(raw) }).ansicht : null;
  } catch {
    return null;
  }
}

/**
 * "Neu beginnen" on the open sheet: its ink, view, PDFs, pictures and settings go; the other sheets, the checklist (and
 * the answers kept from before) stay. PDFs and pictures lie under ids of their own, so only what no other sheet uses goes.
 */
export async function neuBeginnen(blatt: string | null) {
  const andere = await alleStaende();
  andere.delete(standSchluessel(blatt));
  const bleibt = new Set([...andere.values()].flatMap((s) => [...s.pdfs.map((p) => `pdf:${p.id}`), ...[...benutzteBilder(s)].map((d) => `bild:${d}`)]));
  const weg = (await keys<string>(db)).filter((k) => typeof k === 'string' && /^(pdf|bild):/.test(k) && !bleibt.has(k));
  await delMany([standSchluessel(blatt), ...(blatt === null ? [] : [`fest:${blatt}`]), ...weg], db);
  ansichtMerken(blatt, null);
}

/** What the browser says about keeping the data (for the report); asks once to keep it for good. */
export async function speicherLage(): Promise<{ dauerhaft: boolean | null; belegt: number | null; gesamt: number | null } | null> {
  const st = typeof navigator !== 'undefined' ? navigator.storage : undefined;
  if (!st) return null;
  const dauerhaft = st.persisted ? await st.persisted().catch(() => null) : null;
  const e = st.estimate ? await st.estimate().catch(() => null) : null;
  return { dauerhaft, belegt: e?.usage ?? null, gesamt: e?.quota ?? null };
}

/** Asks the browser not to clear this data when space runs low (granted without a question in Safari and Chrome, or not). */
export function bitteDauerhaft() {
  try {
    void navigator.storage?.persist?.().catch(() => {});
  } catch {
    // not offered
  }
}
