// The map (23.12.2026): the country fills the whole screen, and below it, where the thumb is, stands the one next step
// („Dein Weg heute“, rules in ../tagesweg.ts). Everything else that can be done here floats over the map as small
// buttons, and only while there is something to do. From 1024 px the step stands beside the map.
import { useLayoutEffect, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { BossBild } from './BossBild';
import type { BossOffen } from '../server';
import { BOSSE } from '../boss';
import { eventFortschritt, type KlassenEvent } from '../event';
import { istAbend } from '../dorf';
import { EVENT_FARBEN } from '../figuren/fest';
import { WAECHTER_NAMEN } from '../figuren/waechter';
import { weltVon } from '../figuren/welten';
import { MEILENSTEIN_GROESSE, MEILENSTEIN_GUT, regionName, waechterBesiegt, type Region, type Station } from '../karte';
import { mitZahl, rundenGeschafft, rundenZahl } from '../rules';
import { naechsterSchritt, tagesWeg, type Lage, type Schritt } from '../tagesweg';
import type { Paket, Stand } from '../types';
import { EventBanner } from './EventBanner';
import { FUCHS_ZUEGE, Kitzeln } from './Kitzeln';
import { TagesPfad, TruhenSterne } from './Fortschritt';
import { Fuchs, type FuchsPose } from './Fuchs';
import { TruheIcon } from './Held';
import { HakenIcon, SchlossIcon, SternIcon, WiederholenIcon } from './icons';
import { PfadHeld, StationsRing, StationsSterne } from './KartenNeu';
import { Landkarte, type Wegpunkt } from './Landkarte';
import { WaechterBild } from './Waechter';

/** What the map can start. */
export interface KartenTun {
  station: (p: Paket) => void;
  wiederholen: (nur?: string[], menge?: number) => void;
  training: () => void;
  waechter: (r: Region) => void;
  geschichte: () => void;
  ueben: () => void;
}

/** A small button over the map. */
export interface KartenKnopf {
  id: string;
  text: string;
  /** For screen readers: the whole sentence. */
  lang: string;
  bild: ReactNode;
  /** A number to show on it (chests, rewards). */
  zahl?: number;
  tun: () => void;
}

export interface KartenSeiteProps {
  lage: Lage;
  stand: Stand;
  pakete: Record<string, Paket>;
  faecher: string[];
  fach: string;
  setFach: (f: string) => void;
  /** The regions of the subject on show. */
  regionen: Region[];
  meilensteine: Record<string, number>;
  event: KlassenEvent | null;
  eventPaketeListe: Paket[];
  boss: BossOffen | null;
  onBoss: () => void;
  knoepfe: KartenKnopf[];
  onTruhe: () => void;
  tun: KartenTun;
  /** The part that scrolls. */
  inhalt: RefObject<HTMLDivElement | null>;
}

/** The size of an element on the screen, measured before the first paint. */
function useMass(ref: RefObject<HTMLElement | null>): { breit: number; hoch: number } {
  const [mass, setMass] = useState(() => (typeof window === 'undefined' ? { breit: 390, hoch: 600 } : { breit: window.innerWidth, hoch: window.innerHeight }));
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const messen = () => setMass((alt) => (alt.breit === el.clientWidth && alt.hoch === el.clientHeight ? alt : { breit: el.clientWidth, hoch: el.clientHeight }));
    messen();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(messen);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return mass;
}

export function KartenSeite(p: KartenSeiteProps) {
  const { breit, hoch } = useMass(p.inhalt);
  const { event, faecher, fach, regionen, stand } = p;
  const abend = istAbend(new Date());
  const pillen = faecher.length > 1;
  const letzte = regionen.at(-1);
  const grund = letzte ? weltVon(letzte.id, letzte.nummer) : weltVon('leer', 1);
  return (
    <div className="lq-welt">
      <Dock lage={p.lage} stand={stand} tun={p.tun} />
      <div className="lq-welt-buehne">
        <div className="lq-inhalt lq-inhalt-karte" ref={p.inhalt} style={{ background: grund.boden }}>
          <div className={event ? `lq-karte ist-event event-${event.art}` : 'lq-karte'} style={{ '--klebt': pillen ? '60px' : '8px' } as CSSProperties}>
            {!regionen.length && (
              <section className="lq-region">
                <Landkarte
                  id="leer"
                  punkte={[]}
                  mitBoss={false}
                  raum={breit}
                  mindestens={hoch}
                  abend={abend}
                  kopf={
                    <div className="lq-schild">
                      <h2>{event ? 'Noch keine Station offen' : 'Bald geht es los'}</h2>
                      <p>{event ? 'Für das Event ist gerade keine Station offen. Frag deine Lehrkraft.' : 'Deine Lehrkraft hat noch keine Station freigeschaltet. Schau bald wieder vorbei.'}</p>
                    </div>
                  }
                />
              </section>
            )}
            {regionen.map((r, i) => (
              <RegionsKarte
                key={r.id}
                r={r}
                erste={i === 0}
                abend={abend}
                raum={breit}
                platzOben={i === 0 && pillen ? 56 : 0}
                mindestens={regionen.length === 1 ? hoch : 0}
                {...p}
                kopfDavor={i === 0 && event ? <EventBanner event={event} tag={p.lage.tag} {...eventFortschritt(p.eventPaketeListe, stand)} /> : null}
              />
            ))}
          </div>
        </div>
        {pillen && (
          <nav className="lq-karten-faecher" aria-label="Fächer">
            {faecher.map((f) => (
              <button key={f} type="button" className={f === fach ? 'an' : ''} aria-pressed={f === fach} onClick={() => p.setFach(f)}>
                {f}
              </button>
            ))}
          </nav>
        )}
        <div className={`lq-karten-knoepfe${pillen ? ' unter-pillen' : ''}`}>
          {p.boss && (
            <button type="button" className="lq-karten-knopf ist-boss" aria-label={`Bosskampf läuft: ${BOSSE[p.boss.boss]?.name ?? 'Boss'}, ${p.boss.titel}. Mitmachen`} onClick={p.onBoss}>
              <BossBild boss={p.boss.boss} size={40} />
              <span>Boss</span>
            </button>
          )}
          <Truhe stand={stand} onTruhe={p.onTruhe} />
          {p.knoepfe.map((k) => (
            <button key={k.id} type="button" className="lq-karten-knopf" aria-label={k.lang} onClick={k.tun}>
              {k.bild}
              <span>{k.text}</span>
              {!!k.zahl && <b className="lq-zahl">{k.zahl}</b>}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** The chest over the map: the stars toward the next one, or golden while one waits. */
function Truhe({ stand, onTruhe }: { stand: Stand; onTruhe: () => void }) {
  if (stand.truhen > 0)
    return (
      <button type="button" className="lq-karten-knopf ist-truhe" aria-label={`${mitZahl(stand.truhen, 'Truhe', 'Truhen')} öffnen`} onClick={onTruhe}>
        <TruheIcon />
        <span>Öffnen</span>
        {stand.truhen > 1 && <b className="lq-zahl">{stand.truhen}</b>}
      </button>
    );
  return (
    <div className="lq-karten-knopf">
      <TruheIcon />
      <TruhenSterne rest={stand.sterneRest} />
    </div>
  );
}

interface Ansage {
  titel: string;
  text: string;
  knopf?: string;
  pose: FuchsPose;
}
/** How the next step is put to the child. */
export function ansage(s: Schritt, waechterName: (region: string) => string): Ansage {
  switch (s.art) {
    case 'wiederholen':
      if (s.warum === 'pause') return { titel: 'Schön, dass du wieder da bist', text: `Zum Reinkommen: ${mitZahl(s.karten, 'Aufgabe', 'Aufgaben')} von früher`, knopf: 'Los', pose: 'winken' };
      if (s.warum === 'aufwaermen') return { titel: 'Aufwärmen', text: `${mitZahl(s.karten, 'Aufgabe', 'Aufgaben')}, die du schon kennst`, knopf: 'Los', pose: 'stehen' };
      return { titel: 'Auffrischen', text: `${mitZahl(s.karten, 'Aufgabe ist', 'Aufgaben sind')} wieder dran`, knopf: 'Los', pose: 'stehen' };
    case 'runde':
      return { titel: s.titel, text: `Station ${s.nummer} · ${s.neu ? `Runde ${s.runde + 1} von ${s.runden}` : s.stern ? 'hier wartet noch ein Stern' : 'nochmal spielen'}`, knopf: 'Los', pose: 'stehen' };
    case 'geschichte':
      return { titel: s.titel, text: 'Die Geschichte geht weiter', knopf: 'Los', pose: 'denken' };
    case 'waechter':
      return { titel: waechterName(s.region), text: `Alle Stationen geschafft. Besiege ihn mit ${MEILENSTEIN_GROESSE} Fragen`, knopf: 'Los', pose: 'winken' };
    case 'training':
      return { titel: 'Training', text: `${mitZahl(s.karten, 'Aufgabe fällt', 'Aufgaben fallen')} dir noch schwer`, knopf: 'Los', pose: 'denken' };
    case 'warten':
      return { titel: 'Alles geschafft', text: 'Neue Stationen öffnen sich nach dem Unterricht', pose: 'jubeln' };
  }
}

/** Starts what the step says. */
export function schrittTun(s: Schritt, lage: Lage, tun: KartenTun) {
  if (s.art === 'wiederholen') tun.wiederholen(undefined, s.karten);
  if (s.art === 'runde') tun.station(lage.pakete[s.stunde]);
  if (s.art === 'geschichte') tun.geschichte();
  if (s.art === 'training') tun.training();
  const r = s.art === 'waechter' && lage.regionen.find((x) => x.id === s.region);
  if (r) tun.waechter(r);
}

/** „Dein Weg heute“: the next step with its button, and the day's three tasks as a path. */
function Dock({ lage, stand, tun }: { lage: Lage; stand: Stand; tun: KartenTun }) {
  if (!lage.regionen.length) return null;
  const s = naechsterSchritt(lage);
  const region = (id: string) => lage.regionen.find((r) => r.id === id);
  const a = ansage(s, (id) => {
    const r = region(id);
    return r ? WAECHTER_NAMEN[weltVon(r.id, r.nummer).id] : 'Der Wächter';
  });
  // The day's path is walked to the end: that is said first, and going on is an offer, no more.
  const fertig = tagesWeg(stand.aufgaben, lage.tag).fertig === 3;
  return (
    <section className={`lq-dock${fertig ? ' fertig' : ''}`} aria-label="Dein Weg heute">
      <Kitzeln zuege={FUCHS_ZUEGE} className="lq-dock-fuchs">
        {(zug, nr) => <Fuchs key={nr} pose={fertig ? 'jubeln' : a.pose} groesse={96} animation={zug} />}
      </Kitzeln>
      <div className="lq-dock-blatt">
        <div className="lq-dock-schritt">
          <div>
            <h1>{fertig ? 'Für heute geschafft' : a.titel}</h1>
            <p>{fertig ? (s.art === 'warten' ? 'Morgen wartet ein neuer Weg' : `Wenn du magst: ${a.titel}`) : a.text}</p>
          </div>
          {a.knopf && (
            <button type="button" className={`lq-knopf${fertig ? ' lq-hell' : ''}`} onClick={() => schrittTun(s, lage, tun)}>
              {fertig ? 'Weiter' : a.knopf}
            </button>
          )}
        </div>
        <button type="button" className="lq-dock-weg" onClick={tun.ueben}>
          <TagesPfad stand={stand} avatar={stand.avatar} kurz schritt={s} />
        </button>
      </div>
    </section>
  );
}

/** One region with its stations and its guard. */
function RegionsKarte({
  r,
  erste,
  raum,
  platzOben,
  mindestens,
  kopfDavor,
  abend,
  stand,
  pakete,
  meilensteine,
  event,
  tun,
}: KartenSeiteProps & { r: Region; abend: boolean; erste: boolean; raum: number; platzOben: number; mindestens: number; kopfDavor: ReactNode }) {
  const mitWaechter = !event && r.stationen.length >= 2;
  const punkte: Wegpunkt[] = r.stationen.map((st) => stationsPunkt(st, stand, pakete, tun));
  if (mitWaechter) punkte.push(waechterPunkt(r, stand, meilensteine[r.id], tun));
  const sterne = r.stationen.reduce((n, st) => n + st.sterne, 0);
  const alle = 3 * r.stationen.length;
  return (
    <section className="lq-region" aria-label={`${regionName(r.id, r.nummer)}: ${r.titel}`}>
      <Landkarte
        id={r.id}
        nummer={r.nummer}
        mitBoss={mitWaechter}
        wimpel={event && erste ? EVENT_FARBEN[event.art] : undefined}
        weit
        raum={raum}
        erste={erste}
        platzOben={platzOben}
        mindestens={mindestens}
        abend={abend}
        punkte={punkte}
        kopf={
          <>
            {kopfDavor}
            <div className="lq-schild">
              <h2>{r.titel}</h2>
              <p>
                <span className="lq-schild-region">{regionName(r.id, r.nummer)}</span>
                <span className="lq-schild-sterne" role="img" aria-label={`${sterne} von ${alle} Sternen`}>
                  <SternIcon />
                  {sterne}/{alle}
                </span>
              </p>
            </div>
          </>
        }
      />
    </section>
  );
}

function stationsPunkt(st: Station, stand: Stand, pakete: Record<string, Paket>, tun: KartenTun): Wegpunkt {
  const p = st.stunde ? pakete[st.stunde] : undefined;
  const zu = st.zustand === 'gesperrt';
  const blass = st.zustand === 'erledigt' && st.faellig.length > 0;
  const runden = p ? rundenZahl(p.uebungen.length) : 0;
  const fertig = p ? rundenGeschafft(stand.bestwerte[p.stunde], runden) : 0;
  return {
    key: `s${st.nummer}`,
    klasse: `ist-${st.zustand}${runden ? ' mit-ring' : ''}`,
    inhalt: (
      <>
        {st.zustand === 'aktuell' && <PfadHeld stunde={st.stunde} avatar={stand.avatar} />}
        {!zu && <StationsSterne stunde={st.stunde} sterne={st.sterne} icon={<SternIcon />} />}
        <button
          type="button"
          className={`lq-knoten ${st.zustand}${blass ? ' faellig' : ''}${runden ? ' mit-ring' : ''}`}
          disabled={zu}
          aria-label={`${zu ? 'Noch geschlossen' : st.zustand === 'aktuell' ? 'Station starten' : blass ? 'Auffrischen' : 'Station'}: ${st.titel}${zu ? '' : `, ${st.sterne} von 3 Sternen`}${runden ? `, ${fertig} von ${mitZahl(runden, 'Runde', 'Runden')} geschafft` : ''}`}
          // A faded station is refreshed at once; every other one starts its next round.
          onClick={() => (blass ? tun.wiederholen(st.faellig) : p && tun.station(p))}
        >
          {runden > 0 && <StationsRing stunde={st.stunde} fertig={fertig} runden={runden} />}
          {blass ? <WiederholenIcon /> : st.zustand === 'erledigt' ? <HakenIcon /> : zu ? <SchlossIcon /> : st.zustand === 'aktuell' ? <SternIcon /> : <span className="lq-knoten-nr">{st.nummer}</span>}
        </button>
        <span className="lq-knoten-titel">{st.titel}</span>
        {blass && <span className="lq-klein">{st.faellig.length} zum Auffrischen</span>}
      </>
    ),
  };
}

/** The region's guard (Solo-Boss, 28.11.2026): a lock until every station is done, the guard while it stands, a tick once
 *  it is beaten. */
function waechterPunkt(r: Region, stand: Stand, best: number | undefined, tun: KartenTun): Wegpunkt {
  const welt = weltVon(r.id, r.nummer).id;
  const besiegt = waechterBesiegt(r.id, stand.waechter, best);
  return {
    key: 'meilenstein',
    klasse: 'ist-meilenstein',
    inhalt: (
      <>
        <button type="button" className={`lq-knoten meilenstein${r.meilenstein && !besiegt ? ' mit-waechter' : ''}`} disabled={!r.meilenstein} aria-label={`${WAECHTER_NAMEN[welt]}: ${r.titel}`} onClick={() => tun.waechter(r)}>
          {besiegt ? <HakenIcon /> : r.meilenstein ? <WaechterBild welt={welt} breite={50} lebendig={false} /> : <SchlossIcon />}
        </button>
        <span className="lq-knoten-titel">{WAECHTER_NAMEN[welt]}</span>
        <span className="lq-klein">
          {!r.meilenstein
            ? 'Schaffe erst alle Stationen'
            : besiegt
              ? best !== undefined
                ? `Besiegt · bestes Ergebnis ${best} %`
                : 'Besiegt'
              : best !== undefined
                ? `Bestes Ergebnis ${best} % · ab ${MEILENSTEIN_GUT} % fällt er`
                : `${MEILENSTEIN_GROESSE} gemischte Fragen`}
        </span>
      </>
    ),
  };
}
