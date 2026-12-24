// The smithy (schmiede.ts; 23.12.2026): two things of one rarity on the anvil, three strokes, one random new thing of the
// next rarity. The server draws. Worn things, things in the room and story things are not offered.
import { useEffect, useMemo, useRef, useState } from 'react';
import { SELTENHEITEN } from '../teile';
import { readAussen, readInnen } from '../moebel';
import { schmiedbar, schmiedeZiele, ware, wareId, wareName, wareSelten, type Ware } from '../schmiede';
import { besuch, lqText, schmieden } from '../server';
import type { Stand } from '../types';
import { P } from '../figuren/stil';
import { amboss } from '../figuren/dorfneu';
import { MoebelBild } from '../figuren/moebel';
import { PERSONEN } from '../quests';
import { AvatarBild } from './avatar';
import { Meldung, SeitenKopf, Seltenheit, WareBild, type Aktion } from './Held';
import { konfettiHolen, salveAus } from './konfetti';
import { brumm } from './feder';
import { tonAn } from './speicher';
import { ton } from './ton';
import { ruhig } from '../figuren/Figur';
import './dorfzwei.css';

const SCHLAG = 420;
const warte = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

export const DingBild = ({ w, stand }: { w: Ware; stand: Stand }) => (w.art === 'moebel' ? <MoebelBild id={w.moebel.id} /> : <WareBild teil={w.teil} avatar={stand.avatar} />);

export function SchmiedeSeite({ stand, aktion, setStand, platz, onZurueck, zurueck }: { stand: Stand; aktion: Aktion; setStand: (s: Stand) => void; platz: number | null; onZurueck: () => void; zurueck?: string }) {
  const [raum, setRaum] = useState<string[]>([]);
  const [s, setS] = useState<number | null>(null);
  const [wahl, setWahl] = useState<string[]>([]);
  const [msg, setMsg] = useState('');
  const [phase, setPhase] = useState<'legen' | 'schlag' | 'da'>('legen');
  const [neu, setNeu] = useState<Ware | null>(null);
  const szene = useRef<HTMLDivElement>(null);
  const lebt = useRef(true);
  useEffect(() => {
    lebt.current = true;
    konfettiHolen();
    // What stands in the own room is in use; without an answer the server still refuses it.
    if (platz !== null)
      aktion((t) => besuch(t, platz)).then(
        (b) => lebt.current && setRaum([...readInnen(b.innen, b.haus).dinge.map((d) => d[0]), ...readAussen(b.aussen).filter((x): x is string => !!x)]),
        () => {},
      );
    return () => void (lebt.current = false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const alles = useMemo(() => schmiedbar(stand, raum), [stand, raum]);
  const je = [0, 1, 2, 3].map((x) => alles.filter((w) => wareSelten(w) === x));
  // Opens at the first rarity with two things.
  const stufe = s ?? Math.max(0, je.findIndex((l) => l.length >= 2));
  const ziele = schmiedeZiele(stand, stufe);
  const gelegt = wahl.map((id) => ware(id)).filter((w): w is Ware => !!w);

  const tippen = (id: string) => {
    if (phase === 'schlag') return;
    ton('tipp');
    setMsg('');
    if (phase === 'da') setPhase('legen');
    setWahl((alt) => (alt.includes(id) ? alt.filter((x) => x !== id) : [...alt.slice(-1), id]));
  };
  const los = async () => {
    if (wahl.length !== 2) return;
    setMsg('');
    setPhase('schlag');
    const anfrage = aktion((t) => schmieden(t, wahl[0], wahl[1]));
    // handled below; without this a quick refusal counts as unhandled while the hammer swings
    anfrage.catch(() => {});
    if (!ruhig())
      for (let i = 0; i < 3 && lebt.current; i++) {
        await warte(SCHLAG);
        ton('muenze');
        brumm(20, tonAn());
        salveAus(szene.current?.querySelector('.lqd-amboss-punkt') ?? null, 14, true);
      }
    try {
      const r = await anfrage;
      setStand(r.stand);
      setNeu(ware(r.teil ?? r.moebel ?? '') ?? null);
      setWahl([]);
      setPhase('da');
      ton('truhe');
      window.setTimeout(() => salveAus(szene.current, 40), 80);
    } catch (e) {
      setMsg(lqText(e));
      setPhase('legen');
    }
  };

  return (
    <div className="lqd-schmiede">
      <SeitenKopf titel="Schmiede" onZurueck={onZurueck} zurueck={zurueck} kicker="Aus zwei mach eins" />
      <div className={`lqd-esse ${phase}`} ref={szene}>
        <svg viewBox="0 0 360 200" className="lqd-esse-bild" aria-hidden>
          <rect width="360" height="200" fill={P.dunkelTief} />
          {[0, 1, 2, 3, 4].map((r) => Array.from({ length: 7 }, (_, i) => <rect key={`${r}/${i}`} x={i * 60 - (r % 2) * 30} y={r * 32} width="56" height="28" rx="5" fill={(i + r) % 3 ? P.dunkel : P.dunkelHell} opacity={0.55} />))}
          <rect y="160" width="360" height="40" fill={P.lederTief} />
          <rect y="160" width="360" height="5" fill={P.leder} />
          <path d="M20 162 V74 Q20 34 70 34 Q120 34 120 74 V162Z" fill={P.grauTief} />
          <path d="M32 162 V80 Q32 48 70 48 Q108 48 108 80 V162Z" fill={P.dunkelTief} />
          <g className="lq-flamme lqd-feuer" style={{ transformOrigin: '70px 158px' }}>
            <path d="M70 160 Q34 146 48 104 Q54 122 62 118 Q58 90 74 70 Q104 112 92 134 Q100 128 100 120 Q108 152 70 160Z" fill={P.lava} />
            <path d="M70 160 Q48 150 58 124 Q64 134 68 128 Q68 112 76 102 Q92 134 84 150 Q80 160 70 160Z" fill={P.lavaHell} />
            <path d="M70 160 Q60 154 68 138 Q80 150 74 160Z" fill={P.gelbHell} />
          </g>
          <path d="M26 162 H114 L108 150 H32Z" fill={P.lederTief} />
          {amboss([196, 172], 2.7)}
          <circle className="lqd-amboss-punkt" cx={190} cy={104} r={1} fill="none" />
          <g className="lqd-hammer" style={{ transformOrigin: '262px 118px' }}>
            <path d="M262 118 L214 84" stroke={P.holz} strokeWidth={9} strokeLinecap="round" />
            <path d="M196 88 L216 60 L232 71 L212 99Z" fill={P.metall} />
            <path d="M204 93.500 L224 65.500 L232 71 L212 99Z" fill={P.metallTief} />
          </g>
        </svg>
        <AvatarBild avatar={{ ...PERSONEN.bruno.avatar!, hintergrund: '', werkzeug: '' }} className="lqd-bruno" lebendig />
        {phase === 'da' && neu && (
          <div className={`lqd-ergebnis lq-glanz-s-${wareSelten(neu)}`} role="status">
            <DingBild w={neu} stand={stand} />
          </div>
        )}
      </div>
      <Meldung text={msg} />
      {phase === 'da' && neu ? (
        <div className="lqd-neu">
          <Seltenheit s={wareSelten(neu)} />
          <h2>{wareName(neu)}</h2>
          <p className="lq-klein">{neu.art === 'moebel' ? 'Wartet in deinem Haus auf einen Platz.' : 'Du findest es bei deinem Helden.'}</p>
        </div>
      ) : (
        <div className="lqd-plaetze" role="group" aria-label="Auf dem Amboss">
          {[0, 1].map((i) => (
            <button key={i} type="button" className="lqd-platz" disabled={!gelegt[i] || phase === 'schlag'} onClick={() => gelegt[i] && tippen(wareId(gelegt[i]))} aria-label={gelegt[i] ? `${wareName(gelegt[i])} wieder wegnehmen` : 'Leerer Platz'}>
              {gelegt[i] ? <DingBild w={gelegt[i]} stand={stand} /> : <span>{i + 1}</span>}
            </button>
          ))}
          <span className="lqd-pfeil" aria-hidden>
            →
          </span>
          <span className={`lqd-platz lqd-ziel lq-s-${stufe + 1}`}>
            <b>?</b>
            <small>{SELTENHEITEN[stufe + 1].kurz}</small>
          </span>
        </div>
      )}
      <button type="button" className="lq-knopf lq-gold" disabled={wahl.length !== 2 || phase === 'schlag' || ziele < 1} aria-busy={phase === 'schlag'} onClick={() => void los()}>
        {phase === 'schlag' ? 'Bruno schmiedet …' : 'Schmieden'}
      </button>
      <p className="lq-klein lq-mitte">
        {ziele < 1
          ? `In der Seltenheit „${SELTENHEITEN[stufe + 1].name}“ hast du schon alles.`
          : wahl.length === 2
            ? 'Beide Dinge sind danach weg. Dafür bekommst du ein neues, das du noch nicht hast.'
            : 'Lege zwei Dinge derselben Seltenheit auf den Amboss.'}
      </p>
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
              <button key={id} type="button" className={`lqd-ware lq-s-${stufe}`} aria-pressed={wahl.includes(id)} disabled={phase === 'schlag'} onClick={() => tippen(id)}>
                <DingBild w={w} stand={stand} />
                <span>{wareName(w)}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <p className="lq-leer">Hier ist nichts zum Schmieden. Truhen bringen Nachschub.</p>
      )}
      <p className="lq-klein lq-mitte">Was du trägst, was in deinem Haus steht und was aus Geschichten kommt, ist geschützt und steht nicht hier.</p>
    </div>
  );
}
