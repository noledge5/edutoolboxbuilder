// Stufe 2 „Held und Beute“ for the children (docs/design/lernquest/Held.dc.html, Truhe.dc.html): the hero with parts
// to wear, chests, the shop and the class. Coins, chests and parts come from the server only (`server.ts`); this page
// shows them and sends what the child chooses.
import { lazy, Suspense, useContext, useEffect, useRef, useState } from 'react';
import { SymbolFlamme, SymbolMuenze, SymbolStufe } from '../figuren/symbole';
import { moebel } from '../moebel';
import { bonusMit } from '../talente';
import { heldenstufe, ladenAb, mitZahl, titel } from '../rules';
import { avatarSetzen, kaufen, klasseAnsicht, lqText, truheOeffnen, type KlasseAnsicht, type TruheInhalt } from '../server';
import {
  bonusText,
  CHANCEN,
  frisurAusTeil,
  frisurTeil,
  frisurVon,
  GARANTIE,
  HAARFARBEN,
  haarfarbeVon,
  hatFrisur,
  HAUT,
  hat,
  ladenFrisuren,
  ladenWare,
  MUENDER,
  MUENZ_CHANCEN,
  mundVon,
  PREISE,
  SELTENHEITEN,
  SLOTS,
  standardTeil,
  teil,
  type Avatar,
  type Slot,
  type Teil,
  ausGeschichte,
} from '../teile';
import type { Stand } from '../types';
import { AvatarBild, KopfBild, TeilBild } from './avatar';
import { useVariante } from '../labor/useVariante';
import { ZurueckKnopf } from './ZurueckKnopf';
import { AbzeichenKarte } from './Abzeichen';
import { WaechterRegal } from './Waechter';
import { TruheZeichnung } from '../figuren';
import { ruhig } from '../figuren/Figur';
import { Zaehler } from './Zaehler';
import { Fuchs } from './Fuchs';
import { Jubel } from './Jubel';
import { BilderNeuLaden, useAlleFrisuren, useAlleTeile } from './bilderKontext';
import { GutscheinLeiste } from './Gutscheine';
import { brumm } from './feder';
import { konfettiHolen, salveAus } from './konfetti';
import { ladeMeilensteine, tonAn, type Daten } from './speicher';
import { ton } from './ton';

/** Drawn only when a chest holds furniture. */
const MoebelBild = lazy(async () => ({ default: (await import('../figuren/moebel')).MoebelBild }));

/** What the hero does when tapped on the stage, in turn. */
const TIPP_BEWEGUNG = ['hallo', 'huepfen', 'jubeln', 'nicken'];

/** Runs a server call for the child (sends waiting rounds first); throws on refusal or when offline. */
export type Aktion = <T>(f: (token: string) => Promise<T>) => Promise<T>;

/** Places that may be left empty; clothes, eyes and background always show something. */
const ABNEHMBAR: Slot[] = ['kopf', 'werkzeug', 'begleiter'];

const slotName = (s: Slot) => SLOTS.find((x) => x.slot === s)?.label ?? s;

// — Small pieces —

/** The coins last shown in the status row: when it comes back with more, it counts up from there (Belohnungen). */
let zuletztGezeigt: number | null = null;

export function Muenzen({ n, label = 'Münzen', zaehlen = false }: { n: number; label?: string; zaehlen?: boolean }) {
  const von = zaehlen && zuletztGezeigt !== null ? zuletztGezeigt : n;
  useEffect(() => {
    if (zaehlen) zuletztGezeigt = n;
  }, [n, zaehlen]);
  return (
    <span className="lq-muenzen" role="img" aria-label={`${n} ${label}`}>
      <MuenzIcon />
      <span aria-hidden>{zaehlen && von !== n ? <Zaehler key={`${von}-${n}`} von={von} wert={n} verzoegerung={250} klang={n > von} /> : n}</span>
    </span>
  );
}

/** Rarity as dots and a word, never colour alone. */
export function Seltenheit({ s, kurz = false }: { s: number; kurz?: boolean }) {
  const r = SELTENHEITEN[s];
  return (
    <span className={`lq-seltenheit lq-s-${s}`}>
      <span className="lq-punkte" aria-hidden>
        {[0, 1, 2, 3, 4].map((i) => (
          <i key={i} className={i <= s ? 'an' : ''} />
        ))}
      </span>
      {kurz ? r.kurz : r.name}
    </span>
  );
}

export function Herzen({ voll, von }: { voll: number; von: number }) {
  // the heart just lost wobbles before it empties (27.11.2026)
  const vorher = useRef(voll);
  const [weg, setWeg] = useState<number | null>(null);
  useEffect(() => {
    if (voll < vorher.current) setWeg(voll);
    vorher.current = voll;
  }, [voll]);
  return (
    <span className="lq-herzen" role="img" aria-label={`${voll} von ${von} Herzen`}>
      {Array.from({ length: von }, (_, i) => (
        <span key={i} className={i < voll ? 'an' : i === weg ? 'weg' : ''}>
          <HerzIcon />
        </span>
      ))}
    </span>
  );
}

/** A small bar that says what went wrong, with „Nochmal“ when trying again can help. */
export function Meldung({ text, nochmal }: { text: string; nochmal?: () => void }) {
  if (!text) return null;
  return (
    <p className="lq-band" role="alert">
      <span>{text}</span>
      {nochmal && (
        <button type="button" className="lq-link" onClick={nochmal}>
          Nochmal
        </button>
      )}
    </p>
  );
}

// — The hero —

interface HeldProps {
  daten: Daten;
  aktion: Aktion;
  setStand: (s: Stand) => void;
  onTruhe: () => void;
  /** To the shop; from a place of the wardrobe with that place open (and back to it). */
  onLaden: (wo?: { slot: LadenSlot; fach: Fach }) => void;
  /** The place of the wardrobe to open with (coming back from the shop). */
  startFach?: Fach;
  onGutscheine: () => void;
  /** Dorf 2.0 (23.12.2026): shown once the server knows them. */
  onPfad?: () => void;
  onSchmiede?: () => void;
}

export function HeldSeite({ daten, aktion, setStand, onTruhe, onLaden, onGutscheine, onPfad, onSchmiede, startFach }: HeldProps) {
  const { stand } = daten;
  const [msg, setMsg] = useState('');
  const [tipp, setTipp] = useState(0);
  /** Counts what was put on, so the hero hops each time. */
  const [anzug, setAnzug] = useState(0);
  const [zug, setZug] = useState<string>();
  useEffect(konfettiHolen, []);
  const beruehren = () => {
    brumm(8, tonAn());
    setZug(TIPP_BEWEGUNG[tipp % TIPP_BEWEGUNG.length]);
    setTipp(tipp + 1);
  };
  const letzte = useRef(0);
  const kette = useRef<Promise<unknown>>(Promise.resolve());
  const h = heldenstufe(stand.xp);
  const bonus = bonusText(bonusMit(stand.avatar, stand.talente));
  // Decided in the Varianten-Labor (05.12.2026, „Umkleide“): dressing and treasures in two tabs; while dressing the hero
  // stays in view, every place to put on in one row that wraps. Before, one page over six phone screens.
  const [reiter, setReiter] = useState<'anziehen' | 'schaetze'>('anziehen');
  const [fach, setFach] = useState<Fach>(startFach ?? 'haare');

  /** Shows the new look at once and sends it; the answer that belongs to the last tap wins, a refusal goes back. */
  const anlegen = (neu: Avatar) => {
    const vorher = stand;
    const nr = ++letzte.current;
    setMsg('');
    setStand({ ...stand, avatar: neu });
    kette.current = kette.current.then(async () => {
      try {
        const s = await aktion((t) => avatarSetzen(t, neu));
        if (nr === letzte.current) setStand(s);
      } catch (e) {
        if (nr === letzte.current) {
          setStand(vorher);
          setMsg(lqText(e));
        }
      }
    });
  };

  /** Something new on: the hero hops and it glitters (22.12.2026). */
  const freuen = () => {
    ton('tipp');
    brumm(10, tonAn());
    setZug('jubeln');
    setAnzug((n) => n + 1);
    salveAus(document.querySelector('.lq-buehne-knopf'), 18, true);
  };
  /** Skin, hair, mouth: the same joy, but not for what is on already. */
  const waehlen = (neu: Avatar) => {
    if (JSON.stringify(neu) !== JSON.stringify(stand.avatar)) freuen();
    anlegen(neu);
  };

  const alle = useAlleTeile();
  // Own hair taken out of the choice stays only for who wears it.
  // Hairstyles not to be had show only to who has them (see below).
  const frisuren = useAlleFrisuren();
  const tippen = (t: Teil) => {
    const an = stand.avatar[t.slot] ?? standardTeil(t.slot)?.id ?? '';
    if (an === t.id) {
      if (ABNEHMBAR.includes(t.slot)) anlegen({ ...stand.avatar, [t.slot]: '' });
      return;
    }
    anlegen({ ...stand.avatar, [t.slot]: t.id });
    freuen();
  };

  /** The parts of a place, own ones first. */
  // Own parts taken out of the game show only to those who have them.
  const teileVon = (s: Slot) => alle.filter((t) => t.slot === s && (!t.aus || hat(stand.inventar, t))).sort((a, b) => Number(!hat(stand.inventar, a)) - Number(!hat(stand.inventar, b)) || a.seltenheit - b.seltenheit);

  const teilKnopf = (t: Teil) => {
    const an = (stand.avatar[t.slot] ?? standardTeil(t.slot)?.id ?? '') === t.id;
    return (
      <button
        key={t.id}
        type="button"
        className={`lq-teil ${an ? 'an' : ''}`}
        aria-pressed={an}
        aria-label={`${t.name}, ${SELTENHEITEN[t.seltenheit].name}${an ? ', angelegt' : ''}`}
        onClick={() => tippen(t)}
      >
        {an && <span className="lq-angelegt">Angelegt</span>}
        <span className={`lq-platte lq-s-${t.seltenheit}`} aria-hidden>
          <TeilBild teil={t} avatar={stand.avatar} className="lq-teil-bild" />
        </span>
        <span className="lq-teil-name">{t.name}</span>
        <Seltenheit s={t.seltenheit} />
        {bonusText(t) && <span className="lq-teil-bonus">{bonusText(t)}</span>}
      </button>
    );
  };
  /** The grid of one place: own parts and one tile that counts the ones still to find and leads to the shop (decided
   *  05.12.2026, „Nur zählen“; before, every missing part was a grey tile). */
  const raster = (s: Slot) => {
    const liste = teileVon(s);
    const meine = liste.filter((t) => hat(stand.inventar, t));
    // What only a story gives is no goal for the shop.
    const rest = liste.filter((t) => !hat(stand.inventar, t) && !ausGeschichte(t)).length;
    const eigene = meine.filter((t) => !t.start).length;
    return (
      <>
        <div className="lq-teile" role="tabpanel" aria-label={slotName(s)}>
          {meine.map(teilKnopf)}
          {rest > 0 && (
            <button type="button" className="lq-teil lq-teil-mehr" onClick={() => onLaden({ slot: s, fach })} aria-label={`Noch ${rest} zu finden. Zum Laden`}>
              <strong>{rest}</strong>
              <span className="lq-teil-name">noch zu finden</span>
              <span className="lq-klein">Zum Laden</span>
            </button>
          )}
        </div>
        {!eigene && !rest && <p className="lq-leer">Hier hast du noch nichts gefunden. Öffne Truhen oder schau in den Laden.</p>}
      </>
    );
  };

  const buehne = (
    <div className="lq-buehne">
      <button type="button" className="lq-buehne-knopf" onClick={beruehren} aria-label="Held antippen">
        <AvatarBild key={`${tipp}-${anzug}`} avatar={stand.avatar} className="lq-buehne-bild" lebendig animation={zug} />
      </button>
      <div className="lq-buehne-name">
        <strong>{daten.name}</strong>
        <span>
          Heldenstufe {h.stufe} · {titel(h.stufe)}
        </span>
      </div>
      {bonus && <span className="lq-buehne-bonus">Bonus im Spiel: {bonus}</span>}
      {stand.pfad !== undefined && onPfad && (
        <button type="button" className="lq-knopf lq-hell lq-pfad-knopf" onClick={onPfad}>
          <SymbolStufe groesse={26} /> Heldenpfad
          {h.stufe > Math.max(1, stand.pfad) && <span className="lq-zahl lq-zahl-gold" role="img" aria-label="Belohnungen warten">{h.stufe - Math.max(1, stand.pfad)}</span>}
        </button>
      )}
    </div>
  );
  const schaetze = (
    <>
      <section className="lq-truhen-leiste">
        <TruheIcon />
        <div>
          <strong>{stand.truhen ? `${stand.truhen} ${stand.truhen === 1 ? 'Truhe' : 'Truhen'} bereit` : 'Keine Truhe bereit'}</strong>
          <span className="lq-klein">Für Sterne, Wochenziel und Siege</span>
        </div>
        <button type="button" className="lq-knopf lq-gold" disabled={!stand.truhen} onClick={onTruhe}>
          Öffnen
        </button>
        <button type="button" className="lq-knopf lq-hell" onClick={() => onLaden()}>
          Laden
        </button>
      </section>
      {stand.moebel && onSchmiede && (
        <section className="lq-truhen-leiste lq-eine-zeile">
          <SymbolFlamme groesse={44} />
          <div>
            <strong>Schmiede</strong>
            <span className="lq-klein">Aus zwei Dingen wird ein selteneres</span>
          </div>
          <button type="button" className="lq-knopf lq-hell" onClick={onSchmiede}>
            Hingehen
          </button>
        </section>
      )}
      <GutscheinLeiste punkte={stand.klassenpunkte ?? 0} onOeffnen={onGutscheine} />
      <AbzeichenKarte stand={stand} pakete={Object.values(daten.pakete)} />
      <WaechterRegal stand={stand} pakete={Object.values(daten.pakete)} besteHier={ladeMeilensteine()} />
    </>
  );
  const hautWahl = (
    <div className="lq-haut" role="radiogroup" aria-label="Hautfarbe">
      <span className="lq-klein">Hautfarbe</span>
      {HAUT.map((c, i) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={(stand.avatar.haut ?? 0) === i}
          aria-label={`Hautfarbe ${i + 1}`}
          className={(stand.avatar.haut ?? 0) === i ? 'an' : ''}
          style={{ background: c }}
          onClick={() => waehlen({ ...stand.avatar, haut: i })}
        />
      ))}
    </div>
  );
  const frisurWahl = (
    <div className="lq-frisur" role="radiogroup" aria-label="Frisur">
      <span className="lq-klein">Frisur</span>
      {frisuren.map((f) => {
        const an = frisurVon(stand.avatar) === f.id;
        const ft = frisurTeil(f);
        if (!hatFrisur(stand.inventar, f.id, stand.avatar)) {
          // Not free: found in chests or bought in the shop (out of the game: not shown).
          if (ft.aus) return null;
          const wo = ft.nurTruhe ? 'Nur in Truhen' : 'Im Laden';
          return (
            <button
              key={f.id}
              type="button"
              className="zu"
              aria-label={`${f.name}: ${wo}, ${SELTENHEITEN[ft.seltenheit].name}`}
              disabled={ft.nurTruhe}
              onClick={() => onLaden()}
            >
              <KopfBild avatar={{ ...stand.avatar, frisur: f.id }} />
              <span>{wo}</span>
            </button>
          );
        }
        return (
          <button
            key={f.id}
            type="button"
            role="radio"
            aria-checked={an}
            className={an ? 'an' : ''}
            onClick={() => waehlen({ ...ohneFigur(stand.avatar), frisur: f.id })}
          >
            <KopfBild avatar={{ ...stand.avatar, frisur: f.id }} />
            <span>{f.name}</span>
          </button>
        );
      })}
    </div>
  );
  const haarfarbeWahl = (
    <div className="lq-haut" role="radiogroup" aria-label="Haarfarbe">
      <span className="lq-klein">Haarfarbe</span>
      {HAARFARBEN.map((hf, i) => (
        <button
          key={hf.name}
          type="button"
          role="radio"
          aria-checked={haarfarbeVon(stand.avatar) === i}
          aria-label={hf.name}
          title={hf.name}
          className={haarfarbeVon(stand.avatar) === i ? 'an' : ''}
          style={{ background: hf.farbe }}
          onClick={() => waehlen({ ...ohneFigur(stand.avatar), frisur: frisurVon(stand.avatar), haarfarbe: i })}
        />
      ))}
    </div>
  );
  const mundWahl = (
    <div className="lq-frisur" role="radiogroup" aria-label="Mund">
      <span className="lq-klein">Mund</span>
      {MUENDER.map((m) => {
        const an = mundVon(stand.avatar) === m.id;
        return (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={an}
            className={an ? 'an' : ''}
            onClick={() => waehlen({ ...stand.avatar, mund: m.id })}
          >
            <KopfBild avatar={{ ...stand.avatar, mund: m.id }} nah />
            <span>{m.name}</span>
          </button>
        );
      })}
    </div>
  );

  // Signing out lives in the menu at the top (the gear).
  return (
    // The hero stays as it is while dressing under „Schätze“ too (decided in the Varianten-Labor 05.12.2026, „Wie beim
    // Anziehen“): only the content under the tabs changes, the page does not jump.
    <div className="lq-held-raster lq-umkleide">
      <div className="lq-held-links">
        <h1 className="lq-seitentitel lq-unsichtbar">Dein Held</h1>
        {buehne}
        <Meldung text={msg} />
      </div>
      <div className="lq-held-rechts">
        <div className="lq-umschalter lq-held-reiter" role="tablist" aria-label="Held">
          <button type="button" role="tab" aria-selected={reiter === 'anziehen'} className={reiter === 'anziehen' ? 'an' : ''} onClick={() => setReiter('anziehen')}>
            Anziehen
          </button>
          <button type="button" role="tab" aria-selected={reiter === 'schaetze'} className={reiter === 'schaetze' ? 'an' : ''} onClick={() => setReiter('schaetze')}>
            Schätze
            {stand.truhen > 0 && (
              <span className="lq-zahl lq-zahl-gold" role="img" aria-label={`${stand.truhen} ${stand.truhen === 1 ? 'Truhe' : 'Truhen'} bereit`}>
                {stand.truhen}
              </span>
            )}
          </button>
        </div>
        {reiter === 'schaetze' ? (
          schaetze
        ) : (
          <>
            <div className="lq-faecher lq-faecher-alle" role="tablist" aria-label="Was anziehen">
              {FAECHER.map((f) => (
                <button key={f.id} type="button" role="tab" aria-selected={f.id === fach} className={f.id === fach ? 'an' : ''} onClick={() => setFach(f.id)}>
                  {f.label}
                </button>
              ))}
            </div>
            {fach === 'haare' ? (
              <>
                {frisurWahl}
                {haarfarbeWahl}
              </>
            ) : fach === 'gesicht' ? (
              <>
                {hautWahl}
                <p className="lq-klein lq-fach-titel">Augen</p>
                {raster('augen')}
                {mundWahl}
              </>
            ) : (
              raster(fach)
            )}
          </>
        )}
      </div>
    </div>
  );
}

/** The places of the wardrobe (05.12.2026): hair and face first, then the collected parts; eyes sit with the face. */
export type Fach = 'haare' | 'gesicht' | Exclude<Slot, 'augen'>;
const FAECHER: { id: Fach; label: string }[] = [
  { id: 'haare', label: 'Haare' },
  { id: 'gesicht', label: 'Gesicht' },
  { id: 'kopf', label: 'Hüte' },
  { id: 'kleidung', label: 'Kleidung' },
  { id: 'werkzeug', label: 'Werkzeug' },
  { id: 'begleiter', label: 'Begleiter' },
  { id: 'hintergrund', label: 'Hintergrund' },
];

export type LadenSlot = Slot | 'frisur';

/** The shop's places like the wardrobe's (Varianten-Labor „laden-faecher“). */
const UMKLEIDE_REIHE: LadenSlot[] = ['frisur', 'augen', 'kopf', 'kleidung', 'werkzeug', 'begleiter', 'hintergrund'];
const UMKLEIDE_NAMEN: Partial<Record<LadenSlot, string>> = { frisur: 'Haare', kopf: 'Hüte' };

function SlotTabs<S extends LadenSlot>({ slot, setSlot, label, frisur = false }: { slot: S; setSlot: (s: S) => void; label: string; frisur?: boolean }) {
  const tabs = (frisur ? [...SLOTS, { slot: 'frisur' as const, label: 'Frisur' }] : SLOTS) as { slot: S; label: string }[];
  // Varianten-Labor (05.12.2026): one row to swipe (the last places cut off on the phone) or all of them, wrapping, in the
  // order and with the names of the wardrobe (Haare, Augen, Hüte, …), so the same thing stands in the same place.
  const reihe = useVariante('laden-faecher', 'reihe');
  const liste =
    reihe === 'umbrechen'
      ? [...UMKLEIDE_REIHE.flatMap((s) => tabs.filter((t) => t.slot === s).map((t) => ({ ...t, label: UMKLEIDE_NAMEN[s] ?? t.label }))), ...tabs.filter((t) => !UMKLEIDE_REIHE.includes(t.slot))]
      : tabs;
  return (
    <div className={`lq-faecher lq-slots${reihe === 'umbrechen' ? ' lq-faecher-alle' : ''}`} role="tablist" aria-label={label}>
      {liste.map((s) => (
        <button key={s.slot} type="button" role="tab" aria-selected={s.slot === slot} className={s.slot === slot ? 'an' : ''} onClick={() => setSlot(s.slot)}>
          {s.label}
        </button>
      ))}
    </div>
  );
}

// — The shop —

/** The head of a page one step away from a tab (shop and vouchers from the hero, a station from the map): a round
 *  back button beside a small kicker and the title (decided in the Varianten-Labor 05.12.2026, „Runder Knopf“; before, a
 *  text link „← Zum Helden“ above the title). `children` (an intro) and then `reiter` follow under it. */
export function SeitenKopf({
  titel,
  onZurueck,
  zurueck = 'Zum Helden',
  kicker,
  titelKlasse = 'lq-seitentitel',
  reiter,
  children,
}: {
  titel: string;
  onZurueck: () => void;
  zurueck?: string;
  kicker?: React.ReactNode;
  titelKlasse?: string;
  reiter?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <>
      <div className="lq-seitenkopf">
        <ZurueckKnopf wohin={zurueck} onClick={onZurueck} />
        <div className="lq-seitenkopf-text">
          {kicker && <span className="lq-kicker">{kicker}</span>}
          <h1 className={titelKlasse || undefined}>{titel}</h1>
        </div>
      </div>
      {children}
      {reiter}
    </>
  );
}

export function LadenSeite({ daten, aktion, setStand, onZurueck, start }: { daten: Daten; aktion: Aktion; setStand: (s: Stand) => void; onZurueck: () => void; start?: LadenSlot }) {
  const { stand } = daten;
  // opens on the place the child came from (the tile „noch zu finden“ of that place)
  const [slot, setSlot] = useState<LadenSlot>(start ?? 'kopf');
  const [wahl, setWahl] = useState<Teil | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [gekauft, setGekauft] = useState<Teil | null>(null);
  useAlleTeile(); // own parts and the teacher's values arrive later: show them then
  // Hairstyles are parts too (`frisur-<id>`): shown as a head with that hair.
  const ware = slot === 'frisur' ? ladenFrisuren(stand.inventar).map((x) => x.t) : ladenWare(stand.inventar, slot);
  const preis = wahl ? PREISE[wahl.seltenheit] : 0;
  // Stufe D: the shop sells a rarity from a hero level on (chests give everything).
  const stufe = heldenstufe(stand.xp).stufe;

  const kauf = async () => {
    if (!wahl || busy) return;
    setBusy(true);
    setMsg('');
    try {
      setStand(await aktion((t) => kaufen(t, wahl.id)));
      ton('fertig');
      setGekauft(wahl);
      setWahl(null);
    } catch (e) {
      setMsg(lqText(e));
    } finally {
      setBusy(false);
    }
  };

  /** The own hero wearing a part (for trying it on and for putting it on). */
  const mit = (t: Teil): Avatar => {
    const f = frisurAusTeil(t.id);
    return f ? { ...ohneFigur(stand.avatar), frisur: f.id } : { ...stand.avatar, [t.slot]: t.id };
  };

  const anlegen = async (t: Teil) => {
    setBusy(true);
    try {
      setStand(await aktion((tok) => avatarSetzen(tok, mit(t))));
      onZurueck();
    } catch (e) {
      setMsg(lqText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="lq-laden">
      <SeitenKopf
        titel="Laden"
        onZurueck={onZurueck}
        reiter={
          <SlotTabs
            slot={slot}
            setSlot={(s) => {
              setSlot(s);
              setWahl(null);
            }}
            label="Bereiche im Laden"
            frisur
          />
        }
      >
        <p className="lq-klein">
          Bezahlt wird mit Münzen aus deinen Runden. Manches gibt es nur in Truhen.
        </p>
      </SeitenKopf>
      {gekauft && (
        <div className="lq-hinweis-gold" role="status">
          <strong>{gekauft.name} gehört jetzt dir!</strong>
          <button type="button" className="lq-knopf lq-gold" disabled={busy} onClick={() => void anlegen(gekauft)}>
            Gleich anlegen
          </button>
        </div>
      )}
      <Meldung text={msg} />
      <div className="lq-teile">
        {ware.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`lq-teil ${wahl?.id === t.id ? 'gewaehlt' : ''}`}
            aria-pressed={wahl?.id === t.id}
            aria-label={`${t.name}, ${SELTENHEITEN[t.seltenheit].name}, ${stufe < ladenAb(t.seltenheit) ? `ab Heldenstufe ${ladenAb(t.seltenheit)}` : `${PREISE[t.seltenheit]} Münzen`}`}
            onClick={() => {
              setGekauft(null);
              setWahl(wahl?.id === t.id ? null : t);
            }}
          >
            <span className={`lq-platte lq-s-${t.seltenheit}`} aria-hidden>
              <WareBild teil={t} avatar={stand.avatar} />
            </span>
            <span className="lq-teil-name">{t.name}</span>
            <Seltenheit s={t.seltenheit} />
            {stufe < ladenAb(t.seltenheit) ? (
              <span className="lq-teil-ab">
                <SchlossIcon /> Stufe {ladenAb(t.seltenheit)}
              </span>
            ) : (
              <Muenzen n={PREISE[t.seltenheit]} />
            )}
          </button>
        ))}
      </div>
      {!ware.length && <p className="lq-leer">Hier hast du schon alles. Schau in einem anderen Bereich.</p>}
      {wahl && (
        <div className="lq-kaufleiste">
          {/* Try it on (27.11.2026): the own hero wears the part and cheers, before any coins go */}
          <div className="lq-anprobe">
            <AvatarBild key={wahl.id} avatar={{ ...mit(wahl), hintergrund: wahl.slot === 'hintergrund' ? wahl.id : '' }} className="lq-anprobe-held" lebendig animation="jubeln" />
            <div className="lq-anprobe-text">
              <strong>{wahl.name}</strong>
              <Seltenheit s={wahl.seltenheit} />
            </div>
          </div>
          {stufe < ladenAb(wahl.seltenheit) ? (
            <button type="button" className="lq-knopf" disabled>
              <SchlossIcon />
              Ab Heldenstufe {ladenAb(wahl.seltenheit)} · {titel(ladenAb(wahl.seltenheit))}
            </button>
          ) : stand.muenzen >= preis ? (
            <button type="button" className="lq-knopf lq-gold" disabled={busy} aria-busy={busy} onClick={() => void kauf()}>
              {busy ? 'Einen Moment …' : `${wahl.name} kaufen · ${preis} Münzen`}
            </button>
          ) : (
            <button type="button" className="lq-knopf" disabled>
              <SchlossIcon />
              Noch {mitZahl(preis - stand.muenzen, 'Münze', 'Münzen')} sammeln
            </button>
          )}
        </div>
      )}
    </section>
  );
}

/** A part's picture, or for a hairstyle the head with that hair. */
export function WareBild({ teil: t, avatar, className = 'lq-teil-bild' }: { teil: Teil; avatar: Avatar; className?: string }) {
  const f = frisurAusTeil(t.id);
  if (!f) return <TeilBild teil={t} avatar={avatar} className={className} />;
  return (
    <span className={`${className} lq-frisur-bild`}>
      <KopfBild avatar={{ ...avatar, frisur: f.id }} />
    </span>
  );
}

/** The avatar without the older `figur` (the hair is now `frisur`). */
function ohneFigur(a: Avatar): Avatar {
  const { figur: _alt, ...rest } = a;
  return rest;
}

// — A chest —

const ZEIT_TRUHE = 1200;

export function TruheSeite({ daten, aktion, setStand, onFertig }: { daten: Daten; aktion: Aktion; setStand: (s: Stand) => void; onFertig: (anlegen?: boolean) => void }) {
  const { stand } = daten;
  const [phase, setPhase] = useState<'zu' | 'auf' | 'da'>('zu');
  const [inhalt, setInhalt] = useState<TruheInhalt | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [uebersprungen, setUebersprungen] = useState(false);
  const [zeitUm, setZeitUm] = useState(false);
  const sicher = stand.pech >= GARANTIE - 1;

  // The result shows when the server answered and the opening played (at most ~1.2 s) or was skipped.
  useEffect(() => {
    if (phase === 'auf' && inhalt && (zeitUm || uebersprungen)) {
      setPhase('da');
      ton((inhalt.teil || inhalt.moebel) && inhalt.seltenheit >= 2 ? 'truhe' : 'richtig');
    }
  }, [phase, inhalt, zeitUm, uebersprungen]);

  const oeffnen = async () => {
    setMsg('');
    setInhalt(null);
    setZeitUm(false);
    setUebersprungen(ruhig());
    setPhase('auf');
    const timer = window.setTimeout(() => setZeitUm(true), ZEIT_TRUHE);
    try {
      const r = await aktion((t) => truheOeffnen(t, !!stand.moebel));
      setInhalt(r);
      setStand(r.stand);
    } catch (e) {
      window.clearTimeout(timer);
      setPhase('zu');
      setMsg(lqText(e));
    }
  };

  const anlegen = async () => {
    if (!inhalt) return;
    setBusy(true);
    try {
      const f = frisurAusTeil(inhalt.teil);
      const neu = teil(inhalt.teil ?? undefined);
      if (!neu && !f) return;
      setStand(await aktion((t) => avatarSetzen(t, f ? { ...ohneFigur(stand.avatar), frisur: f.id } : { ...stand.avatar, [neu!.slot]: neu!.id })));
      onFertig(true);
    } catch (e) {
      setMsg(lqText(e));
      setBusy(false);
    }
  };

  // A hairstyle from the chest shows as a part with its head picture.
  const fr = frisurAusTeil(inhalt?.teil);
  const t = inhalt?.teil ? (fr ? frisurTeil(fr) : teil(inhalt.teil)) : undefined;
  // A part made on the teacher page after this device loaded the parts: load them (and their pictures) again.
  const neuLaden = useContext(BilderNeuLaden);
  const unbekannt = !!inhalt?.teil && !t;
  useEffect(() => {
    if (unbekannt) neuLaden();
  }, [unbekannt, neuLaden]);
  const m = moebel(inhalt?.moebel);
  const nurMuenzen = !!inhalt && !inhalt.teil && !m;
  return (
    <main className="lq-app lq-nacht lq-truhe" data-phase={phase}>
      <span className="lq-truhe-kicker">{phase === 'da' ? 'Aus deiner Truhe' : stand.truhen > 1 ? `${stand.truhen} Truhen warten` : 'Deine Truhe'}</span>
      <div
        className={`lq-truhe-buehne ${phase}${inhalt ? (!nurMuenzen ? ` lq-glanz-s-${inhalt.seltenheit}` : ' lq-glanz-muenzen') : ''}`}
        onClick={() => (phase === 'auf' ? setUebersprungen(true) : phase === 'zu' && stand.truhen > 0 && void oeffnen())}
        aria-busy={phase === 'auf'}
        role={phase === 'auf' ? 'button' : undefined}
        aria-label={phase === 'auf' ? 'Überspringen' : undefined}
        tabIndex={phase === 'auf' ? 0 : undefined}
        onKeyDown={(e) => phase === 'auf' && (e.key === 'Enter' || e.key === ' ') && setUebersprungen(true)}
      >
        <svg className="lq-truhe-glanz" viewBox="-120 -120 240 240" aria-hidden focusable="false">
          <circle r="84" className="lq-glanz-ring" />
          {Array.from({ length: 12 }, (_, i) => (
            <path key={i} d="M0 0 L-10 -120 L10 -120 Z" transform={`rotate(${i * 30})`} />
          ))}
        </svg>
        {phase === 'da' && t ? (
          <WareBild teil={t} avatar={stand.avatar} className="lq-truhe-teil" />
        ) : phase === 'da' && m ? (
          <span className="lq-truhe-teil">
            <Suspense fallback={null}>
              <MoebelBild id={m.id} />
            </Suspense>
          </span>
        ) : phase === 'da' && nurMuenzen ? (
          <MuenzHaufen />
        ) : (
          <TruheGross offen={phase === 'auf'} />
        )}
        {/* The reveal (Belohnungen): a flash, the light in the rarity's colour, sparkles from „Selten“ on. */}
        {phase === 'da' && <span className="lq-truhe-blitz" aria-hidden />}
        {phase === 'da' && (t || m) && inhalt && inhalt.seltenheit >= 2 && (
          <span className="lq-truhe-funken" aria-hidden>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <i key={i} style={{ ['--w' as string]: `${i * 60 + 20}deg`, ['--v' as string]: `${i * 150}ms` }} />
            ))}
          </span>
        )}
        {phase === 'da' && (t || m) && inhalt && inhalt.seltenheit >= 2 && <Jubel stark={inhalt.seltenheit >= 3} />}
        {phase === 'da' && (
          <span className="lq-truhe-fuchs" aria-hidden>
            <Fuchs pose="jubeln" groesse={84} />
          </span>
        )}
      </div>
      <div aria-live="polite" className="lq-truhe-text">
        {phase === 'auf' && <p className="lq-klein">{zeitUm ? 'Einen Moment …' : 'Tippen zum Überspringen'}</p>}
        {phase === 'da' && (t || m) && inhalt && (
          <>
            <span className={`lq-badge lq-s-${inhalt.seltenheit}`}>
              <Seltenheit s={inhalt.seltenheit} />
            </span>
            <h1>{(t ?? m)!.name}</h1>
            <p>
              {m ? 'Für dein Haus im Dorf' : fr ? 'Frisur' : slotName(t!.slot)}
              {t && bonusText(t) ? ` · Bonus im Spiel: ${bonusText(t)}` : ''}
            </p>
            {inhalt.doppelt && <p className="lq-truhe-doppelt">Hast du schon – dafür bekommst du {inhalt.muenzen} Münzen.</p>}
          </>
        )}
        {phase === 'da' && nurMuenzen && inhalt && (
          <>
            <h1>
              <Zaehler wert={inhalt.muenzen} verzoegerung={300} klang /> Münzen
            </h1>
            <p>Diesmal nur Münzen – damit kannst du im Laden einkaufen.</p>
          </>
        )}
        {phase === 'zu' && !stand.truhen && <p>Gerade wartet keine Truhe. Truhen gibt es für je 3 Sterne, fürs Wochenziel und den Bosssieg.</p>}
      </div>
      <Meldung text={msg} />
      {/* Walkthrough 27.11.2026: after the reveal the full table pushed „Weiter“ below a phone's screen; one line names the
          chance that came true instead. */}
      {phase === 'da' && inhalt && (
        <p className="lq-chance-treffer">
          Chance auf {nurMuenzen ? 'Münzen' : SELTENHEITEN[inhalt.seltenheit]?.name}: {(nurMuenzen ? MUENZ_CHANCEN.reduce((a, b) => a + b, 0) : (CHANCEN[inhalt.seltenheit] ?? 0)).toLocaleString('de-DE')} %
        </p>
      )}
      {phase === 'zu' && (
        <section className="lq-chancen" aria-label="Chancen in dieser Truhe">
          <strong>Chancen in dieser Truhe</strong>
          <div>
            <span>
              <b>{MUENZ_CHANCEN.reduce((a, b) => a + b, 0)} %</b>
              <small>Münzen</small>
            </span>
            {CHANCEN.map((c, i) => (
              <span key={i}>
                <b>{c.toLocaleString('de-DE')} %</b>
                <small>{SELTENHEITEN[i].kurz}</small>
              </span>
            ))}
          </div>
          <span className="lq-klein">
            Doppelte Teile werden zu Münzen. {sicher ? 'Diese Truhe hat sicher etwas Seltenes!' : `Spätestens jede ${GARANTIE}. Truhe hat etwas Seltenes.`}
          </span>
        </section>
      )}
      <div className="lq-platz" />
      {phase === 'zu' &&
        (stand.truhen ? (
          <button type="button" className="lq-knopf lq-gold" onClick={() => void oeffnen()}>
            Öffnen
          </button>
        ) : null)}
      {phase === 'da' && t && inhalt && !inhalt.doppelt && (
        <button type="button" className="lq-knopf lq-gold" disabled={busy} aria-busy={busy} onClick={() => void anlegen()}>
          {busy ? 'Einen Moment …' : 'Gleich anlegen'}
        </button>
      )}
      {phase === 'da' && stand.truhen > 0 && (
        <button type="button" className="lq-knopf lq-nacht-knopf" onClick={() => void oeffnen()}>
          Nächste Truhe öffnen
        </button>
      )}
      {phase !== 'auf' && (
        <button type="button" className="lq-knopf lq-nacht-knopf" onClick={() => onFertig()}>
          {phase === 'da' ? 'Weiter' : 'Später'}
        </button>
      )}
    </main>
  );
}

// — The class —

export function KlasseSeite({
  aktion,
  aufgabe,
  dorf,
  dorfAn = false,
}: {
  aktion: Aktion;
  aufgabe?: React.ReactNode;
  dorf?: (mitschueler: Avatar[]) => React.ReactNode;
  /** The class's village is on: then „Dorf | Helden“ in two tabs, else the heroes right under the task. */
  dorfAn?: boolean;
}) {
  const [ansicht, setAnsicht] = useState<KlasseAnsicht | null>(null);
  // „Dorf | Helden“ in two tabs (decided in the Varianten-Labor 05.12.2026, „Zwei Reiter“; before, the heroes stood at
  // the end of a page over two phone screens, under the whole village).
  const [teil, setTeil] = useState<'dorf' | 'helden'>('dorf');
  const reiter = dorfAn;
  const [msg, setMsg] = useState('');
  const [laedt, setLaedt] = useState(true);

  const laden = async () => {
    setLaedt(true);
    setMsg('');
    try {
      setAnsicht(await aktion(klasseAnsicht));
    } catch (e) {
      setMsg(lqText(e));
    } finally {
      setLaedt(false);
    }
  };
  useEffect(() => {
    void laden();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section className="lq-klasse">
      <h1 className="lq-seitentitel">{ansicht?.klasse ? `Klasse ${ansicht.klasse}` : 'Deine Klasse'}</h1>
      <Meldung text={msg} nochmal={() => void laden()} />
      {laedt && !ansicht && <p className="lq-klein lq-mitte">Einen Moment …</p>}
      {ansicht && (
        <>
          <div className="lq-box lq-klasse-tage">
            <strong>{ansicht.tage}</strong>
            <span>{ansicht.tage === 1 ? 'Lerntag' : 'Lerntage'} habt ihr diese Woche zusammen geschafft.</span>
          </div>
          {aufgabe}
          {reiter && (
            <div className="lq-umschalter lq-klasse-reiter" role="tablist" aria-label="Klasse">
              <button type="button" role="tab" aria-selected={teil === 'dorf'} className={teil === 'dorf' ? 'an' : ''} onClick={() => setTeil('dorf')}>
                Dorf
              </button>
              <button type="button" role="tab" aria-selected={teil === 'helden'} className={teil === 'helden' ? 'an' : ''} onClick={() => setTeil('helden')}>
                Helden <span className="lq-zahl lq-zahl-gruen">{ansicht.kinder.length}</span>
              </button>
            </div>
          )}
          {/* The village gets the classmates' heroes (not the own one, no names): they walk on its road. It stays mounted
              behind the other tab, so it does not load again. */}
          <div className="lq-klasse-dorf" hidden={reiter && teil !== 'dorf'}>
            {dorf?.(ansicht.kinder.filter((k) => !k.ich).map((k) => k.avatar))}
          </div>
          {reiter && teil !== 'helden' ? null : ansicht.kinder.length ? (
            <ul className="lq-helden">
              {ansicht.kinder.map((k, i) => (
                <li key={`${k.name}:${i}`} className={k.ich ? 'ich' : ''}>
                  <AvatarBild avatar={k.avatar} className="lq-helden-bild" />
                  <span>{k.name}</span>
                  {k.ich && <small>Du</small>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="lq-leer">In deiner Klasse ist noch niemand.</p>
          )}
        </>
      )}
    </section>
  );
}

// — Icons —

export const MuenzIcon = () => <SymbolMuenze groesse={24} className="lq-muenz-icon" />;
export const HerzIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden>
    <path fill="currentColor" d="M12 21s-7.5-4.6-9.6-9.4C.9 8.2 3 4.5 6.7 4.5c2.2 0 3.7 1.2 5.3 3 1.6-1.8 3.1-3 5.3-3 3.7 0 5.8 3.7 4.3 7.1C19.5 16.4 12 21 12 21Z" />
  </svg>
);
export const TruheIcon = () => (
  <svg width="48" height="42" viewBox="8 12 144 124" aria-hidden className="lq-truhe-icon">
    <TruheZeichnung />
  </svg>
);
/** The coins of a chest that held only coins. */
function MuenzHaufen() {
  return (
    <svg viewBox="0 0 160 140" className="lq-truhe-teil lq-muenz-haufen" aria-hidden>
      {[
        [44, 104],
        [80, 110],
        [116, 104],
        [62, 84],
        [98, 84],
        [80, 60],
      ].map(([x, y], i) => (
        <g key={i} transform={`translate(${x - 24} ${y - 24}) scale(2)`}>
          <circle cx="12" cy="12" r="10" className="lq-muenz-voll" />
          <circle cx="12" cy="12" r="6.5" fill="none" strokeWidth="2" className="lq-muenz-ring" />
        </g>
      ))}
    </svg>
  );
}

function TruheGross({ offen }: { offen: boolean }) {
  return (
    <svg viewBox="0 0 160 140" className={`lq-truhe-gross ${offen ? 'offen' : ''}`} role="img" aria-label={offen ? 'Die Truhe geht auf' : 'Geschlossene Truhe'}>
      <TruheZeichnung offen={offen} />
    </svg>
  );
}
export const HeldIcon = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M12 3 19 5.5V11c0 4.5-3 8-7 10-4-2-7-5.5-7-10V5.5Z" />
  </svg>
);
export const KlasseIcon = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20c.6-3.5 3.3-5.5 6.5-5.5s5.9 2 6.5 5.5" />
    <circle cx="17" cy="9" r="2.5" />
    <path d="M17 14.5c2.4 0 4.2 1.5 4.6 4" />
  </svg>
);
export const SchlossIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
    <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
    <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
  </svg>
);
