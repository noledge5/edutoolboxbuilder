// Labor Unterricht: what the device tells about the pencil and the drawing speed, collected while the teacher writes,
// for the report (no server: it stays on the device until he copies the report).

/** The value below which a share p (0 … 1) of the values lie (nearest rank). */
/** The picture tools counted for the report (stage 8). */
export type Bildtool = 'zuschnitt' | 'spiegeln' | 'deckkraft' | 'rahmen' | 'ebene' | 'ersetzt';

export function perzentil(werte: number[], p: number): number | null {
  if (!werte.length) return null;
  const s = [...werte].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.ceil(p * s.length) - 1))];
}

/** What typing showed (stage 2). */
export interface Tippdaten {
  /** The tallest on-screen keyboard seen (CSS px), null when none came. */
  tastatur: number | null;
  /** Keys typed into a field while no on-screen keyboard was up: a hardware keyboard (or the Mac). */
  hardware: number;
  /** Text that came into a field right after the pencil touched it: Scribble. */
  scribble: number;
}

/** What the bar of stage 3 showed: shapes held straight, tapes laid and tapped. */
export interface Leistendaten {
  formen: { linie: number; ellipse: number; rechteck: number; vieleck: number; pfeil: number };
  baender: number;
  /** Tapes tapped open or shut. */
  bandAuf: number;
  /** Times all tapes were opened or shut at once. */
  alleBaender: number;
  /** Times a page was cleared with the eraser's "Seite leeren". */
  geleert: number;
  /** Text boxes put on a page (stage 5). */
  textfelder: number;
  /** Pictures put on a page (stage 6: from the files, the camera, the clipboard, dropped). */
  bilder: number;
  /** Times a menu of the bar was opened (the menu tools, the pens' choices). */
  menue: number;
  /** The lasso (stage 7): loops that took something, moves and scales, pastes. */
  lasso: { auswahlen: number; bewegt: number; eingefuegt: number };
  /** The picture tools (stage 8). */
  bildtools: Record<Bildtool, number>;
}

export interface Stiftdaten {
  stiftGesehen: boolean;
  druck: { min: number; max: number } | null;
  neigung: boolean;
  /** altitudeAngle in degrees (90 = upright), if the browser gives it. */
  hoehenwinkel: { min: number; max: number } | null;
  /** Coalesced points per pointermove of the pencil, on average. */
  gebuendelt: number | null;
  vorhersage: boolean;
  /** Time between frames while drawing (ms). */
  bildzeit: { p50: number; p95: number } | null;
  /** Contact size of fingers (PointerEvent width/height, the larger, CSS px), to set the palm limit on real devices. */
  kontakt: { p50: number; max: number } | null;
  /** Touches turned away as a palm because of their size, and how large they were. */
  verworfen: { anzahl: number; p50: number; min: number } | null;
  /** How often two fingers began to zoom. */
  zweiFinger: number;
}

const MAX_BILDER = 3000;

export class Messung {
  stiftGesehen = false;
  private druckMin = Infinity;
  private druckMax = -Infinity;
  private neigung = false;
  private hoeheMin = Infinity;
  private hoeheMax = -Infinity;
  private bewegungen = 0;
  private punkte = 0;
  private bilder: number[] = [];
  private kontakte: number[] = [];
  private weg: number[] = [];
  private zoomt = 0;
  private tastaturMax = 0;
  private hw = 0;
  private scr = 0;
  private geformt = { linie: 0, ellipse: 0, rechteck: 0, vieleck: 0, pfeil: 0 };
  private lasso = { auswahlen: 0, bewegt: 0, eingefuegt: 0 };
  private bildtools: Record<Bildtool, number> = { zuschnitt: 0, spiegeln: 0, deckkraft: 0, rahmen: 0, ebene: 0, ersetzt: 0 };
  private baender = 0;
  private aufZu = 0;
  private alle = 0;
  private leer = 0;
  private neueFelder = 0;
  private neueBilder = 0;
  private menues = 0;
  readonly vorhersage: boolean;

  constructor(vorhersage = typeof PointerEvent !== 'undefined' && 'getPredictedEvents' in PointerEvent.prototype) {
    this.vorhersage = vorhersage;
  }

  /** A point of a pencil. */
  stift(p: { pressure: number; tiltX?: number; tiltY?: number; altitudeAngle?: number }) {
    this.stiftGesehen = true;
    if (p.pressure > 0) {
      this.druckMin = Math.min(this.druckMin, p.pressure);
      this.druckMax = Math.max(this.druckMax, p.pressure);
    }
    if (p.tiltX || p.tiltY) this.neigung = true;
    if (typeof p.altitudeAngle === 'number' && p.altitudeAngle > 0 && p.altitudeAngle < Math.PI / 2 - 1e-6) {
      this.neigung = true;
      const grad = (p.altitudeAngle * 180) / Math.PI;
      this.hoeheMin = Math.min(this.hoeheMin, grad);
      this.hoeheMax = Math.max(this.hoeheMax, grad);
    }
  }

  /** A pointermove of the pencil and how many points it brought. */
  bewegung(anzahl: number) {
    this.bewegungen++;
    this.punkte += anzahl;
  }

  /** A finger or a hand touched down with this contact size (0: the browser does not tell). */
  beruehrung(groesse: number) {
    if (!(groesse > 0)) return;
    this.kontakte.push(groesse);
    if (this.kontakte.length > MAX_BILDER) this.kontakte.shift();
  }

  /** A touch turned away as a palm because of its size. */
  verworfen(groesse: number) {
    if (groesse > 0) this.weg.push(groesse);
    if (this.weg.length > MAX_BILDER) this.weg.shift();
  }

  /** Two fingers began to zoom. */
  zweiFinger() {
    this.zoomt++;
  }

  /** The on-screen keyboard is this tall now. */
  tastatur(hoehe: number) {
    if (hoehe > this.tastaturMax) this.tastaturMax = Math.round(hoehe);
  }

  /** A key typed into a field without an on-screen keyboard. */
  hardware() {
    this.hw++;
  }

  /** Text written into a field with the pencil. */
  scribble() {
    this.scr++;
  }

  /** A stroke held into a clean shape. */
  form(art: 'linie' | 'ellipse' | 'rechteck' | 'vieleck' | 'pfeil') {
    this.geformt[art]++;
  }

  /** A picture tool was used (stage 8). */
  bildtool(art: Bildtool) {
    this.bildtools[art]++;
  }

  /** A loop of the lasso took something. */
  lassoAuswahl() {
    this.lasso.auswahlen++;
  }

  /** What the lasso took was moved or scaled. */
  lassoBewegt() {
    this.lasso.bewegt++;
  }

  /** What the lasso copied was pasted. */
  lassoEingefuegt() {
    this.lasso.eingefuegt++;
  }

  /** A text box put on a page. */
  textfeld() {
    this.neueFelder++;
  }

  /** A picture put on a page. */
  bildEingefuegt() {
    this.neueBilder++;
  }

  /** A tape laid. */
  band() {
    this.baender++;
  }

  /** A tape tapped open or shut. */
  bandAuf() {
    this.aufZu++;
  }

  /** All tapes opened or shut at once. */
  alleBaender() {
    this.alle++;
  }

  /** A page cleared at once. */
  geleert() {
    this.leer++;
  }

  /** A menu of the bar opened. */
  menue() {
    this.menues++;
  }

  leistendaten(): Leistendaten {
    return { formen: { ...this.geformt }, baender: this.baender, bandAuf: this.aufZu, alleBaender: this.alle, geleert: this.leer, textfelder: this.neueFelder, bilder: this.neueBilder, menue: this.menues, lasso: { ...this.lasso }, bildtools: { ...this.bildtools } };
  }

  tippdaten(): Tippdaten {
    return { tastatur: this.tastaturMax || null, hardware: this.hw, scribble: this.scr };
  }

  /** The time since the last frame while drawing. */
  bild(ms: number) {
    if (!(ms > 0) || ms > 1000) return;
    this.bilder.push(ms);
    if (this.bilder.length > MAX_BILDER) this.bilder.splice(0, this.bilder.length - MAX_BILDER);
  }

  daten(): Stiftdaten {
    const p50 = perzentil(this.bilder, 0.5);
    const p95 = perzentil(this.bilder, 0.95);
    return {
      stiftGesehen: this.stiftGesehen,
      druck: this.druckMax >= this.druckMin ? { min: this.druckMin, max: this.druckMax } : null,
      neigung: this.neigung,
      hoehenwinkel: this.hoeheMax >= this.hoeheMin ? { min: this.hoeheMin, max: this.hoeheMax } : null,
      gebuendelt: this.bewegungen ? this.punkte / this.bewegungen : null,
      vorhersage: this.vorhersage,
      bildzeit: p50 !== null && p95 !== null ? { p50, p95 } : null,
      kontakt: this.kontakte.length ? { p50: perzentil(this.kontakte, 0.5)!, max: Math.max(...this.kontakte) } : null,
      verworfen: this.weg.length ? { anzahl: this.weg.length, p50: perzentil(this.weg, 0.5)!, min: Math.min(...this.weg) } : null,
      zweiFinger: this.zoomt,
    };
  }
}

/** Body text is 15 CSS pixels at zoom 1. */
export const FLIESSTEXT = 15;
/** Goal: body text at least 1/38 of the screen height (28 px on a 1080 px beamer). */
export const ZIEL_ANTEIL = 38;

export function fliesstext(zoom: number, bildschirmHoehe: number) {
  const px = FLIESSTEXT * zoom;
  const anteil = bildschirmHoehe / px;
  // judged as shown (whole numbers), so the line never says "1/38" and warns at once
  return { px, anteil, ok: Math.round(anteil) <= ZIEL_ANTEIL };
}

export const fliesstextText = (f: { px: number; anteil: number }) =>
  `Fließtext jetzt: ${Math.round(f.px)} px = 1/${Math.round(f.anteil)} der Bildschirmhöhe (Ziel: mindestens 1/${ZIEL_ANTEIL})`;
