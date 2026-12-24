// Inside a house (23.12.2026): the own one to furnish (tap a piece, tap a place), a classmate's one to look at and to
// leave a sticker, never text. Rooms are small tile floors (moebel.ts); the server checks what is saved and owned.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { HAUS_STUFEN, hausName, istAbend } from '../dorf';
import { ANBAU_AB, begehbar, BOEDEN, ersterPlatz, frei, GRUESSE, hatMoebel, laufweg, MOEBEL, moebel, moebelPreis, RAUM_DINGE_MAX, RAUM_GROESSE, readAussen, readInnen, WAENDE, type Aussen, type Ding, type GrussArt, type Innen, type Moebel, type MoebelPlatz } from '../moebel';
import { besuch, gruessen, hausEinrichten, lqText, moebelKaufen, type Besuch } from '../server';
import type { Avatar } from '../teile';
import { ABZEICHEN, ABZEICHEN_STUFEN, abzeichenStufe, abzeichenWerte, titel, type Abzeichen } from '../rules';
import type { Stand } from '../types';
import { ruhig } from '../figuren/Figur';
import { HausEinzeln, hausHoehe } from '../figuren/haeuser';
import { isoStift } from '../figuren/iso';
import { dingBild, inReihenfolge, MoebelBild, raumRahmen, raumSchale, RAUM_MUSTER, T, WAND_H } from '../figuren/moebel';
import { P } from '../figuren/stil';
import { oben, Trophaeenwand } from '../figuren/trophaeen';
import { SymbolBurg, SymbolKarte, SymbolStern, SymbolTruhe } from '../figuren/symbole';
import { AbzeichenKarte, Medaille, wofuer } from './Abzeichen';
import { AvatarBild } from './avatar';
import { HerzIcon, Meldung, Muenzen, MuenzIcon, SeitenKopf, Seltenheit, type Aktion } from './Held';
import { Grund } from './HeldBuehne';
import { ZurueckKnopf } from './ZurueckKnopf';
import { konfettiHolen, salveAus } from './konfetti';
import { brumm, flieg } from './feder';
import { HeldFigur, nurAlsBild } from './heldVektor';
import { tonAn } from './speicher';
import { ton } from './ton';
import './dorfzwei.css';

type Pakete = Parameters<typeof abzeichenWerte>[1];
const s = isoStift(0, 0);
const pkt = (p: [number, number][]) => p.map((q) => q.join(',')).join(' ');

type Ort = readonly [number, number];
/** Free tiles to stand on, the front of the room first. */
function freieFelder(innen: Innen, n: number): Ort[] {
  const alle: Ort[] = [];
  for (let r = 2 * (n - 1); r >= 0; r--) for (let x = Math.min(n - 1, r); x >= Math.max(0, r - n + 1); x--) if (begehbar(innen.dinge, x, r - x, n)) alle.push([x, r - x]);
  return alle.length ? alle : [[n - 1, n - 1]];
}
const fern = (a: Ort, b: Ort) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);

/** One step from tile to tile, in ms. */
const SCHRITT = 240;
/** Somebody in the room who walks over the free tiles to where one taps. */
function useLauf(innen: Innen, n: number, start: Ort) {
  const [ort, setOrt] = useState<Ort | null>(null);
  /** −1 to the left, 1 to the right, 0 stands. */
  const [richtung, setRichtung] = useState(0);
  const uhr = useRef(0);
  const hier = ort && begehbar(innen.dinge, ort[0], ort[1], n) ? ort : start;
  const da = useRef(hier);
  da.current = hier;
  useEffect(() => () => window.clearInterval(uhr.current), []);
  const gehZu = (zu: Ort): boolean => {
    window.clearInterval(uhr.current);
    const weg = laufweg(innen.dinge, n, da.current, zu);
    if (!weg.length) return setRichtung(0), false;
    if (ruhig()) return setOrt(weg[weg.length - 1]), true;
    const schritt = () => {
      const p = weg.shift();
      if (!p) {
        window.clearInterval(uhr.current);
        return setRichtung(0);
      }
      setRichtung(p[0] - p[1] > da.current[0] - da.current[1] ? 1 : -1);
      setOrt(p);
    };
    schritt();
    uhr.current = window.setInterval(schritt, SCHRITT);
    return true;
  };
  return { ort: hier, richtung, gehZu };
}

/** The figure on its tile; it glides there from the last one. Waves when tapped. */
function Laeufer({ avatar, ort, richtung, zug }: { avatar: Avatar; ort: Ort; richtung: number; zug?: string }) {
  const [x, y] = s.P3((ort[0] + 0.5) * T, (ort[1] + 0.5) * T);
  const el = useRef<SVGGElement>(null);
  const vorher = useRef<Ort>([x, y]);
  const [tipp, setTipp] = useState(0);
  useLayoutEffect(() => {
    const [ax, ay] = vorher.current;
    vorher.current = [x, y];
    if ((ax === x && ay === y) || ruhig()) return;
    const a = el.current?.animate?.([{ transform: `translate(${ax - x}px, ${ay - y}px)` }, { transform: 'translate(0px, 0px)' }], { duration: SCHRITT + 20 });
    return () => a?.cancel();
  }, [x, y]);
  const nackt = { ...avatar, hintergrund: '' };
  return (
    <g ref={el} className="lqd-bewohner" onClick={(e) => (e.stopPropagation(), ton('tipp'), setTipp((k) => k + 1))}>
      <ellipse cx={x} cy={y + 0.5} rx={9} ry={4.4} fill={P.schatten} opacity={0.22} />
      <svg x={x - 23} y={y - 43} width={46} height={46} viewBox="0 0 240 240" overflow="visible">
        {nurAlsBild(nackt) ? <AvatarBild avatar={nackt} lebendig /> : <HeldFigur key={tipp} avatar={nackt} animation={richtung ? 'gehen' : tipp ? 'hallo' : zug} spiegeln={richtung < 0} />}
      </svg>
    </g>
  );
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

/** The room; with `onDing` its pieces can be picked, with `gewaehlt` the free places light up. Whoever is in it walks to where
 *  one taps: the owner, or at a visit the own hero (`gast`), who comes in from the front. */
export function Raum({ innen, n, avatar, gast, titel: name, gewaehlt, frisch, abzeichen, alleHaken, trophaee, onTrophaee, onDing, onPlatz }: {
  innen: Innen;
  n: number;
  avatar?: Avatar;
  gast?: Avatar;
  titel: string;
  gewaehlt?: string | null;
  /** The piece just put down: it lands. */
  frisch?: string;
  abzeichen?: Trophaeen;
  alleHaken?: boolean;
  trophaee?: string | null;
  onTrophaee?: (id: Abzeichen['id']) => void;
  onDing?: (id: string) => void;
  onPlatz?: (d: Ding) => void;
}) {
  const [hops, setHops] = useState<[string, number]>(['', 0]);
  const felder = useMemo(() => freieFelder(innen, n), [innen, n]);
  // At a visit the owner stands in the middle of the room and the guest comes in at the front.
  const wirt = useMemo<Ort>(() => (gast ? [...felder].sort((a, b) => fern(a, [n / 2 - 0.5, n / 2 - 0.5]) - fern(b, [n / 2 - 0.5, n / 2 - 0.5]))[0] : felder[0]), [felder, gast, n]);
  const eins = useLauf(innen, n, wirt);
  const zwei = useLauf(innen, n, felder[0]);
  const laeufer = gast ? zwei : eins;
  const kommt = useRef(laeufer.gehZu);
  kommt.current = laeufer.gehZu;
  useEffect(() => {
    if (!gast) return;
    const neben = felder.filter((f) => fern(f, wirt) > 0).sort((a, b) => fern(a, wirt) - fern(b, wirt) || b[0] + b[1] - a[0] - a[1])[0];
    const u = window.setTimeout(() => neben && kommt.current(neben), 500);
    return () => window.clearTimeout(u);
    // Only once, on coming in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const bild = useRef<SVGSVGElement>(null);
  const aufBoden = (e: MouseEvent) => {
    const m = bild.current?.getScreenCTM?.();
    if (!m || gewaehlt) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    const x = Math.floor((p.y + p.x / 1.732) / T);
    const y = Math.floor((p.y - p.x / 1.732) / T);
    if (x >= 0 && y >= 0 && x < n && y < n) laeufer.gehZu([x, y]);
  };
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
  const leute = [
    ...(avatar ? [{ vorn: eins.ort[0] + eins.ort[1] + 1, el: <Laeufer key="wirt" avatar={avatar} ort={eins.ort} richtung={eins.richtung} zug={gast ? 'hallo' : undefined} /> }] : []),
    ...(gast ? [{ vorn: zwei.ort[0] + zwei.ort[1] + 1, el: <Laeufer key="gast" avatar={gast} ort={zwei.ort} richtung={zwei.richtung} /> }] : []),
  ].sort((a, b) => a.vorn - b.vorn);
  const teile: ReactNode[] = [];
  for (const d of inReihenfolge(innen.dinge)) {
    const m = moebel(d[0])!;
    while (leute.length && m.platz === 'boden' && d[1] + m.groesse[0] / 2 + d[2] + m.groesse[1] / 2 > leute[0].vorn) teile.push(leute.shift()!.el);
    const tippen = () => {
      setHops(([, k]) => [d[0], k + 1]);
      ton(m.platz === 'teppich' ? 'stoff' : 'dumpf');
      onDing?.(d[0]);
    };
    const [mx, my] = umriss(d).reduce(([a, b], [x, y]) => [a + x / 4, b + y / 4], [0, 0]);
    teile.push(
      <g
        key={d[0]}
        data-ding={d[0]}
        className={`lqd-ding${gewaehlt === d[0] ? ' an' : ''}`}
        onClick={(e) => (m.platz !== 'teppich' || onDing ? e.stopPropagation() : undefined, tippen())}
        {...(onDing ? { role: 'button', tabIndex: 0, 'aria-label': `${m.name}${gewaehlt === d[0] ? ', ausgewählt' : ''}`, 'aria-pressed': gewaehlt === d[0], onKeyDown: taste(tippen) } : {})}
      >
        {gewaehlt === d[0] && <polygon points={pkt(umriss(d))} className="lqd-gewaehlt" />}
        <g key={hops[0] === d[0] ? hops[1] : `${d[1]}/${d[2]}`} className={hops[0] === d[0] ? 'lq-hopst' : frisch === d[0] ? 'lqd-landet' : undefined} style={{ transformOrigin: `${mx}px ${my}px` }}>
          {dingBild(s, d)}
        </g>
      </g>,
    );
  }
  teile.push(...leute.map((l) => l.el));
  const hoeher = abzeichen ? oben(n) : 0;
  const r = raumRahmen(n, hoeher);
  return (
    <svg ref={bild} viewBox={r.join(' ')} className="lqd-raum" role={onDing || onTrophaee ? 'group' : 'img'} aria-label={name} onClick={aufBoden}>
      {raumSchale(s, innen, n, hoeher)}
      {abzeichen && <Trophaeenwand s={s} n={n} stufen={abzeichen} alle={alleHaken} gewaehlt={trophaee} onTipp={onTrophaee} />}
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

/** Tier per badge, as the wall shows it. */
export type Trophaeen = Partial<Record<Abzeichen['id'], number>>;
/** From the server, made safe: only known badges in bronze, silver or gold. */
export const readTrophaeen = (roh: unknown): Trophaeen =>
  roh && typeof roh === 'object' ? Object.fromEntries(ABZEICHEN.flatMap((a) => {
    const n = (roh as Record<string, unknown>)[a.id];
    return n === 1 || n === 2 || n === 3 ? [[a.id, n]] : [];
  })) : {};

/** The room, or the house from outside, stands on a meadow as if cut open; the sign on it says whose it is (24.12.2026;
 *  before, a heading over a pale box). */
function Schau({ kopf, children }: { kopf: ReactNode; children: ReactNode }) {
  return (
    <div className="lqd-schau">
      <Grund id={istAbend(new Date()) ? 'nacht' : 'wiese'} />
      {children}
      {kopf}
    </div>
  );
}

/** What a tapped medal says. */
function Schild({ id, stufe, onZu }: { id: Abzeichen['id']; stufe: number; onZu: () => void }) {
  return (
    <div className="lqd-greifer lqd-trophaee" role="status">
      <Medaille key={id} id={id} stufe={stufe} groesse={56} neu />
      <span>
        <b>{ABZEICHEN.find((a) => a.id === id)!.name}</b>
        <small>{stufe ? `${ABZEICHEN_STUFEN[stufe - 1]} für ${wofuer(id, stufe)}` : `Hier hängt bald Bronze: für ${wofuer(id, 1)}`}</small>
      </span>
      <button type="button" className="lq-knopf lq-hell" onClick={onZu}>
        Okay
      </button>
    </div>
  );
}

const FAECHER: { id: MoebelPlatz | 'zimmer' | 'trophaeen'; label: string }[] = [
  { id: 'boden', label: 'Möbel' },
  { id: 'wand', label: 'Wand' },
  { id: 'teppich', label: 'Teppiche' },
  { id: 'zimmer', label: 'Farben' },
  { id: 'aussen', label: 'Draußen' },
  { id: 'anbau', label: 'Anbauten' },
  { id: 'trophaeen', label: 'Trophäen' },
];

/** The child's own room. Every change shows at once and is saved a moment later (and when leaving). */
function Einrichten({ b, kopf, post, stand, pakete, aktion, setStand }: { b: Besuch; kopf: (titel: string) => ReactNode; post: ReactNode; stand: Stand; pakete: Pakete; aktion: Aktion; setStand: (s: Stand) => void }) {
  const besitz = stand.moebel ?? [];
  const n = RAUM_GROESSE[b.haus] ?? RAUM_GROESSE[0];
  const [raum, setRaum] = useState<{ innen: Innen; aussen: Aussen }>(() => ({ innen: readInnen(b.innen, b.haus, besitz), aussen: readAussen(b.aussen) }));
  const [gewaehlt, setGewaehlt] = useState<string | null>(null);
  const [fach, setFach] = useState<(typeof FAECHER)[number]['id']>('boden');
  const [kauf, setKauf] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [frisch, setFrisch] = useState('');
  const [trophaee, setTrophaee] = useState<Abzeichen['id'] | null>(null);
  const abzeichen = useMemo<Trophaeen>(() => {
    const werte = abzeichenWerte(stand, pakete);
    return Object.fromEntries(ABZEICHEN.map((a) => [a.id, abzeichenStufe(a, werte[a.id])]));
  }, [stand, pakete]);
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
      aktion((t) => hausEinrichten(t, r.innen, r.aussen, !!stand.anbauten)).then(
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
    ton('moebel');
    const schonDa = innen.dinge.some((e) => e[0] === d[0]);
    setFrisch(d[0]);
    dinge(schonDa ? innen.dinge.map((e) => (e[0] === d[0] ? d : e)) : [...innen.dinge, d]);
    setGewaehlt(null);
  };
  /** From the tray: a new piece goes to the first free place and stays picked, so the next tap moves it. */
  const ausFach = (m: Moebel, kachel?: HTMLElement) => {
    setMsg('');
    if (innen.dinge.some((d) => d[0] === m.id)) return setGewaehlt(gewaehlt === m.id ? null : m.id);
    if (innen.dinge.length >= RAUM_DINGE_MAX) return setMsg(`Mehr als ${RAUM_DINGE_MAX} Dinge passen nicht ins Zimmer.`);
    const d = ersterPlatz(innen.dinge, m.id, n);
    if (!d) return setMsg('Dafür ist kein Platz frei. Räum erst etwas weg.');
    brumm(12, tonAn());
    window.setTimeout(() => ton('moebel'), 240);
    dinge([...innen.dinge, d]);
    setFrisch(m.id);
    setGewaehlt(m.id);
    setTrophaee(null);
    // It flies from its tile to its place and lands there.
    window.requestAnimationFrame(() => {
      const z = document.querySelector(`[data-ding="${m.id}"]`)?.getBoundingClientRect();
      if (z?.width) flieg(kachel?.querySelector('svg'), { x: z.left + z.width / 2, y: z.top + z.height / 2, breite: Math.max(z.width, z.height) }, 260);
    });
  };
  const draussen = (m: Moebel, i: 0 | 1) => {
    const neu: Aussen = [aussen[0] === m.id ? null : aussen[0], aussen[1] === m.id ? null : aussen[1], aussen[2], aussen[3]];
    if (aussen[i] !== m.id) neu[i] = m.id;
    ton(neu[i] ? 'moebel' : 'zuruecklegen');
    aendern({ ...raum, aussen: neu });
  };
  /** An annex or roof piece: tap to build it on, tap again to take it down. */
  const anbauen = (m: Moebel) => {
    const i = m.platz === 'anbau' ? 2 : 3;
    const neu: Aussen = [...aussen];
    neu[i] = aussen[i] === m.id ? null : m.id;
    ton(neu[i] ? 'bauen' : 'zuruecklegen');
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

  const liste = MOEBEL.filter((m) => m.platz === fach || (fach === 'anbau' && m.platz === 'dach'));
  const meine = liste.filter((m) => hatMoebel(besitz, m));
  const imLaden = liste.filter((m) => !hatMoebel(besitz, m) && moebelPreis(m) !== null);
  const rest = liste.length - meine.length - imLaden.length;
  const g = moebel(gewaehlt);
  const draus = fach === 'aussen' || fach === 'anbau';
  return (
    <div className="lqd-zwei">
      <div className="lqd-links">
        <Schau kopf={kopf(draus ? 'Mein Haus' : 'Mein Zimmer')}>
          {draus ? (
            <svg viewBox={`-70 ${-Math.max(130, hausHoehe(b.haus, aussen) + 10)} 140 ${Math.max(130, hausHoehe(b.haus, aussen) + 10) + 40}`} className="lqd-raum lqd-von-aussen" role="img" aria-label={`Dein Haus von außen: ${hausName(b.haus)}`}>
              <HausEinzeln stufe={b.haus} aussehen={b.aussehen} platz={b.platz} aussen={aussen} />
            </svg>
          ) : (
              <Raum
                innen={innen}
                n={n}
                avatar={gewaehlt ? undefined : stand.avatar}
                titel="Dein Zimmer"
                gewaehlt={gewaehlt}
                frisch={frisch}
                abzeichen={abzeichen}
                alleHaken
                trophaee={trophaee}
                onTrophaee={(id) => (ton('tipp'), setGewaehlt(null), setTrophaee(trophaee === id ? null : id))}
                onDing={(id) => (setTrophaee(null), setGewaehlt(gewaehlt === id ? null : id))}
                onPlatz={stellen}
              />
          )}
        </Schau>
        {trophaee && !g && !draus && <Schild id={trophaee} stufe={abzeichen[trophaee] ?? 0} onZu={() => setTrophaee(null)} />}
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
        <Meldung text={msg} nochmal={offen.current ? senden : undefined} />
      </div>
      <div className="lqd-rechts">
        {post}
        <div className="lq-faecher lq-faecher-alle" role="tablist" aria-label="Einrichten">
          {FAECHER.filter((f) => f.id !== 'anbau' || stand.anbauten).map((f) => (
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
        {fach === 'trophaeen' ? (
          <AbzeichenKarte stand={stand} pakete={pakete} />
        ) : fach === 'zimmer' ? (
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
                    <button key={w.name} type="button" className="lq-wahl" aria-pressed={innen[teil] === k} disabled={w.ab > b.haus} onClick={() => (ton('stoff'), aendern({ ...raum, innen: { ...innen, [teil]: k } }))}>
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
                ) : fach === 'anbau' ? (
                  <button key={m.id} type="button" data-ware={m.id} className={`lqd-ware lq-s-${m.seltenheit}`} aria-pressed={aussen.includes(m.id)} disabled={b.haus < ANBAU_AB} onClick={() => anbauen(m)}>
                    <MoebelBild id={m.id} />
                    <span>{m.name}</span>
                    <small>{aussen.includes(m.id) ? 'angebaut' : m.platz === 'dach' ? 'aufs Dach' : 'neben das Haus'}</small>
                  </button>
                ) : (
                  <button key={m.id} type="button" data-ware={m.id} className={`lqd-ware lq-s-${m.seltenheit}`} aria-pressed={gewaehlt === m.id} onClick={(e) => ausFach(m, e.currentTarget)}>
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
      </div>
    </div>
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

function Besucht({ b, kopf, setB, stand, aktion }: { b: Besuch; kopf: ReactNode; setB: (b: Besuch) => void; stand: Stand; aktion: Aktion }) {
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const n = RAUM_GROESSE[b.haus] ?? RAUM_GROESSE[0];
  const innen = useMemo(() => readInnen(b.innen, b.haus), [b]);
  const box = useRef<HTMLDivElement>(null);
  const abzeichen = useMemo(() => readTrophaeen(b.abzeichen), [b]);
  const errungen = ABZEICHEN.filter((a) => abzeichen[a.id]);
  const [trophaee, setTrophaee] = useState<Abzeichen['id'] | null>(null);
  const gruss = async (art: GrussArt) => {
    setBusy(true);
    setMsg('');
    try {
      setB(await aktion((t) => gruessen(t, b.platz, art)));
      ton('sticker');
      salveAus(box.current, 24);
    } catch (e) {
      const text = e instanceof Error && /grenze/.test(`${(e as { code?: string }).code ?? ''}${e.message}`) ? 'Für heute hast du genug Sticker verteilt. Morgen geht es weiter.' : lqText(e);
      setMsg(text);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="lqd-zwei">
      <div className="lqd-links">
        <Schau kopf={kopf}>
          <Raum innen={innen} n={n} avatar={b.avatar} gast={stand.avatar} titel={`Das Zimmer von ${b.name}`} abzeichen={errungen.length ? abzeichen : undefined} trophaee={trophaee} onTrophaee={(id) => (ton('tipp'), setTrophaee(trophaee === id ? null : id))} />
        </Schau>
        {trophaee && <Schild id={trophaee} stufe={abzeichen[trophaee] ?? 0} onZu={() => setTrophaee(null)} />}
      </div>
      <div className="lqd-rechts">
        <div className="lqd-steckbrief">
          <svg viewBox="-70 -130 140 170" className="lqd-klein-haus" role="img" aria-label={`${hausName(b.haus)} von außen`}>
            <HausEinzeln stufe={b.haus} aussehen={b.aussehen} platz={b.platz} aussen={readAussen(b.aussen)} />
          </svg>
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
        </div>
        {errungen.length > 0 && (
          <section className="lq-box lqd-trophaeen" aria-label={`Auszeichnungen von ${b.name}`}>
            <h2>Trophäenwand</h2>
            <ul>
              {errungen.map((a) => (
                <li key={a.id}>
                  <Medaille id={a.id} stufe={abzeichen[a.id]!} groesse={48} />
                  <b>{a.name}</b>
                  <span>{wofuer(a.id, abzeichen[a.id]!)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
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
      </div>
    </div>
  );
}

export function HausInnenSeite({ platz, stand, pakete, aktion, setStand, onZurueck }: { platz: number; stand: Stand; pakete: Pakete; aktion: Aktion; setStand: (s: Stand) => void; onZurueck: () => void }) {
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
  const kopf = (name: string) => b && (
    <>
      <ZurueckKnopf wohin="Zum Dorf" onClick={onZurueck} />
      <div className="lq-hb-schild">
        <h1>{name}</h1>
        <span>{b.ich ? hausName(b.haus) : `Heldenstufe ${b.heldenstufe} · ${titel(b.heldenstufe)}`}</span>
      </div>
    </>
  );
  const post = b?.ich && b.gruesse.length > 0 && (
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
  );
  return (
    <div className="lqd-zimmer">
      {!b && <SeitenKopf titel="Moment …" onZurueck={onZurueck} zurueck="Zum Dorf" kicker="Haus" />}
      <Meldung text={msg} nochmal={b ? undefined : laden} />
      {b && (b.ich ? <Einrichten b={b} kopf={kopf} post={post} stand={stand} pakete={pakete} aktion={aktion} setStand={setStand} /> : <Besucht b={b} kopf={kopf(`Bei ${b.name}`)} setB={setB} stand={stand} aktion={aktion} />)}
    </div>
  );
}
