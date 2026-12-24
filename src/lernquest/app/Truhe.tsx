// Opening a chest (24.12.2026; before a small box in the middle of an empty page, in Held.tsx): the hero runs into the
// treasure chamber, something knocks from inside, the lid flies up, light climbs to the rarity that is really in it (never
// higher), and each thing comes out in its own way (auftritte.ts). What is inside comes from the server alone; the chances
// stand on the page before opening. A tap skips; with „Bewegung reduzieren“ the result shows at once.
import { memo, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ruhig, useZeit } from '../figuren/Figur';
import { P } from '../figuren/stil';
import { KammerBoden, KammerSaeulen, KammerVorn, KammerWand } from '../figuren/schatzkammer';
import { KLOPF_ZEIT, KLOPFER, LICHT, LICHT_NEUTRAL, TruheZeichnung, truhenLage, truhenTransform, type TruhenPhase } from '../figuren/truhe';
import { moebel } from '../moebel';
import { avatarSetzen, lqText, truheOeffnen, type TruheInhalt } from '../server';
import { bonusText, CHANCEN, frisurAusTeil, frisurTeil, GARANTIE, MUENZ_CHANCEN, SELTENHEITEN, SLOTS, teil, type Avatar } from '../teile';
import type { Stand } from '../types';
import { angriffVon, angriffZug } from './angriff';
import { aufBoden, auftrittVon, eigenBilder, PLATZ, stoffartVon, wegBilder, type Stoffart, type Treffer } from './auftritte';
import { BilderNeuLaden } from './bilderKontext';
import { Buehne, Ebene, Stelle, type BuehneGriff } from './Buehne';
import { brumm } from './feder';
import { Fuchs } from './Fuchs';
import { Meldung, Seltenheit, type Aktion } from './Held';
import { HeldFigur, nurAlsBild } from './heldVektor';
import { HELD_RUHE, useRuheBewegung } from './lebendig';
import { moebelVorholen, Schaustueck } from './Schaustueck';
import { tonAn, type Daten } from './speicher';
import { ton, type TonArt } from './ton';
import { Zaehler } from './Zaehler';
import './truhe.css';

/** What a thing sounds like when it lands. */
const TON_VON: Partial<Record<Stoffart, TonArt>> = { stoff: 'stoff', haar: 'stoff', teppich: 'stoff', bild: 'stoff', tier: 'tier', magie: 'funkeln', moebel: 'moebel', wand: 'moebel', bau: 'bauen', muenzen: 'muenze' };
/** `zu`: chances and „Öffnen“ · `fallen`: the next chest drops in · `klopfen` · `halten`: waits for the server · `raus`: the
 *  thing comes out · `da`: name and buttons · `an`: the hero puts it on. */
type Phase = 'zu' | 'fallen' | 'klopfen' | 'halten' | 'raus' | 'da' | 'an';

/** The next chest falls so long (ms), then knocks from the second knock on: nobody waits ten times for the same thing. */
const FALLEN = 420;
const ZWEITE_AB = 0.46;
/** One step of the light up to the rarity, in ms. */
const LICHT_STUFE = 140;
/** Index of the coin light in `LICHT`. */
const MUENZLICHT = 5;
const TRUHE_ORT = 'translate(103 219) scale(0.86)';
/** Where the knocks are written: x, y in units and the slant. */
const KLOPF_ORT = [[118, 212, -12], [290, 196, 10], [190, 172, -4]] as const;
const HELD_ORT = { x: 70, y: 359, b: 156 } as const;
/** A companion at the hero's side needs a little more room to the left. */
const heldX = (avatar: Avatar) => HELD_ORT.x + (avatar.begleiter ? 15 : 0);

const Zeichnung = memo(TruheZeichnung);

/** The chest in two layers; what comes out of it (`children`) moves between them. */
function TruheBild({ phase, ab, licht, children }: { phase: TruhenPhase; ab: number; licht: readonly [string, string, string]; children: ReactNode }) {
  const still = ruhig();
  const zeit = useZeit(!still, 1, phase, undefined, phase === 'warten' ? 0 : phase === 'auf' ? 1.6 : Infinity);
  const l = still ? truhenLage(phase === 'auf' ? 'auf' : 'warten', phase === 'auf' ? 9 : 0) : truhenLage(phase, zeit + (phase === 'klopfen' ? ab : 0));
  const wo = truhenTransform(l);
  const teil = (nur: 'hinten' | 'vorn') => (
    <Ebene tiefe={3} className={`lqt-truhe lqt-${nur}`}>
      <g transform={TRUHE_ORT}>
        <g transform={wo}>
          <Zeichnung nur={nur} auf={l.auf} glut={l.glut} schloss={l.schloss} licht={licht} />
        </g>
      </g>
    </Ebene>
  );
  return (
    <>
      {teil('hinten')}
      {children}
      {teil('vorn')}
    </>
  );
}

/** Light out of the open chest: turning rays, three hard cones and, round a thing that floats, three discs, which open
 *  `ab` ms after the thing has started (null: it has not). */
function Lichtschein({ stufe, boden, ab }: { stufe: number; boden: boolean; ab: number | null }) {
  const [dunkel, mittel, hell] = LICHT[stufe];
  // Rays that end in a point, long and short in turn: a star of light, complete on every screen.
  const rad = (gegen: boolean) => (
    <svg className={gegen ? 'lqt-strahlen lqt-gegen' : 'lqt-strahlen'} viewBox="-100 -100 200 200" focusable="false">
      {Array.from({ length: gegen ? 9 : 16 }, (_, i) => (
        <path key={i} d={gegen ? 'M0 0 L-2.6 -60 L0 -100 L2.6 -60 Z' : i % 2 ? 'M0 0 L-4 -46 L0 -72 L4 -46 Z' : 'M0 0 L-5 -66 L0 -98 L5 -66 Z'} transform={`rotate(${gegen ? i * 40 + 14 : i * 22.5 + 11})`} fill={gegen ? hell : i % 2 ? dunkel : mittel} />
      ))}
    </svg>
  );
  return (
    <>
      {(boden || ab !== null) && (
        <div className="lqt-himmel" style={{ ['--ab' as string]: `${ab ?? 0}ms` }} aria-hidden>
          <div className="lqt-stern" style={{ bottom: `calc(var(--e) * ${boden ? 48 : 164})` }}>
            {rad(false)}
            {(stufe === 3 || stufe === 4) && rad(true)}
          </div>
        </div>
      )}
      <Ebene tiefe={2} className={!boden && ab !== null ? 'lqt-licht lqt-leise' : 'lqt-licht'}>
        <g key={stufe} className="lqt-puls">
          <path d="M140 312 L40 -520 H372 L272 312 Z" fill={dunkel} opacity={0.3} />
          <path d="M152 312 L96 -520 H316 L260 312 Z" fill={mittel} opacity={0.26} />
          <path d="M168 312 L146 -520 H266 L244 312 Z" fill={hell} opacity={0.2} />
        </g>
      </Ebene>
      {!boden && ab !== null && (
        <Ebene tiefe={2} className="lqt-licht">
          <g className="lqt-scheiben" style={{ ['--ab' as string]: `${ab}ms` }}>
            <circle cx={206} cy={146} r={128} fill={dunkel} opacity={0.34} />
            <circle cx={206} cy={146} r={102} fill={mittel} opacity={0.4} />
            <circle cx={206} cy={146} r={78} fill={hell} opacity={0.5} />
          </g>
        </Ebene>
      )}
    </>
  );
}

/** Who opens the chest: the own hero, or the fox for a hero that exists only as pictures. Runs in, waits, gets a fright,
 *  is glad, turns round in the new thing. */
function Zuschauer({ avatar, phase, froh, hoch, zug, buehne }: { avatar: Avatar; phase: Phase; froh: boolean; hoch: boolean; zug?: string; buehne: { current: BuehneGriff | null } }) {
  const wo = useRef<HTMLDivElement>(null);
  const [lauf, setLauf] = useState<string | undefined>(() => (ruhig() ? undefined : 'rennen'));
  useLayoutEffect(() => {
    const el = wo.current;
    if (!lauf || !el?.animate) return;
    const e = buehne.current?.e() ?? 1;
    const weg = el.animate([{ transform: `translateX(${-250 * e}px)` }, { transform: 'none' }], { duration: 640, fill: 'backwards' });
    const uhren = [130, 340, 520].map((ms, i) => window.setTimeout(() => buehne.current?.wirf({ art: 'staub', n: 4, x: -110 + i * 62, y: 428, winkel: -130, faecher: 40, tempo: 80, r: 6, farben: [P.kammerHell, P.kammer] }), ms));
    weg.onfinish = () => setLauf('ankommen');
    const aus = window.setTimeout(() => setLauf(undefined), 1500);
    return () => {
      weg.cancel();
      [...uhren, aus].forEach((u) => window.clearTimeout(u));
    };
    // Only once, on arriving.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const ruht = useRuheBewegung(HELD_RUHE, phase === 'zu' && !lauf, 3, 7);
  const [pose, bewegung] =
    phase === 'zu'
      ? ['stehen', lauf ?? ruht]
      : phase === 'da'
        ? froh
          ? ['jubeln', 'jubeln']
          : ['stehen', 'huepfen']
        : phase === 'an'
          ? ['stehen', zug ?? 'recken']
          : ['staunen', 'staunen'];
  const blick: [number, number] | undefined = phase === 'an' && zug ? undefined : [0.9, phase === 'raus' || phase === 'da' ? (hoch ? -0.7 : 0.3) : 0.2];
  return (
    <Stelle ref={wo} {...HELD_ORT} x={heldX(avatar)} className="lqt-held" aria-hidden>
      {nurAlsBild(avatar) ? <Fuchs pose={phase === 'da' || phase === 'an' ? 'jubeln' : 'stehen'} groesse={240} hut={null} /> : <HeldFigur avatar={avatar} pose={pose} animation={bewegung} blick={blick} />}
    </Stelle>
  );
}

/** The thing itself on its way from the chest to its place. */
function Auftreten({ art, neu, inhalt, avatar, buehne, onTreffer, griff }: { art: Stoffart; neu: boolean; inhalt: TruheInhalt; avatar: Avatar; buehne: { current: BuehneGriff | null }; onTreffer: (t: Treffer) => void; griff: { current: HTMLDivElement | null } }) {
  const eigen = useRef<HTMLDivElement>(null);
  const boden = aufBoden(art);
  const a = auftrittVon(art);
  const melden = useRef(onTreffer);
  melden.current = onTreffer;
  useLayoutEffect(() => {
    const [w, i] = [griff.current, eigen.current];
    if (!neu || !w?.animate || !i || ruhig()) return;
    const e = buehne.current?.e() ?? 1;
    const spiel = [w.animate(wegBilder(a, e), { duration: a.dauer, fill: 'backwards' }), i.animate(eigenBilder(a), { duration: a.dauer, fill: 'backwards' })];
    const uhren = a.treffer.map((t) => window.setTimeout(() => melden.current(t), t.t * a.dauer));
    return () => {
      spiel.forEach((s) => s.cancel());
      uhren.forEach((u) => window.clearTimeout(u));
    };
  }, [a, neu, buehne, griff]);
  const f = frisurAusTeil(inhalt.teil);
  const t = f ? frisurTeil(f) : teil(inhalt.teil ?? undefined);
  const platz = boden ? PLATZ.boden : PLATZ.licht;
  const gross = art === 'tier' ? 140 : art === 'teppich' ? 176 : art === 'moebel' ? 160 : art === 'bild' ? 176 : 152;
  return (
    <Stelle ref={griff} {...platz} b={gross} fuss={boden} className={`lqt-weg${boden ? ' lqt-boden' : ''}`} aria-hidden>
      <div ref={eigen} className="lqt-eigen" style={{ transformOrigin: a.um }}>
        <div className={boden ? 'lqt-bild' : 'lqt-bild lqt-schwebt'}>
          <Schaustueck teil={t} moebel={inhalt.moebel && moebel(inhalt.moebel) ? inhalt.moebel : null} avatar={avatar} neu={neu} fremd={!t && !!(inhalt.teil || inhalt.moebel)} />
        </div>
      </div>
    </Stelle>
  );
}

/** What the page says to the new thing on the hero. */
const ANGELEGT: Record<string, string> = {
  werkzeug: 'Liegt gut in der Hand!',
  begleiter: 'Ihr seid ein Team!',
  hintergrund: 'Dein neuer Ort!',
};

export function TruheSeite({ daten, aktion, setStand, onFertig }: { daten: Daten; aktion: Aktion; setStand: (s: Stand) => void; onFertig: (anlegen?: boolean) => void }) {
  const { stand } = daten;
  const [phase, setPhase] = useState<Phase>('zu');
  const [inhalt, setInhalt] = useState<TruheInhalt | null>(null);
  /** The step the light has climbed to (null: no light yet). */
  const [stufe, setStufe] = useState<number | null>(null);
  /** The thing is on the stage, and whether it comes in or simply stands there (skipped). */
  const [ding, setDing] = useState<'nein' | 'kommt' | 'steht'>('nein');
  /** Counts the chests of this visit. */
  const [nr, setNr] = useState(0);
  const [msg, setMsg] = useState('');
  const [avatar, setAvatar] = useState<Avatar>(stand.avatar);
  const [spruch, setSpruch] = useState('');
  /** The hero's move once the new thing is there. */
  const [zug, setZug] = useState<string | undefined>();
  /** The knock one can read beside the chest, 0 … 2. */
  const [klopf, setKlopf] = useState<number | null>(null);
  const buehne = useRef<BuehneGriff>(null);
  const seite = useRef<HTMLElement>(null);
  const tafel = useRef<HTMLDivElement>(null);
  const dingEl = useRef<HTMLDivElement>(null);
  const uhren = useRef<number[]>([]);
  const eilig = useRef(false);
  const weiter = useRef<(() => void) | null>(null);
  const sicher = stand.pech >= GARANTIE - 1;

  const nach = (ms: number, f: () => void) => uhren.current.push(window.setTimeout(f, ms));
  const stopp = () => {
    uhren.current.forEach((u) => window.clearTimeout(u));
    uhren.current = [];
  };
  useEffect(() => {
    moebelVorholen();
    return stopp;
  }, []);
  // The stage stands on the text below it, however high that is.
  useLayoutEffect(() => {
    const [s, d] = [seite.current, tafel.current];
    if (!s || !d || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => s.style.setProperty('--tafel', `${d.offsetHeight}px`));
    ro.observe(d);
    return () => ro.disconnect();
  }, []);

  // A hairstyle from the chest shows as a part with its head picture.
  const f = frisurAusTeil(inhalt?.teil);
  const t = f ? frisurTeil(f) : teil(inhalt?.teil ?? undefined);
  const m = moebel(inhalt?.moebel);
  const nurMuenzen = !!inhalt && !inhalt.teil && !inhalt.moebel;
  const art = inhalt ? stoffartVon(inhalt) : 'stoff';
  // A part made on the teacher page after this device loaded the parts: load them (and their pictures) again.
  const neuLaden = useContext(BilderNeuLaden);
  const unbekannt = !!inhalt?.teil && !t;
  useEffect(() => {
    if (unbekannt) neuLaden();
  }, [unbekannt, neuLaden]);

  /** While it opens the scene has the whole screen (the hint at the bottom stays free). */
  const voll = () => buehne.current?.voll(72) ?? 1;

  const zeigen = (r: TruheInhalt, kommt: boolean) => {
    const muenzen = !r.teil && !r.moebel;
    setStufe(muenzen ? MUENZLICHT : r.seltenheit);
    setDing(kommt ? 'kommt' : 'steht');
    if (!kommt) {
      ton(muenzen || r.seltenheit < 2 ? 'stern' : 'truhe');
      buehne.current?.kamera(1);
      setPhase('da');
    }
  };

  /** The lid flies up, the light climbs, the thing comes out. */
  const enthuellen = (r: TruheInhalt) => {
    stopp();
    if (ruhig() || eilig.current) return zeigen(r, false);
    const muenzen = !r.teil && !r.moebel;
    const s = muenzen ? 0 : r.seltenheit;
    const b = buehne.current;
    setPhase('raus');
    setStufe(muenzen ? MUENZLICHT : 0);
    b?.kamera(1, { grund: voll(), ms: 420, kurve: 'cubic-bezier(0.2, 1.4, 0.4, 1)' });
    b?.stoss(6);
    brumm([12, 30, 24], tonAn());
    ton('deckel');
    const funken = (stufe: number, n: number) => b?.wirf({ art: 'funke', n, x: 206, y: 300, winkel: -90, faecher: 46, tempo: 420, r: 7, farben: [LICHT[stufe][1], LICHT[stufe][2]], breite: 50 });
    funken(muenzen ? MUENZLICHT : 0, 10);
    for (let i = 1; i <= s; i++)
      nach(110 + i * LICHT_STUFE, () => {
        setStufe(i);
        ton('licht', i);
        funken(i, 8 + i * 4);
      });
    // A spring of coins, in three gushes; the heap in front of the chest grows out of it (auftritte.ts).
    if (muenzen) for (const [i, n] of [16, 12, 9].entries()) nach(i * 190, () => b?.wirf({ art: 'muenze', n, x: 206, y: 300, winkel: -90, faecher: 26 + i * 5, tempo: 880 - i * 110, r: 8, farben: [P.gold], grund: 446, breite: 40, ueber: 0.18 }));
    const los = 170 + s * LICHT_STUFE;
    const a = auftrittVon(stoffartVon(r));
    nach(los, () => zeigen(r, true));
    nach(los + a.dauer * a.name, () => {
      setPhase('da');
      b?.kamera(1, { ms: 520 });
      ton(!muenzen && r.seltenheit >= 2 ? 'truhe' : 'fertig');
      if (s >= 3) nach(120, () => b?.wirf({ art: 'funke', n: 26, x: 206, y: 150, faecher: 180, tempo: 460, r: 8, farben: [LICHT[s][1], LICHT[s][2], P.weiss] }));
      if (s >= 4) for (const ms of [420, 900, 1500]) nach(ms, () => b?.wirf({ art: 'blatt', n: 16, x: 180, y: -40, winkel: 90, faecher: 60, tempo: 120, r: 5, farben: [P.gold, P.goldHell], breite: 200, leben: 3.4 }));
    });
  };

  // The answer of the server decides when the chest bursts: after the knocking, or as soon as it is there.
  useEffect(() => {
    if (phase === 'halten' && inhalt) enthuellen(inhalt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, inhalt]);

  const oeffnen = async () => {
    if (!['zu', 'da'].includes(phase)) return;
    stopp();
    const naechste = phase === 'da';
    setMsg('');
    setInhalt(null);
    setStufe(null);
    setDing('nein');
    eilig.current = false;
    setNr((n) => n + 1);
    setKlopf(null);
    const klopfen = (ab: number) => {
      setPhase('klopfen');
      const b = buehne.current;
      b?.kamera(1.13, { ort: [130, 330], grund: voll(), ms: (KLOPF_ZEIT - ab) * 1000 + 200, kurve: 'cubic-bezier(0.4, 0, 0.8, 0.6)' });
      KLOPFER.forEach((k, i) => {
        if (k < ab) return;
        nach((k - ab) * 1000, () => setKlopf(i));
        nach((k - ab) * 1000 + 190, () => {
          ton('klopfen', i);
          brumm(10 + i * 6, tonAn());
          b?.stoss(2 + i * 1.5);
          for (const seite of [-1, 1]) b?.wirf({ art: 'staub', n: 3 + i, x: 206 + seite * 84, y: 388, winkel: seite > 0 ? -28 : -152, faecher: 24, tempo: 130, r: 6, farben: [P.kammerHell, P.grau] });
        });
      });
      nach((KLOPF_ZEIT - ab) * 1000, () => setPhase('halten'));
    };
    if (ruhig()) setPhase('halten');
    else if (naechste) {
      setPhase('fallen');
      nach(FALLEN, () => {
        ton('klopfen');
        buehne.current?.stoss(7);
        buehne.current?.wirf({ art: 'staub', n: 14, x: 206, y: 388, faecher: 88, tempo: 190, r: 8, farben: [P.kammerHell, P.grau], breite: 90 });
        klopfen(ZWEITE_AB);
      });
    } else klopfen(0);
    // Who opens by keyboard can skip by keyboard.
    seite.current?.querySelector<HTMLElement>('.lqb-buehne')?.focus({ preventScroll: true });
    try {
      const r = await aktion((tok) => truheOeffnen(tok, !!stand.moebel, !!stand.anbauten));
      setInhalt(r);
      setStand(r.stand);
    } catch (e) {
      stopp();
      buehne.current?.kamera(1);
      setPhase('zu');
      setMsg(lqText(e));
    }
  };

  const ueberspringen = () => {
    if (phase === 'an') return weiter.current?.();
    if (phase === 'raus' && inhalt) {
      stopp();
      dingEl.current?.getAnimations?.({ subtree: true }).forEach((x) => x.effect?.getComputedTiming().iterations !== Infinity && x.finish());
      buehne.current?.kamera(1, { ms: 300 });
      setStufe(nurMuenzen ? MUENZLICHT : inhalt.seltenheit);
      if (ding === 'nein') setDing('steht');
      setPhase('da');
      return;
    }
    eilig.current = true;
    if (phase === 'klopfen' || phase === 'fallen') {
      stopp();
      setPhase('halten');
    }
  };

  // After the show the keyboard goes on with the first button.
  useEffect(() => {
    if (phase === 'da' && document.activeElement?.classList.contains('lqb-buehne')) tafel.current?.querySelector('button')?.focus({ preventScroll: true });
  }, [phase]);

  // A thing one has already turns into coins that jump out of it.
  const doppelt = phase === 'da' && !!inhalt?.doppelt;
  useEffect(() => {
    if (!doppelt || ruhig()) return;
    const u = window.setTimeout(() => {
      const boden = aufBoden(art);
      buehne.current?.wirf({ art: 'muenze', n: 14, x: 206, y: boden ? 370 : 150, winkel: -90, faecher: 50, tempo: 460, r: 7, farben: [P.gold], grund: 446, ueber: 0.2 });
      ton('muenze');
    }, 700);
    return () => window.clearTimeout(u);
  }, [doppelt, art]);

  const treffer = ({ art: was, kraft = 1 }: Treffer) => {
    const b = buehne.current;
    const boden = aufBoden(art);
    const wo = boden ? PLATZ.boden : PLATZ.licht;
    const l = LICHT[nurMuenzen ? MUENZLICHT : (inhalt?.seltenheit ?? 0)];
    if (was === 'staub' || was === 'plumps')
      b?.wirf({ art: 'staub', n: Math.round((was === 'plumps' ? 16 : 9) * kraft), x: wo.x, y: boden ? wo.y : wo.y + 50, faecher: 88, tempo: 170 * kraft, r: 7, farben: [P.kammerHell, P.grauHell], breite: 34 });
    if (was === 'plumps') b?.stoss(6 * kraft);
    if (was === 'klang' && art === 'metall') b?.stoss(4 * kraft);
    if (was === 'funken') b?.wirf({ art: 'funke', n: Math.round(14 * kraft), x: wo.x, y: wo.y, faecher: 180, tempo: 330, r: 7, farben: [l[1], l[2], P.weiss] });
    ton(was === 'funken' ? 'funkeln' : was === 'klang' ? 'metall' : TON_VON[art] ?? 'dumpf');
    if (was !== 'funken') brumm(Math.round(8 * kraft), tonAn());
  };

  const anlegen = async () => {
    if (!inhalt || !t) return;
    const alt = stand.avatar;
    const { figur: _alt, ...rest } = alt;
    const neu: Avatar = f ? { ...rest, frisur: f.id } : { ...alt, [t.slot]: t.id };
    setMsg('');
    setPhase('an');
    const gesendet = aktion((tok) => avatarSetzen(tok, neu));
    const still = ruhig();
    const slot = f ? 'frisur' : t.slot;
    const b = buehne.current;
    // The thing flies over to the hero, the picture follows it up close. A poster grows into the wall behind the hero.
    const e = b?.e() ?? 1;
    const von = aufBoden(art) ? PLATZ.boden : PLATZ.licht;
    const x = heldX(neu);
    const zu = { begleiter: { x: x - 50, y: 428, s: 0.62, o: 1 }, werkzeug: { x: x + 34, y: 396, s: 0.3, o: 0 }, hintergrund: { x, y: 328, s: 1.75, o: 1 }, kleidung: { x, y: 384, s: 0.34, o: 0 } }[slot as string] ?? { x, y: 336, s: 0.34, o: 0 };
    if (!still) {
      const ort = (k: number, hoch: number) => `translate(${(zu.x - von.x) * k * e}px, ${((zu.y - von.y) * k - hoch) * e}px)`;
      dingEl.current?.animate?.(
        [
          { transform: 'none', opacity: 1, zIndex: 2, easing: 'cubic-bezier(0.3, 0, 0.6, 1)' },
          { transform: `${ort(0.45, 40)} scale(${slot === 'hintergrund' ? 1.1 : 0.8})`, opacity: 1, zIndex: 2, easing: 'cubic-bezier(0.4, 0, 0.8, 0.7)' },
          { transform: `${ort(1, 0)} scale(${zu.s})`, opacity: zu.o, zIndex: 2 },
        ],
        { duration: slot === 'hintergrund' ? 560 : 420, fill: 'forwards' },
      );
    }
    b?.kamera(1.5, { ort: [x, 372], ziel: [180, 300], grund: voll(), ms: 760, kurve: 'cubic-bezier(0.4, 0, 0.15, 1)' });
    const freude = () => {
      b?.wirf({ art: 'funke', n: 26, x, y: 350, faecher: 180, tempo: 360, r: 6, farben: [P.gold, P.goldHell, P.weiss] });
      for (const s of [-1, 1]) b?.wirf({ art: 'blatt', n: 20, x: x + s * 96, y: 452, winkel: -90 - s * 16, faecher: 20, tempo: 720, r: 4, farben: [P.gold, P.rot, P.himmel, P.gruen], schwer: 420, leben: 2.4 });
      setSpruch(ANGELEGT[slot] ?? 'Steht dir!');
      ton('stern');
    };
    const wechsel = () => {
      setAvatar(neu);
      if (slot !== 'hintergrund') setDing('nein');
    };
    const fertig = new Promise<void>((ok) => {
      if (still) {
        wechsel();
        setSpruch(ANGELEGT[slot] ?? 'Steht dir!');
        nach(700, ok);
      } else if (slot === 'werkzeug') {
        // Into the hand, then shows what it can do.
        nach(400, wechsel);
        nach(430, () => setZug(angriffZug(angriffVon(t.id))));
        nach(800, freude);
      } else if (slot === 'begleiter' || slot === 'hintergrund') {
        nach(420, wechsel);
        nach(440, () => setZug('jubeln'));
        nach(560, freude);
      } else {
        // Turns round once; when only the edge of the hero is to be seen, the new thing goes on.
        nach(330, () => setZug('wirbel'));
        nach(330 + 400, wechsel);
        nach(330 + 700, freude);
      }
      if (!still) nach(2700, ok);
      // A tap goes on at once.
      weiter.current = () => {
        stopp();
        wechsel();
        ok();
      };
    });
    try {
      const s = await gesendet;
      await fertig;
      setStand(s);
      onFertig(true);
    } catch (err) {
      stopp();
      setAvatar(alt);
      setSpruch('');
      setZug(undefined);
      setDing('steht');
      dingEl.current?.getAnimations?.().forEach((a) => a.cancel());
      b?.kamera(1);
      setPhase('da');
      setMsg(lqText(err));
    }
  };

  const laeuft = phase === 'fallen' || phase === 'klopfen' || phase === 'halten' || phase === 'raus';
  const offen = phase === 'raus' || phase === 'da' || phase === 'an';
  const truhenPhase: TruhenPhase = offen ? 'auf' : phase === 'klopfen' || phase === 'halten' ? phase : 'warten';
  const licht = stufe === null ? LICHT_NEUTRAL : LICHT[stufe];
  const kannAn = phase === 'da' && !!t && !!inhalt && !inhalt.doppelt;
  return (
    <main ref={seite} className="lq-app lq-nacht lqt-seite" data-phase={laeuft ? 'auf' : phase} data-an={phase === 'an' ? t?.slot : undefined} data-licht={stufe ?? undefined}>
      <Buehne
        ref={buehne}
        className={laeuft ? 'lqt-tippbar' : undefined}
        onClick={() => (laeuft || phase === 'an' ? ueberspringen() : phase === 'zu' && stand.truhen > 0 && void oeffnen())}
        aria-busy={laeuft}
        role={laeuft ? 'button' : undefined}
        aria-label={laeuft ? 'Überspringen' : undefined}
        tabIndex={laeuft ? 0 : -1}
        onKeyDown={(e) => {
          if (!laeuft || (e.key !== 'Enter' && e.key !== ' ')) return;
          e.preventDefault();
          ueberspringen();
        }}
      >
        <Ebene tiefe={8}>
          <KammerWand />
        </Ebene>
        <Ebene tiefe={5}>
          <KammerSaeulen />
        </Ebene>
        <Ebene tiefe={3}>
          <KammerBoden />
        </Ebene>
        <div className="lqt-dunkel" />
        {offen && stufe !== null && <Lichtschein stufe={stufe} boden={aufBoden(art) || nurMuenzen} ab={ding === 'nein' ? null : ding === 'kommt' ? auftrittVon(art).dauer * 0.34 : 0} />}
        <div key={`truhe-${nr}`} className={phase === 'fallen' ? 'lqt-faellt' : 'lqt-steht'}>
          <TruheBild phase={truhenPhase} ab={nr > 1 ? ZWEITE_AB : 0} licht={licht}>
            {inhalt && ding !== 'nein' && <Auftreten art={art} neu={ding === 'kommt'} inhalt={inhalt} avatar={stand.avatar} buehne={buehne} onTreffer={treffer} griff={dingEl} />}
          </TruheBild>
        </div>
        {phase === 'klopfen' && klopf !== null && (
          <span key={`klopf-${klopf}`} className="lqt-klopf" aria-hidden style={{ left: `calc(50% + var(--e) * ${KLOPF_ORT[klopf][0] - 180})`, bottom: `calc(var(--e) * ${460 - KLOPF_ORT[klopf][1]})`, ['--dreh' as string]: `${KLOPF_ORT[klopf][2]}deg` }}>
            {klopf === 2 ? 'Klopf!!' : 'Klopf!'}
          </span>
        )}
        {phase === 'raus' && <div className="lqt-blitz" />}
        <Zuschauer avatar={avatar} phase={phase} froh={!!inhalt && (nurMuenzen || inhalt.seltenheit >= 1)} hoch={!aufBoden(art)} zug={zug} buehne={buehne} />
        <Ebene tiefe={-9} className="lqt-davor">
          <KammerVorn />
        </Ebene>
      </Buehne>
      <div ref={tafel} className="lqt-tafel">
        <div aria-live="polite" className="lqt-text">
          {phase === 'zu' && <h1>{stand.truhen > 1 ? `${stand.truhen} Truhen warten` : stand.truhen ? 'Deine Truhe' : 'Keine Truhe bereit'}</h1>}
          {phase === 'zu' && !stand.truhen && <p>Truhen gibt es für je 3 Sterne, fürs Wochenziel und den Bosssieg.</p>}
          {laeuft && <p className="lqt-tipp">{phase === 'halten' ? 'Einen Moment …' : 'Tippen zum Überspringen'}</p>}
          {phase === 'da' && inhalt && !nurMuenzen && (
            <>
              <span className={`lq-badge lqt-stempel lq-s-${inhalt.seltenheit}`}>
                <Seltenheit s={inhalt.seltenheit} />
              </span>
              <h1>{(t ?? m)?.name ?? 'Etwas ganz Neues!'}</h1>
              <p>
                {m ? 'Für dein Haus im Dorf' : f ? 'Frisur' : t ? SLOTS.find((x) => x.slot === t.slot)?.label : 'Du findest es bei deinen Sachen.'}
                {t && bonusText(t) ? ` · Bonus im Spiel: ${bonusText(t)}` : ''}
              </p>
              {inhalt.doppelt && <p className="lqt-doppelt">Hast du schon – dafür bekommst du {inhalt.muenzen} Münzen.</p>}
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
          {phase === 'an' && spruch && (
            <h1 className="lqt-spruch">
              <span>{spruch}</span>
            </h1>
          )}
        </div>
        <Meldung text={msg} />
        {/* Walkthrough 27.11.2026: after the reveal the full table pushed „Weiter“ below a phone's screen; one line names the
            chance that came true instead. */}
        {phase === 'da' && inhalt && (
          <p className="lqt-chance">
            Chance auf {nurMuenzen ? 'Münzen' : SELTENHEITEN[inhalt.seltenheit]?.name}: {(nurMuenzen ? MUENZ_CHANCEN.reduce((a, b) => a + b, 0) : (CHANCEN[inhalt.seltenheit] ?? 0)).toLocaleString('de-DE')} %
          </p>
        )}
        {phase === 'zu' && stand.truhen > 0 && (
          <section className="lqt-chancen" aria-label="Chancen in dieser Truhe">
            <ul>
              <li>
                <b>{MUENZ_CHANCEN.reduce((a, b) => a + b, 0)} %</b>
                <small>Münzen</small>
              </li>
              {CHANCEN.map((c, i) => (
                <li key={i} className={`lq-s-${i}`}>
                  <b>{c.toLocaleString('de-DE')} %</b>
                  <small>{SELTENHEITEN[i].kurz}</small>
                </li>
              ))}
            </ul>
            <p>Doppelte Teile werden zu Münzen. {sicher ? 'Diese Truhe hat sicher etwas Seltenes!' : `Spätestens jede ${GARANTIE}. Truhe hat etwas Seltenes.`}</p>
          </section>
        )}
        <div className="lqt-knoepfe">
          {phase === 'zu' && stand.truhen > 0 && (
            <button type="button" className="lq-knopf lq-gold lqt-haupt" onClick={() => void oeffnen()}>
              Öffnen
            </button>
          )}
          {kannAn && (
            <button type="button" className="lq-knopf lq-gold lqt-haupt" onClick={() => void anlegen()}>
              Gleich anlegen
            </button>
          )}
          {phase === 'da' && stand.truhen > 0 && (
            <button type="button" className={kannAn ? 'lq-knopf lq-nacht-knopf' : 'lq-knopf lq-gold lqt-haupt'} onClick={() => void oeffnen()}>
              Nächste Truhe
            </button>
          )}
          {(phase === 'zu' || phase === 'da') && (
            <button type="button" className={stand.truhen || kannAn ? 'lq-knopf lq-nacht-knopf' : 'lq-knopf lq-gold lqt-haupt'} onClick={() => onFertig()}>
              {phase === 'da' ? 'Weiter' : stand.truhen ? 'Später' : 'Zurück'}
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
