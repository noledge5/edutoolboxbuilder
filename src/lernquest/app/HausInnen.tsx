// Inside a house (23.12.2026): the own one to furnish (tap a piece, tap a place), a classmate's one to look at and to
// leave a sticker, never text. Rooms are small tile floors (moebel.ts); the server checks what is saved and owned.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { HAUS_STUFEN, hausName } from '../dorf';
import { BOEDEN, ersterPlatz, frei, GRUESSE, hatMoebel, MOEBEL, moebel, moebelPreis, RAUM_DINGE_MAX, RAUM_GROESSE, readAussen, readInnen, WAENDE, type Aussen, type Ding, type GrussArt, type Innen, type Moebel, type MoebelPlatz } from '../moebel';
import { besuch, gruessen, hausEinrichten, lqText, moebelKaufen, type Besuch } from '../server';
import type { Avatar } from '../teile';
import { titel } from '../rules';
import type { Stand } from '../types';
import { HausEinzeln } from '../figuren/haeuser';
import { isoStift } from '../figuren/iso';
import { dingBild, inReihenfolge, MoebelBild, raumRahmen, raumSchale, RAUM_MUSTER, T, WAND_H } from '../figuren/moebel';
import { SymbolBurg, SymbolKarte, SymbolStern, SymbolTruhe } from '../figuren/symbole';
import { AvatarBild } from './avatar';
import { HerzIcon, Meldung, Muenzen, MuenzIcon, SeitenKopf, Seltenheit, type Aktion } from './Held';
import { konfettiHolen, salveAus } from './konfetti';
import { brumm } from './feder';
import { tonAn } from './speicher';
import { ton } from './ton';
import './dorfzwei.css';

const s = isoStift(0, 0);
const pkt = (p: [number, number][]) => p.map((q) => q.join(',')).join(' ');

/** A free tile for whoever lives here, the front of the room first. */
function steht(innen: Innen, n: number): [number, number] {
  for (let r = 2 * (n - 1); r >= 0; r--)
    for (let x = Math.min(n - 1, r); x >= Math.max(0, r - n + 1); x--)
      if (frei(innen.dinge, ['m-hocker', x, r - x], n) && !innen.dinge.some((d) => d[0] === 'm-hocker' && d[1] === x && d[2] === r - x)) return [x, r - x];
  return [n - 1, n - 1];
}

/** Outline of the tiles a piece covers (wall: its strip of wall). */
function umriss([id, x, y]: Ding): [number, number][] {
  const m = moebel(id)!;
  if (m.platz === 'wand')
    return y === -1
      ? [s.P3(x * T, 0, 6), s.P3((x + 1) * T, 0, 6), s.P3((x + 1) * T, 0, WAND_H - 4), s.P3(x * T, 0, WAND_H - 4)]
      : [s.P3(0, y * T, 6), s.P3(0, (y + 1) * T, 6), s.P3(0, (y + 1) * T, WAND_H - 4), s.P3(0, y * T, WAND_H - 4)];
  const [w, d] = m.groesse;
  return [s.P3(x * T, y * T), s.P3((x + w) * T, y * T), s.P3((x + w) * T, (y + d) * T), s.P3(x * T, (y + d) * T)];
}

const taste = (f: () => void) => (e: KeyboardEvent) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    f();
  }
};

/** The room; with `onDing` its pieces can be picked, with `gewaehlt` the free places light up. */
export function Raum({ innen, n, avatar, titel: name, gewaehlt, onDing, onPlatz }: { innen: Innen; n: number; avatar?: Avatar; titel: string; gewaehlt?: string | null; onDing?: (id: string) => void; onPlatz?: (d: Ding) => void }) {
  const [hops, setHops] = useState<[string, number]>(['', 0]);
  const [hx, hy] = useMemo(() => steht(innen, n), [innen, n]);
  const [fx, fy] = s.P3((hx + 0.5) * T, (hy + 0.5) * T);
  const plaetze = useMemo<Ding[]>(() => {
    const m = moebel(gewaehlt);
    if (!m || !onPlatz) return [];
    const alle: Ding[] = [];
    for (let a = 0; a < n; a++) {
      if (m.platz === 'wand') alle.push([m.id, a, -1], [m.id, -1, a]);
      else for (let b = 0; b < n; b++) alle.push([m.id, a, b]);
    }
    return alle.filter((d) => frei(innen.dinge, d, n));
  }, [gewaehlt, innen, n, onPlatz]);
  const held = avatar && (
    <svg x={fx - 23} y={fy - 43} width={46} height={46} viewBox="0 0 240 240" className="lqd-bewohner" key="held">
      <AvatarBild avatar={{ ...avatar, hintergrund: '' }} lebendig />
    </svg>
  );
  const vorn = hx + hy + 1;
  let gezeichnet = false;
  const teile: ReactNode[] = [];
  for (const d of inReihenfolge(innen.dinge)) {
    const m = moebel(d[0])!;
    if (!gezeichnet && m.platz === 'boden' && d[1] + m.groesse[0] / 2 + d[2] + m.groesse[1] / 2 > vorn) {
      gezeichnet = true;
      teile.push(held);
    }
    const tippen = () => {
      setHops(([, k]) => [d[0], k + 1]);
      ton('tipp');
      onDing?.(d[0]);
    };
    const [mx, my] = umriss(d).reduce(([a, b], [x, y]) => [a + x / 4, b + y / 4], [0, 0]);
    teile.push(
      <g
        key={d[0]}
        className={`lqd-ding${gewaehlt === d[0] ? ' an' : ''}`}
        onClick={tippen}
        {...(onDing ? { role: 'button', tabIndex: 0, 'aria-label': `${m.name}${gewaehlt === d[0] ? ', ausgewählt' : ''}`, 'aria-pressed': gewaehlt === d[0], onKeyDown: taste(tippen) } : {})}
      >
        {gewaehlt === d[0] && <polygon points={pkt(umriss(d))} className="lqd-gewaehlt" />}
        <g key={hops[0] === d[0] ? hops[1] : 0} className={hops[0] === d[0] ? 'lq-hopst' : undefined} style={{ transformOrigin: `${mx}px ${my}px` }}>
          {dingBild(s, d)}
        </g>
      </g>,
    );
  }
  if (!gezeichnet) teile.push(held);
  const r = raumRahmen(n);
  return (
    <svg viewBox={r.join(' ')} className="lqd-raum" role={onDing ? 'group' : 'img'} aria-label={name}>
      {raumSchale(s, innen, n)}
      {teile}
      {plaetze.map((d) => {
        const f = () => onPlatz!(d);
        const wo = moebel(d[0])!.platz === 'wand' ? `Wand ${d[2] === -1 ? 'rechts' : 'links'}, Platz ${Math.max(d[1], d[2]) + 1}` : `Reihe ${d[2] + 1}, Platz ${d[1] + 1}`;
        // One tile per place (large pieces overlap otherwise): the back corner of the piece goes there.
        const flaeche = moebel(d[0])!.platz === 'wand' ? umriss(d) : umriss(['m-hocker', d[1], d[2]]);
        return <polygon key={`${d[1]}/${d[2]}`} points={pkt(flaeche)} className="lqd-frei" role="button" tabIndex={0} aria-label={`Hierhin stellen: ${wo}`} onClick={f} onKeyDown={taste(f)} />;
      })}
    </svg>
  );
}

const FAECHER: { id: MoebelPlatz | 'zimmer'; label: string }[] = [
  { id: 'boden', label: 'Möbel' },
  { id: 'wand', label: 'Wand' },
  { id: 'teppich', label: 'Teppiche' },
  { id: 'aussen', label: 'Draußen' },
  { id: 'zimmer', label: 'Farben' },
];

/** The child's own room. Every change shows at once and is saved a moment later (and when leaving). */
function Einrichten({ b, stand, aktion, setStand }: { b: Besuch; stand: Stand; aktion: Aktion; setStand: (s: Stand) => void }) {
  const besitz = stand.moebel ?? [];
  const n = RAUM_GROESSE[b.haus] ?? RAUM_GROESSE[0];
  const [raum, setRaum] = useState<{ innen: Innen; aussen: Aussen }>(() => ({ innen: readInnen(b.innen, b.haus, besitz), aussen: readAussen(b.aussen) }));
  const [gewaehlt, setGewaehlt] = useState<string | null>(null);
  const [fach, setFach] = useState<(typeof FAECHER)[number]['id']>('boden');
  const [kauf, setKauf] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const { innen, aussen } = raum;

  const offen = useRef<typeof raum | null>(null);
  const uhr = useRef(0);
  const kette = useRef<Promise<unknown>>(Promise.resolve());
  const senden = () => {
    window.clearTimeout(uhr.current);
    const r = offen.current;
    if (!r) return;
    offen.current = null;
    kette.current = kette.current.then(() =>
      aktion((t) => hausEinrichten(t, r.innen, r.aussen)).then(
        () => setMsg(''),
        (e) => {
          // Kept for the next try unless something newer waits already.
          offen.current ??= r;
          setMsg(lqText(e));
        },
      ),
    );
  };
  const sendenRef = useRef(senden);
  sendenRef.current = senden;
  useEffect(() => {
    // Leaving the page or the app sends what is not saved yet.
    const weg = () => document.visibilityState === 'hidden' && sendenRef.current();
    document.addEventListener('visibilitychange', weg);
    return () => {
      document.removeEventListener('visibilitychange', weg);
      sendenRef.current();
    };
  }, []);
  const aendern = (neu: typeof raum) => {
    setRaum(neu);
    offen.current = neu;
    window.clearTimeout(uhr.current);
    uhr.current = window.setTimeout(() => sendenRef.current(), 900);
  };
  const dinge = (d: Ding[]) => aendern({ ...raum, innen: { ...innen, dinge: d } });

  const stellen = (d: Ding) => {
    brumm(12, tonAn());
    ton('muenze');
    const schonDa = innen.dinge.some((e) => e[0] === d[0]);
    dinge(schonDa ? innen.dinge.map((e) => (e[0] === d[0] ? d : e)) : [...innen.dinge, d]);
    setGewaehlt(null);
  };
  /** From the tray: a new piece goes to the first free place and stays picked, so the next tap moves it. */
  const ausFach = (m: Moebel) => {
    setMsg('');
    if (innen.dinge.some((d) => d[0] === m.id)) return setGewaehlt(gewaehlt === m.id ? null : m.id);
    if (innen.dinge.length >= RAUM_DINGE_MAX) return setMsg(`Mehr als ${RAUM_DINGE_MAX} Dinge passen nicht ins Zimmer.`);
    const d = ersterPlatz(innen.dinge, m.id, n);
    if (!d) return setMsg('Dafür ist kein Platz frei. Räum erst etwas weg.');
    brumm(12, tonAn());
    ton('muenze');
    dinge([...innen.dinge, d]);
    setGewaehlt(m.id);
  };
  const draussen = (m: Moebel, i: 0 | 1) => {
    const neu: Aussen = [aussen[0] === m.id ? null : aussen[0], aussen[1] === m.id ? null : aussen[1]];
    if (aussen[i] !== m.id) neu[i] = m.id;
    ton('tipp');
    aendern({ ...raum, aussen: neu });
  };
  const kaufen = async (m: Moebel) => {
    setBusy(true);
    setMsg('');
    try {
      setStand(await aktion((t) => moebelKaufen(t, m.id)));
      ton('truhe');
      setKauf(null);
      window.setTimeout(() => salveAus(document.querySelector(`[data-ware="${m.id}"]`), 20, true), 60);
    } catch (e) {
      setMsg(lqText(e));
    } finally {
      setBusy(false);
    }
  };

  const liste = MOEBEL.filter((m) => m.platz === fach);
  const meine = liste.filter((m) => hatMoebel(besitz, m));
  const imLaden = liste.filter((m) => !hatMoebel(besitz, m) && moebelPreis(m) !== null);
  const rest = liste.length - meine.length - imLaden.length;
  const g = moebel(gewaehlt);
  return (
    <>
      {fach === 'aussen' ? (
        <svg viewBox="-70 -130 140 170" className="lqd-raum lqd-von-aussen" role="img" aria-label={`Dein Haus von außen: ${hausName(b.haus)}`}>
          <HausEinzeln stufe={b.haus} aussehen={b.aussehen} platz={b.platz} aussen={aussen} />
        </svg>
      ) : (
        <div className="lqd-raum-rahmen">
          <Raum innen={innen} n={n} avatar={gewaehlt ? undefined : stand.avatar} titel="Dein Zimmer" gewaehlt={gewaehlt} onDing={(id) => setGewaehlt(gewaehlt === id ? null : id)} onPlatz={stellen} />
          {g && (
            <div className="lqd-greifer" role="status">
              <span>
                <b>{g.name}</b>
                <small>Tippe auf einen hellen Platz.</small>
              </span>
              <button
                type="button"
                className="lq-knopf lq-hell"
                onClick={() => {
                  dinge(innen.dinge.filter((d) => d[0] !== g.id));
                  setGewaehlt(null);
                  ton('tipp');
                }}
              >
                Wegräumen
              </button>
              <button type="button" className="lq-knopf" onClick={() => setGewaehlt(null)}>
                Fertig
              </button>
            </div>
          )}
        </div>
      )}
      <Meldung text={msg} nochmal={offen.current ? senden : undefined} />
      <div className="lq-faecher lq-faecher-alle" role="tablist" aria-label="Einrichten">
        {FAECHER.map((f) => (
          <button
            key={f.id}
            type="button"
            role="tab"
            aria-selected={f.id === fach}
            className={f.id === fach ? 'an' : ''}
            onClick={() => {
              setFach(f.id);
              setGewaehlt(null);
              setKauf(null);
            }}
          >
            {f.label}
          </button>
        ))}
      </div>
      {fach === 'zimmer' ? (
        <div className="lq-gestalten">
          {(
            [
              ['boden', 'Boden', BOEDEN],
              ['wand', 'Wände', WAENDE],
            ] as const
          ).map(([teil, name, wahl]) => (
            <fieldset key={teil} className="lq-gestalten-teil">
              <legend>{name}</legend>
              <div className="lq-gestalten-wahl">
                {wahl.map((w, k) => (
                  <button key={w.name} type="button" className="lq-wahl" aria-pressed={innen[teil] === k} disabled={w.ab > b.haus} onClick={() => (ton('tipp'), aendern({ ...raum, innen: { ...innen, [teil]: k } }))}>
                    <span className="lq-muster" style={{ background: `linear-gradient(90deg, ${RAUM_MUSTER[teil][k][0]} 50%, ${RAUM_MUSTER[teil][k][1]} 50%)` }} aria-hidden />
                    <span>{w.name}</span>
                    {w.ab > b.haus && <small>ab {HAUS_STUFEN[w.ab].name}</small>}
                  </button>
                ))}
              </div>
            </fieldset>
          ))}
          {b.haus < RAUM_GROESSE.length - 1 && <p className="lq-klein">Jede Haus-Stufe macht dein Zimmer größer.</p>}
        </div>
      ) : (
        <>
          <div className="lqd-waren" role="tabpanel">
            {meine.map((m) =>
              fach === 'aussen' ? (
                <div key={m.id} data-ware={m.id} className={`lqd-ware lq-s-${m.seltenheit}`}>
                  <MoebelBild id={m.id} />
                  <span>{m.name}</span>
                  <span className="lqd-seiten">
                    {(['vorne', 'hinten'] as const).map((wo, i) => (
                      <button key={wo} type="button" aria-pressed={aussen[i] === m.id} aria-label={`${m.name} ${wo} hinstellen`} onClick={() => draussen(m, i as 0 | 1)}>
                        {wo}
                      </button>
                    ))}
                  </span>
                </div>
              ) : (
                <button key={m.id} type="button" data-ware={m.id} className={`lqd-ware lq-s-${m.seltenheit}`} aria-pressed={gewaehlt === m.id} onClick={() => ausFach(m)}>
                  <MoebelBild id={m.id} />
                  <span>{m.name}</span>
                  <small>{innen.dinge.some((d) => d[0] === m.id) ? 'steht' : 'im Lager'}</small>
                </button>
              ),
            )}
          </div>
          {!meine.length && <p className="lq-leer">Hier hast du noch nichts. Truhen, Schmiede und Geschichten bringen Neues.</p>}
          {imLaden.length > 0 && (
            <section className="lqd-kaufen">
              <div className="lq-zeile-zwischen">
                <h2>Zu kaufen</h2>
                <Muenzen n={stand.muenzen} />
              </div>
              <div className="lqd-waren">
                {imLaden.map((m) => {
                  const preis = moebelPreis(m)!;
                  return (
                    <button key={m.id} type="button" className={`lqd-ware lq-s-${m.seltenheit}`} aria-pressed={kauf === m.id} onClick={() => setKauf(kauf === m.id ? null : m.id)}>
                      <MoebelBild id={m.id} />
                      <span>{m.name}</span>
                      <small className={preis > stand.muenzen ? 'lqd-zu-teuer' : ''}>
                        <MuenzIcon /> {preis}
                      </small>
                    </button>
                  );
                })}
              </div>
              {rest > 0 && <p className="lq-klein">{rest === 1 ? '1 weiteres Stück gibt' : `${rest} weitere Stücke gibt`} es nur aus Truhen, Schmiede und Geschichten.</p>}
            </section>
          )}
          {(() => {
            const m = moebel(kauf);
            const preis = m && moebelPreis(m);
            if (!m || !preis) return null;
            return (
              <div className="lqd-greifer lqd-kasse" role="group" aria-label={`${m.name} kaufen`}>
                <span>
                  <b>{m.name}</b>
                  <Seltenheit s={m.seltenheit} />
                </span>
                <button type="button" className="lq-knopf lq-gold" disabled={busy || preis > stand.muenzen} onClick={() => void kaufen(m)}>
                  <MuenzIcon /> {preis > stand.muenzen ? `${preis - stand.muenzen} fehlen` : `Für ${preis} kaufen`}
                </button>
                <button type="button" className="lq-knopf lq-hell" onClick={() => setKauf(null)}>
                  Nein
                </button>
              </div>
            );
          })()}
        </>
      )}
    </>
  );
}

const GrussBild = ({ art }: { art: GrussArt }) =>
  art === 'stern' ? (
    <SymbolStern groesse={40} />
  ) : art === 'herz' ? (
    <span className="lqd-herz">
      <HerzIcon />
    </span>
  ) : art === 'krone' ? (
    <svg viewBox="0 0 40 40" width={40} height={40} aria-hidden className="lqd-sticker">
      <path className="gold" d="M6 30 4 12l9 7 7-12 7 12 9-7-2 18Z" />
      <path className="tief" d="M6 30h28v4H6Z" />
    </svg>
  ) : (
    <svg viewBox="0 0 40 40" width={40} height={40} aria-hidden className="lqd-sticker">
      <path className="gold" d="M14 18 20 5q5 0 4 6l-1 5h9q4 1 3 5l-2 10q-1 4-5 4H14Z" />
      <path className="tief" d="M5 18h7v17H5Z" />
    </svg>
  );

function Besucht({ b, setB, aktion }: { b: Besuch; setB: (b: Besuch) => void; aktion: Aktion }) {
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const n = RAUM_GROESSE[b.haus] ?? RAUM_GROESSE[0];
  const innen = useMemo(() => readInnen(b.innen, b.haus), [b]);
  const box = useRef<HTMLDivElement>(null);
  const gruss = async (art: GrussArt) => {
    setBusy(true);
    setMsg('');
    try {
      setB(await aktion((t) => gruessen(t, b.platz, art)));
      ton('stern');
      salveAus(box.current, 24);
    } catch (e) {
      const text = e instanceof Error && /grenze/.test(`${(e as { code?: string }).code ?? ''}${e.message}`) ? 'Für heute hast du genug Sticker verteilt. Morgen geht es weiter.' : lqText(e);
      setMsg(text);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <div className="lqd-raum-rahmen">
        <Raum innen={innen} n={n} avatar={b.avatar} titel={`Das Zimmer von ${b.name}`} />
        <svg viewBox="-70 -130 140 170" className="lqd-klein-haus" role="img" aria-label={`${hausName(b.haus)} von außen`}>
          <HausEinzeln stufe={b.haus} aussehen={b.aussehen} platz={b.platz} aussen={readAussen(b.aussen)} />
        </svg>
      </div>
      <ul className="lqd-regal" aria-label={`Was ${b.name} geschafft hat`}>
        {(
          [
            [b.waechter, 'Wächter besiegt', SymbolBurg],
            [b.quests, 'Kapitel erlebt', SymbolKarte],
            [b.sammlung, 'Dinge gesammelt', SymbolTruhe],
          ] as const
        ).map(([zahl, text, Bild]) => (
          <li key={text}>
            <Bild groesse={26} />
            <b>{zahl}</b>
            <span>{text}</span>
          </li>
        ))}
      </ul>
      <section className="lq-box lqd-gruss" ref={box}>
        <h2>{b.gegruesst ? 'Dein Sticker klebt an der Tür' : 'Einen Sticker dalassen'}</h2>
        <Meldung text={msg} />
        {b.gegruesst ? (
          <p role="status">{b.name} sieht ihn beim nächsten Besuch zu Hause.</p>
        ) : b.rest < 1 ? (
          <p>Für heute hast du genug Sticker verteilt. Morgen geht es weiter.</p>
        ) : (
          <div className="lqd-sticker-wahl">
            {GRUESSE.map((x) => (
              <button key={x.art} type="button" disabled={busy} onClick={() => void gruss(x.art)}>
                <GrussBild art={x.art} />
                {x.text}
              </button>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

export function HausInnenSeite({ platz, stand, aktion, setStand, onZurueck }: { platz: number; stand: Stand; aktion: Aktion; setStand: (s: Stand) => void; onZurueck: () => void }) {
  const [b, setB] = useState<Besuch | null>(null);
  const [msg, setMsg] = useState('');
  const laden = () => {
    setMsg('');
    aktion((t) => besuch(t, platz)).then(setB, (e) => setMsg(lqText(e)));
  };
  useEffect(() => {
    konfettiHolen();
    laden();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [platz]);
  return (
    <div className="lqd-zimmer">
      <SeitenKopf titel={!b ? 'Moment …' : b.ich ? 'Mein Zimmer' : `Bei ${b.name}`} onZurueck={onZurueck} zurueck="Zum Dorf" kicker={b ? (b.ich ? hausName(b.haus) : `Heldenstufe ${b.heldenstufe} · ${titel(b.heldenstufe)}`) : 'Haus'} />
      <Meldung text={msg} nochmal={b ? undefined : laden} />
      {b?.ich && b.gruesse.length > 0 && (
        <ul className="lqd-post" aria-label="Sticker an deiner Tür">
          {b.gruesse.slice(0, 6).map((x, i) => (
            <li key={i}>
              <GrussBild art={x.art} />
              <span>
                <b>{x.von}</b> {GRUESSE.find((y) => y.art === x.art)?.text}
              </span>
            </li>
          ))}
        </ul>
      )}
      {b && (b.ich ? <Einrichten b={b} stand={stand} aktion={aktion} setStand={setStand} /> : <Besucht b={b} setB={setB} aktion={aktion} />)}
    </div>
  );
}
