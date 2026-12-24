// Stufe 2 „Held und Beute“ for the children (docs/design/lernquest/Held.dc.html): the hero with parts to wear, the shop and
// the class (opening a chest: Truhe.tsx). Coins, chests and parts come from the server only (`server.ts`); this page
// shows them and sends what the child chooses.
import { useEffect, useRef, useState } from 'react';
import { SymbolFlamme, SymbolMuenze, SymbolStufe } from '../figuren/symbole';
import { bonusMit } from '../talente';
import { heldenstufe, ladenAb, mitZahl, titel } from '../rules';
import { avatarSetzen, kaufen, klasseAnsicht, lqText, type KlasseAnsicht } from '../server';
import {
  bonusText,
  frisurAusTeil,
  frisurTeil,
  frisurVon,
  HAARFARBEN,
  haarfarbeVon,
  hatFrisur,
  HAUT,
  hat,
  ladenFrisuren,
  ladenWare,
  MUENDER,
  mundVon,
  PREISE,
  SELTENHEITEN,
  SLOTS,
  standardTeil,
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
import { FLUG } from './anzug';
import { WaechterRegal } from './Waechter';
import { TruheZeichnung } from '../figuren';
import { LADEN_HELD, LadenBild } from '../figuren/laden';
import { Zaehler } from './Zaehler';
import { useAlleFrisuren, useAlleTeile } from './bilderKontext';
import { GutscheinLeiste } from './Gutscheine';
import { brumm, flieg, LEBENDIG, spiele, zahlen } from './feder';
import { HeldBuehne } from './HeldBuehne';
import { konfettiHolen } from './konfetti';
import { ladeMeilensteine, tonAn, type Daten } from './speicher';
import { ton } from './ton';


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

/** The part leaves its tile for the hero, and a new one springs up in its place. Hats land on the head, tools in the hand. */
function zumHelden(kachel: HTMLElement, slot: Slot) {
  const bild = kachel.querySelector('.lq-platte > *');
  const r = document.querySelector('.lq-hb-held')?.getBoundingClientRect();
  if (!bild || !r?.width) return;
  const [x, y, breite] = { kopf: [0.5, 0.14, 0.46], augen: [0.5, 0.4, 0.4], kleidung: [0.5, 0.72, 0.4], werkzeug: [0.7, 0.68, 0.34], begleiter: [0.16, 0.82, 0.34], hintergrund: [0.5, 0.5, 1.2] }[slot];
  flieg(bild, { x: r.left + r.width * x, y: r.top + r.height * y, breite: r.width * breite }, FLUG);
  spiele(bild, [{ transform: 'scale(0.3)', opacity: 0 }, { transform: 'none', opacity: 1 }], LEBENDIG, { delay: FLUG - 60 });
}

export function HeldSeite({ daten, aktion, setStand, onTruhe, onLaden, onGutscheine, onPfad, onSchmiede, startFach }: HeldProps) {
  const { stand } = daten;
  const [msg, setMsg] = useState('');
  useEffect(konfettiHolen, []);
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

  /** What the hero does with it, he decides himself (HeldBuehne.tsx); here only what the finger feels. */
  const freuen = () => {
    ton('tipp');
    brumm(10, tonAn());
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
  const tippen = (t: Teil, kachel: HTMLElement) => {
    const an = stand.avatar[t.slot] ?? standardTeil(t.slot)?.id ?? '';
    if (an === t.id) {
      if (ABNEHMBAR.includes(t.slot)) anlegen({ ...stand.avatar, [t.slot]: '' });
      return;
    }
    anlegen({ ...stand.avatar, [t.slot]: t.id });
    freuen();
    zumHelden(kachel, t.slot);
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
        onClick={(e) => tippen(t, e.currentTarget)}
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
    <HeldBuehne
      avatar={stand.avatar}
      schild={
        <>
          <strong>{daten.name}</strong>
          <span className="lq-hb-stufe">
            Stufe {h.stufe} · {titel(h.stufe)}
          </span>
          {bonus && <span className="lq-hb-bonus">{bonus}</span>}
        </>
      }
    >
      {stand.pfad !== undefined && onPfad && (
        <button type="button" className="lq-karten-knopf lq-pfad-knopf" aria-label="Heldenpfad" onClick={onPfad}>
          <SymbolStufe groesse={38} />
          <span aria-hidden>Pfad</span>
          {h.stufe > Math.max(1, stand.pfad) && <span className="lq-zahl lq-zahl-gold" role="img" aria-label="Belohnungen warten">{h.stufe - Math.max(1, stand.pfad)}</span>}
        </button>
      )}
    </HeldBuehne>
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
  /** What the fox behind the counter does; it greets when one comes in. */
  const [handel, setHandel] = useState({ zug: 'hallo', nr: 0 });
  const fuchs = (zug: string) => setHandel((v) => ({ zug, nr: v.nr + 1 }));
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
      const b = document.querySelector('.lq-hb')?.getBoundingClientRect();
      if (b) zahlen(document.querySelector('.lq-kopf .lq-muenzen svg'), { x: b.left + b.width * 0.66, y: b.top + b.height * 0.68, breite: 18 });
      setGekauft(wahl);
      setWahl(null);
      fuchs('jubeln');
    } catch (e) {
      setMsg(lqText(e));
      fuchs('kopfschuetteln');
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

  // Whatever is tapped the hero tries on, large, before any coins go (27.11.2026; since 24.12.2026 in front of the counter).
  const probe = wahl ?? gekauft;
  const probeSlot = probe && frisurAusTeil(probe.id) ? 'frisur' : probe?.slot;
  return (
    <section className="lq-laden lq-held-raster lq-umkleide">
      <div className="lq-held-links">
        <HeldBuehne
          avatar={probe ? mit(probe) : stand.avatar}
          was={probeSlot}
          mitte={probeSlot === 'hintergrund' ? undefined : LADEN_HELD}
          kulisse={probeSlot === 'hintergrund' ? undefined : <LadenBild zug={handel.zug} nr={handel.nr} />}
          schild={
            <>
              <strong>{probe?.name ?? 'Laden'}</strong>
              {probe ? <Seltenheit s={probe.seltenheit} /> : <span className="lq-hb-stufe">Tippe an, was du probieren willst</span>}
              {probe && bonusText(probe) && <span className="lq-hb-bonus">{bonusText(probe)}</span>}
            </>
          }
        >
          <ZurueckKnopf wohin="Zum Helden" onClick={onZurueck} />
        </HeldBuehne>
        <Meldung text={msg} />
      </div>
      <div className="lq-held-rechts">
        <h1 className="lq-unsichtbar">Laden</h1>
        <SlotTabs
          slot={slot}
          setSlot={(s) => {
            setSlot(s);
            setWahl(null);
          }}
          label="Bereiche im Laden"
          frisur
        />
        <div className="lq-teile">
          {ware.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`lq-teil ${wahl?.id === t.id ? 'gewaehlt' : ''}`}
              aria-pressed={wahl?.id === t.id}
              aria-label={`${t.name}, ${SELTENHEITEN[t.seltenheit].name}, ${stufe < ladenAb(t.seltenheit) ? `ab Heldenstufe ${ladenAb(t.seltenheit)}` : `${PREISE[t.seltenheit]} Münzen`}`}
              onClick={(e) => {
                setGekauft(null);
                const weg = wahl?.id === t.id;
                setWahl(weg ? null : t);
                ton('tipp');
                if (weg) return;
                fuchs('nicken');
                if (!frisurAusTeil(t.id)) zumHelden(e.currentTarget, t.slot);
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
        <p className="lq-klein">Bezahlt wird mit Münzen aus deinen Runden. Manches gibt es nur in Truhen.</p>
        {gekauft && !wahl && (
          <div className="lq-kaufleiste" role="status">
            <strong className="lq-gekauft">{gekauft.name} gehört jetzt dir!</strong>
            <button type="button" className="lq-knopf lq-gold" disabled={busy} onClick={() => void anlegen(gekauft)}>
              Gleich anlegen
            </button>
          </div>
        )}
        {wahl && (
          <div className="lq-kaufleiste">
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
      </div>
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

// — The class —

export function KlasseSeite({
  aktion,
  aufgabe,
  dorf,
  dorfAn = false,
  zuletzt = null,
  onAnsicht,
}: {
  aktion: Aktion;
  aufgabe?: React.ReactNode;
  /** The village with the page around it (Dorf.tsx): `mitte` belongs under the map, `kurz` hides what follows. */
  dorf: (d: { mitschueler: Avatar[]; titel: string; tage: number; mitte: React.ReactNode; kurz: boolean }) => React.ReactNode;
  /** The class's village is on: then „Dorf | Helden“ in two tabs, else the heroes right under the task. */
  dorfAn?: boolean;
  /** What the server said last time: there at once, while the new answer is on its way. */
  zuletzt?: KlasseAnsicht | null;
  onAnsicht?: (a: KlasseAnsicht) => void;
}) {
  const [ansicht, setAnsicht] = useState<KlasseAnsicht | null>(zuletzt);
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
      const a = await aktion(klasseAnsicht);
      setAnsicht(a);
      onAnsicht?.(a);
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
      {!ansicht && <h1 className="lq-seitentitel">Deine Klasse</h1>}
      <Meldung text={msg} nochmal={() => void laden()} />
      {laedt && !ansicht && <p className="lq-klein lq-mitte">Einen Moment …</p>}
      {/* The village gets the classmates' heroes (not the own one, no names): they walk on its road. */}
      {ansicht &&
        dorf({
          mitschueler: ansicht.kinder.filter((k) => !k.ich).map((k) => k.avatar),
          titel: ansicht.klasse ? `Klasse ${ansicht.klasse}` : 'Deine Klasse',
          tage: ansicht.tage,
          kurz: reiter && teil !== 'dorf',
          mitte: (
            <>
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
              {(!reiter || teil === 'dorf') && aufgabe}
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
          ),
        })}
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
  <svg width="48" height="40" viewBox="8 22 224 186" aria-hidden className="lq-truhe-icon">
    <TruheZeichnung />
  </svg>
);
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
