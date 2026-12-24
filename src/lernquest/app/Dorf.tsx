// The page „Klasse“ is the class's village (wish of the teacher, 24.12.2026: „Dorf als große Tab-Ansicht und dann die
// restlichen Menüs irgendwie in die Oberfläche integriert“): it fills the page like the map does (DorfBuehne.tsx), and what
// used to stand below it floats on it or comes up as a sheet (DorfBlatt.tsx):
// – the sign with the class and its learning days,
// – two goals: the class task of the week and what is being built (coins for the village, each counts 1.5 times, at most
//   SPENDE_WOCHE a week; finished buildings with the names of all who helped, never amounts; since 13.11.2026),
// – the places: own house (MeinHaus.tsx), smithy, quests, and the classmates with their houses to visit.
// Without a village, or as long as nobody knows, the page is the plain one from Held.tsx (`ohne`).
// Evening and winter follow the clock; what was built since the last visit pops up (remembered on the device).
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { DORF_STUFEN, dorfStufe, gebaeudeName, hausAusbau, hausName, istAbend, istWinter, nachbarn, naechsteDorfStufe, SPENDE_WOCHE, spendeMoeglich, spendeWert, zeltLeer, type Dorf, type HausPlatz, type Nachbar } from '../dorf';
import { JE_VIERTEL } from '../dorfplan';
import { DorfKarte, GEBAEUDE_BILD, GEBAEUDE_RAHMEN, type DorfNeu } from '../figuren/dorf';
import { HausEinzeln } from '../figuren/haeuser';
import { SymbolBauen, SymbolStern } from '../figuren/symbole';
import { readAussen } from '../moebel';
import { questLage, type Quest } from '../quests';
import { AvatarBild } from './avatar';
import { dorf as dorfLaden, lqText, spenden } from '../server';
import { heldenstufe, heute, mitZahl, tagNummer } from '../rules';
import type { Avatar } from '../teile';
import type { Stand } from '../types';
import { DorfBlatt } from './DorfBlatt';
import { DorfBuehne, DorfOrte, type DorfBlick } from './DorfBuehne';
import { KlassenAufgabeBox, klassenAufgabe } from './Fortschritt';
import { Meldung, MuenzIcon, type Aktion } from './Held';
import { MeinHaus } from './MeinHaus';
import type { DorfBlattArt } from './screen';
import { ladeDorfGesehen, ladeSitzung, merkeDorfGesehen, type DorfGesehen } from './speicher';
import { ton } from './ton';
import { vollbildAn } from './vollbild';
import './dorfzwei.css';

const BETRAEGE = [10, 25, 50];
/** „aus eurem Weiler wird ein Dorf“: the stages with their articles. */
const AUS = ['eurem Weiler', 'eurem Dorf', 'eurem Marktflecken', 'eurer Stadt'];
const WIRD = ['ein Weiler', 'ein Dorf', 'ein Marktflecken', 'eine Stadt'];

/** The buildings and plots that are new or higher than last time (nothing on the very first visit). */
export function dorfNeu(alt: DorfGesehen | null, jetzt: DorfGesehen): DorfNeu {
  if (!alt) return {};
  return {
    gebaeude: jetzt.fertig.filter((g) => !alt.fertig.includes(g)),
    haeuser: jetzt.haeuser.flatMap((s, i) => {
      const vorher = alt.haeuser[i];
      return s !== null && (vorher === null || vorher === undefined || s > vorher) ? [i] : [];
    }),
  };
}

/** Pictures of the houses need this much room (map units, the plot centre at 0, 0). */
const HAUS_RAHMEN = '-62 -126 124 164';
/** How long a note about a tapped place stays. */
const NOTIZ_MS = 8000;

export interface Mitschueler {
  name: string;
  avatar: Avatar;
  ich: boolean;
}

export function DorfBox({
  aktion,
  stand,
  setStand,
  kinder = [],
  titel,
  tage,
  meldung,
  ohne,
  zuletzt = null,
  onDorf,
  onZimmer,
  onSchmiede,
  onQuest,
  bei,
  voll = false,
  onVoll,
  blatt,
  onBlatt,
  zeltStart = false,
}: {
  aktion: Aktion;
  stand: Stand;
  setStand: (s: Stand) => void;
  /** The class with its heroes: some walk on the road, all stand on the sheet to visit. */
  kinder?: Mitschueler[];
  /** For the sign: the class and its learning days („9 Lerntage diese Woche“). */
  titel: string;
  tage?: string;
  /** What went wrong while asking for the class. */
  meldung?: ReactNode;
  /** The page of a class without a village. */
  ohne: ReactNode;
  /** The village as the server sent it last: there at once, while the new one is on its way. */
  zuletzt?: Dorf | null;
  /** Every new village state, so the app knows whether the fox still has to invite (zeltLeer). */
  onDorf?: (d: Dorf) => void;
  /** Dorf 2.0 (23.12.2026), used once the server knows it (`stand.moebel`): into a house, to the smithy, into the story. */
  onZimmer?: (platz: number) => void;
  onSchmiede?: (eigenerPlatz: number | null) => void;
  onQuest?: (q: Quest) => void;
  /** The plot to open at (back from a visit), else the own one. */
  bei?: number | null;
  /** On the whole screen. */
  voll?: boolean;
  onVoll?: (an: boolean) => void;
  /** The sheet lying over the village. */
  blatt?: DorfBlattArt;
  onBlatt?: (b: DorfBlattArt | undefined) => void;
  /** From the fox's „Zum Zelt-Quiz“ (28.11.2026): on an empty plot „Mein Haus“ starts with the tent quiz. */
  zeltStart?: boolean;
}) {
  const [d, setD] = useState<Dorf | null>(zuletzt);
  /** The server has answered, or cannot be reached. */
  const [gefragt, setGefragt] = useState(false);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [danke, setDanke] = useState('');
  /** The building the own coins have just finished. */
  const [gebaut, setGebaut] = useState('');
  /** What a tapped place on the map says. */
  const [notiz, setNotiz] = useState('');
  const blick = useRef<DorfBlick>(null);
  const [jetzt] = useState(() => new Date());
  const kind = ladeSitzung()?.kind ?? '';
  const gesehen = useRef<DorfGesehen | null | undefined>(undefined);
  if (gesehen.current === undefined) gesehen.current = ladeDorfGesehen(kind);
  // Compared during render, so a new house never shows for a moment before it pops up.
  const jetztStand = useMemo<DorfGesehen | null>(() => (d?.an ? { fertig: d.fertig.map((f) => f.gebaeude), haeuser: d.haeuser?.an ? d.haeuser.plaetze.map((p) => p.stufe) : [] } : null), [d]);
  const neu = useMemo<DorfNeu>(() => (jetztStand ? dorfNeu(gesehen.current ?? null, jetztStand) : {}), [jetztStand]);

  // What was built since the last look pops up (other children's houses too); then the new state is remembered.
  useEffect(() => {
    if (!jetztStand) return;
    gesehen.current = jetztStand;
    merkeDorfGesehen(kind, jetztStand);
  }, [jetztStand, kind]);

  useEffect(() => {
    aktion(dorfLaden)
      .then(setD, () => {})
      .finally(() => setGefragt(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The app hears every new state.
  useEffect(() => {
    if (d) onDorf?.(d);
    // onDorf is new on every render of the app
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d]);

  // A note goes by itself, and when a sheet opens.
  useEffect(() => {
    if (!notiz) return;
    if (blatt) return setNotiz('');
    const t = window.setTimeout(() => setNotiz(''), NOTIZ_MS);
    return () => window.clearTimeout(t);
  }, [notiz, blatt]);

  useEffect(() => {
    if (!gebaut || blatt) return;
    setGebaut('');
    blick.current?.fahre(`[data-bau="${gebaut}"]`);
    setNotiz(`Geschafft! ${gebaeudeName(gebaut)} steht im Dorf.`);
  }, [gebaut, blatt]);

  /** What the map calls, always the newest: so the picture is drawn anew only when something on it changes. */
  const tun = useRef({ ich: () => {}, schmiede: () => {}, quest: () => {}, platz: (_: number) => {}, gebaeude: (_: string) => {}, bau: () => {} });
  const abend = istAbend(jetzt);
  const winter = istWinter(jetzt);
  const zwei = !!stand.moebel;
  const lage = zwei ? questLage(stand, heldenstufe(stand.xp).stufe, heute()) : null;
  const ruft = lage?.art === 'bereit';
  /** The map; `breite` with more sea around it on a wide screen. */
  const karte = useCallback(
    (breite: number) => {
      if (!d) return null;
      const haeuser = d.haeuser?.an ? d.haeuser : null;
      return (
        <DorfKarte
          breite={breite}
          fertig={d.fertig.map((f) => f.gebaeude)}
          baustelle={d.projekt?.gebaeude}
          bauStand={d.projekt ? `${d.projekt.stand}/${d.projekt.ziel}` : undefined}
          plaetze={haeuser ? haeuser.plaetze.length : JE_VIERTEL}
          haeuser={haeuser?.plaetze}
          ich={haeuser?.ich}
          hinweis={haeuser ? undefined : 'Bald: eure Häuser'}
          titel={`Euer ${DORF_STUFEN[dorfStufe(new Set(d.fertig.map((f) => f.gebaeude)).size)].name} mit ${d.fertig.map((f) => gebaeudeName(f.gebaeude)).join(', ') || 'noch keinem Gebäude'}`}
          abend={abend}
          winter={winter}
          neu={neu}
          held={<AvatarBild avatar={{ ...stand.avatar, hintergrund: '' }} lebendig />}
          wanderer={unterwegs(
            kinder.filter((k) => !k.ich).map((k) => k.avatar),
            heute(),
          ).map((a, i) => (
            <AvatarBild key={i} avatar={{ ...a, hintergrund: '' }} />
          ))}
          onTipp={(was) => ton(was.startsWith('huhn') ? 'tier' : /^(wasser|meer)/.test(was) ? 'wasser' : 'dumpf')}
          onIch={haeuser && haeuser.ich !== null ? () => tun.current.ich() : undefined}
          onBaustelle={() => tun.current.bau()}
          onGebaeude={(id) => tun.current.gebaeude(id)}
          {...(zwei
            ? {
                orte: { onSchmiede: () => tun.current.schmiede(), onQuest: () => tun.current.quest(), ruft },
                onPlatz: haeuser ? (i: number) => tun.current.platz(i) : undefined,
              }
            : {})}
        />
      );
    },
    [d, neu, stand.avatar, kinder, abend, winter, zwei, ruft],
  );

  if (!d && !gefragt)
    return (
      <p className="lq-klein lq-mitte" role="status">
        Einen Moment …
      </p>
    );
  if (!d?.an) return ohne;
  const p = d.projekt;
  const woche = d.woche ?? 0;
  const rest = Math.max(0, SPENDE_WOCHE - woche);
  const haeuser = d.haeuser?.an ? d.haeuser : null;
  const gebaeude = new Set(d.fertig.map((f) => f.gebaeude)).size;
  const stufe = dorfStufe(gebaeude);
  const naechste = naechsteDorfStufe(gebaeude);
  const hausDa = !!haeuser && haeuser.ich !== null;
  const eigenes = hausDa ? (haeuser.plaetze[haeuser.ich!]?.stufe ?? null) : null;
  const brett = () => {
    if (!lage) return;
    if (lage.art === 'bereit') return onQuest?.(lage.quest);
    setNotiz(
      lage.art === 'fertig'
        ? 'Du hast alle Kapitel erlebt. Das Dorf erinnert sich an dich!'
        : lage.art === 'morgen'
          ? 'Das nächste Kapitel wartet morgen auf dich.'
          : lage.art === 'stufe'
            ? `Kapitel „${lage.quest.titel}“ beginnt ab Heldenstufe ${lage.quest.ab}.`
            : lage.art === 'karten'
              ? `Übe erst noch ${mitZahl(lage.fehlt, 'neue Aufgabe', 'neue Aufgaben')} auf der Karte, dann beginnt die Geschichte.`
              : '',
    );
  };

  const vollbild = (an: boolean) => {
    ton(an ? 'auf' : 'zu');
    if (an) vollbildAn();
    onVoll?.(an);
  };
  const auf = (b: DorfBlattArt) => {
    ton('auf');
    onBlatt?.(b);
  };
  const zu = () => onBlatt?.(undefined);
  const hinein = (platz: number) => {
    ton('tuer');
    onZimmer?.(platz);
  };
  tun.current = {
    ich: () => auf('haus'),
    schmiede: () => onSchmiede?.(haeuser?.ich ?? null),
    quest: brett,
    platz: hinein,
    bau: () => auf('bau'),
    gebaeude: (id) => {
      const f = d.fertig.find((x) => x.gebaeude === id);
      setNotiz(f ? `${gebaeudeName(id)}: gebaut von ${f.stifter.length ? f.stifter.join(', ') : 'eurer Klasse'}.` : gebaeudeName(id));
    },
  };

  const geben = async (wunsch: number) => {
    if (!p) return;
    const m = spendeMoeglich(wunsch, { muenzen: stand.muenzen, woche, ziel: p.ziel, stand: p.stand });
    if (m < 1) return;
    setBusy(true);
    setMsg('');
    try {
      const r = await aktion((t) => spenden(t, m));
      setD(r.dorf);
      setStand(r.stand);
      ton(r.dorf.projekt ? 'richtig' : 'fertig');
      setDanke(r.dorf.projekt ? (m === 1 ? `Danke! Deine Münze zählt ${spendeWert(m)}.` : `Danke! Deine ${m} Münzen zählen ${spendeWert(m)}.`) : '');
      if (!r.dorf.projekt) {
        // The last coin: the sheet goes, and the view glides to what has just been built.
        zu();
        setGebaut(p.gebaeude);
      }
    } catch (e) {
      setMsg(lqText(e));
    } finally {
      setBusy(false);
    }
  };

  const aufgabe = klassenAufgabe(stand);
  const leute = nachbarn(kinder, haeuser);
  const besuch = zwei && leute.some((n) => !n.ich && n.platz !== null);
  const Bau = p ? GEBAEUDE_BILD[p.gebaeude] : undefined;
  const fahre = (wahl: string, dann: () => void) => (blick.current ? blick.current.fahre(wahl, dann) : dann());

  return (
    <>
      <DorfBuehne
        name={`Euer ${DORF_STUFEN[stufe].name}`}
        bei={bei}
        voll={voll}
        onVoll={vollbild}
        gesperrt={!!blatt}
        steuer={blick}
        oben={
          <>
            <div className="lqd-schild">
              <h1>{titel}</h1>
              {tage && <span>{tage}</span>}
            </div>
            <div className="lqd-ziele">
              {aufgabe && (
                <Ziel text="Aufgabe" lang={`Klassen-Aufgabe: ${aufgabe.geschafft ? 'geschafft' : `${aufgabe.sterne} von ${mitZahl(aufgabe.ziel, 'Stern', 'Sternen')}`}`} teil={aufgabe.sterne / aufgabe.ziel} onClick={() => auf('aufgabe')}>
                  <SymbolStern groesse={38} />
                </Ziel>
              )}
              <Ziel text={p ? 'Bauen' : 'Dorf'} lang={p ? `Wir bauen: ${gebaeudeName(p.gebaeude)}, ${p.stand} von ${p.ziel} Münzen` : 'Was im Dorf schon steht'} teil={p ? p.stand / p.ziel : undefined} onClick={() => auf('bau')}>
                <SymbolBauen groesse={38} />
              </Ziel>
            </div>
          </>
        }
        unten={
          <>
            {notiz && (
              <p className="lqd-notiz" role="status">
                {notiz}
              </p>
            )}
            <DorfOrte
              onHaus={hausDa ? () => auf('haus') : undefined}
              onSchmiede={zwei ? () => fahre('[data-ort="schmiede"]', () => tun.current.schmiede()) : undefined}
              onQuest={zwei ? () => fahre('[data-ort="quest"]', () => tun.current.quest()) : undefined}
              onKlasse={() => auf('klasse')}
              ruft={{ haus: hausDa && hausAusbau(eigenes, { muenzen: stand.muenzen, heldenstufe: heldenstufe(stand.xp).stufe }).geht ? 'es kann wachsen' : zeltLeer(d) ? 'dein Platz ist frei' : '', quest: ruft ? 'ein Kapitel wartet' : '' }}
              klasse={besuch ? 'Besuchen' : 'Helden'}
            />
          </>
        }
      >
        {karte}
      </DorfBuehne>
      {blatt === 'aufgabe' && aufgabe && (
        <DorfBlatt titel="Klassen-Aufgabe" neben="Jede Woche eine neue" onZu={zu}>
          <KlassenAufgabeBox stand={stand} ohneTitel />
        </DorfBlatt>
      )}
      {blatt === 'haus' && hausDa && (
        <DorfBlatt titel="Mein Haus" neben={hausName(eigenes)} onZu={zu}>
          <MeinHaus dorf={d} aktion={aktion} stand={stand} setStand={setStand} setDorf={setD} zeltStart={zeltStart && zeltLeer(d)} onZimmer={zwei && onZimmer ? hinein : undefined} />
        </DorfBlatt>
      )}
      {blatt === 'klasse' && (
        <DorfBlatt titel={besuch ? 'Wen möchtest du besuchen?' : 'Unsere Klasse'} neben={mitZahl(leute.length, 'Kind', 'Kinder')} breit onZu={zu}>
          {meldung}
          {!besuch && zwei && haeuser?.plaetze.some((h, i) => i !== haeuser.ich && h.stufe !== null) && <p className="lq-klein">Tippe im Dorf auf ein Haus, dann gehst du hinein.</p>}
          {leute.length ? (
            <ul className="lqd-leute">
              {leute.map((n, i) => (
                <Nachbarn key={`${n.name}:${i}`} n={n} haus={n.platz !== null ? haeuser?.plaetze[n.platz] : undefined} onBesuch={zwei && onZimmer && n.platz !== null ? () => hinein(n.platz!) : undefined} />
              ))}
            </ul>
          ) : (
            !meldung && <p className="lq-leer">In deiner Klasse ist noch niemand.</p>
          )}
        </DorfBlatt>
      )}
      {blatt === 'bau' && (
        <DorfBlatt titel={p ? `Wir bauen: ${gebaeudeName(p.gebaeude)}` : 'Unser Dorf'} neben={DORF_STUFEN[stufe].name} onZu={zu}>
        <p className="lq-klein lq-dorf-stufe">
          {naechste ? `Noch ${naechste.fehlt === 1 ? '1 Gebäude' : `${naechste.fehlt} Gebäude`}, dann wird aus ${AUS[stufe]} ${WIRD[stufe + 1]}.` : 'Ihr habt zusammen eine Stadt gebaut!'}
        </p>
        <Meldung text={msg} />
        {p ? (
          <div className="lq-dorf-projekt">
            <div className="lqd-bau-kopf">
              {Bau && (
                <svg viewBox={GEBAEUDE_RAHMEN[p.gebaeude]} aria-hidden>
                  <Bau />
                </svg>
              )}
              <strong>
                {p.stand} von {p.ziel} Münzen
              </strong>
            </div>
            <div className="lq-balken" role="progressbar" aria-label={`Spenden für ${gebaeudeName(p.gebaeude)}`} aria-valuemin={0} aria-valuemax={p.ziel} aria-valuenow={p.stand}>
              <span style={{ width: `${Math.min(100, (100 * p.stand) / p.ziel)}%` }} />
            </div>
            {p.belohnung && <p className="lq-klein">Wenn es fertig ist: {p.belohnung}</p>}
            <p className="lq-klein">Jede Münze für das Dorf zählt 1,5-fach. {p.helfer === 1 ? '1 Kind hat schon geholfen.' : p.helfer > 1 ? `${p.helfer} Kinder haben schon geholfen.` : ''}</p>
            {rest > 0 ? (
              <div className="lq-dorf-knoepfe">
                {[...new Set(BETRAEGE.map((b) => spendeMoeglich(b, { muenzen: stand.muenzen, woche, ziel: p.ziel, stand: p.stand })))]
                  .filter((m) => m > 0)
                  .map((m) => (
                    <button key={m} type="button" className="lq-knopf lq-hell" disabled={busy} onClick={() => void geben(m)} aria-label={`${m} Münzen spenden`}>
                      <MuenzIcon /> {m}
                    </button>
                  ))}
              </div>
            ) : null}
            {rest > 0 && stand.muenzen < 1 && <p className="lq-klein">Sammle Münzen beim Lernen, dann kannst du mitbauen.</p>}
            <p className="lq-klein" role="status">
              {danke || (rest > 0 ? `Diese Woche kannst du noch ${mitZahl(rest, 'Münze', 'Münzen')} spenden.` : 'Für diese Woche hast du genug gespendet. Ab Montag geht es weiter.')}
            </p>
          </div>
        ) : (
          <p className="lq-klein" role="status">
            {danke ? `${danke} ` : ''}Gerade wird nichts gebaut. Deine Lehrkraft sucht das nächste Gebäude aus.
          </p>
        )}
        {d.fertig.length > 0 && (
          <ul className="lq-dorf-fertig">
            {[...d.fertig].reverse().map((f) => {
              const Bild = GEBAEUDE_BILD[f.gebaeude];
              return (
                <li key={f.gebaeude}>
                  {Bild && (
                    <svg viewBox={GEBAEUDE_RAHMEN[f.gebaeude]} aria-hidden>
                      <Bild />
                    </svg>
                  )}
                  <span>
                    <strong>{gebaeudeName(f.gebaeude)}</strong>
                    {f.belohnung && <span className="lq-klein">Belohnung: {f.belohnung}</span>}
                    <span className="lq-klein">Gebaut von {f.stifter.length ? f.stifter.join(', ') : 'eurer Klasse'}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        </DorfBlatt>
      )}
    </>
  );
}

/** A goal of the class on the village: picture, one word, a bar. */
function Ziel({ text, lang, teil, onClick, children }: { text: string; lang: string; teil?: number; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="lq-karten-knopf lqd-ziel" aria-label={lang} onClick={onClick}>
      {children}
      <span>{text}</span>
      {teil !== undefined && (
        <i className="lqd-ziel-balken" aria-hidden>
          <i style={{ width: `${Math.min(100, 100 * teil)}%` }} />
        </i>
      )}
    </button>
  );
}

/** One child of the class: the hero, its house once one stands, and the way there. */
function Nachbarn({ n, haus, onBesuch }: { n: Nachbar<Avatar>; haus?: HausPlatz; onBesuch?: () => void }) {
  const inhalt = (
    <>
      <span className="lqd-leute-bild" aria-hidden>
        {n.avatar && <AvatarBild avatar={n.avatar} className="lq-helden-bild" />}
        {haus && haus.stufe !== null && (
          <svg viewBox={HAUS_RAHMEN} className={n.avatar ? 'ist-klein' : ''}>
            <HausEinzeln stufe={haus.stufe} aussehen={haus.aussehen} platz={n.platz ?? 0} aussen={readAussen(haus.aussen)} />
          </svg>
        )}
      </span>
      <b>{n.name}</b>
      {n.ich ? <small>Du</small> : haus && haus.stufe !== null ? <small>{hausName(haus.stufe)}</small> : null}
    </>
  );
  return (
    <li className={n.ich ? 'ich' : ''}>
      {onBesuch ? (
        <button type="button" onClick={onBesuch}>
          {inhalt}
        </button>
      ) : (
        <div>{inhalt}</div>
      )}
    </li>
  );
}

/** Up to four classmates on the road today: a different few each day, the same all day long. */
function unterwegs(mitschueler: Avatar[], tag: string): Avatar[] {
  if (mitschueler.length <= 4) return mitschueler;
  const start = tagNummer(tag) % mitschueler.length;
  return Array.from({ length: 4 }, (_, i) => mitschueler[(start + i * 3) % mitschueler.length]);
}
