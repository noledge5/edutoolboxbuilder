// The treasure chamber (24.12.2026), where chests are opened: a vault at night in four layers that move against each other
// (app/Buehne.tsx). Everything is drawn in the stage's own units, 360 × 460 with the floor from y = 322; the layers reach
// far beyond that frame on every side (KAMMER), so the same picture fills a phone, an iPad and the projector.
// Flat like all drawings: depth by tone. The recess behind the chest is the darkest place, so its light shows.
import type { ReactNode } from 'react';
import { flaeche, P } from './stil';
import { stern } from './zeichnen';

/** How far the layers are drawn: 1700 × 1400 around the frame. */
export const KAMMER = { x: -640, y: -700, b: 1700, h: 1400, boden: 322, truhe: 206 } as const;
const { x: X0, y: Y0, b: B, h: H, boden: BODEN, truhe: MITTE } = KAMMER;

const bogen = (x: number, w: number, oben: number, unten: number) => `M${x - w / 2} ${unten} V${oben + w / 2} A${w / 2} ${w / 2} 0 0 1 ${x + w / 2} ${oben + w / 2} V${unten} Z`;

function Stern({ x, y, r, f }: { x: number; y: number; r: number; f: string }) {
  return <path d={stern(x, y, r)} {...flaeche(f, 2)} />;
}

// — Treasures (origin at the foot) —

const krug = (f: string, t: string): ReactNode => (
  <g>
    <path d="M-10 -58 H10 V-50 C26 -40 26 -14 9 0 H-9 C-26 -14 -26 -40 -10 -50 Z" {...flaeche(f)} />
    <path d="M10 -50 C26 -40 26 -14 9 0 H0 C14 -16 14 -38 2 -50 Z" fill={t} />
    <path d="M-14 -60 H14" stroke={t} strokeWidth={6} strokeLinecap="round" />
    <path d="M-19 -30 Q0 -22 19 -30" fill="none" stroke={P.gold} strokeWidth={4} />
  </g>
);
const haufen = (f: string, t: string, hell: string): ReactNode => (
  <g>
    <path d="M-58 0 C-50 -20 -30 -22 -18 -36 C-8 -48 10 -48 20 -36 C32 -22 50 -20 60 0 Z" {...flaeche(t)} />
    {([[-38, -7], [-14, -8], [12, -8], [38, -7], [-26, -20], [0, -22], [25, -20], [-10, -34], [12, -35]] as const).map(([x, y], i) => (
      <ellipse key={i} cx={x} cy={y} rx={11} ry={5.5} fill={i % 3 ? f : hell} />
    ))}
  </g>
);
const schild = (f: string, t: string): ReactNode => (
  <g>
    <path d="M-24 -62 Q0 -72 24 -62 V-34 C24 -14 12 -4 0 0 C-12 -4 -24 -14 -24 -34 Z" {...flaeche(P.goldTief, 4)} />
    <path d="M-19 -57 Q0 -65 19 -57 V-34 C19 -18 10 -9 0 -5 C-10 -9 -19 -18 -19 -34 Z" fill={f} />
    <path d="M0 -61 Q10 -61 19 -57 V-34 C19 -18 10 -9 0 -5 Z" fill={t} />
    <Stern x={0} y={-35} r={11} f={P.gold} />
  </g>
);
const kissen = (): ReactNode => (
  <g>
    <path d="M-24 -4 Q0 -20 24 -4 Q26 0 20 0 H-20 Q-26 0 -24 -4 Z" {...flaeche(P.rotTief)} />
    <path d="M-17 -12 L-20 -36 L-9 -26 L0 -40 L9 -26 L20 -36 L17 -12 Q0 -7 -17 -12 Z" {...flaeche(P.gold)} />
    <path d="M9 -26 L20 -36 L17 -12 Q11 -10 5 -9.5 Z" fill={P.goldTief} />
    <circle cx={0} cy={-17} r={3.6} fill={P.herz} />
  </g>
);
const buecher = (): ReactNode => (
  <g>
    <rect x={-26} y={-10} width={52} height={10} rx={2} {...flaeche(P.blauTief, 2)} />
    <rect x={-22} y={-21} width={46} height={9} rx={2} {...flaeche(P.gruenTief, 2)} />
    <rect x={-25} y={-32} width={42} height={9} rx={2} {...flaeche(P.lilaTief, 2)} />
    <path d="M-20 -10 V0 M18 -10 V0 M-16 -21 V-12 M-18 -32 V-23" stroke={P.goldTief} strokeWidth={4} />
  </g>
);
const kugel = (): ReactNode => (
  <g>
    <path d="M-12 0 H12 L5 -10 H-5 Z" {...flaeche(P.goldTief)} />
    <circle cx={0} cy={-27} r={17} {...flaeche(P.wasserTief)} />
    <path d="M-10 -38 Q-2 -34 -4 -26 Q-12 -20 -16 -27 Q-16 -34 -10 -38 Z M4 -20 Q12 -26 16 -22 Q12 -12 4 -13 Z" fill={P.wieseTief} />
    <path d="M10 -40.7 A17 17 0 0 1 2 -10.2 A26 26 0 0 0 10 -40.7 Z" fill={P.tinteTief} opacity={0.35} />
  </g>
);

const SCHAETZE: (() => ReactNode)[] = [() => krug(P.wasserTief, P.schieferKante), () => schild(P.rotTief, P.ziegelKante), kissen, () => krug(P.ziegelTief, P.ziegelKante), kugel, () => schild(P.blauTief, P.tinteTief), buecher];

/** A small niche in the wall with a treasure on its sill. */
function Nische({ x, i }: { x: number; i: number }) {
  return (
    <g>
      <path d={bogen(x, 104, 128, 262)} fill={P.kammer} />
      <path d={bogen(x, 80, 141, 262)} fill={P.dunkelTief} />
      <rect x={x - 60} y={256} width={120} height={14} rx={4} fill={P.kammerHell} />
      <path d={`M${x - 58} 270 H${x + 58} L${x + 50} 280 H${x - 50} Z`} fill={P.dunkelTief} opacity={0.6} />
      <g transform={`translate(${x} 256) scale(1.15)`}>{SCHAETZE[((i % SCHAETZE.length) + SCHAETZE.length) % SCHAETZE.length]()}</g>
    </g>
  );
}

/** The wall at the back: stones, the great recess behind the chest, a niche every 210 units. */
export function KammerWand() {
  const nischen = [-3, -2, -1, 1, 2, 3];
  const steine: [number, number, number][] = [];
  // A few stones that stand out of the wall; the same for every visit.
  for (let i = 0; i < 64; i++) steine.push([X0 + ((i * 397) % B), -330 + ((i * 53) % 21) * 31, 34 + ((i * 7) % 4) * 9]);
  return (
    <g>
      <rect x={X0} y={Y0} width={B} height={BODEN - Y0 + 4} fill={P.dunkel} />
      {steine.map(([x, y, b], i) => (
        <rect key={i} x={x} y={y} width={b} height={17} rx={5} fill={i % 3 ? P.dunkelHell : P.dunkelTief} opacity={i % 3 ? 0.32 : 0.3} />
      ))}
      {nischen.map((n, i) => (
        <Nische key={n} x={MITTE + n * 210 + Math.sign(n) * 26} i={i + 1} />
      ))}
      {/* The recess */}
      <path d={bogen(MITTE, 268, 18, BODEN + 2)} fill={P.kammerTief} />
      <path d={bogen(MITTE, 247, 28.5, BODEN + 30)} fill="none" stroke={P.kammer} strokeWidth={20} strokeDasharray="33.4 3.4" />
      <path d={bogen(MITTE, 226, 39, BODEN + 2)} fill={P.dunkelTief} />
      <path d={`M${MITTE - 17} 6 H${MITTE + 17} L${MITTE + 12} 46 H${MITTE - 12} Z`} {...flaeche(P.goldTief)} />
      <Stern x={MITTE} y={25} r={11} f={P.gold} />
      <rect x={X0} y={BODEN - 12} width={B} height={14} fill={P.dunkelHell} />
    </g>
  );
}

/** A lantern on a chain; its glow is a flat disc. The flame flickers (class `lqb-flamme`), the lantern sways (`lqb-haengt`). */
function Laterne({ x, y, i }: { x: number; y: number; i: number }) {
  return (
    <g className="lqb-haengt" style={{ animationDelay: `${-i * 1.3}s`, transformOrigin: `${x}px ${y - 260}px` }}>
      <path d={`M${x} ${y - 500} V${y - 34}`} stroke={P.dunkelTief} strokeWidth={4} />
      <circle cx={x} cy={y} r={66} fill={P.licht} opacity={0.07} />
      <circle cx={x} cy={y} r={42} fill={P.licht} opacity={0.12} />
      <path d={`M${x - 15} ${y - 22} L${x} ${y - 36} L${x + 15} ${y - 22} Z`} {...flaeche(P.leder)} />
      <rect x={x - 12} y={y - 20} width={24} height={34} rx={4} {...flaeche(P.licht, 2)} data-licht="" />
      <path className="lqb-flamme" d={`M${x} ${y - 14} C${x + 9} ${y - 3} ${x + 8} ${y + 9} ${x} ${y + 10} C${x - 8} ${y + 9} ${x - 8} ${y - 2} ${x} ${y - 14} Z`} fill={P.lava} data-licht="" />
      <path d={`M${x - 16} ${y + 15} H${x + 16}`} stroke={P.leder} strokeWidth={7} strokeLinecap="round" />
      <path d={`M${x} ${y - 20} V${y + 14}`} stroke={P.leder} strokeWidth={2.5} opacity={0.5} />
    </g>
  );
}

function Saeule({ x }: { x: number }) {
  return (
    <g>
      <rect x={x - 19} y={Y0} width={38} height={BODEN - Y0 + 10} fill={P.dunkelHell} />
      <rect x={x + 5} y={Y0} width={14} height={BODEN - Y0 + 10} fill={P.kammer} />
      <rect x={x - 15} y={Y0} width={5} height={BODEN - Y0 - 14} fill={P.kammerHell} />
      <path d={`M${x - 30} 66 H${x + 30} L${x + 20} 90 H${x - 20} Z`} {...flaeche(P.kammerHell)} />
      <path d={`M${x + 6} 64.5 H${x + 31.5} L${x + 21} 91.5 H${x + 6} Z`} fill={P.dunkelHell} />
      <rect x={x - 22} y={90} width={44} height={7} rx={3} fill={P.goldTief} />
      <path d={`M${x - 22} 316 H${x + 22} L${x + 30} 338 H${x - 30} Z`} {...flaeche(P.kammerHell)} />
      <path d={`M${x + 6} 314.5 H${x + 23} L${x + 31.5} 339.5 H${x + 6} Z`} fill={P.dunkelHell} />
    </g>
  );
}

function Banner({ x }: { x: number }) {
  return (
    <g>
      <path d={`M${x - 21} 118 H${x + 21}`} stroke={P.goldTief} strokeWidth={6} strokeLinecap="round" />
      <path d={`M${x - 17} 120 H${x + 17} V226 L${x} 212 L${x - 17} 226 Z`} {...flaeche(P.rotTief)} />
      <path d={`M${x + 6} 120 H${x + 18.5} V228 L${x + 6} 217 Z`} fill={P.ziegelKante} />
      <Stern x={x} y={156} r={11} f={P.gold} />
    </g>
  );
}

/** Columns with vault ribs, banners and lanterns, in front of the wall. */
export function KammerSaeulen() {
  const xs = [-3, -2, -1, 1, 2, 3].map((n) => MITTE + n * 210 - Math.sign(n) * 50);
  return (
    <g>
      <rect x={X0} y={Y0} width={B} height={-Y0 - 96} fill={P.dunkelTief} />
      {xs.slice(0, -1).map((x, i) => {
        const w = xs[i + 1] - x;
        return <path key={x} d={`M${x} 70 V20 A${w / 2} ${Math.min(150, w / 2)} 0 0 1 ${x + w} 20 V70 V-100 H${x} Z`} fill={P.dunkelTief} />;
      })}
      {[-2, -1, 1, 2].map((n) => (
        <Banner key={n} x={MITTE + n * 210 + Math.sign(n) * 113} />
      ))}
      {xs.map((x) => (
        <Saeule key={x} x={x} />
      ))}
      {[MITTE - 118, MITTE + 118, MITTE - 330, MITTE + 330, MITTE - 540, MITTE + 540].map((x, i) => (
        <Laterne key={x} x={x} y={[92, 74, 84, 96, 80, 90][i]} i={i} />
      ))}
    </g>
  );
}

/** The floor: slabs that get larger towards us, a round carpet, the two steps under the chest. It runs out into one dark
 *  tone at the bottom, where the page's text stands. */
export function KammerBoden() {
  const reihen: [number, number, number][] = [[BODEN + 4, 13, 74], [BODEN + 21, 17, 94], [BODEN + 43, 23, 122], [BODEN + 72, 30, 158]];
  return (
    <g>
      <rect x={X0} y={BODEN} width={B} height={H + Y0 - BODEN + 700} fill={P.dunkelTief} />
      {reihen.map(([y, h, w], z) => (
        <g key={y} opacity={[0.9, 0.7, 0.45, 0.22][z]}>
          {Array.from({ length: Math.ceil(B / w) + 1 }, (_, i) => MITTE + (i - Math.ceil(B / w / 2)) * w + (z % 2 ? w / 2 : 0)).map((x) => (
            <path key={x} d={`M${x + 4} ${y} H${x + w - 4} L${x + w - 4 + (x + w / 2 - MITTE) * 0.03} ${y + h - 5} H${x + 4 + (x + w / 2 - MITTE) * 0.03} Z`} {...flaeche(P.dunkel)} />
          ))}
        </g>
      ))}
      <ellipse cx={MITTE} cy={412} rx={186} ry={39} fill={P.ziegelKante} />
      <ellipse cx={MITTE} cy={409} rx={186} ry={39} fill={P.rotTief} />
      <ellipse cx={MITTE} cy={409} rx={171} ry={33.5} fill="none" stroke={P.goldTief} strokeWidth={4} />
      {/* Two steps of stone */}
      <path d={`M${MITTE - 140} 398 V411 A140 27 0 0 0 ${MITTE + 140} 411 V398 Z`} fill={P.dunkelHell} />
      <path d={`M${MITTE + 60} 421 V435.4 A140 27 0 0 0 ${MITTE + 140} 411 V398 Z`} fill={P.kammer} />
      <ellipse cx={MITTE} cy={398} rx={140} ry={27} fill={P.kammerHell} />
      <path d={`M${MITTE - 118} 383 V396 A118 22 0 0 0 ${MITTE + 118} 396 V383 Z`} fill={P.dunkelHell} />
      <path d={`M${MITTE + 52} 402 V415.7 A118 22 0 0 0 ${MITTE + 118} 396 V383 Z`} fill={P.kammer} />
      <ellipse cx={MITTE} cy={383} rx={118} ry={22} fill={P.grauHell} />
      <ellipse cx={MITTE} cy={384} rx={112} ry={20} fill={P.grau} />
      <ellipse cx={MITTE} cy={384} rx={98} ry={16.5} fill="none" stroke={P.goldTief} strokeWidth={3} />
    </g>
  );
}

/** Right in front of us, out of the light: heaps of coins and jugs in the corners, cut off by the frame. */
export function KammerVorn() {
  const links = (
    <g>
      <g transform="translate(-62 474) scale(1.1) rotate(-10)">{krug(P.lilaTief, P.nachtTief)}</g>
      <g transform="translate(-46 484) scale(1.5)">{haufen(P.goldTief, P.leder, P.gold)}</g>
    </g>
  );
  const rechts = (
    <g>
      <g transform="translate(398 484) scale(1.5)">{haufen(P.goldTief, P.leder, P.gold)}</g>
      <g transform="translate(424 470) scale(1.2) rotate(9)">{kissen()}</g>
    </g>
  );
  return (
    <g>
      {links}
      {rechts}
      {[-250, -470, 610, 830].map((x, i) => (
        <g key={x} transform={`translate(${x} 486) scale(1.5)`}>
          {haufen(P.goldTief, P.leder, P.gold)}
          <g transform={`translate(${i % 2 ? 56 : -58} 0)`}>{SCHAETZE[(i * 3) % SCHAETZE.length]()}</g>
        </g>
      ))}
    </g>
  );
}
