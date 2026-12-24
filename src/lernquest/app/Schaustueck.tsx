// One thing shown large (24.12.2026): a part of the hero, a hairstyle or a piece of furniture, alone and alive. Companions
// breathe, blink and hop, flames burn, clothes hang on a hanger, a background is a poster that unrolls. In a square box; what
// stands on the floor stands on its lower edge. For the chest, the smithy and the shop's big picture.
import { lazy, Suspense, useLayoutEffect, useRef, type ReactNode } from 'react';
import { FigurBild, Handspiegel, held, HINTERGRUENDE, ITEMS, KLEID_RAHMEN, KleidBild, KLEIDUNG, MuenzBerg, Paeckchen } from '../figuren';
import { blinzelt, tierLeben, transform } from '../figuren/bewegung';
import { ruhig, useZeit } from '../figuren/Figur';
import { TierAugenZu } from '../figuren/leben';
import { P } from '../figuren/stil';
import { STILL } from '../figuren/zeichnen';
import { frisurAusTeil, type Avatar, type Teil } from '../teile';
import { aussehenVon, hatVektor, nurAlsBild } from './heldVektor';
import { WareBild } from './Held';
import './truhe.css';

const moebelHolen = () => import('../figuren/moebel');
/** Fetches the drawings of the furniture before they are needed. */
export const moebelVorholen = () => void moebelHolen().catch(() => {});
const MoebelBild = lazy(async () => ({ default: (await moebelHolen()).MoebelBild }));

/** A thing in a square; `fuss`: it stands on the lower edge. */
function Quadrat({ rahmen: [x, y, w, h], fuss = false, luft = 1.08, children }: { rahmen: readonly [number, number, number, number]; fuss?: boolean; luft?: number; children: ReactNode }) {
  const s = Math.max(w, h) * luft;
  return (
    <svg viewBox={`${x + w / 2 - s / 2} ${fuss ? y + h - s : y + h / 2 - s / 2} ${s} ${s}`} aria-hidden focusable="false">
      {children}
    </svg>
  );
}

/** A companion on its own feet: breathes, hops now and then, blinks. */
function Tier({ id, lebt }: { id: string; lebt: boolean }) {
  const i = ITEMS.find((x) => x.id === id);
  const an = lebt && !ruhig();
  const zeit = useZeit(an, 1, id, undefined, 0);
  if (!i) return null;
  const l = tierLeben(zeit);
  const auf = 1 + Math.min(0, l.schieben[1]) / 40;
  return (
    <Quadrat rahmen={i.rahmen} fuss luft={1.02}>
      <ellipse cx={0} cy={1} rx={Math.min(32, i.rahmen[2] * 0.42) * auf} ry={4.4 * auf} fill={P.schatten} opacity={0.3 * auf} />
      <g transform={an ? transform(l, [0, 0]) || undefined : undefined}>
        <TierAugenZu.Provider value={an && blinzelt(zeit + 1.2)}>{i.zeichnung(an ? zeit : STILL)}</TierAugenZu.Provider>
      </g>
    </Quadrat>
  );
}

/** A hat or a tool; flames, sparkles and gems move. */
function Ding({ id, lebt }: { id: string; lebt: boolean }) {
  const i = ITEMS.find((x) => x.id === id);
  const an = lebt && !!i?.bewegt && !ruhig();
  const zeit = useZeit(an, 1, id, undefined, 0);
  if (!i) return null;
  return <Quadrat rahmen={i.rahmen}>{i.zeichnung(an ? zeit : STILL)}</Quadrat>;
}

/** The own hero looks out of a hand mirror with new eyes or new hair, awake. `s`: how large the head is in the glass. */
function Spiegelbild({ avatar, lebt, s, y }: { avatar: Avatar; lebt: boolean; s: number; y: number }) {
  return (
    <svg viewBox="-90 -72 180 180" aria-hidden focusable="false">
      <Handspiegel>
        <g transform={`scale(${s}) translate(-120 ${-y})`}>
          <FigurBild figur={held(aussehenVon(avatar))} breite={240} lebendig={lebt} />
        </g>
      </Handspiegel>
    </svg>
  );
}

const POSTER = 240;
/** How long the poster takes to unroll, in ms (Auftritt „bild“ in auftritte.ts: it hangs from 46 % of 1350 ms on). */
const ROLLT = { ab: 620, dauer: 520 };

/** A background as a poster on two rods. `rollt`: lets itself down when it appears. */
function Poster({ id, rollt }: { id: string; rollt: boolean }) {
  const bg = HINTERGRUENDE.find((h) => h.id === id);
  const bahn = useRef<HTMLSpanElement>(null);
  const bild = useRef<HTMLSpanElement>(null);
  const stab = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (!rollt || ruhig()) return;
    const zeit: KeyframeAnimationOptions = { delay: ROLLT.ab, duration: ROLLT.dauer, easing: 'cubic-bezier(0.45, 0, 0.35, 1.15)', fill: 'backwards' };
    const h = bahn.current?.clientHeight ?? 0;
    // Only transforms: the window slides down while the picture in it stays where it is.
    const alle = [
      bahn.current?.animate?.([{ transform: 'translateY(-100%)' }, { transform: 'none' }], zeit),
      bild.current?.animate?.([{ transform: 'translateY(100%)' }, { transform: 'none' }], zeit),
      stab.current?.animate?.([{ transform: `translateY(${-h}px)` }, { transform: 'none' }], zeit),
    ];
    return () => alle.forEach((a) => a?.cancel());
  }, [rollt, id]);
  if (!bg) return null;
  return (
    <span className="lqt-poster">
      <span className="lqt-poster-fenster">
        <span ref={bahn} className="lqt-poster-bahn">
          <span ref={bild} className="lqt-poster-bild">
            <svg viewBox={`0 0 ${POSTER} ${POSTER}`} aria-hidden focusable="false">
              {bg.zeichnung(0)}
            </svg>
          </span>
        </span>
      </span>
      <span className="lqt-stab" />
      <span ref={stab} className="lqt-stab lqt-unten" />
    </span>
  );
}

/** `fremd`: a part this app does not know yet, shown as a present. Nothing given: a heap of coins. */
export function Schaustueck({ teil, moebel, avatar = {}, lebt = true, neu = false, fremd = false }: { teil?: Teil; moebel?: string | null; avatar?: Avatar; lebt?: boolean; neu?: boolean; fremd?: boolean }) {
  if (moebel)
    return (
      <Suspense fallback={null}>
        <MoebelBild id={moebel} />
      </Suspense>
    );
  if (!teil)
    return (
      <svg viewBox="-70 -108 140 116" aria-hidden focusable="false">
        {fremd ? <Paeckchen /> : <MuenzBerg />}
      </svg>
    );
  // A picture uploaded on the teacher page and never drawn: shown as it is.
  if (teil.eigen && !hatVektor(teil)) return <WareBild teil={teil} avatar={avatar} className="lqt-bild" />;
  const an = nurAlsBild(avatar) ? {} : avatar;
  const haar = frisurAusTeil(teil.id);
  if (haar) return <Spiegelbild avatar={{ ...an, frisur: haar.id }} lebt={lebt} s={0.68} y={86} />;
  if (teil.slot === 'begleiter') return <Tier id={teil.id} lebt={lebt} />;
  if (teil.slot === 'hintergrund') return <Poster id={teil.id} rollt={neu} />;
  if (teil.slot === 'augen') return <Spiegelbild avatar={{ ...an, augen: teil.id }} lebt={lebt} s={0.9} y={86} />;
  if (teil.slot === 'kleidung' && teil.id in KLEIDUNG)
    return (
      <svg viewBox={KLEID_RAHMEN.join(' ')} aria-hidden focusable="false">
        <KleidBild id={teil.id} />
      </svg>
    );
  return <Ding id={teil.id} lebt={lebt} />;
}
