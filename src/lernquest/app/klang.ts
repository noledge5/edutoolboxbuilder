// The instruments behind every sound of the app (24.12.2026): no sound files, all made in the browser. Before, each sound
// was a bare sine wave straight to the speaker. Now there are materials (wood, glass, metal, a body, air, a voice, water),
// one small room around them all, and one limiter at the end, so several at once stay soft. The sounds themselves are
// written down in ton.ts, the battle music in musik.ts; both go out here, over one AudioContext (phones allow few).

/** wood: a marimba bar · glas: a celesta · metall: an anvil · koerper: a thump · luft: wind, cloth, leaves, steps ·
 *  flaeche: a soft chord underneath · stimme: a murmured syllable · tropfen: a drop, a chirp, a pop */
export type Material = 'holz' | 'glas' | 'metall' | 'koerper' | 'luft' | 'flaeche' | 'stimme' | 'tropfen';

export interface Stimme {
  k: Material;
  /** Pitch in Hz; for air the middle of the band. */
  f: number;
  /** Start and length in seconds. */
  t: number;
  d: number;
  /** Loudness at its peak, 0 … 1. */
  v: number;
  /** Where the pitch glides to. */
  bis?: number;
  /** Air only: how narrow the band is (a low number is a wide rush, a high one whistles). */
  eng?: number;
}

export interface Pult {
  c: BaseAudioContext;
  /** The way in, without and with the room. */
  ein: GainNode;
  raum: GainNode;
  rauschen: AudioBuffer;
}

/** Noise that repeats itself every time: the same step sounds the same in a measurement. */
function rauschband(c: BaseAudioContext, s: number): AudioBuffer {
  const b = c.createBuffer(1, Math.round(c.sampleRate * s), c.sampleRate);
  const d = b.getChannelData(0);
  let x = 22222;
  for (let i = 0; i < d.length; i++) {
    x = (x * 16807) % 2147483647;
    d[i] = (x / 1073741824 - 1) * 0.9;
  }
  return b;
}

/** A small wooden room: noise that dies away within half a second and loses its brightness on the way. */
function raumklang(c: BaseAudioContext): AudioBuffer {
  const n = Math.round(c.sampleRate * 0.55);
  const b = c.createBuffer(2, n, c.sampleRate);
  for (let k = 0; k < 2; k++) {
    const d = b.getChannelData(k);
    let x = 4711 + k * 977;
    let glatt = 0;
    for (let i = 0; i < n; i++) {
      x = (x * 16807) % 2147483647;
      const weg = 1 - i / n;
      glatt += (x / 1073741824 - 1 - glatt) * (0.12 + 0.4 * weg);
      d[i] = glatt * weg ** 3;
    }
  }
  return b;
}

/** The desk: everything in, a little room, a limiter, out. Takes any context, so a script can render and measure it. */
export function pult(c: BaseAudioContext): Pult {
  const ein = c.createGain();
  const raum = c.createGain();
  const hall = c.createConvolver();
  hall.buffer = raumklang(c);
  const warm = c.createBiquadFilter();
  warm.type = 'lowpass';
  warm.frequency.value = 9000;
  const grenze = c.createDynamicsCompressor();
  grenze.threshold.value = -14;
  grenze.knee.value = 10;
  grenze.ratio.value = 8;
  grenze.attack.value = 0.003;
  grenze.release.value = 0.16;
  ein.connect(warm);
  raum.connect(hall).connect(warm);
  const aus = c.createGain();
  aus.gain.value = 0.72;
  warm.connect(grenze).connect(aus).connect(c.destination);
  return { c, ein, raum, rauschen: rauschband(c, 1) };
}

let tisch: Pult | null = null;
/** The app's one desk; null where the browser has no sound. Browsers start it asleep, any tap wakes it. */
export function meinPult(): Pult | null {
  try {
    tisch ??= pult(new AudioContext());
    aufwecken();
  } catch {
    return null;
  }
  return tisch;
}
export function aufwecken() {
  const c = tisch?.c as AudioContext | undefined;
  if (c?.state === 'suspended') void c.resume();
}

/** How much of each material goes into the room. */
const HALL: Record<Material, number> = { holz: 0.35, glas: 0.6, metall: 0.5, koerper: 0.12, luft: 0.2, flaeche: 0.7, stimme: 0.25, tropfen: 0.4 };

/** Partials of a struck thing: [times the pitch, loudness, part of the length]. */
const TEILTOENE: Partial<Record<Material, [number, number, number][]>> = {
  holz: [[1, 1, 1], [3.93, 0.22, 0.22], [9.1, 0.06, 0.08]],
  glas: [[1, 1, 1], [2, 0.16, 0.7], [3.01, 0.1, 0.4], [5.4, 0.05, 0.14]],
  metall: [[1, 0.6, 1], [1.51, 0.34, 0.8], [2.09, 0.42, 0.6], [2.77, 0.2, 0.45], [4.12, 0.16, 0.25]],
};

function huelle(p: Pult, k: Material, t: number, d: number, v: number, an: number): GainNode {
  const g = p.c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(v, t + an);
  g.gain.exponentialRampToValueAtTime(0.0004, t + d);
  g.connect(p.ein);
  const weg = p.c.createGain();
  weg.gain.value = HALL[k];
  g.connect(weg).connect(p.raum);
  return g;
}

function schwingen(p: Pult, form: OscillatorType, f: number, t: number, d: number, ziel: AudioNode, bis?: number, verstimmt = 0) {
  const o = p.c.createOscillator();
  o.type = form;
  o.frequency.setValueAtTime(f, t);
  if (bis) o.frequency.exponentialRampToValueAtTime(bis, t + d);
  o.detune.value = verstimmt;
  o.connect(ziel);
  o.start(t);
  o.stop(t + d + 0.03);
}

function wehen(p: Pult, s: Stimme, t: number, d: number, ziel: AudioNode) {
  const q = p.c.createBufferSource();
  q.buffer = p.rauschen;
  q.loop = true;
  const f = p.c.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = s.eng ?? 0.9;
  f.frequency.setValueAtTime(s.f, t);
  if (s.bis) f.frequency.exponentialRampToValueAtTime(s.bis, t + d);
  q.connect(f).connect(ziel);
  // from another place of the noise each time, so two steps never sound the same
  q.start(t, (t * 7.3) % 0.9);
  q.stop(t + d + 0.03);
}

/** Plays one voice; `ab` is the time on the context's clock at which its score begins. */
export function spiele(p: Pult, s: Stimme, ab: number) {
  const t = ab + s.t;
  const teile = TEILTOENE[s.k];
  if (teile) {
    for (const [mal, laut, lang] of teile) schwingen(p, 'sine', s.f * mal, t, s.d * lang, huelle(p, s.k, t, s.d * lang, s.v * laut, 0.003), s.bis && s.bis * mal);
    // the mallet itself
    if (s.k !== 'glas') wehen(p, { ...s, f: s.k === 'metall' ? 5200 : Math.min(4200, s.f * 3.2), bis: undefined, eng: 1.4 }, t, 0.022, huelle(p, 'luft', t, 0.022, s.v * (s.k === 'metall' ? 0.9 : 0.5), 0.001));
    return;
  }
  switch (s.k) {
    case 'koerper':
      schwingen(p, 'sine', s.f, t, s.d, huelle(p, s.k, t, s.d, s.v, 0.004), s.bis ?? s.f * 0.5);
      // a phone's speaker has no bass: it hears the thump by its overtone
      schwingen(p, 'sine', s.f * 2.4, t, s.d * 0.5, huelle(p, s.k, t, s.d * 0.5, s.v * 0.4, 0.003), (s.bis ?? s.f * 0.5) * 2.4);
      return;
    case 'tropfen':
      schwingen(p, 'sine', s.f, t, s.d, huelle(p, s.k, t, s.d, s.v, 0.006), s.bis ?? s.f * 2);
      return;
    case 'luft':
      wehen(p, s, t, s.d, huelle(p, s.k, t, s.d, s.v * 2.4, Math.min(0.12, s.d * 0.35)));
      return;
    case 'flaeche': {
      const g = huelle(p, s.k, t, s.d, s.v, Math.min(0.09, s.d * 0.3));
      const f = p.c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = Math.min(2600, s.f * 3);
      f.connect(g);
      for (const c of [-5, 5]) schwingen(p, 'triangle', s.f, t, s.d, f, s.bis, c);
      return;
    }
    case 'stimme': {
      const g = huelle(p, s.k, t, s.d, s.v * 2, 0.018);
      const f = p.c.createBiquadFilter();
      f.type = 'bandpass';
      f.Q.value = 1.6;
      f.frequency.setValueAtTime(s.f * 2.2, t);
      f.frequency.linearRampToValueAtTime(s.f * 3.4, t + s.d * 0.45);
      f.connect(g);
      schwingen(p, 'triangle', s.f, t, s.d, f, s.bis);
      return;
    }
  }
}
