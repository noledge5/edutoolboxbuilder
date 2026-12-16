// Labor Unterricht: who may do what on the page. The pencil (or the mouse) writes; one finger scrolls, two zoom; a hand
// resting on the glass must never scroll, zoom or write. Pure, with the time passed in, so the rules are tested.
//
// Rules:
// - While a pencil is down, every new touch is the hand: ignored until it lifts.
// - A touch that starts shortly after the pencil lifted is the hand coming down again between words: ignored.
// - A very large contact is a palm: ignored.
// - A hand that touched down just before the pencil (it often does) may have scrolled a little: the pencil cancels that
//   gesture and the view goes back to where it was when the gesture began.
// - "Mit dem Finger schreiben": one finger writes, two fingers scroll and zoom; a second finger soon after the first
//   takes back the first finger's line, a later one ends that line where it is.

export type ZeigerTyp = 'pen' | 'mouse' | 'touch';
export type Rolle = 'stift' | 'finger' | 'geste' | 'aus';

/** Touches beginning this long after the pencil lifted are the hand (ms). */
export const HANDBALLEN_MS = 450;
/** A gesture younger than this when the pencil comes down was the hand: it is taken back (ms). */
export const ZURUECK_MS = 700;
/**
 * A contact wider than this (CSS pixels) is a palm, not a finger. WebKit on the iPad gives a fingertip as about 40 px
 * and a thumb or a flat finger well above 50; a palm is far larger. The report shows the sizes measured on the device.
 */
export const HANDBALLEN_GROESSE = 80;
/** A second finger this soon after the first turns a finger line into a gesture (ms). */
export const ZWEITER_FINGER_MS = 260;

export interface Runter {
  id: number;
  typ: ZeigerTyp;
  zeit: number;
  /** Contact size (PointerEvent width/height, the larger), 0 when unknown. */
  groesse?: number;
}

export interface Urteil {
  rolle: Rolle;
  /** The pencil came down during a gesture the hand began: put the view back to the gesture's start. */
  gesteZurueck?: boolean;
  /** Touches that were in a gesture and now count as the hand. */
  beenden?: number[];
  /** A finger line to take back (the finger was the first of two). */
  fingerZurueck?: number;
  /** A finger line to keep as far as it got: the second finger came late, the first one now scrolls and zooms. */
  fingerEnde?: number;
}

export class Schiedsrichter {
  /** "Mit dem Finger schreiben". */
  finger = false;
  private rollen = new Map<number, { rolle: Rolle; seit: number }>();
  private stiftHoch = -Infinity;
  private gesteSeit = -Infinity;

  rolle(id: number): Rolle | undefined {
    return this.rollen.get(id)?.rolle;
  }

  private mit(rolle: Rolle) {
    return [...this.rollen].filter(([, r]) => r.rolle === rolle).map(([id]) => id);
  }

  get stiftUnten() {
    return this.mit('stift').length > 0;
  }

  /** Pointers in the scroll and zoom gesture, in the order they came. */
  get geste() {
    return this.mit('geste');
  }

  runter(z: Runter): Urteil {
    if (z.typ !== 'touch') {
      // a second pen at once does not exist; a mouse beside a pencil is ignored as well
      if (this.stiftUnten) return this.setze(z, 'aus');
      const geste = this.geste;
      const finger = this.mit('finger');
      const urteil: Urteil = { rolle: 'stift' };
      if (geste.length) {
        urteil.beenden = geste;
        urteil.gesteZurueck = z.zeit - this.gesteSeit < ZURUECK_MS;
      }
      if (finger.length) urteil.fingerZurueck = finger[0];
      for (const id of [...geste, ...finger]) this.rollen.set(id, { rolle: 'aus', seit: z.zeit });
      this.setze(z, 'stift');
      return urteil;
    }
    if (this.stiftUnten || z.zeit - this.stiftHoch < HANDBALLEN_MS || (z.groesse ?? 0) > HANDBALLEN_GROESSE) return this.setze(z, 'aus');
    const geste = this.geste;
    const finger = this.mit('finger');
    if (finger.length) {
      // a second finger: scroll and zoom with both; a young line of the first finger was meant as the start of a gesture
      const f = this.rollen.get(finger[0])!;
      this.rollen.set(finger[0], { rolle: 'geste', seit: f.seit });
      this.gesteSeit = z.zeit;
      this.setze(z, 'geste');
      return z.zeit - f.seit < ZWEITER_FINGER_MS ? { rolle: 'geste', fingerZurueck: finger[0] } : { rolle: 'geste', fingerEnde: finger[0] };
    }
    if (geste.length >= 2) return this.setze(z, 'aus');
    if (this.finger && geste.length === 0) return this.setze(z, 'finger');
    if (!geste.length) this.gesteSeit = z.zeit;
    return this.setze(z, 'geste');
  }

  hoch(id: number, zeit: number) {
    const r = this.rollen.get(id);
    this.rollen.delete(id);
    if (r?.rolle === 'stift') this.stiftHoch = zeit;
  }

  /** Everything forgotten (the page lost focus, a dialog opened). */
  vergessen() {
    this.rollen.clear();
  }

  private setze(z: Runter, rolle: Rolle): Urteil {
    this.rollen.set(z.id, { rolle, seit: z.zeit });
    return { rolle };
  }
}
