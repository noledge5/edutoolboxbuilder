// Battle music for the boss fight on the projector (teacher 17.11.2026), made in the browser like the sounds (klang.ts),
// no sound files: an eight-bar loop in A minor at 132 bpm (Am – F – G – E, then Am – C – F – E) with kick, snare, hi-hat,
// a pulsing bass and a lead over soft chords. It follows the fight (24.12.2026): while the class joins only bass, hi-hat
// and chords; everything once it begins; in the end, with the boss nearly beaten, a run on top (`setzeSpannung`).
// Only on the projector (one music for the class); a button there turns it off, remembered per device.
// Browsers start audio only after a tap or key: `wecken` is called on every input of the projector page.
import { aufwecken, meinPult, type Pult } from './klang';

const K_MUSIK = 'lernquest:bossmusik';
export const BPM = 132;
/** Sixteenth notes per bar and bars per loop. */
export const SCHRITTE = 16;
export const TAKTE = 8;

export type Spur = 'bass' | 'lead' | 'kick' | 'snare' | 'hihat' | 'akkord' | 'lauf';
/** How far the fight is: waiting, fighting, the last third. */
export type Spannung = 0 | 1 | 2;
const SPUREN: Record<Spannung, Spur[]> = {
  0: ['bass', 'hihat', 'akkord'],
  1: ['bass', 'hihat', 'akkord', 'kick', 'snare', 'lead'],
  2: ['bass', 'hihat', 'akkord', 'kick', 'snare', 'lead', 'lauf'],
};
export const klingt = (spur: Spur, spannung: Spannung) => SPUREN[spannung].includes(spur);
export interface Ereignis {
  spur: Spur;
  /** Sixteenth in the loop (0 … SCHRITTE·TAKTE − 1). */
  schritt: number;
  /** Frequency in Hz (drums: 0). */
  freq: number;
  /** Length in sixteenths. */
  laenge: number;
}

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
// Root of each bar (MIDI, octave 2), its chord, and the lead above.
const GRUND = [45, 41, 43, 40, 45, 48, 41, 40];
const AKKORD = [
  [57, 60, 64],
  [57, 60, 65],
  [59, 62, 67],
  [56, 59, 64],
  [57, 60, 64],
  [55, 60, 64],
  [57, 60, 65],
  [56, 59, 64],
];
const LEAD: [number, number, number][][] = [
  // [sixteenth, MIDI, length]
  [[0, 69, 3], [3, 72, 3], [6, 76, 2], [8, 74, 4], [12, 72, 4]],
  [[0, 69, 3], [3, 72, 3], [6, 77, 2], [8, 76, 4], [12, 72, 4]],
  [[0, 71, 3], [3, 74, 3], [6, 79, 2], [8, 77, 4], [12, 74, 4]],
  [[0, 76, 4], [4, 75, 2], [6, 76, 2], [8, 80, 4], [12, 83, 4]],
  // the answer: longer notes, and it climbs
  [[0, 81, 6], [6, 79, 2], [8, 76, 6], [14, 74, 2]],
  [[0, 76, 6], [6, 74, 2], [8, 72, 8]],
  [[0, 69, 2], [2, 72, 2], [4, 77, 4], [8, 81, 6], [14, 79, 2]],
  [[0, 80, 4], [4, 76, 4], [8, 71, 2], [10, 74, 2], [12, 76, 4]],
];

/** All events of the loop. Pure, for the test. */
export function schleife(): Ereignis[] {
  const out: Ereignis[] = [];
  for (let t = 0; t < TAKTE; t++) {
    const b = t * SCHRITTE;
    for (let i = 0; i < SCHRITTE; i += 2) out.push({ spur: 'bass', schritt: b + i, freq: hz(GRUND[t] + (i % 8 === 6 ? 12 : 0)), laenge: 2 });
    for (const i of [0, 6, 8, 10]) out.push({ spur: 'kick', schritt: b + i, freq: 0, laenge: 1 });
    for (const i of [4, 12]) out.push({ spur: 'snare', schritt: b + i, freq: 0, laenge: 1 });
    for (let i = 0; i < SCHRITTE; i += 2) out.push({ spur: 'hihat', schritt: b + i, freq: 0, laenge: 1 });
    // The last bar of each half ends with a small fill.
    if (t % 4 === 3) for (const i of [14, 15]) out.push({ spur: 'snare', schritt: b + i, freq: 0, laenge: 1 });
    for (const m of AKKORD[t]) out.push({ spur: 'akkord', schritt: b, freq: hz(m), laenge: SCHRITTE });
    for (let i = 0; i < SCHRITTE; i++) out.push({ spur: 'lauf', schritt: b + i, freq: hz(AKKORD[t][[0, 1, 2, 1][i % 4]] + (i % 8 > 3 ? 24 : 12)), laenge: 1 });
    for (const [i, m, l] of LEAD[t]) out.push({ spur: 'lead', schritt: b + i, freq: hz(m), laenge: l });
  }
  return out;
}

export function musikAn(): boolean {
  try {
    return localStorage.getItem(K_MUSIK) !== 'aus';
  } catch {
    return true;
  }
}
export function setzeMusik(an: boolean) {
  try {
    localStorage.setItem(K_MUSIK, an ? 'an' : 'aus');
  } catch {
    // private mode: only for this page
  }
}

let tisch: Pult | null = null;
let haupt: GainNode | null = null;
let raum: GainNode | null = null;
let spannung: Spannung = 1;
export const setzeSpannung = (n: Spannung) => void (spannung = n);
let timer: number | undefined;
let start = 0;
let naechster = 0;
const EREIGNISSE = schleife();
const SCHRITT_S = 60 / BPM / 4;

const LAUT = 0.3;
function kontext(): BaseAudioContext | null {
  tisch = meinPult();
  if (!tisch) return null;
  if (!haupt) {
    haupt = tisch.c.createGain();
    haupt.gain.value = LAUT;
    haupt.connect(tisch.ein);
    raum = tisch.c.createGain();
    raum.gain.value = 0.5;
    raum.connect(tisch.raum);
  }
  return tisch.c;
}

/** Resumes the audio after a tap or key (browsers start it suspended). */
export const wecken = aufwecken;

const STIMME: Record<'bass' | 'lead' | 'akkord' | 'lauf', { form: OscillatorType; vol: number; tief: number; an: number }> = {
  bass: { form: 'sawtooth', vol: 0.17, tief: 480, an: 0.008 },
  lead: { form: 'square', vol: 0.04, tief: 2400, an: 0.012 },
  akkord: { form: 'triangle', vol: 0.035, tief: 1400, an: 0.12 },
  lauf: { form: 'triangle', vol: 0.05, tief: 3200, an: 0.004 },
};

function spielen(c: BaseAudioContext, e: Ereignis, t: number) {
  const g = c.createGain();
  g.connect(haupt!);
  const dauer = e.laenge * SCHRITT_S;
  if (e.spur === 'kick') {
    const o = c.createOscillator();
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(0.9, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.connect(g);
    o.start(t);
    o.stop(t + 0.2);
    return;
  }
  if (e.spur === 'snare' || e.spur === 'hihat') {
    const n = c.createBufferSource();
    n.buffer = tisch!.rauschen;
    const f = c.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = e.spur === 'snare' ? 1200 : 7000;
    const lang = e.spur === 'snare' ? 0.14 : 0.04;
    g.gain.setValueAtTime(e.spur === 'snare' ? 0.35 : 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + lang);
    n.connect(f).connect(g);
    n.start(t);
    n.stop(t + lang + 0.02);
    return;
  }
  // bass: a saw behind a filter that opens with each note; lead: a square made round; chords: soft, from the room
  const { form, vol, tief, an } = STIMME[e.spur];
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + an);
  g.gain.setValueAtTime(vol, t + dauer * 0.7);
  g.gain.exponentialRampToValueAtTime(0.0008, t + dauer * 0.96);
  if (e.spur !== 'bass') g.connect(raum!);
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(tief * (e.spur === 'bass' ? 2.2 : 1), t);
  if (e.spur === 'bass') f.frequency.exponentialRampToValueAtTime(tief, t + dauer * 0.6);
  f.connect(g);
  for (const verstimmt of e.spur === 'bass' || e.spur === 'lauf' ? [0] : [-6, 6]) {
    const o = c.createOscillator();
    o.type = form;
    o.frequency.value = e.freq;
    o.detune.value = verstimmt;
    o.connect(f);
    o.start(t);
    o.stop(t + dauer);
  }
}

/** Plans the sixteenths of the next 0.3 s (called every 0.1 s, so timer delays do not stutter). */
function planen() {
  const c = tisch?.c;
  if (!c) return;
  const ende = c.currentTime + 0.3;
  const n = SCHRITTE * TAKTE;
  while (start + naechster * SCHRITT_S < ende) {
    const t = start + naechster * SCHRITT_S;
    const schritt = naechster % n;
    for (const e of EREIGNISSE) if (e.schritt === schritt && t >= c.currentTime && klingt(e.spur, spannung)) spielen(c, e, t);
    naechster++;
  }
}

export const laeuft = () => timer !== undefined;

export function musikStarten() {
  if (timer !== undefined) return;
  const c = kontext();
  if (!c || !haupt) return;
  wecken();
  haupt.gain.cancelScheduledValues(c.currentTime);
  haupt.gain.setValueAtTime(LAUT, c.currentTime);
  start = c.currentTime + 0.05;
  naechster = 0;
  timer = window.setInterval(planen, 100);
  planen();
}

/** Stops with a short fade (notes already planned die out). */
export function musikStoppen() {
  if (timer === undefined) return;
  window.clearInterval(timer);
  timer = undefined;
  if (tisch && haupt) {
    haupt.gain.setValueAtTime(haupt.gain.value, tisch.c.currentTime);
    haupt.gain.linearRampToValueAtTime(0, tisch.c.currentTime + 0.4);
  }
}
