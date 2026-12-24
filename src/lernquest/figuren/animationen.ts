// The moves of all figures. A track names a part id (or `ganz` for the whole figure); tracks for parts a figure lacks
// are skipped, so one move can serve several figures. Each figure lists the moves that fit it; a test checks that
// each listed move moves at least one of its parts and that every move starts and ends at rest.
import type { Animation, Spur } from './typen';

const A = (a: Animation) => a;
const STILL = [0, 0] as const;

/** Phase-shifted copy of a closed loop of values (first = last), for waves that run along several parts. */
export function versetzt(werte: number[], schritt: number): number[] {
  const ring = werte.slice(0, -1);
  const n = ring.length;
  const r = ring.map((_, i) => ring[(i + schritt) % n]);
  return [...r, r[0]];
}

/** A loop for a pair of limbs: the values of one side, half a run later for the other. */
const gegen = (werte: number[]) => versetzt(werte, (werte.length - 1) / 2);

// Running and walking to the right (24.12.2026). Keys: this leg's foot lands in front · carries · passes under the body ·
// pushes off · trails behind · folds up · swings through · reaches out · lands again. A leg turns forward with negative
// degrees, a knee bends with positive ones.
const LAUF = { bein: [-40, -14, 22, 44, 34, 2, -34, -50, -40], knie: [6, 22, 10, 30, 74, 92, 70, 24, 6], fuss: [-10, 4, 14, 34, 30, 18, 4, -14, -10] };
const GANG = { bein: [-25, -16, -3, 11, 23, 20, -6, -25, -25], knie: [2, 11, 5, 2, 14, 42, 46, 15, 2], fuss: [-12, 2, 2, 8, 22, 24, 8, -10, -12] };
const beine = (g: typeof LAUF): Record<string, Spur> => ({
  'bein-r': { drehen: g.bein },
  'schienbein-r': { drehen: g.knie },
  // The toes point ahead while it runs: the far foot points outward in the drawing already, the near one is turned round.
  'fuss-r': { drehen: g.fuss },
  'bein-l': { drehen: gegen(g.bein) },
  'schienbein-l': { drehen: gegen(g.knie) },
  'fuss-l': { drehen: gegen(g.fuss).map((w) => -w), strecken: g.fuss.map(() => [-1, 1] as const) },
});
const fest = (n: number, w: number) => Array.from({ length: n }, () => w);

const tentakel = (f: (i: number) => Spur) => Object.fromEntries([1, 2, 3, 4, 5, 6].map((i) => [`tentakel-${i}`, f(i)]));
const welle = [0, 9, 0, -9, 0];

export const ANIMATIONEN: Record<string, Animation> = Object.fromEntries(
  [
    A({
      id: 'atmen',
      name: 'Atmen',
      dauer: 2.8,
      wiederholen: 'immer',
      spuren: {
        ganz: { strecken: [[1, 1], [0.985, 1.025], [1, 1]] },
        kopf: { drehen: [0, 1.5, 0], versatz: 0.08 },
        schwanz: { drehen: [0, 5, 0], versatz: 0.15 },
        ...tentakel((i) => ({ drehen: [0, i % 2 ? 4 : -4, 0] })),
      },
    }),
    A({
      id: 'winken',
      name: 'Winken',
      dauer: 1.1,
      wiederholen: 3,
      spuren: { 'arm-r': { drehen: [0, -8, 0, -8, 0] }, 'unterarm-r': { drehen: [0, -32, 12, -32, 12, 0], versatz: 0.06 }, kopf: { drehen: [0, -3, 0], versatz: 0.05 } },
      gesichter: [[0, 'lachen']],
    }),
    A({
      id: 'huepfen',
      name: 'Hüpfen',
      dauer: 0.9,
      wiederholen: 2,
      // crouch · take-off (stretched, fast) · top (soft) · falling (stretched) · landing (squashed) · rest
      zeiten: [0, 0.16, 0.3, 0.5, 0.68, 0.78, 1],
      // From the top down it falls: faster and faster (rein), then keeps that speed into the ground (linear).
      kurven: [null, null, null, 'rein', 'linear', null],
      spuren: {
        ganz: {
          schieben: [STILL, [0, 4], [0, -14], [0, -28], [0, -17.5], [0, 0], STILL],
          strecken: [[1, 1], [1.12, 0.88], [0.9, 1.12], [0.98, 1.02], [0.93, 1.08], [1.14, 0.86], [1, 1]],
        },
        kopf: { schieben: [STILL, [0, 1], [0, -1], STILL, [0, -1.5], [0, 3], STILL], versatz: 0.03 },
        'arm-l': { drehen: [0, -10, 30, 35, 20, -5, 0], versatz: 0.04 },
        'arm-r': { drehen: [0, 10, -30, -35, -20, 5, 0], versatz: 0.04 },
        schwanz: { drehen: [0, -6, 8, 12, 4, -4, 0], versatz: 0.08 },
        ...tentakel((i) => ({ drehen: i < 4 ? [0, 0, 14, 18, 10, 0, 0] : [0, 0, -14, -18, -10, 0, 0], versatz: 0.05 })),
      },
    }),
    A({
      id: 'jubeln',
      name: 'Jubeln',
      dauer: 0.95,
      wiederholen: 2,
      // dip · up with arms high · back down (gravity) · small squash · rest
      zeiten: [0, 0.15, 0.45, 0.8, 1],
      kurven: [null, null, 'rein', null],
      spuren: {
        ganz: { schieben: [STILL, [0, 3], [0, -22], [0, 0], STILL], strecken: [[1, 1], [1.08, 0.92], [0.94, 1.08], [1.06, 0.95], [1, 1]] },
        'arm-l': { drehen: [0, -6, 28, 10, 0], versatz: 0.05 },
        'arm-r': { drehen: [0, 6, -28, -10, 0], versatz: 0.05 },
        schwanz: { drehen: [0, -4, 14, 4, 0], versatz: 0.1 },
      },
      gesichter: [[0, 'jubel']],
    }),
    A({
      id: 'staunen',
      name: 'Staunen',
      dauer: 0.9,
      wiederholen: 1,
      kurve: 'feder',
      zeiten: [0, 0.3, 1],
      spuren: {
        ganz: { schieben: [STILL, [0, -12], STILL], strecken: [[1, 1], [0.9, 1.12], [1, 1]] },
        'arm-l': { drehen: [0, 45, 0] },
        'arm-r': { drehen: [0, -45, 0] },
        kopf: { schieben: [STILL, [0, -4], STILL] },
      },
      gesichter: [[0, 'staunen']],
    }),
    A({
      id: 'seufzen',
      name: 'Seufzen',
      dauer: 2.2,
      wiederholen: 1,
      zeiten: [0, 0.3, 0.75, 1],
      spuren: {
        ganz: { strecken: [[1, 1], [1.03, 0.95], [1.03, 0.95], [1, 1]] },
        kopf: { schieben: [STILL, [0, 6], [0, 6], STILL], drehen: [0, 5, 5, 0], versatz: 0.05 },
        schwanz: { drehen: [0, -12, -12, 0], versatz: 0.1 },
      },
      gesichter: [[0, 'traurig']],
    }),
    A({
      id: 'hallo',
      name: 'Hallo',
      dauer: 2.4,
      wiederholen: 1,
      // From rest: arm up (in front of the head), three waves from the elbow, arm down again. For a hero standing with
      // arms down; `winken` only wiggles an arm that a pose has already raised (the fox's „winken“).
      zeiten: [0, 0.16, 0.3, 0.42, 0.54, 0.66, 0.82, 1],
      kurven: [null, null, null, null, null, null, 'raus'],
      vorne: ['arm-r'],
      spuren: {
        // The hand waves beside the head, never over the face: the forearm swings outwards only.
        'arm-r': { drehen: [0, -112, -106, -112, -106, -112, -110, 0] },
        'unterarm-r': { drehen: [0, 30, 12, 45, 12, 45, 30, 0], versatz: 0.04 },
        kopf: { drehen: [0, -3, -2, -4, -2, -4, -3, 0], versatz: 0.05 },
        ganz: { strecken: [[1, 1], [0.98, 1.02], [1, 1], [0.99, 1.01], [1, 1], [0.99, 1.01], [1, 1], [1, 1]] },
      },
      gesichter: [[0, 'lachen']],
    }),
    A({
      id: 'gehen',
      name: 'Gehen',
      dauer: 0.92,
      wiederholen: 'immer',
      hinten: ['arm-r'],
      spuren: {
        ganz: { schieben: [[0, 0], [0, 2], [0, -2], [0, -5], [0, 0], [0, 2], [0, -2], [0, -5], [0, 0]] },
        oben: { drehen: [3, 4, 3, 2, 3, 4, 3, 2, 3] },
        ...beine(GANG),
        'arm-r': { drehen: [28, 20, 0, -20, -28, -20, 0, 20, 28] },
        'arm-l': { drehen: [-34, -26, -6, 14, 22, 14, -6, -26, -34] },
        'unterarm-r': { drehen: [-18, -22, -30, -34, -30, -22, -18, -16, -18], versatz: 0.05 },
        'unterarm-l': { drehen: [-30, -22, -16, -14, -16, -22, -30, -34, -30], versatz: 0.05 },
        // The wrist keeps a held thing upright and out of the face while the arm swings.
        'hand-rechts': { drehen: [28, 40, 68, 92, 96, 80, 56, 34, 28] },
        kopf: { drehen: [-2, -1, 0, -1, -2, -1, 0, -1, -2], versatz: 0.06 },
        umhang: { drehen: [7, 10, 7, 9, 7, 10, 7, 9, 7] },
        begleiter: { schieben: [[0, 0], [0, -6], [0, 0], [0, -6], [0, 0]], drehen: [0, -4, 0, 4, 0], versatz: 0.12 },
      },
      blick: fest(9, 0).map(() => [0.85, 0.05] as const),
    }),
    A({
      id: 'rennen',
      name: 'Rennen',
      dauer: 0.54,
      wiederholen: 'immer',
      hinten: ['arm-r'],
      spuren: {
        ganz: {
          schieben: [[0, -1], [0, 3], [0, -4], [0, -12], [0, -1], [0, 3], [0, -4], [0, -12], [0, -1]],
          strecken: [[1.02, 0.98], [1.04, 0.95], [0.98, 1.03], [0.98, 1.02], [1.02, 0.98], [1.04, 0.95], [0.98, 1.03], [0.98, 1.02], [1.02, 0.98]],
        },
        oben: { drehen: [10, 12, 10, 8, 10, 12, 10, 8, 10] },
        ...beine(LAUF),
        'arm-r': { drehen: [58, 40, 4, -30, -40, -24, 8, 42, 58] },
        'arm-l': { drehen: [-66, -48, -14, 22, 36, 18, -18, -50, -66] },
        'unterarm-r': { drehen: [-64, -72, -86, -96, -92, -80, -68, -62, -64], versatz: 0.05 },
        'unterarm-l': { drehen: [-84, -72, -60, -52, -56, -66, -80, -88, -84], versatz: 0.05 },
        'hand-rechts': { drehen: [50, 74, 126, 170, 172, 142, 100, 62, 50] },
        kopf: { drehen: [-6, -4, -5, -8, -6, -4, -5, -8, -6], versatz: 0.05 },
        umhang: { drehen: [32, 38, 30, 35, 32, 38, 30, 35, 32], strecken: [[0.84, 0.92], [0.88, 0.89], [0.82, 0.95], [0.86, 0.91], [0.84, 0.92], [0.88, 0.89], [0.82, 0.95], [0.86, 0.91], [0.84, 0.92]] },
        haar: { drehen: [7, 10, 6, 9, 7, 10, 6, 9, 7] },
        begleiter: { schieben: [[0, 0], [0, -15], [0, 0], [0, -15], [0, 0]], drehen: [4, -7, 4, -7, 4], strecken: [[1.07, 0.92], [0.95, 1.06], [1.07, 0.92], [0.95, 1.06], [1.07, 0.92]], versatz: 0.2 },
      },
      blick: fest(9, 0).map(() => [0.95, 0] as const),
      gesichter: [[0, 'lachen']],
    }),
    A({
      id: 'ankommen',
      name: 'Ankommen',
      dauer: 0.75,
      wiederholen: 1,
      // Digs the heels in and leans back, swings forward, stands. Follows on `rennen`.
      zeiten: [0, 0.2, 0.42, 0.68, 1],
      spuren: {
        ganz: { strecken: [[1, 1], [1.06, 0.93], [0.98, 1.03], [1.01, 0.99], [1, 1]] },
        oben: { drehen: [0, -11, 6, -2, 0] },
        'bein-r': { drehen: [0, -26, -10, 0, 0] },
        'bein-l': { drehen: [0, -14, -4, 0, 0] },
        'fuss-r': { drehen: [0, -16, 0, 0, 0] },
        'arm-l': { drehen: [0, 46, 8, -4, 0], versatz: 0.05 },
        'arm-r': { drehen: [0, -46, -8, 4, 0], versatz: 0.05 },
        kopf: { drehen: [0, 6, -3, 1, 0], versatz: 0.06 },
        begleiter: { schieben: [STILL, [6, 0], [0, -8], STILL, STILL], strecken: [[1, 1], [1.12, 0.88], [0.95, 1.05], [1.04, 0.96], [1, 1]], versatz: 0.1 },
      },
      gesichter: [[0, 'lachen']],
    }),
    A({
      id: 'stolpern',
      name: 'Stolpern',
      dauer: 1.15,
      wiederholen: 1,
      // The foot catches, the hero tips over it with flailing arms, catches the fall with a hop and shakes it off.
      zeiten: [0, 0.14, 0.32, 0.46, 0.62, 0.8, 1],
      kurven: [null, null, null, 'rein', null, null],
      spuren: {
        ganz: { schieben: [STILL, [4, 0], [12, -6], [15, -13], [14, 0], [7, 0], STILL], drehen: [0, 9, 17, 9, -4, 2, 0], strecken: [[1, 1], [1, 1], [0.98, 1.03], [0.97, 1.04], [1.1, 0.9], [0.99, 1.01], [1, 1]] },
        'bein-l': { drehen: [0, 24, 36, 10, 0, 0, 0] },
        'schienbein-l': { drehen: [0, 30, 48, 20, 0, 0, 0] },
        'bein-r': { drehen: [0, -10, -30, -20, -8, 0, 0] },
        'arm-l': { drehen: [0, 70, 120, 60, 10, 0, 0], versatz: 0.03 },
        'arm-r': { drehen: [0, -60, -128, -70, -14, 0, 0], versatz: 0.03 },
        kopf: { drehen: [0, -8, -12, -2, 8, -5, 0], versatz: 0.05 },
      },
      gesichter: [[0, 'staunen'], [0.3, 'au'], [0.66, 'sanft']],
    }),
    A({
      id: 'schlag',
      name: 'Zuschlagen',
      dauer: 0.86,
      wiederholen: 1,
      // Winds up with the thing in the hand over the head, lunges to the right, holds for a blink on the hit, steps back.
      zeiten: [0, 0.28, 0.37, 0.44, 0.57, 1],
      kurven: [null, 'rein', 'linear', null, null],
      vorne: ['arm-r'],
      spuren: {
        ganz: { schieben: [STILL, [-12, 3], [6, -5], [22, 0], [24, 0], STILL], strecken: [[1, 1], [1.07, 0.92], [0.97, 1.04], [1.05, 0.95], [1.03, 0.97], [1, 1]] },
        oben: { drehen: [0, -13, 2, 15, 13, 0] },
        'bein-l': { drehen: [0, -4, 18, 30, 28, 0] },
        'bein-r': { drehen: [0, 10, -14, -26, -24, 0] },
        'fuss-l': { drehen: [0, 0, 10, 22, 20, 0] },
        'arm-r': { drehen: [0, -150, -112, -64, -58, 0] },
        'unterarm-r': { drehen: [0, -46, -30, -4, -2, 0] },
        'hand-rechts': { drehen: [0, 152, 150, 150, 148, 0] },
        'arm-l': { drehen: [0, -30, 20, 52, 46, 0], versatz: 0.03 },
        kopf: { drehen: [0, 8, 2, -7, -5, 0], versatz: 0.04 },
      },
      blick: [[0, 0], [0.9, -0.1], [1, 0], [1, 0.1], [1, 0.1], [0, 0]],
      gesichter: [[0, 'denken'], [0.3, 'jubel']],
    }),
    A({
      id: 'zauber',
      name: 'Zaubern',
      dauer: 1,
      wiederholen: 1,
      // Lifts the thing up and gathers, then points it at the goal: the spell leaves at 0.5.
      zeiten: [0, 0.26, 0.42, 0.5, 0.66, 1],
      kurven: [null, null, 'rein', null, null],
      vorne: ['arm-r'],
      spuren: {
        ganz: { schieben: [STILL, [-4, 0], [-6, -4], [12, 0], [10, 0], STILL], strecken: [[1, 1], [0.97, 1.03], [0.96, 1.05], [1.04, 0.96], [1.02, 0.98], [1, 1]] },
        oben: { drehen: [0, -6, -8, 9, 7, 0] },
        'bein-l': { drehen: [0, 0, 6, 18, 16, 0] },
        'bein-r': { drehen: [0, 0, -4, -14, -12, 0] },
        'arm-r': { drehen: [0, -118, -132, -80, -78, 0] },
        'unterarm-r': { drehen: [0, 20, 6, -4, -4, 0] },
        'hand-rechts': { drehen: [0, 100, 122, 160, 156, 0] },
        'arm-l': { drehen: [0, 34, 46, 24, 20, 0], versatz: 0.04 },
        kopf: { drehen: [0, 4, 6, -5, -4, 0], versatz: 0.04 },
      },
      blick: [[0, 0], [0.6, -0.6], [0.8, -0.6], [1, 0], [1, 0], [0, 0]],
      gesichter: [[0, 'staunen'], [0.46, 'jubel']],
    }),
    A({
      id: 'getroffen',
      name: 'Getroffen',
      dauer: 0.95,
      wiederholen: 1,
      // Thrown back with the arms in the air, lands, wobbles, shakes it off.
      zeiten: [0, 0.12, 0.3, 0.42, 0.62, 0.8, 1],
      kurven: ['raus', null, 'rein', null, null, null],
      spuren: {
        ganz: { schieben: [STILL, [-14, -9], [-26, -9], [-28, 0], [-16, 0], [-5, 0], STILL], drehen: [0, -13, -16, -6, 4, -2, 0], strecken: [[1, 1], [0.95, 1.05], [0.98, 1.02], [1.12, 0.88], [0.98, 1.02], [1.01, 0.99], [1, 1]] },
        'arm-l': { drehen: [0, 62, 88, 40, 8, 0, 0], versatz: 0.03 },
        'arm-r': { drehen: [0, -62, -88, -40, -8, 0, 0], versatz: 0.03 },
        'bein-r': { drehen: [0, -24, -34, -6, 0, 0, 0] },
        'bein-l': { drehen: [0, -10, -22, -4, 0, 0, 0] },
        kopf: { drehen: [0, 10, 6, -6, 9, -7, 0], versatz: 0.04 },
      },
      gesichter: [[0, 'au'], [0.64, 'denken']],
    }),
    A({
      id: 'wirbel',
      name: 'Umdrehen',
      dauer: 0.95,
      wiederholen: 1,
      // Crouches, jumps and whirls once round like a card, lands and shows itself: for something new it wears.
      zeiten: [0, 0.18, 0.3, 0.4, 0.5, 0.6, 0.72, 1],
      kurven: [null, null, 'linear', 'linear', 'linear', null, null],
      spuren: {
        ganz: {
          schieben: [STILL, [0, 4], [0, -13], [0, -22], [0, -23], [0, -14], STILL, STILL],
          strecken: [[1, 1], [1.12, 0.87], [0.92, 1.1], [0.05, 1.08], [-0.94, 1.06], [0.05, 1.06], [1.12, 0.88], [1, 1]],
        },
        'arm-l': { drehen: [0, -8, 34, 40, 40, 34, 62, 0], versatz: 0.03 },
        'arm-r': { drehen: [0, 8, -34, -40, -40, -34, -62, 0], versatz: 0.03 },
      },
      gesichter: [[0, 'lachen'], [0.7, 'jubel']],
    }),
    A({
      id: 'landen',
      name: 'Landen',
      dauer: 0.42,
      wiederholen: 1,
      zeiten: [0, 0.24, 0.6, 1],
      spuren: {
        ganz: { strecken: [[1, 1], [1.15, 0.84], [0.96, 1.05], [1, 1]] },
        kopf: { schieben: [STILL, [0, 5], [0, -1], STILL], versatz: 0.06 },
        'arm-l': { drehen: [0, 26, -4, 0], versatz: 0.05 },
        'arm-r': { drehen: [0, -26, 4, 0], versatz: 0.05 },
      },
    }),
    // Rest variants: something small now and then instead of only breathing (app/lebendig.ts `useRuheBewegung`).
    A({
      id: 'umschauen',
      name: 'Umschauen',
      dauer: 2.6,
      wiederholen: 1,
      zeiten: [0, 0.14, 0.4, 0.54, 0.8, 1],
      spuren: { kopf: { drehen: [0, -4, -4, 4, 4, 0] }, oben: { drehen: [0, -1.5, -1.5, 1.5, 1.5, 0] } },
      blick: [[0, 0], [-1, 0], [-1, 0.1], [1, -0.1], [1, 0], [0, 0]],
    }),
    A({
      id: 'recken',
      name: 'Recken',
      dauer: 2.2,
      wiederholen: 1,
      zeiten: [0, 0.18, 0.4, 0.68, 0.84, 1],
      spuren: {
        ganz: { strecken: [[1, 1], [1.03, 0.97], [0.96, 1.05], [0.955, 1.055], [1.02, 0.98], [1, 1]] },
        'arm-l': { drehen: [0, 20, 132, 138, 30, 0], versatz: 0.03 },
        'arm-r': { drehen: [0, -20, -132, -138, -30, 0], versatz: 0.03 },
        'unterarm-l': { drehen: [0, 0, 16, 20, 0, 0], versatz: 0.05 },
        'unterarm-r': { drehen: [0, 0, -16, -20, 0, 0], versatz: 0.05 },
        kopf: { drehen: [0, 2, -5, 5, 0, 0], versatz: 0.05 },
      },
      gesichter: [[0.12, 'sanft'], [0.8, 'froh']],
    }),
    A({
      id: 'wippen',
      name: 'Wippen',
      dauer: 1.7,
      wiederholen: 1,
      // Taps a foot and sways: come on, let's go.
      zeiten: [0, 0.14, 0.26, 0.38, 0.5, 0.62, 0.74, 1],
      spuren: {
        'fuss-r': { drehen: [0, -26, 0, -26, 0, -26, 0, 0] },
        oben: { drehen: [0, 2, 0, 2, 0, 2, 0, 0], versatz: 0.03 },
        kopf: { drehen: [0, 3, -2, 3, -2, 3, 0, 0], versatz: 0.05 },
      },
      blick: [[0, 0], [0.5, 0], [0.5, 0], [0.5, 0], [0.5, 0], [0.5, 0], [0.3, 0], [0, 0]],
    }),
    A({ id: 'nicken', name: 'Nicken', dauer: 1, wiederholen: 1, spuren: { kopf: { schieben: [STILL, [0, 5], STILL, [0, 5], STILL], drehen: [0, 3, 0, 3, 0] } }, gesichter: [[0, 'froh']] }),
    A({ id: 'kopfschuetteln', name: 'Kopfschütteln', dauer: 1, wiederholen: 1, spuren: { kopf: { drehen: [0, -10, 10, -10, 8, 0] } } }),
    A({ id: 'wedeln', name: 'Schwanz wedeln', dauer: 1.2, wiederholen: 'immer', spuren: { schwanz: { drehen: [0, 12, -6, 12, -6, 0] } } }),
    A({
      id: 'schweben',
      name: 'Schweben',
      dauer: 2.8,
      wiederholen: 'immer',
      spuren: { ganz: { schieben: [STILL, [0, -12], STILL], strecken: [[1, 1], [0.97, 1.03], [1, 1]] }, ...tentakel((i) => ({ drehen: versetzt([0, 6, 0, -6, 0], i % 4) })) },
    }),
    A({
      id: 'stampfen',
      name: 'Stampfen',
      dauer: 2.4,
      wiederholen: 'immer',
      zeiten: [0, 0.25, 0.5, 0.75, 1],
      spuren: {
        ganz: { drehen: [0, -3, 0, 3, 0], strecken: [[1, 1], [1.03, 0.97], [1, 1], [1.03, 0.97], [1, 1]] },
        'arm-l': { drehen: [0, 8, 0, -4, 0] },
        'arm-r': { drehen: [0, 4, 0, -8, 0] },
        kopf: { drehen: [0, 2, 0, -2, 0], versatz: 0.06 },
      },
    }),
    A({
      id: 'flattern',
      name: 'Flattern',
      dauer: 1.6,
      wiederholen: 'immer',
      spuren: {
        ganz: { schieben: [STILL, [0, -10], STILL] },
        'fluegel-l': { drehen: [0, 22, 0] },
        'fluegel-r': { drehen: [0, -22, 0] },
        schwanz: { drehen: [0, 6, 0], versatz: 0.12 },
      },
    }),
    A({ id: 'tentakel', name: 'Tentakel', dauer: 2, wiederholen: 'immer', spuren: tentakel((i) => ({ drehen: versetzt(welle, i % 4) })) }),
    A({
      id: 'angriff',
      name: 'Angriff',
      dauer: 1.3,
      wiederholen: 1,
      zeiten: [0, 0.35, 0.55, 1],
      spuren: {
        ganz: { schieben: [STILL, [0, 6], [0, -24], STILL], strecken: [[1, 1], [1.1, 0.9], [0.9, 1.14], [1, 1]] },
        'tentakel-1': { drehen: [0, 30, 125, 0] },
        'tentakel-2': { drehen: [0, 15, 60, 0] },
        'tentakel-5': { drehen: [0, -15, -60, 0] },
        'tentakel-6': { drehen: [0, -30, -125, 0] },
        'arm-l': { drehen: [0, 40, 150, 0] },
        'arm-r': { drehen: [0, -40, -150, 0] },
        'fluegel-l': { drehen: [0, -10, 30, 0] },
        'fluegel-r': { drehen: [0, 10, -30, 0] },
      },
      gesichter: [[0, 'wut']],
    }),
    A({
      id: 'treffer',
      name: 'Treffer',
      dauer: 0.6,
      wiederholen: 1,
      kurve: 'linear',
      spuren: {
        ganz: { schieben: [STILL, [-10, 0], [9, 0], [-6, 0], [3, 0], STILL], drehen: [0, -5, 4, -2, 0, 0], strecken: [[1, 1], [1.08, 0.92], [0.96, 1.04], [1, 1], [1, 1], [1, 1]] },
      },
      gesichter: [[0, 'au']],
    }),
  ].map((a) => [a.id, a]),
);
