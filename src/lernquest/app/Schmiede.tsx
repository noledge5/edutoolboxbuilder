// The smithy (schmiede.ts; 23.12.2026, as a scene since 24.12.2026): two things of one rarity fly onto the anvil, the hero and
// Bruno strike in turn (every tap a stroke), the things glow and become one lump, out of which one random new thing of the
// next rarity jumps. The server draws. Worn things, things in the room and story things are not offered.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { SELTENHEITEN } from '../teile';
import { readAussen, readInnen } from '../moebel';
import { schmiedbar, schmiedeZiele, ware, wareId, wareName, wareSelten, type Ware } from '../schmiede';
import { besuch, lqText, schmieden } from '../server';
import type { Stand } from '../types';
import { P } from '../figuren/stil';
import { ESSE, EsseAmboss, EsseBoden, EsseFeuer, EsseWand, Glutklumpen } from '../figuren/esse';
import { LICHT } from '../figuren/truhe';
import { MoebelBild } from '../figuren/moebel';
import { PERSONEN } from '../quests';
import { Buehne, Ebene, Stelle, type BuehneGriff } from './Buehne';
import { Fuchs } from './Fuchs';
import { Meldung, Seltenheit, WareBild, type Aktion } from './Held';
import { HeldFigur, nurAlsBild } from './heldVektor';
import { Schaustueck } from './Schaustueck';
import { ZurueckKnopf } from './ZurueckKnopf';
import { brumm, flieg, LEBENDIG, spiele } from './feder';
import { tonAn } from './speicher';
import { ton } from './ton';
import { ruhig } from '../figuren/Figur';
import './dorfzwei.css';
import './schmiede.css';

/** In the move „schlag“ the hammer lands after so many ms. */
const TREFFER = 378;
const SCHLAEGE = 3;
/** Nobody has to tap: the next stroke comes by itself after so many ms. */
const VON_SELBST = 800;
/** Where the two things lie on the anvil. */
const PLATZ = [154, 212] as const;
const BRUNO = { ...PERSONEN.bruno.avatar!, hintergrund: '' };

export const DingBild = ({ w, stand }: { w: Ware; stand: Stand }) => (w.art === 'moebel' ? <MoebelBild id={w.moebel.id} /> : <WareBild teil={w.teil} avatar={stand.avatar} />);

/** The new thing jumps off the anvil into its light. */
function Neues({ w, stand }: { w: Ware; stand: Stand }) {
  const el = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const h = el.current?.offsetHeight ?? 0;
    const a = spiele(el.current, [{ transform: `translateY(${h * 0.75}px) scale(0.1, 0.3) rotate(-160deg)` }, { transform: 'none' }], LEBENDIG);
    return () => a?.cancel();
  }, [w]);
  return (
    <Stelle ref={el} x={ESSE.mitte} y={98} b={92} aria-hidden>
      <div className="lqs-schwebt">
        <Schaustueck teil={w.art === 'moebel' ? undefined : w.teil} moebel={w.art === 'moebel' ? w.moebel.id : null} avatar={stand.avatar} />
      </div>
    </Stelle>
  );
}

export function SchmiedeSeite({ stand, aktion, setStand, platz, onZurueck, zurueck }: { stand: Stand; aktion: Aktion; setStand: (s: Stand) => void; platz: number | null; onZurueck: () => void; zurueck?: string }) {
  const [raum, setRaum] = useState<string[]>([]);
  const [s, setS] = useState<number | null>(null);
  const [wahl, setWahl] = useState<string[]>([]);
  const [msg, setMsg] = useState('');
  const [phase, setPhase] = useState<'legen' | 'schlag' | 'da'>('legen');
  const [neu, setNeu] = useState<Ware | null>(null);
  /** Strokes that have landed, and whose turn it is (counts up, so the same move starts over). */
  const [schlaege, setSchlaege] = useState(0);
  const [hieb, setHieb] = useState(0);
  const buehne = useRef<BuehneGriff>(null);
  const lebt = useRef(true);
  const uhren = useRef<number[]>([]);
  const lauf = useRef<{ n: number; frei: boolean; uhr: number; ende: () => void } | null>(null);
  const nach = (ms: number, f: () => void) => {
    const u = window.setTimeout(f, ms);
    uhren.current.push(u);
    return u;
  };
  useEffect(() => {
    lebt.current = true;
    // What stands in the own room is in use; without an answer the server still refuses it.
    if (platz !== null)
      aktion((t) => besuch(t, platz)).then(
        (b) => lebt.current && setRaum([...readInnen(b.innen, b.haus).dinge.map((d) => d[0]), ...readAussen(b.aussen).filter((x): x is string => !!x)]),
        () => {},
      );
    return () => {
      lebt.current = false;
      uhren.current.forEach((u) => window.clearTimeout(u));
      // What the server answers still counts for the child who has left.
      lauf.current?.ende();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const alles = useMemo(() => schmiedbar(stand, raum), [stand, raum]);
  const je = [0, 1, 2, 3].map((x) => alles.filter((w) => wareSelten(w) === x));
  // Opens at the first rarity with two things.
  const stufe = s ?? Math.max(0, je.findIndex((l) => l.length >= 2));
  const ziele = schmiedeZiele(stand, stufe);
  const gelegt = wahl.map((id) => ware(id)).filter((w): w is Ware => !!w);

  const tippen = (id: string, kachel?: HTMLElement) => {
    if (phase === 'schlag') return;
    ton(wahl.includes(id) ? 'zuruecklegen' : 'moebel');
    setMsg('');
    if (phase === 'da') setPhase('legen');
    const da = wahl.includes(id);
    const neue = da ? wahl.filter((x) => x !== id) : [...wahl.slice(-1), id];
    setWahl(neue);
    if (da) return;
    const ziel = document.querySelectorAll('.lqs-platz')[neue.indexOf(id)]?.getBoundingClientRect();
    if (ziel) flieg(kachel?.querySelector('svg, img'), { x: ziel.left + ziel.width / 2, y: ziel.top + ziel.height / 2, breite: ziel.width * 0.8 }, 280);
  };

  /** One stroke: the hero, Bruno, then both together. */
  const hauen = () => {
    const l = lauf.current;
    if (!l?.frei || l.n >= SCHLAEGE) return;
    l.frei = false;
    window.clearTimeout(l.uhr);
    const n = ++l.n;
    setHieb(n);
    nach(TREFFER, () => {
      const b = buehne.current;
      setSchlaege(n);
      ton('hammer', n - 1);
      brumm(14 + n * 8, tonAn());
      b?.stoss(3 + n * 1.6);
      b?.wirf(
        { art: 'funke', n: 8 + n * 7, x: ESSE.mitte, y: ESSE.platte - 8, winkel: -90, faecher: 74, tempo: 250 + n * 60, r: 5 + n, farben: [P.lavaHell, P.gelbHell, P.lava] },
        { art: 'splitter', n: 3 + n * 2, x: ESSE.mitte, y: ESSE.platte - 8, winkel: -90, faecher: 80, tempo: 220, r: 3.5, farben: [P.lava, P.lavaTief], grund: 256 },
      );
      if (n === SCHLAEGE) nach(460, l.ende);
      else
        nach(130, () => {
          l.frei = true;
          l.uhr = nach(VON_SELBST, hauen);
        });
    });
  };
  const los = async () => {
    if (wahl.length !== 2 || phase !== 'legen') return;
    setMsg('');
    setPhase('schlag');
    setSchlaege(0);
    const anfrage = aktion((t) => schmieden(t, wahl[0], wahl[1], !!stand.anbauten));
    // A refusal is told below; it also ends the hammering.
    anfrage.catch(() => lauf.current?.ende());
    if (!ruhig())
      await new Promise<void>((ende) => {
        lauf.current = { n: 0, frei: true, uhr: 0, ende };
        hauen();
      });
    lauf.current = null;
    try {
      const r = await anfrage;
      setStand(r.stand);
      if (!lebt.current) return;
      const w = ware(r.teil ?? r.moebel ?? '') ?? null;
      setNeu(w);
      setWahl([]);
      setPhase('da');
      ton('truhe');
      const l = LICHT[w ? wareSelten(w) : 0];
      nach(90, () => buehne.current?.wirf({ art: 'funke', n: 26, x: ESSE.mitte, y: 110, faecher: 180, tempo: 360, r: 7, farben: [l[1], l[2], P.weiss] }));
    } catch (e) {
      uhren.current.forEach((u) => window.clearTimeout(u));
      setMsg(lqText(e));
      setPhase('legen');
    }
  };

  const da = phase === 'da' && neu;
  const licht = LICHT[neu ? wareSelten(neu) : 0];
  const hautDrauf = (wer: 'held' | 'bruno') => phase === 'schlag' && hieb > 0 && (hieb === SCHLAEGE || (hieb % 2 === 1) === (wer === 'held'));
  return (
    <section className="lqd-schmiede lq-held-raster lq-umkleide">
      <div className="lq-held-links lqs-links">
        <Buehne ref={buehne} b={ESSE.b} h={ESSE.h} className={`lqs-buehne ${phase}`} data-schlag={schlaege} onClick={hauen}>
          <Ebene tiefe={3}>
            <EsseWand />
            <EsseBoden />
          </Ebene>
          <Ebene tiefe={2}>
            <EsseFeuer />
          </Ebene>
          {da && (
            <Ebene className="lqs-licht">
              {[78, 62, 48].map((r, i) => (
                <circle key={r} cx={ESSE.mitte} cy={98} r={r} fill={licht[i]} opacity={0.55 + i * 0.15} />
              ))}
            </Ebene>
          )}
          <Ebene>
            <EsseAmboss />
          </Ebene>
          {phase === 'schlag' && schlaege > 0 && (
            <Stelle key={schlaege} x={ESSE.mitte} y={ESSE.platte} b={74} h={46} fuss className="lqs-klumpen">
              <Glutklumpen schlaege={schlaege} />
            </Stelle>
          )}
          {!(phase === 'schlag' && schlaege > 0) &&
            !da &&
            PLATZ.map((x, i) => (
              <Stelle key={i} x={x} y={ESSE.platte} b={58} fuss>
                <button type="button" className="lqs-platz" disabled={!gelegt[i] || phase === 'schlag'} onClick={() => gelegt[i] && tippen(wareId(gelegt[i]))} aria-label={gelegt[i] ? `${wareName(gelegt[i])} wieder wegnehmen` : 'Leerer Platz auf dem Amboss'}>
                  {gelegt[i] && (
                    <span key={wareId(gelegt[i])} className="lqs-ding">
                      <DingBild w={gelegt[i]} stand={stand} />
                    </span>
                  )}
                </button>
              </Stelle>
            ))}
          <Stelle x={58} y={262} b={172} fuss aria-hidden>
            {nurAlsBild(stand.avatar) ? (
              <Fuchs pose={da ? 'jubeln' : 'stehen'} groesse={200} hut={null} />
            ) : (
              <HeldFigur key={hautDrauf('held') ? hieb : 'ruht'} avatar={{ ...stand.avatar, werkzeug: 'hammer' }} ohneTier pose={da ? 'jubeln' : 'stehen'} animation={hautDrauf('held') ? 'schlag' : da ? 'jubeln' : undefined} blick={[0.9, 0.3]} />
            )}
          </Stelle>
          <Stelle x={306} y={262} b={172} fuss aria-hidden>
            <HeldFigur key={hautDrauf('bruno') ? hieb : 'ruht'} avatar={BRUNO} spiegeln pose={da ? 'jubeln' : 'stehen'} animation={hautDrauf('bruno') ? 'schlag' : da ? 'jubeln' : wahl.length === 2 && phase === 'legen' ? 'nicken' : undefined} blick={[0.9, 0.3]} />
          </Stelle>
          {da && <Neues w={neu} stand={stand} />}
        </Buehne>
        <ZurueckKnopf wohin={zurueck ?? 'Zum Dorf'} onClick={onZurueck} />
        <div className="lq-hb-schild" role="status">
          <strong>{da ? wareName(neu) : 'Schmiede'}</strong>
          {da ? <Seltenheit s={wareSelten(neu)} /> : <span className="lq-hb-stufe">Aus zwei mach eins</span>}
        </div>
      </div>
      <div className="lq-held-rechts">
        <h1 className="lq-unsichtbar">Schmiede</h1>
        <Meldung text={msg} />
        <div className="lq-umschalter lqd-seltenheiten" role="tablist" aria-label="Seltenheit">
          {je.map((l, i) => (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={i === stufe}
              className={i === stufe ? 'an' : ''}
              disabled={phase === 'schlag'}
              onClick={() => {
                setS(i);
                setWahl([]);
                setPhase('legen');
              }}
            >
              {SELTENHEITEN[i].kurz} <small>{l.length}</small>
            </button>
          ))}
        </div>
        {je[stufe].length ? (
          <div className="lqd-waren" role="tabpanel">
            {je[stufe].map((w) => {
              const id = wareId(w);
              return (
                <button key={id} type="button" className={`lqd-ware lq-s-${stufe}`} aria-pressed={wahl.includes(id)} disabled={phase === 'schlag'} onClick={(e) => tippen(id, e.currentTarget)}>
                  <DingBild w={w} stand={stand} />
                  <span>{wareName(w)}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <p className="lq-leer">Hier ist nichts zum Schmieden. Truhen bringen Nachschub.</p>
        )}
        <p className="lq-klein">Was du trägst, was in deinem Haus steht und was aus Geschichten kommt, ist geschützt und steht nicht hier.</p>
        <div className="lq-kaufleiste lqs-leiste">
          {da ? (
            <p>{neu.art === 'moebel' ? 'Wartet in deinem Haus auf einen Platz.' : 'Du findest es bei deinem Helden.'}</p>
          ) : phase === 'schlag' ? (
            <button type="button" className="lq-knopf lq-gold" aria-busy={schlaege >= SCHLAEGE} onClick={hauen}>
              {schlaege >= SCHLAEGE ? 'Gleich …' : 'Zuschlagen!'}
            </button>
          ) : ziele < 1 ? (
            <p>In der Seltenheit „{SELTENHEITEN[stufe + 1].name}“ hast du schon alles.</p>
          ) : wahl.length === 2 ? (
            <>
              <p>
                Beide Dinge sind danach weg. Heraus kommt etwas Neues: <b>{SELTENHEITEN[stufe + 1].name}</b>
              </p>
              <button type="button" className="lq-knopf lq-gold" onClick={() => void los()}>
                Schmieden
              </button>
            </>
          ) : (
            <p>{wahl.length ? 'Noch eins derselben Seltenheit dazu.' : 'Lege zwei Dinge derselben Seltenheit auf den Amboss.'}</p>
          )}
        </div>
      </div>
    </section>
  );
}
