// The world of a region seen from the side (24.12.2026): the round's hero runs through it, and bosses wait in it. Long
// strips, one behind the other; the page moves them at different speeds (parallax), so the picture gets depth. Flat like
// everything (docs/design/prinzipien.md): what is further away is paler, no gradient, no outline. Trees, stones and landmarks
// are those of the map (welten.tsx). Units: the path lies at y = 0, up is negative, BODEN units of ground below it.
import type { ReactNode } from 'react';
import { flaeche, P } from './stil';
import type { DekoArt } from '../weg';
import { WELTEN, type WeltId } from './welten';

/** How much ground there is below the path, and how high the strips are drawn above it. */
export const BODEN = 46;
export const HIMMEL = 230;

export type Streifen = 'wolken' | 'fern' | 'mitte' | 'weg' | 'davor';
/** How fast each strip runs past, against the path. */
export const TEMPO: Record<Streifen, number> = { wolken: 0.05, fern: 0.14, mitte: 0.42, weg: 1, davor: 1.5 };

/** The same numbers every time for the same place. */
const wuerfel = (i: number, saat: number) => {
  const x = Math.sin(i * 127.1 + saat * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const f1 = (n: number) => n.toFixed(1);

/** Rolling ground: soft hills every `lang` units, between `y` and `y - hoch`. */
function huegel(b: number, lang: number, y: number, hoch: number, saat: number): string {
  const p = (i: number) => y - hoch * wuerfel(i, saat);
  let d = `M0 ${BODEN} V${f1(p(0))}`;
  for (let i = 1; (i - 1) * lang < b; i++) {
    const [x0, x1] = [(i - 1) * lang, i * lang];
    d += ` C${f1(x0 + lang * 0.45)} ${f1(p(i - 1))} ${f1(x1 - lang * 0.45)} ${f1(p(i))} ${f1(x1)} ${f1(p(i))}`;
  }
  return `${d} V${BODEN} Z`;
}

interface Gipfel {
  x: number;
  y: number;
  /** Half its width at the foot. */
  w: number;
}
const gipfel = (b: number, lang: number, von: number, bis: number, saat: number): Gipfel[] =>
  Array.from({ length: Math.ceil(b / lang) + 1 }, (_, i) => ({ x: i * lang + (wuerfel(i, saat) - 0.5) * lang * 0.5, y: -(von + (bis - von) * wuerfel(i, saat + 1)), w: lang * (0.62 + 0.3 * wuerfel(i, saat + 2)) }));
const spitz = (g: Gipfel, fuss = -20) => `M${f1(g.x - g.w)} ${fuss} L${f1(g.x)} ${f1(g.y)} L${f1(g.x + g.w)} ${fuss} Z`;
/** The side in the shade: right of the ridge. */
const schatten = (g: Gipfel, fuss = -20) => `M${f1(g.x)} ${f1(g.y)} L${f1(g.x + g.w)} ${fuss} H${f1(g.x + g.w * 0.25)} L${f1(g.x - g.w * 0.08)} ${f1(g.y + (fuss - g.y) * 0.45)} Z`;
/** The cap of a peak, its lower edge jagged. */
const kappe = (g: Gipfel, t = 0.3, fuss = -20) => {
  const [h, w] = [(fuss - g.y) * t, g.w * t];
  return `M${f1(g.x)} ${f1(g.y)} L${f1(g.x + w)} ${f1(g.y + h)} L${f1(g.x + w * 0.4)} ${f1(g.y + h * 0.78)} L${f1(g.x)} ${f1(g.y + h * 1.12)} L${f1(g.x - w * 0.45)} ${f1(g.y + h * 0.76)} L${f1(g.x - w)} ${f1(g.y + h)} Z`;
};

/** A row of firs as one shape, all at once cheap to draw. */
const tannen = (b: number, lang: number, von: number, bis: number, saat: number, fuss = -20) =>
  Array.from({ length: Math.ceil(b / lang) + 1 }, (_, i) => {
    const x = i * lang + (wuerfel(i, saat) - 0.5) * lang * 0.6;
    const h = von + (bis - von) * wuerfel(i, saat + 3);
    const w = h * 0.3;
    return `M${f1(x - w)} ${fuss} L${f1(x - w * 0.45)} ${f1(fuss - h * 0.42)} H${f1(x - w * 0.75)} L${f1(x)} ${f1(fuss - h)} L${f1(x + w * 0.75)} ${f1(fuss - h * 0.42)} H${f1(x + w * 0.45)} L${f1(x + w)} ${fuss} Z`;
  }).join(' ');

function Wolke({ x, y, k = 1, farbe, tief }: { x: number; y: number; k?: number; farbe: string; tief: string }) {
  return (
    <g transform={`translate(${f1(x)} ${f1(y)}) scale(${k.toFixed(2)})`}>
      <path d="M-34 0 A11 11 0 0 1 -26 -17 A17 17 0 0 1 6 -22 A13 13 0 0 1 28 -13 A9 9 0 0 1 34 0 Z" fill={farbe} />
      <path d="M-34 0 A11 11 0 0 1 -37 -6 H36 A9 9 0 0 1 34 0 Z" fill={tief} />
    </g>
  );
}

interface Bild {
  himmel: string;
  /** The paler air over the horizon. */
  dunst: string;
  wolke?: [string, string];
  /** Sun, moon or planet. */
  gestirn: ReactNode;
  fern: (b: number) => ReactNode;
  /** The hills in the middle: how high, how long. */
  mitte?: { hoch: number; lang: number };
  /** What stands on them (a planet does not); nothing where water is. */
  steht?: DekoArt[];
}

const Sonne = ({ r = 17, farbe = P.goldHell, hof = P.gelbHell }: { r?: number; farbe?: string; hof?: string }) => (
  <>
    <circle r={r * 1.55} fill={hof} opacity={0.45} />
    <circle r={r} fill={farbe} />
  </>
);

const BILD: Record<WeltId, Bild> = {
  wiese: {
    himmel: P.himmel,
    dunst: P.schnee,
    wolke: [P.wolkeHell, P.wolke],
    gestirn: <Sonne />,
    fern: (b) => (
      <>
        {gipfel(b, 118, 84, 128, 3).map((g) => (
          <g key={g.x}>
            <path d={spitz(g)} fill={P.putzBlauTief} />
            <path d={schatten(g)} fill={P.schieferHell} opacity={0.55} />
            <path d={kappe(g, 0.26)} fill={P.wolkeHell} />
          </g>
        ))}
        <path d={huegel(b, 150, -48, 26, 5)} fill={P.putzMintTief} />
      </>
    ),
  },
  wueste: {
    himmel: P.putzHell,
    dunst: P.putzGelb,
    gestirn: <Sonne r={24} farbe={P.goldHell} hof={P.gelbHell} />,
    fern: (b) => (
      <>
        {gipfel(b, 210, 62, 104, 4).map((g, i) => (
          // Table mountains with bands of rock.
          <g key={g.x}>
            <path d={`M${f1(g.x - g.w * 0.52)} -20 L${f1(g.x - g.w * 0.36)} ${f1(g.y)} H${f1(g.x + g.w * 0.28)} L${f1(g.x + g.w * 0.5)} -20 Z`} fill={P.orangeHell} />
            <path d={`M${f1(g.x + g.w * 0.06)} ${f1(g.y)} H${f1(g.x + g.w * 0.28)} L${f1(g.x + g.w * 0.5)} -20 H${f1(g.x + g.w * 0.16)} Z`} fill={P.fellHell} />
            {i % 2 === 0 && <path d={`M${f1(g.x - g.w * 0.42)} ${f1(g.y * 0.7)} H${f1(g.x + g.w * 0.06)} V${f1(g.y * 0.7 + 6)} H${f1(g.x - g.w * 0.44)} Z`} fill={P.fellHell} opacity={0.6} />}
          </g>
        ))}
        <path d={huegel(b, 190, -40, 30, 8)} fill={P.goldHell} />
      </>
    ),
  },
  schnee: {
    himmel: P.eis,
    dunst: P.eisHell,
    wolke: [P.weiss, P.eisHell],
    gestirn: <Sonne r={14} farbe={P.weiss} hof={P.eisHell} />,
    fern: (b) => (
      <>
        {gipfel(b, 92, 88, 142, 11).map((g) => (
          <g key={g.x}>
            <path d={spitz({ ...g, w: g.w * 0.86 })} fill={P.eisTief} />
            <path d={schatten({ ...g, w: g.w * 0.86 })} fill={P.schieferHell} />
            <path d={kappe({ ...g, w: g.w * 0.86 }, 0.4)} fill={P.weiss} />
          </g>
        ))}
        <path d={huegel(b, 130, -46, 24, 6)} fill={P.eis} />
      </>
    ),
  },
  strand: {
    himmel: P.himmel,
    dunst: P.schnee,
    wolke: [P.wolkeHell, P.wolke],
    gestirn: <Sonne r={19} />,
    mitte: { hoch: 3, lang: 34 },
    fern: (b) => (
      <>
        {gipfel(b, 330, 22, 46, 7).map((g, i) => (
          <g key={g.x} transform={`translate(${f1(g.x)} -66)`}>
            <path d={`M-62 0 C-40 ${f1(g.y * 0.7)} -16 ${f1(g.y)} 4 ${f1(g.y)} C28 ${f1(g.y)} 40 -8 66 0 Z`} fill={i % 2 ? P.blattHell : P.putzMintTief} />
            <path d={`M4 ${f1(g.y)} C28 ${f1(g.y)} 40 -8 66 0 H18 C24 -10 12 ${f1(g.y * 0.8)} 4 ${f1(g.y)} Z`} fill={P.wieseTief} opacity={0.45} />
          </g>
        ))}
        <path d={`M0 -68 H${b} V${BODEN} H0 Z`} fill={P.wasserTief} />
        {Array.from({ length: Math.ceil(b / 170) }, (_, i) => (
          <path key={i} d={`M${i * 170 + 40} ${-58 + (i % 3) * 7} h${30 + (i % 2) * 18}`} stroke={P.wasser} strokeWidth={3} strokeLinecap="round" />
        ))}
        {Array.from({ length: Math.ceil(b / 420) }, (_, i) => (
          <g key={i} transform={`translate(${i * 420 + 190} -56)`}>
            <path d="M-17 -3 H17 L11 6 H-11 Z" fill={P.rot} />
            <path d="M-1 -6 V-36 L-15 -8 Z" fill={P.wolkeHell} />
            <path d="M2 -6 V-32 L15 -8 Z" fill={P.wolke} />
          </g>
        ))}
      </>
    ),
  },
  vulkan: {
    himmel: P.dunkel,
    dunst: P.ziegelTief,
    wolke: [P.kammerHell, P.dunkelHell],
    gestirn: null,
    fern: (b) => (
      <>
        {gipfel(b, 250, 104, 134, 9).map((g) => (
          <g key={g.x}>
            <path d={`M${f1(g.x - g.w * 0.62)} -20 L${f1(g.x - 20)} ${f1(g.y)} H${f1(g.x + 20)} L${f1(g.x + g.w * 0.62)} -20 Z`} fill={P.dunkelHell} />
            <path d={`M${f1(g.x + 6)} ${f1(g.y)} H${f1(g.x + 20)} L${f1(g.x + g.w * 0.62)} -20 H${f1(g.x + 34)} Z`} fill={P.kammerTief} />
            {/* The glow in the crater and the stream that runs down. */}
            <path d={`M${f1(g.x - 20)} ${f1(g.y)} H${f1(g.x + 20)} L${f1(g.x + 15)} ${f1(g.y + 9)} L${f1(g.x + 7)} ${f1(g.y + 5)} L${f1(g.x + 3)} ${f1(g.y + 44)} L${f1(g.x - 5)} ${f1(g.y + 30)} L${f1(g.x - 9)} ${f1(g.y + 8)} L${f1(g.x - 17)} ${f1(g.y + 11)} Z`} fill={P.lava} />
            <path d={`M${f1(g.x - 15)} ${f1(g.y)} H${f1(g.x + 13)} L${f1(g.x)} ${f1(g.y + 7)} Z`} fill={P.lavaHell} />
          </g>
        ))}
        <path d={gipfel(b, 74, 40, 72, 13).map((g) => spitz({ ...g, w: g.w * 0.8 })).join(' ')} fill={P.kammer} />
      </>
    ),
  },
  weltall: {
    himmel: P.nachtTief,
    dunst: P.nacht,
    steht: ['tanne', 'busch', 'stein', 'busch'],
    gestirn: (
      <g transform="rotate(-18)">
        <circle r={20} fill={P.orangeHell} />
        <path d="M-19 6 A20 20 0 0 0 19 6 A20 20 0 0 1 -19 6 Z" fill={P.orange} />
        <path d="M-19.5 -4 Q0 2 19.5 -4 L19.8 2 Q0 8 -19.8 2 Z" fill={P.fellHell} />
        <path d="M-20 -3 C-44 6 -30 12 0 8 C30 4 44 -6 20 -5" fill="none" stroke={P.goldHell} strokeWidth={4.5} strokeLinecap="round" />
      </g>
    ),
    fern: (b) => (
      <>
        {Array.from({ length: Math.ceil(b / 34) }, (_, i) => (
          <circle key={i} cx={f1(i * 34 + 20 * wuerfel(i, 2))} cy={f1(-84 - 130 * wuerfel(i, 5))} r={i % 5 ? 1.5 : 2.6} fill={i % 3 ? P.weiss : P.gelbHell} />
        ))}
        <path d={huegel(b, 170, -56, 34, 12)} fill={P.lilaTief} />
        {gipfel(b, 210, 40, 56, 15).map((g) => (
          <ellipse key={g.x} cx={f1(g.x)} cy={f1(g.y + 6)} rx={19} ry={5} fill={P.nacht} />
        ))}
      </>
    ),
  },
  wald: {
    himmel: P.putzMint,
    dunst: P.putzMintHell,
    wolke: [P.wolkeHell, P.putzMintHell],
    gestirn: <Sonne r={16} farbe={P.gelbHell} hof={P.weiss} />,
    fern: (b) => (
      <>
        <path d={tannen(b, 30, 74, 118, 3)} fill={P.putzMintTief} />
        <path d={huegel(b, 150, -44, 14, 5)} fill={P.wieseTief} />
        <path d={tannen(b, 46, 42, 78, 8, -38)} fill={P.wieseTief} />
      </>
    ),
  },
  turm: {
    himmel: P.putzLila,
    dunst: P.putzLilaHell,
    wolke: [P.wolkeHell, P.wolke],
    gestirn: <Sonne r={15} farbe={P.weiss} hof={P.putzLilaHell} />,
    fern: (b) => (
      <>
        {gipfel(b, 104, 74, 130, 17).map((g) => (
          <g key={g.x}>
            <path d={spitz({ ...g, w: g.w * 0.48 })} fill={P.putzLilaTief} />
            <path d={schatten({ ...g, w: g.w * 0.48 })} fill={P.kammerHell} opacity={0.5} />
          </g>
        ))}
        <path d={huegel(b, 140, -46, 22, 4)} fill={P.wolkeTief} />
      </>
    ),
  },
};

export const himmelVon = (welt: WeltId) => BILD[welt].himmel;

/** One strip of `b` units. The hero starts at x = `ab`; there the near things keep out of his way. */
export function PanoramaStreifen({ welt, art, b, ab }: { welt: WeltId; art: Streifen; b: number; ab: number }) {
  const w = WELTEN[welt];
  const bild = BILD[welt];
  if (art === 'wolken') {
    return (
      <>
        <path d={huegel(b, 260, -96, 46, 21)} fill={bild.dunst} />
        <g transform={`translate(${f1(ab + 128)} -132)`}>{bild.gestirn}</g>
        {bild.wolke && Array.from({ length: Math.ceil(b / 190) }, (_, i) => <Wolke key={i} x={i * 190 + 70 * wuerfel(i, 31)} y={-118 - 62 * wuerfel(i, 32)} k={0.6 + 0.5 * wuerfel(i, 33)} farbe={bild.wolke![0]} tief={bild.wolke![1]} />)}
      </>
    );
  }
  if (art === 'fern') return <>{bild.fern(b)}</>;
  if (art === 'mitte') {
    const m = bild.mitte ?? { hoch: 22, lang: 210 };
    const wasser = welt === 'strand';
    return (
      <>
        <path d={huegel(b, m.lang, wasser ? -36 : -30, m.hoch, 41)} fill={w.flecken} />
        {wasser
          ? Array.from({ length: Math.ceil(b / 120) }, (_, i) => <path key={i} d={`M${i * 120 + 60 * wuerfel(i, 5)} ${f1(-28 + 8 * wuerfel(i, 6))} q9 -6 18 0 q9 6 18 0`} fill="none" stroke={P.wasserHell} strokeWidth={3} strokeLinecap="round" />)
          : Array.from({ length: Math.ceil(b / 74) }, (_, i) => {
              const steht = bild.steht ?? ['baum', 'tanne', 'baum', 'busch'];
              const Ding = w.deko[steht[Math.floor(steht.length * wuerfel(i, 42))]];
              return (
                <g key={i} transform={`translate(${f1(i * 74 + 40 * wuerfel(i, 43))} ${f1(-24 - 6 * wuerfel(i, 44))}) scale(${(0.5 + 0.22 * wuerfel(i, 45)).toFixed(2)})`}>
                  <Ding />
                </g>
              );
            })}
      </>
    );
  }
  if (art === 'weg') {
    return (
      <>
        <path d={huegel(b, 160, -13, 9, 51)} fill={w.boden} />
        {Array.from({ length: Math.ceil(b / 118) }, (_, i) => {
          const x = i * 118 + 54 * wuerfel(i, 52);
          const Ding = [welt === 'weltall' ? w.deko.busch : w.deko.baum, w.deko.busch, w.deko.blume, w.deko.tanne, w.deko.stein, w.deko.blume][Math.floor(6 * wuerfel(i, 53))];
          const gross = Ding === w.deko.baum || Ding === w.deko.tanne;
          // Nothing tall right where the round begins: the hero stands there.
          if (gross && Math.abs(x - ab) < 70) return null;
          return (
            <g key={i} transform={`translate(${f1(x)} -15) scale(${(gross ? 0.84 + 0.2 * wuerfel(i, 54) : 0.86).toFixed(2)})`}>
              <Ding />
            </g>
          );
        })}
        {/* The trail from edge to edge, trodden, not built: uneven edges, pebbles instead of a line. */}
        <path d={huegel(b, 74, -7, 4, 71)} fill={w.wegRand} />
        <path d={huegel(b, 74, -4.5, 4, 71)} fill={w.weg} />
        {Array.from({ length: Math.ceil(b / 44) }, (_, i) => (
          <ellipse key={i} cx={f1(i * 44 + 30 * wuerfel(i, 72))} cy={f1(-1 + 9 * wuerfel(i, 73))} rx={f1(3 + 6 * wuerfel(i, 74))} ry={1.8} fill={w.wegLinie} />
        ))}
        <path d={huegel(b, 88, 17, 5, 75)} fill={w.wegRand} />
        <path d={huegel(b, 88, 20, 5, 75)} fill={w.boden} />
        {Array.from({ length: Math.ceil(b / 96) }, (_, i) => (
          <ellipse key={i} cx={f1(i * 96 + 50 * wuerfel(i, 56))} cy={f1(26 + 8 * wuerfel(i, 57))} rx={f1(16 + 18 * wuerfel(i, 58))} ry={3.6} fill={welt === 'strand' ? P.sandHell : w.flecken} opacity={0.7} />
        ))}
      </>
    );
  }
  // Close to the eye: tufts and stones that rush past below the path.
  return (
    <>
      {Array.from({ length: Math.ceil(b / 330) }, (_, i) => {
        const x = 150 + i * 330 + 130 * wuerfel(i, 61);
        const [r, s] = [22 + 12 * wuerfel(i, 62), 15 + 9 * wuerfel(i, 63)];
        return (
          <g key={i} {...flaeche(welt === 'strand' ? P.sandTief : w.bodenTief, 0)}>
            <circle cx={f1(x)} cy={BODEN + 4} r={f1(r)} />
            <circle cx={f1(x + r)} cy={BODEN + 6} r={f1(s)} />
            <circle cx={f1(x - r * 0.95)} cy={BODEN + 8} r={f1(s * 0.9)} />
          </g>
        );
      })}
    </>
  );
}
