// The treasure chest (Stufe E, Teil 5; drawn anew 24.12.2026): a wooden box with a barrel lid that really turns on its
// hinge. No outline (docs/design/prinzipien.md): wood, gold and light separate by tone, light top left, shade right.
//
// The lid: seen from slightly above (BLICK degrees). When it turns up by an angle, its front board rises and gets lower,
// and the lining under it comes into view, both by the same angle (`deckel`). So one number, `auf`, opens the chest, and a
// spring on that number makes the lid swing past its stop and back. `truhenLage` says where everything is at a time
// (pure, tested); app/Truhe.tsx runs the clock.
import { useId, type ReactNode } from 'react';
import { flaeche, P } from './stil';
import { stern } from './zeichnen';

/** The light of a rarity in three flat steps, dark to bright (index 0 Gewöhnlich … 4 Legendär, 5 only coins). */
export const LICHT: readonly (readonly [string, string, string])[] = [
  [P.grau, P.grauHell, P.schnee],
  [P.gruen, P.wiese, P.wieseHell],
  [P.blauTief, P.blau, P.blauHell],
  [P.lilaTief, P.lila, P.lilaHell],
  [P.goldTief, P.gold, P.goldHell],
  [P.goldTief, P.gold, P.goldHell],
];
/** Before the server has answered: warm lamp light, no promise. */
export const LICHT_NEUTRAL: readonly [string, string, string] = [P.orangeTief, P.lavaHell, P.licht];

/** The box: 240 × 210, stands on y = 196, the back edge (hinge) at y = 90, the front edge at 112. */
export const TRUHE_RAUM = { b: 240, h: 210, boden: 196, scharnier: 90, kante: 112, mitte: 120 } as const;
const TIEFE = 84;
const BLICK = 15;
const OFFEN = 112;
const RAD = Math.PI / 180;

/** Where lid and lining are at `auf` (0 closed … 1 open; a little more while it swings past). */
export function deckel(auf: number): { kante: number; aussen: number; innen: number } {
  const w = Math.max(0, auf) * OFFEN - BLICK;
  const hoch = TIEFE * Math.sin(w * RAD);
  return {
    // Lower edge of the lid's front board, and how much of its height and of the lining shows (1 = all).
    kante: TRUHE_RAUM.scharnier - hoch,
    aussen: Math.max(0, Math.cos(w * RAD) / Math.cos(BLICK * RAD)),
    innen: Math.max(0, hoch) / TIEFE,
  };
}

const DECKEL = 'M24 0 V-30 C24 -58 44 -72 74 -72 H166 C196 -72 216 -58 216 -30 V0 Z';
const FUTTER = 'M28 0 V-58 C28 -76 42 -84 62 -84 H178 C198 -84 212 -76 212 -58 V0 Z';
const KASTEN = 'M28 112 H212 L204 186 Q203 192 197 192 H43 Q37 192 36 186 Z';

/** Three pieces of the treasure: coins and gems that show over the front edge. */
function Schatz() {
  const muenze = (x: number, y: number, r = 9) => (
    <g key={`${x},${y}`}>
      <circle cx={x} cy={y} r={r} {...flaeche(P.gold, 2)} />
      <circle cx={x} cy={y} r={r * 0.55} fill={P.goldTief} />
    </g>
  );
  return (
    <g>
      <path d="M38 116 C52 92 78 98 92 88 C104 78 128 78 142 88 C160 98 186 92 202 116 Z" {...flaeche(P.goldTief)} />
      <path d="M44 116 C58 98 80 102 96 92 C108 84 122 84 134 92 C148 104 176 98 192 116 Z" {...flaeche(P.gold)} />
      {muenze(60, 104)}
      {muenze(178, 105)}
      {muenze(150, 98, 8)}
      <path d="M84 100 L92 84 H104 L112 100 L98 112 Z" {...flaeche(P.tuerkis, 2)} />
      <path d="M92 84 L98 100 L104 84 Z" fill={P.tuerkisHell} />
      <path d="M128 96 L136 80 H146 L154 96 L141 110 Z" {...flaeche(P.herz, 2)} />
      <path d="M136 80 L141 96 L146 80 Z" fill={P.zunge} />
      <path d={stern(119, 84, 11)} {...flaeche(P.goldHell, 2)} />
    </g>
  );
}

/** The chest at one moment. `auf`: how far the lid is open; `glut` 0 … 1: how much light presses out of the gap. `nur`: only
 *  what lies behind or before a thing that comes out of it (the lining and the treasure; the box and the lid's front). */
export function TruheZeichnung({ auf = 0, glut = 0, licht = LICHT_NEUTRAL, schloss = 0, nur }: { auf?: number; glut?: number; licht?: readonly [string, string, string]; schloss?: number; nur?: 'hinten' | 'vorn' }) {
  const d = deckel(auf);
  const offen = d.innen > 0;
  const spalt = Math.max(0, TRUHE_RAUM.kante - d.kante);
  const hinten = nur !== 'vorn' && (
    <g>
      <ellipse cx={126} cy={196} rx={104} ry={10} fill={P.schatten} opacity={0.24} />
      {/* The lining, seen as soon as the lid is up: padded red with a gold rim */}
      {offen && (
        <g transform={`translate(0 ${TRUHE_RAUM.scharnier}) scale(1 ${d.innen.toFixed(4)})`}>
          <path d={FUTTER} {...flaeche(P.holzTief)} />
          <path d="M38 0 V-56 C38 -68 48 -75 64 -75 H176 C192 -75 202 -68 202 -56 V0 Z" fill={P.rot} />
          <path d="M150 -75 H176 C192 -75 202 -68 202 -56 V0 H140 Q158 -36 150 -75 Z" fill={P.rotTief} opacity={0.6} />
          {[-56, -26].flatMap((y) => [70, 120, 170].map((x) => <circle key={`${x},${y}`} cx={x} cy={y} r={4} fill={P.gold} />))}
        </g>
      )}
      {/* Inside: dark behind the front edge, then the light and the treasure */}
      {spalt > 0.5 && <path d={`M30 ${Math.max(TRUHE_RAUM.scharnier - 3, d.kante - 4)} H210 V116 H30 Z`} fill={licht[1]} />}
      {spalt > 0.5 && <path d={`M44 ${Math.max(TRUHE_RAUM.scharnier + 3, d.kante + 2)} H196 L204 116 H36 Z`} fill={licht[2]} />}
      {auf > 0.25 && <Schatz />}
    </g>
  );
  if (nur === 'hinten') return hinten;
  return (
    <g>
      {hinten}
      {/* The box: planks, a gold frame round the front edge, two straps, corner shoes */}
      <path d={KASTEN} {...flaeche(P.holz)} />
      <path d="M172 112 H212 L204 186 Q203 192 197 192 H160 Q176 150 172 112 Z" fill={P.holzTief} opacity={0.55} />
      <path d="M33 151 H207" stroke={P.holzTief} strokeWidth={5} opacity={0.55} />
      <path d="M36 122 L37 144 H58 V122 Z" fill={P.holzHell} opacity={0.6} />
      {[66, 158].map((x) => (
        <path key={x} d={`M${x} 112 H${x + 20} L${x + 19} 192 H${x + 1} Z`} {...flaeche(x > 100 ? P.goldTief : P.gold, 2)} />
      ))}
      <path d="M36 172 L57 192 H43 Q37 192 36 186 Z M204 172 L183 192 H197 Q203 192 204 186 Z" {...flaeche(P.goldTief, 2.5)} />
      <rect x={24} y={107} width={192} height={14} rx={5} {...flaeche(P.gold, 2.5)} />
      <path d="M168 105.8 H211 A6 6 0 0 1 217 112 V116 A6 6 0 0 1 211 122.2 H168 Z" fill={P.goldTief} opacity={0.6} />
      <path d="M32 111 H120" stroke={P.goldHell} strokeWidth={4} strokeLinecap="round" />
      {/* The lid's front board */}
      {d.aussen > 0.01 && (
        <g transform={`translate(0 ${d.kante.toFixed(2)}) scale(1 ${d.aussen.toFixed(4)})`}>
          <path d={DECKEL} {...flaeche(P.holzHell)} />
          <path d="M166 -72 C196 -72 216 -58 216 -30 V0 H176 Q186 -44 166 -72 Z" {...flaeche(P.holz)} />
          <path d="M25 -34 H215" stroke={P.holz} strokeWidth={5} opacity={0.8} />
          <path d="M36 -40 C38 -56 50 -64 66 -65" fill="none" stroke={P.sandHell} strokeWidth={6} strokeLinecap="round" opacity={0.85} />
          {[66, 158].map((x) => (
            <path key={x} d={`M${x} 0 V-70 Q${x + 10} -74 ${x + 20} -70 V0 Z`} {...flaeche(x > 100 ? P.goldTief : P.gold, 2)} />
          ))}
          <rect x={22} y={-12} width={196} height={14} rx={5} {...flaeche(P.gold, 2.5)} />
          <path d="M168 -13.2 H213 A6 6 0 0 1 219 -7 V-3 A6 6 0 0 1 213 3.2 H168 Z" fill={P.goldTief} opacity={0.6} />
        </g>
      )}
      {/* The lock: a shield with a star for a keyhole. It springs off the lid when the chest opens (`schloss`). */}
      <g transform={`translate(0 ${(-3 * Math.sin(Math.min(1, schloss) * Math.PI) + 6 * Math.min(1, schloss)).toFixed(2)}) rotate(${(schloss * 9).toFixed(2)} 120 122)`}>
        <path d="M97 98 H143 V124 C143 142 130 148 120 153 C110 148 97 142 97 124 Z" {...flaeche(P.goldTief, 4)} />
        <path d="M97 98 H143 V120 C143 136 130 143 120 147 C110 143 97 136 97 120 Z" {...flaeche(P.gold, 2)} />
        <path d="M102 102 H122" stroke={P.goldHell} strokeWidth={4} strokeLinecap="round" />
        <path d={stern(120, 122, 13)} {...flaeche(glut > 0.05 ? licht[2] : P.lederTief, 2)} />
      </g>
    </g>
  );
}

// — How it moves —

export type TruhenPhase = 'warten' | 'klopfen' | 'halten' | 'auf';

/** Seconds of the knocking, for the page: after it the chest holds its breath until the server has answered. */
export const KLOPF_ZEIT = 1.5;
/** The three knocks from inside, faster and faster. */
export const KLOPFER = [0.12, 0.58, 0.94] as const;

export interface TruhenLage {
  auf: number;
  glut: number;
  schloss: number;
  /** The whole chest: up (negative), stretched, turned (degrees). */
  y: number;
  sx: number;
  sy: number;
  dreh: number;
}
const RUHIG: TruhenLage = { auf: 0, glut: 0, schloss: 0, y: 0, sx: 1, sy: 1, dreh: 0 };

const sanft = (x: number) => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};
/** 0 → 1 → 0 between a and b. */
const buckel = (t: number, a: number, b: number) => (t <= a || t >= b ? 0 : Math.sin(((t - a) / (b - a)) * Math.PI));

/** One knock from inside, `t` seconds after it: a crouch before (t < 0), a hop with the lid lifting, a thump. */
function klopf(t: number, k: number): TruhenLage {
  const ducken = t < 0 ? sanft((t + 0.1) / 0.1) : t < 0.05 ? 1 - t / 0.05 : 0;
  const hoch = buckel(t, 0, 0.24);
  const plumps = buckel(t, 0.22, 0.42);
  return {
    auf: 0.085 * k * buckel(t, 0.01, 0.2),
    glut: 0,
    schloss: 0,
    y: -11 * k * hoch,
    sx: 1 + (0.05 * ducken - 0.045 * hoch + 0.06 * plumps) * k,
    sy: 1 - (0.06 * ducken - 0.055 * hoch + 0.075 * plumps) * k,
    dreh: 0,
  };
}

/** Where the chest is `t` seconds into a phase. */
export function truhenLage(phase: TruhenPhase, t: number): TruhenLage {
  if (phase === 'warten') {
    // Something in there wants out: a glimmer, and a shiver every few seconds.
    const u = t % 4.6;
    const wackeln = buckel(u, 2.9, 3.6);
    return { ...RUHIG, auf: 0.018 * wackeln * Math.abs(Math.sin(u * 30)), glut: 0.12 + 0.05 * Math.sin(t * 2.1), dreh: 1.6 * wackeln * Math.sin(u * 38), y: -2 * wackeln };
  }
  if (phase === 'klopfen') {
    const l = { ...RUHIG };
    KLOPFER.forEach((k, i) => {
      const s = klopf(t - k, 0.75 + i * 0.25);
      l.auf += s.auf;
      l.y += s.y;
      l.sx += s.sx - 1;
      l.sy += s.sy - 1;
      l.dreh += buckel(t, k, k + 0.3) * Math.sin((t - k) * 26) * (i % 2 ? -2.6 : 2.6);
      l.glut = Math.max(l.glut, t >= k ? [0.4, 0.65, 0.9][i] : 0);
    });
    // Before it bursts: down into the knees.
    const ducken = sanft((t - 1.3) / 0.2);
    l.glut = Math.max(0.14, l.glut) + 0.1 * ducken;
    l.sx += 0.09 * ducken;
    l.sy -= 0.13 * ducken;
    return l;
  }
  if (phase === 'halten') return { ...RUHIG, auf: 0.02 + 0.012 * Math.sin(t * 40), glut: 1, dreh: 1.1 * Math.sin(t * 47), sx: 1.09, sy: 0.87 };
  // Open: up out of the crouch, the lid flies back and swings past its stop, thump, rest.
  const sprung = buckel(t, 0.02, 0.36);
  const plumps = buckel(t, 0.34, 0.56);
  const strecken = t < 0.04 ? -0.13 * (1 - t / 0.04) : 0.15 * buckel(t, 0.04, 0.3);
  const feder = 1 - Math.exp(-7.5 * t) * Math.cos(15 * t);
  return {
    // Rounded, so at rest nothing changes any more and nothing is drawn anew.
    auf: t < 0.03 ? 0.02 : Math.round(Math.max(0.02, feder) * 1000) / 1000,
    glut: 1,
    schloss: Math.min(1, Math.max(0, (t - 0.03) / 0.24)),
    y: -20 * sprung,
    sx: 1 - strecken * 0.7 + 0.08 * plumps,
    sy: 1 + strecken - 0.1 * plumps,
    dreh: 0,
  };
}

/** The transform of a `TruhenLage` around the middle of the chest's feet. */
export function truhenTransform({ y, sx, sy, dreh }: TruhenLage): string {
  const { mitte, boden } = TRUHE_RAUM;
  return `translate(${mitte} ${(boden + y).toFixed(2)}) rotate(${dreh.toFixed(2)}) scale(${sx.toFixed(4)} ${sy.toFixed(4)}) translate(${-mitte} ${-boden})`;
}

/** A hand mirror around (0, 0): new eyes and new hair show themselves in it, on the own hero. `children` is what the glass
 *  shows, drawn around (0, 0) within `SPIEGEL_R`. */
export const SPIEGEL_R = 58;
export function Handspiegel({ children }: { children: ReactNode }) {
  const id = useId();
  return (
    <g>
      <path d="M-8 60 H8 L10 96 A10 10 0 0 1 -10 96 Z" {...flaeche(P.grau)} />
      <path d="M2 60 H8 L10 96 A10 10 0 0 1 2 105 Z" fill={P.grauTief} opacity={0.6} />
      <path d="M-13 62 H13 V72 H-13 Z" {...flaeche(P.grauHell)} />
      <circle r={68} fill={P.grau} />
      <path d="M48 -48 A68 68 0 0 1 -48 48 A78 78 0 0 0 48 -48 Z" fill={P.grauTief} opacity={0.6} />
      <path d="M-60 -14 A62 62 0 0 1 -14 -60" fill="none" stroke={P.grauHell} strokeWidth={6} strokeLinecap="round" />
      <clipPath id={id}>
        <circle r={SPIEGEL_R} />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <circle r={SPIEGEL_R} fill={P.eis} />
        <path d="M-62 20 L20 -62 H54 L-62 54 Z" fill={P.eisHell} />
        {children}
        <path d="M-64 34 L34 -64 H46 L-64 46 Z" fill={P.weiss} opacity={0.34} />
      </g>
    </g>
  );
}

/** Something the page does not know yet (a part made a minute ago): a wrapped present, standing on y 0. */
export function Paeckchen() {
  return (
    <g>
      <path d="M-46 -62 H46 V0 H-46 Z" {...flaeche(P.tuerkis)} />
      <path d="M18 -62 H46 V0 H18 Z" fill={P.tuerkisTief} opacity={0.5} />
      <path d="M-11 -62 H11 V0 H-11 Z" fill={P.gold} />
      <path d="M-53 -82 H53 V-60 H-53 Z" {...flaeche(P.tuerkis)} />
      <path d="M-48 -78 H-16 V-72 H-48 Z" fill={P.tuerkisHell} />
      <path d="M-12 -83.5 H12 V-58.5 H-12 Z" fill={P.goldTief} />
      <path d="M0 -84 C-34 -112 -44 -86 -4 -82 Z" {...flaeche(P.gold)} />
      <path d="M0 -84 C34 -112 44 -86 4 -82 Z" {...flaeche(P.goldTief)} />
      <circle cx={0} cy={-84} r={6} {...flaeche(P.goldHell)} />
    </g>
  );
}

/** A coin: a gold disc with a star, turned by `dreh` (−1 … 1 its width). */
export function Muenze({ x, y, r, breit = 1 }: { x: number; y: number; r: number; breit?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${breit} 1)`}>
      <circle cx={r * 0.12} cy={r * 0.12} r={r} {...flaeche(P.goldTief, 2)} />
      <circle r={r} {...flaeche(P.gold, 2)} />
      <path d={stern(0, 0, r * 0.62)} fill={P.goldTief} />
      <path d={`M${-r * 0.7} ${-r * 0.35} Q${-r * 0.45} ${-r * 0.75} ${-r * 0.1} ${-r * 0.8}`} fill="none" stroke={P.goldHell} strokeWidth={r * 0.16} strokeLinecap="round" />
    </g>
  );
}

/** A heap of coins on (0, 0), for a chest that held only coins. */
export function MuenzBerg() {
  return (
    <g>
      <path d="M-62 0 C-54 -22 -34 -30 -20 -44 C-8 -58 12 -58 22 -44 C36 -28 54 -22 64 0 Z" {...flaeche(P.goldTief)} />
      {([[-40, -10, 13], [40, -10, 13], [0, -10, 14], [-22, -28, 13], [22, -28, 13], [0, -46, 14]] as const).map(([x, y, r]) => (
        <Muenze key={`${x},${y}`} x={x} y={y} r={r} />
      ))}
    </g>
  );
}
