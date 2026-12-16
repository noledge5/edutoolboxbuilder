// Labor Unterricht: what the device tells about the pencil and the drawing speed, collected while the teacher writes,
// for the report (no server: it stays on the device until he copies the report).

/** The value below which a share p (0 … 1) of the values lie (nearest rank). */
export function perzentil(werte: number[], p: number): number | null {
  if (!werte.length) return null;
  const s = [...werte].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.ceil(p * s.length) - 1))];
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
