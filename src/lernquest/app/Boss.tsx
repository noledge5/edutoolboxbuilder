// Bosskampf (Stufe 3), after docs/design/lernquest/Boss-Beamer.dc.html and Boss-Handy.dc.html: the class fights a boss
// together. The projector view (teacher, `lernquest/#beamer=<id>`) shows the question; the phones show only the four
// answers with a shape each. Both ask the server once a second (lq_boss_beamer / lq_boss_stand); the server checks the
// answers and gives the chests. No ranking: the projector shows counts, never names.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BOSSE, FORMEN } from '../boss';
import { anteilRichtig, frageMerken, prozent, rueckblickWeiter, schwersteFragen, type GemerkteFrage, type RueckblickSchritt } from '../bossRueckblick';
import { beitrittsLink } from '../karte';
import { loadLehrkraft } from '../lehrkraft';
import { BOSS_HERZEN, BOSS_ZEIT_MS, PUNKTE_BOSS } from '../rules';
import { musikAn, musikStarten, musikStoppen, setzeMusik, setzeSpannung, wecken } from './musik';
import { bossAntworten, bossBeamer, bossBeenden, bossStand, bossWeiter, LqError, lqText, type BossBeamerStand, type BossKindStand, type BossStand } from '../server';
import { PAUSE_MS, salveNach, SLAM_MS, trefferNach } from './angriff';
import { useLangsam } from './BossBild';
import { KampfSzene, type Schlag } from './KampfSzene';
import { useSpaet } from './spaet';
import { QrBild } from './QrBild';
import { ton } from './ton';
import { Rich } from './Uebungen';
import { Jubel } from './Jubel';
import { ruhig } from '../figuren/Figur';
import type { Avatar } from '../teile';

/** How often the projector and the phones ask the server. */
const TAKT_MS = 1000;

/** Calls `f` again `ms` after each answer (not on a fixed clock, so slow answers never pile up). */
function useTakt(f: () => Promise<void>, ms: number, an: boolean) {
  const ref = useRef(f);
  ref.current = f;
  useEffect(() => {
    if (!an) return;
    let weg = false;
    let timer = 0;
    const lauf = async () => {
      await ref.current().catch(() => {});
      if (!weg) timer = window.setTimeout(lauf, ms);
    };
    void lauf();
    return () => {
      weg = true;
      window.clearTimeout(timer);
    };
  }, [ms, an]);
}

/** Seconds left of the question, counted on this device from the server's `rest`. */
function useSekunden(s: BossStand | null): number {
  const ende = useRef(0);
  const frage = useRef('');
  const [jetzt, setJetzt] = useState(() => Date.now());
  const k = s ? `${s.id}:${s.frage}:${s.phase}` : '';
  if (s && (k !== frage.current || Math.abs(Date.now() + s.rest - ende.current) > 1500)) {
    frage.current = k;
    ende.current = Date.now() + s.rest;
  }
  const laeuft = s?.phase === 'frage';
  useEffect(() => {
    if (!laeuft) return;
    const t = window.setInterval(() => setJetzt(Date.now()), 250);
    return () => window.clearInterval(t);
  }, [laeuft]);
  return laeuft ? Math.max(0, Math.ceil((ende.current - jetzt) / 1000)) : 0;
}

// — Pieces —

export function Form({ i, size = 44 }: { i: number; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 44 44" aria-hidden="true" className="lq-form">
      {i === 0 && <path d="M22 4 41 38H3Z" />}
      {i === 1 && <path d="M22 2 42 22 22 42 2 22Z" />}
      {i === 2 && <circle cx="22" cy="22" r="19" />}
      {i === 3 && <rect x="4" y="4" width="36" height="36" rx="4" />}
    </svg>
  );
}

function Zeitring({ sekunden, gross = false }: { sekunden: number; gross?: boolean }) {
  const r = 40;
  const u = 2 * Math.PI * r;
  const anteil = Math.min(1, sekunden / (BOSS_ZEIT_MS / 1000));
  return (
    <div className={`lq-zeitring ${gross ? 'gross' : ''}`} role="timer" aria-label={`Noch ${sekunden} Sekunden`}>
      <svg viewBox="0 0 92 92" aria-hidden="true">
        <circle cx="46" cy="46" r={r} className="spur" />
        <circle cx="46" cy="46" r={r} className="rest" strokeDasharray={u} strokeDashoffset={u * (1 - anteil)} transform="rotate(-90 46 46)" />
      </svg>
      <span>{sekunden}</span>
    </div>
  );
}

/** The boss's name and life; `lp` as the scene shows it (it drops with the hit). */
function Lebensbalken({ s, lp, getroffen = false }: { s: BossStand; lp: number; getroffen?: boolean }) {
  const anteil = s.lpMax ? Math.max(0, Math.min(1, lp / s.lpMax)) : 1;
  return (
    <div className={`lq-lebensbalken${getroffen ? ' getroffen' : ''}`}>
      <div className="lq-lebensbalken-kopf">
        <span>{BOSSE[s.boss]?.name ?? 'Boss'}</span>
        <span>{s.lpMax ? `${lp} / ${s.lpMax}` : ''}</span>
      </div>
      <div className="lq-balken" role="meter" aria-label="Lebenspunkte des Bosses" aria-valuenow={lp} aria-valuemin={0} aria-valuemax={s.lpMax || 1}>
        <div style={{ transform: `scaleX(${anteil})` }} />
      </div>
    </div>
  );
}

/** What happens in the scene when a question is resolved while this page watches (a page opened later shows only the
 *  result). `laeuft`: the blows are still flying, so the page waits with what comes after (the end of the fight). */
function useSchlag<S extends BossStand>(s: S | null, was: (s: S, herzWeg: boolean, schaden: number) => { schlag: Omit<Schlag, 'nr'>; ms: number } | null): { schlag: Schlag | null; laeuft: boolean } {
  const [v, setV] = useState<{ frage: number; phase: string; herzen: number; lp: number; schlag: Schlag | null; ms: number }>({ frage: -9, phase: '', herzen: 0, lp: 0, schlag: null, ms: 0 });
  if (s && (s.frage !== v.frage || s.phase !== v.phase)) {
    const x = v.phase === 'frage' && s.frage === v.frage ? was(s, s.herzen < v.herzen, Math.max(0, v.lp - s.lp)) : null;
    setV({ frage: s.frage, phase: s.phase, herzen: s.herzen, lp: s.lp, schlag: x ? { ...x.schlag, nr: s.frage } : v.schlag, ms: x && !ruhig() ? x.ms : 0 });
  }
  useEffect(() => {
    if (!v.ms) return;
    const t = window.setTimeout(() => setV((w) => ({ ...w, ms: 0 })), v.ms);
    return () => window.clearTimeout(t);
  }, [v.ms, v.frage, v.phase]);
  return { schlag: v.schlag, laeuft: v.ms > 0 };
}

function KlassenHerzen({ n }: { n: number }) {
  // the heart just lost breaks once (the boss hit the class)
  const vorher = useRef(n);
  const [weg, setWeg] = useState<number | null>(null);
  useEffect(() => {
    if (n < vorher.current) setWeg(n);
    vorher.current = n;
  }, [n]);
  return (
    <div className="lq-klassen-herzen" role="img" aria-label={`${n} von ${BOSS_HERZEN} Leben`}>
      {Array.from({ length: BOSS_HERZEN }, (_, i) => (
        <svg key={i} viewBox="0 0 24 24" aria-hidden="true" className={i < n ? 'voll' : i === weg ? 'leer weg' : 'leer'}>
          <path d="M12 21s-7.5-4.6-9.6-9.4C.9 8.2 3 4.5 6.7 4.5c2.2 0 3.7 1.2 5.3 3 1.6-1.8 3.1-3 5.3-3 3.7 0 5.8 3.7 4.3 7.1C19.5 16.4 12 21 12 21Z" />
        </svg>
      ))}
    </div>
  );
}

// — The projector (teacher) —

export function BossBeamer({ id, klasse = '' }: { id: string; klasse?: string }) {
  const [keys, setKeys] = useState<string[] | null | undefined>(undefined);
  const [s, setS] = useState<BossBeamerStand | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [wackelt, setWackelt] = useState(false);
  const [scale, setScale] = useState(1);
  const langsam = useLangsam(!s && !msg && keys !== null);
  const sekunden = useSekunden(s);
  const phaseVorher = useRef('');
  // One thing flies at the boss for every right answer, out of the right answer's card; with less than half right he hits
  // back and a heart breaks (24.12.2026).
  const richtige = useRef<HTMLLIElement>(null);
  const { schlag, laeuft } = useSchlag(s, (x, herzWeg, schaden) => {
    const salve = x.richtig == null ? 0 : (x.verteilung?.[x.richtig] ?? 0);
    const dann = herzWeg ? ('angriff' as const) : undefined;
    if (!salve) return dann ? { schlag: { art: 'angriff' }, ms: SLAM_MS + 700 } : null;
    return { schlag: { art: 'treffer', salve, dann, schaden }, ms: salveNach(salve) + (dann ? PAUSE_MS + SLAM_MS : 0) + 900 };
  });
  const trifft = schlag?.salve ? salveNach(schlag.salve) : 0;
  const lp = useSpaet(s?.lp ?? 0, trifft);
  const herzen = useSpaet(s?.herzen ?? BOSS_HERZEN, schlag?.salve ? trifft + PAUSE_MS + SLAM_MS : SLAM_MS);
  // Boss-Rückblick (06.12.2026): every resolved question with its answer counts, in memory; after the fight the hardest
  // come once more, first without the solution. Only class shares, never names.
  const [gemerkt, setGemerkt] = useState<GemerkteFrage[]>([]);
  useEffect(() => {
    if (s) setGemerkt((g) => frageMerken(g, s));
  }, [s]);
  const schwerste = useMemo(() => schwersteFragen(gemerkt), [gemerkt]);
  const [rueckblick, setRueckblick] = useState<RueckblickSchritt | null>(null);
  const rueckblickSchritt = useCallback(() => setRueckblick((x) => (x ? rueckblickWeiter(x, schwerste.length) : { i: 0, loesung: false })), [schwerste.length]);
  const link = useMemo(() => (klasse ? beitrittsLink(location.origin + location.pathname, klasse) : ''), [klasse]);

  useEffect(() => {
    void loadLehrkraft().then((l) => setKeys(l?.keys ?? null));
  }, []);

  // The stage is 1080 × 608 (16 : 9) and scaled to the window, so the projector shows the same at any size.
  useEffect(() => {
    const fit = () => setScale(Math.min(window.innerWidth / 1080, window.innerHeight / 608));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  const holen = useCallback(async () => {
    if (!keys) return;
    try {
      const r = await bossBeamer(keys, id);
      setS(r);
      setWackelt(false);
      if (r.phase !== phaseVorher.current) {
        if (r.phase === 'aufloesung') ton('richtig');
        phaseVorher.current = r.phase;
      }
    } catch (e) {
      if (e instanceof TypeError) setWackelt(true);
      else setMsg(lqText(e));
    }
  }, [keys, id]);
  useTakt(holen, TAKT_MS, !!keys && !msg && s?.phase !== 'ende');

  // Battle music while the fight runs (teacher 17.11.2026); off at the end, on leaving, or by the button.
  const [musik, setMusik] = useState(musikAn);
  const phase = s?.phase;
  useEffect(() => {
    if (musik && phase && phase !== 'ende') musikStarten();
    else musikStoppen();
  }, [musik, phase]);
  // The music grows with the fight: quiet while the class joins, everything in the last third of the boss's life.
  const spannung = phase === 'warten' ? 0 : s?.lpMax && s.lp * 3 <= s.lpMax ? 2 : 1;
  useEffect(() => setzeSpannung(spannung), [spannung]);
  useEffect(() => {
    // Browsers start audio only after an input on this page (it was opened from the teacher's page).
    const w = () => wecken();
    window.addEventListener('pointerdown', w);
    window.addEventListener('keydown', w);
    return () => {
      window.removeEventListener('pointerdown', w);
      window.removeEventListener('keydown', w);
      musikStoppen();
    };
  }, []);

  const weiter = useCallback(async () => {
    if (!keys || busy) return;
    setBusy(true);
    try {
      setS(await bossWeiter(keys, id));
      setMsg('');
    } catch (e) {
      if (e instanceof LqError && e.code === 'leer') setMsg(lqText(e));
      else if (e instanceof TypeError) setWackelt(true);
      else setMsg(lqText(e));
    } finally {
      setBusy(false);
    }
  }, [keys, id, busy]);

  const beenden = async () => {
    if (!keys || !window.confirm('Den Bosskampf beenden? Es gibt dann keine Truhe.')) return;
    try {
      setS(await bossBeenden(keys, id));
    } catch (e) {
      setMsg(lqText(e));
    }
  };

  // Space or → for „Weiter“ (a presenter remote sends these).
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.key === ' ' || e.key === 'ArrowRight' || e.key === 'PageDown') && s && s.phase !== 'ende' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        void weiter();
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [s, weiter]);

  // After the fight: Enter, Space, → or PageDown start the review and go on in it, Escape goes back to the result.
  const rueckblickBereit = s?.phase === 'ende' && schwerste.length > 0;
  useEffect(() => {
    if (!rueckblickBereit) return;
    const key = (e: KeyboardEvent) => {
      // A focused button takes Enter and Space itself (one step, not two); → and PageDown always count.
      const knopf = e.target instanceof HTMLButtonElement;
      if (e.key === 'Escape') setRueckblick(null);
      else if (e.key === 'ArrowRight' || e.key === 'PageDown' || ((e.key === ' ' || e.key === 'Enter') && !knopf)) {
        e.preventDefault();
        rueckblickSchritt();
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [rueckblickBereit, rueckblickSchritt]);

  // The end is told once the last blow is seen.
  const amEnde = s?.phase === 'ende' && !laeuft;
  useEffect(() => {
    if (amEnde) ton(s?.sieg ? 'fertig' : 'falsch');
    // once, when it is over
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [amEnde]);

  if (keys === null) {
    return (
      <main className="lq-app lq-nacht lq-beamer-hinweis">
        <h1>Bosskampf</h1>
        <p>Diese Ansicht startet die Lehrkraft im Baukasten (Übersicht → „Lernquest“) auf diesem Gerät.</p>
      </main>
    );
  }
  if (!s) {
    return (
      <main className="lq-app lq-nacht lq-beamer-hinweis" aria-busy={!msg}>
        <h1>Bosskampf</h1>
        <p>{msg || 'Einen Moment …'}</p>
        {(langsam || msg) && (
          <button type="button" className="lq-knopf lq-gold" onClick={() => location.reload()}>
            Nochmal
          </button>
        )}
      </main>
    );
  }

  // While the last blow flies the question still stands there, resolved.
  const phase1 = s.phase === 'ende' && laeuft ? 'aufloesung' : s.phase;
  const offen = phase1 === 'aufloesung' || phase1 === 'ende';
  const karten = s.modus === 'karten';
  const weiterText = phase1 === 'warten' ? 'Los geht’s!' : phase1 === 'frage' ? 'Auflösen' : 'Nächste Frage';
  const rb = phase1 === 'ende' && rueckblick ? schwerste[rueckblick.i] : undefined;
  return (
    <main className="lq-beamer-rahmen">
      <div className="lq-beamer lq-nacht" style={{ transform: `translate(-50%, -50%) scale(${scale})` }}>
        <KampfSzene
          klasse
          className="lq-beamer-welt"
          welt={BOSSE[s.boss]?.welt ?? 'wiese'}
          feind={{ art: 'boss', boss: s.boss }}
          titel={BOSSE[s.boss]?.name}
          leben={phase1 === 'ende' && s.sieg ? 0 : s.lpMax ? Math.max(s.lp, s.phase === 'ende' && !s.sieg ? 1 : 0) : 1}
          von={s.lpMax || 1}
          schlag={schlag}
          quelle={richtige}
          entkommt={phase1 === 'ende' && !s.sieg}
          fuchs={phase1 === 'ende' && !rb ? (s.sieg ? 'jubeln' : 'troesten') : null}
        />
        <header className="lq-beamer-kopf">
          <div>
            <span className="lq-beamer-kicker">
              Bosskampf · {s.titel}
            </span>
            <h1>
              {rb && rueckblick
                ? `Rückblick: Frage ${rueckblick.i + 1} von ${schwerste.length}`
                : phase1 === 'warten'
                  ? BOSSE[s.boss]?.name
                  : phase1 === 'ende'
                    ? s.sieg
                      ? 'Gewonnen!'
                      : 'Der Boss ist entkommen'
                    : `Frage ${s.frage + 1} von ${s.fragen}`}
            </h1>
          </div>
          <div className="lq-beamer-mitmachen">
            {rb && rueckblick ? (
              <>
                Rückblick: <strong>{rueckblick.loesung ? 'die Lösung' : 'noch einmal überlegen'}</strong>
              </>
            ) : karten ? (
              <>
                Mitmachen: <strong>Karte hochhalten</strong>, deine Antwort oben
              </>
            ) : (
              <>
                Mitmachen: Lernquest öffnen → <strong>Bosskampf</strong>
              </>
            )}
          </div>
          {phase1 === 'frage' && !karten ? <Zeitring sekunden={sekunden} gross /> : <div className="lq-zeitring gross" aria-hidden="true" />}
        </header>

        <div className="lq-beamer-mitte">
          <div className="lq-beamer-frage" aria-live="polite">
            {phase1 === 'warten' ? (
              <div className="lq-beamer-karte lq-beamer-warten">
                {karten ? (
                  <div className="lq-beamer-warten-text">
                    <p className="lq-beamer-text">Kampf mit Antwortkarten</p>
                    <p className="lq-beamer-klein">
                      Steht die Frage da, haltet eure Karte hoch: Der Buchstabe eurer Antwort zeigt nach oben. Wer erkannt ist, wird grün. Richtig = Schaden, ab 3 in Folge doppelt. Liegt weniger als die Hälfte richtig, trifft der Boss die Klasse.
                    </p>
                  </div>
                ) : (
                  <div className="lq-beamer-warten-text">
                    <p className="lq-beamer-text">
                      <strong>{s.kinder}</strong> {s.kinder === 1 ? 'Kind ist' : 'Kinder sind'} dabei.
                    </p>
                    <p className="lq-beamer-klein">Richtig = Schaden, schnell und in Serie mehr. Liegt weniger als die Hälfte richtig, trifft der Boss die Klasse.</p>
                  </div>
                )}
                {link && !karten && (
                  <figure className="lq-beamer-qr">
                    <QrBild link={link} label="QR-Code zum Mitmachen beim Bosskampf" />
                    <figcaption>Scannen, anmelden und mitmachen</figcaption>
                  </figure>
                )}
              </div>
            ) : rb && rueckblick ? (
              <RueckblickFrage f={rb} loesung={rueckblick.loesung} karten={karten} />
            ) : phase1 === 'ende' ? (
              <>
                {/* The whole class sees this: confetti, and the fox cheers (or comforts) in the scene. */}
                {s.sieg && <Jubel stark />}
                <div className="lq-beamer-karte">
                  <p className="lq-beamer-text">
                  {s.sieg
                    ? s.truhen
                      ? s.truhen === 1
                        ? `Eine Truhe und ${PUNKTE_BOSS} Klassenpunkte sind verteilt – sie warten beim Helden.`
                        : `${s.truhen} Truhen und je ${PUNKTE_BOSS} Klassenpunkte sind verteilt – sie warten beim Helden.`
                      : 'Diesen Boss habt ihr schon besiegt: keine neue Truhe, aber gut geübt!'
                    : 'Übt die Stationen der Region und fordert ihn noch einmal heraus.'}
                </p>
              </div>
              </>
            ) : (
              <>
                <div className="lq-beamer-karte">
                  {s.aussage ? (
                    <>
                      <span className="lq-beamer-klein">
                        <Rich text={s.text} />
                      </span>
                      <span className="lq-beamer-text">
                        <Rich text={s.aussage} />
                      </span>
                    </>
                  ) : (
                    <span className="lq-beamer-text">
                      <Rich text={s.text} />
                    </span>
                  )}
                </div>
                <ol className="lq-beamer-antworten">
                  {s.optionen.map((o, i) => (
                    <li key={i} ref={offen && i === s.richtig ? richtige : undefined} className={`lq-antwort a${i} ${offen ? (i === s.richtig ? 'richtig' : 'aus') : ''}`}>
                      {karten ? <span className="lq-antwort-buchstabe">{'ABCD'[i]}</span> : <Form i={i} size={36} />}
                      <span className="lq-antwort-text">
                        <Rich text={o} />
                      </span>
                      {offen && (
                        <span className="lq-antwort-zahl">
                          {i === s.richtig && <span role="img" aria-label="richtige Antwort">✓ </span>}
                          {s.verteilung?.[i] ?? 0}
                        </span>
                      )}
                    </li>
                  ))}
                </ol>
              </>
            )}
            <div className="lq-platz" />
            {karten && phase1 !== 'warten' && phase1 !== 'ende' && (
              <div className="lq-beamer-erkannt" role="group" aria-label="Erkannte Karten">
                <span>
                  {s.antworten} {s.antworten === 1 ? 'Karte' : 'Karten'} erkannt
                </span>
                <ul>
                  {(s.erkannt ?? []).map((n, k) => (
                    <li key={k}>{n}</li>
                  ))}
                </ul>
              </div>
            )}
            {!karten && phase1 !== 'warten' && phase1 !== 'ende' && (
              <div className="lq-beamer-geantwortet">
                <span>
                  {s.antworten} von {s.kinder} haben geantwortet
                </span>
                <div className="lq-balken hell">
                  <div style={{ transform: `scaleX(${s.kinder ? s.antworten / s.kinder : 0})` }} />
                </div>
              </div>
            )}
          </div>
        </div>

        {phase1 !== 'ende' && (
          <div className="lq-beamer-leben">
            <Lebensbalken s={s} lp={lp} getroffen={phase1 === 'aufloesung' && lp < s.lpMax} />
          </div>
        )}

        <footer className="lq-beamer-fuss">
          <span className="lq-beamer-klasse">{s.klasse}</span>
          <KlassenHerzen n={herzen} />
          <div className="lq-platz" />
          {wackelt && <span className="lq-beamer-klein">Verbindung wackelt …</span>}
          {msg && <span className="lq-beamer-klein">{msg}</span>}
          {phase1 !== 'ende' && (
            <button
              type="button"
              className="lq-knopf lq-nacht-knopf"
              aria-pressed={musik}
              onClick={() => {
                setzeMusik(!musik);
                setMusik(!musik);
              }}
            >
              {musik ? 'Musik aus' : 'Musik an'}
            </button>
          )}
          {phase1 !== 'ende' ? (
            <>
              <button type="button" className="lq-knopf lq-nacht-knopf" onClick={() => void beenden()}>
                Beenden
              </button>
              <button type="button" className="lq-knopf lq-gold" onClick={() => void weiter()} disabled={busy || s.phase === 'ende' || (phase1 === 'warten' && !s.kinder && !karten)} aria-busy={busy}>
                {busy ? 'Einen Moment …' : weiterText}
              </button>
            </>
          ) : (
            <>
              {/* Own keys: React must not turn the focused „Beenden“ or „Zurück zum Ergebnis“ into „Schließen“, or the next
                  Enter would close the window. The gold button keeps its key, so the focus stays on it through the review. */}
              {rb ? (
                <button key="zurueck" type="button" className="lq-knopf lq-nacht-knopf" onClick={() => setRueckblick(null)}>
                  Zurück zum Ergebnis
                </button>
              ) : (
                <button key="schliessen" type="button" className="lq-knopf lq-nacht-knopf" onClick={() => window.close()}>
                  Schließen
                </button>
              )}
              {schwerste.length > 0 && (
                <button key="rueckblick" type="button" className="lq-knopf lq-gold" onClick={rueckblickSchritt}>
                  {!rb || !rueckblick ? 'Rückblick: die schwersten Fragen' : !rueckblick.loesung ? 'Lösung zeigen' : rueckblick.i + 1 < schwerste.length ? 'Nächste Frage' : 'Fertig'}
                </button>
              )}
            </>
          )}
        </footer>
      </div>
    </main>
  );
}

/** A question of the Boss-Rückblick at the projector: first without the solution, so the class thinks again; then the
 *  right answer and the share of the class that got it right in the fight (no names, no counts per answer). */
export function RueckblickFrage({ f, loesung, karten }: { f: GemerkteFrage; loesung: boolean; karten: boolean }) {
  const anteil = anteilRichtig(f);
  return (
    <>
      <div className="lq-beamer-karte">
        {f.aussage ? (
          <>
            <span className="lq-beamer-klein">
              <Rich text={f.text} />
            </span>
            <span className="lq-beamer-text">
              <Rich text={f.aussage} />
            </span>
          </>
        ) : (
          <span className="lq-beamer-text">
            <Rich text={f.text} />
          </span>
        )}
      </div>
      <ol className="lq-beamer-antworten">
        {f.optionen.map((o, i) => (
          <li key={i} className={`lq-antwort a${i} ${loesung ? (i === f.richtig ? 'richtig' : 'aus') : ''}`}>
            {karten ? <span className="lq-antwort-buchstabe">{'ABCD'[i]}</span> : <Form i={i} size={36} />}
            <span className="lq-antwort-text">
              <Rich text={o} />
            </span>
            {loesung && i === f.richtig && (
              <span className="lq-antwort-zahl" role="img" aria-label="richtige Antwort">
                ✓
              </span>
            )}
          </li>
        ))}
      </ol>
      {loesung ? (
        <div className="lq-beamer-geantwortet">
          <span>Im Kampf richtig: {prozent(anteil)}</span>
          <div className="lq-balken hell">
            <div style={{ transform: `scaleX(${anteil})` }} />
          </div>
        </div>
      ) : (
        <p className="lq-beamer-klein">Überlegt noch einmal: Welche Antwort stimmt?</p>
      )}
    </>
  );
}

// — The phone (child) —

interface KindProps {
  token: string;
  id: string;
  klasse: string;
  /** The fight is over or left; `truhe` when the child got a chest (the Spielstand needs reloading). */
  onFertig(truhe: boolean): void;
  onTruhe(): void;
  fail(e: unknown): void;
  /** The child's hero: it cheers beside the fallen boss (27.11.2026). */
  held?: Avatar;
}

export function BossKind({ token, id, klasse, onFertig, onTruhe, fail, held }: KindProps) {
  const [s, setS] = useState<BossKindStand | null>(null);
  const [wackelt, setWackelt] = useState(false);
  const [gesendet, setGesendet] = useState<{ frage: number; wahl: number } | null>(null);
  const [zuSpaet, setZuSpaet] = useState(false);
  const sekunden = useSekunden(s);
  const langsam = useLangsam(!s);
  const gemeldet = useRef('');
  const blatt = useRef<HTMLDivElement>(null);

  const holen = useCallback(async () => {
    try {
      const r = await bossStand(token, id);
      setS(r);
      setWackelt(false);
      const k = `${r.frage}:${r.phase}`;
      if (k !== gemeldet.current) {
        gemeldet.current = k;
        if (r.phase === 'aufloesung' && r.wahl != null) ton(r.wahl === r.richtig ? 'richtig' : 'falsch');
      }
    } catch (e) {
      if (e instanceof TypeError) setWackelt(true);
      else fail(e);
    }
  }, [token, id, fail]);
  useTakt(holen, TAKT_MS, s?.phase !== 'ende');
  // Right: the own hero strikes; wrong: the boss strikes him; no answer: he only watches. The last blow of a won fight is the
  // class's, when it is not his own (24.12.2026).
  const trifft = trefferNach(held?.werkzeug);
  const { schlag, laeuft } = useSchlag(s, (x) => {
    if (x.wahl != null && x.wahl === x.richtig) return { schlag: { art: 'treffer', schaden: x.schaden ?? undefined }, ms: trifft + 900 };
    if (x.sieg) return { schlag: { art: 'treffer', salve: 6 }, ms: salveNach(6) + 900 };
    return x.wahl == null ? null : { schlag: { art: 'angriff' }, ms: SLAM_MS + 700 };
  });
  const lp = useSpaet(s?.lp ?? 0, trifft);
  const amEnde = s?.phase === 'ende' && !laeuft;
  const sieg = !!s?.sieg;
  useEffect(() => {
    if (amEnde && sieg) ton('fertig');
  }, [amEnde, sieg]);

  const antworten = async (wahl: number) => {
    if (!s || s.phase !== 'frage' || s.wahl != null || gesendet?.frage === s.frage) return;
    setGesendet({ frage: s.frage, wahl });
    setZuSpaet(false);
    try {
      const r = await bossAntworten(token, id, s.frage, wahl);
      if (!r.angenommen) setZuSpaet(true);
      void holen();
    } catch (e) {
      setGesendet(null);
      if (e instanceof TypeError) setWackelt(true);
      else fail(e);
    }
  };

  if (!s) {
    return (
      <main className="lq-app lq-nacht" aria-busy="true">
        <span className="lq-truhe-kicker">Bosskampf · {klasse}</span>
        <p className="lq-meldung">{wackelt ? 'Keine Verbindung zum Server. Prüfe das Internet.' : 'Einen Moment …'}</p>
        {langsam && (
          <button type="button" className="lq-knopf lq-gold" onClick={() => void holen()}>
            Nochmal
          </button>
        )}
        <button type="button" className="lq-knopf lq-nacht-knopf" onClick={() => onFertig(false)}>
          Zur Karte
        </button>
      </main>
    );
  }

  const meine = s.wahl ?? (gesendet?.frage === s.frage ? gesendet.wahl : null);
  const phase = s.phase === 'ende' && laeuft ? 'aufloesung' : s.phase;
  const offen = phase === 'aufloesung' || phase === 'ende';
  return (
    <main className="lq-app lq-nacht lq-boss-handy">
      <KampfSzene
        stumm
        className="lq-boss-arena"
        welt={BOSSE[s.boss]?.welt ?? 'wiese'}
        feind={{ art: 'boss', boss: s.boss }}
        titel={BOSSE[s.boss]?.name}
        held={held}
        leben={phase === 'ende' && s.sieg ? 0 : s.lpMax ? Math.max(s.lp, s.phase === 'ende' && !s.sieg ? 1 : 0) : 1}
        von={s.lpMax || 1}
        schlag={schlag}
        entkommt={phase === 'ende' && !s.sieg}
        jubelt={phase === 'ende' && !!s.sieg}
        blatt={blatt}
        davor={phase === 'frage' && <Zeitring sekunden={sekunden} />}
      />
      {/* A win is a big moment: confetti, and the child's own hero cheers beside the fallen boss (27.11.2026). */}
      {phase === 'ende' && s.sieg && <Jubel stark />}
      <div className="lq-boss-blatt" ref={blatt}>
        <div className="lq-boss-kopf">
          <span className="lq-truhe-kicker">Bosskampf · {klasse}</span>
          <h1>{phase === 'warten' ? 'Gleich geht es los' : phase === 'ende' ? (s.sieg ? 'Gewonnen!' : 'Der Boss ist entkommen') : `Frage ${s.frage + 1} – schau zum Beamer`}</h1>
        </div>
        {phase !== 'ende' && <Lebensbalken s={s} lp={lp} getroffen={phase === 'aufloesung' && lp < s.lpMax} />}
        {wackelt && <p className="lq-band">Verbindung wackelt … dein Gerät versucht es weiter.</p>}

        {phase === 'warten' && <p className="lq-meldung">Du bist dabei. Schau zum Beamer: Dort stehen die Fragen, hier tippst du die Antwort.</p>}

        {phase === 'ende' && (
          <p className="lq-meldung">
            {s.sieg ? (s.truhe ? `Ihr habt ihn besiegt! Eine Truhe und ${PUNKTE_BOSS} Klassenpunkte warten beim Helden.` : 'Ihr habt ihn besiegt!') : 'Übt die Stationen der Region – dann klappt es beim nächsten Mal.'}
          </p>
        )}

        {(phase === 'frage' || phase === 'aufloesung') && (
          <div className={`lq-pads n${s.optionen.length}`} role="group" aria-label="Antworten">
            {s.optionen.map((o, i) => (
              <button
                key={i}
                type="button"
                className={`lq-pad a${i} ${meine === i ? 'gewaehlt' : ''} ${offen ? (i === s.richtig ? 'richtig' : 'aus') : meine != null && meine !== i ? 'aus' : ''}${phase === 'aufloesung' && meine === i ? (i === s.richtig ? ' treffer' : ' daneben') : ''}`}
                disabled={phase !== 'frage' || meine != null}
                aria-pressed={meine === i}
                aria-label={`${FORMEN[i]}: ${o}${offen && i === s.richtig ? ', richtige Antwort' : ''}${meine === i ? ', deine Antwort' : ''}`}
                onClick={() => void antworten(i)}
              >
                <Form i={i} size={44} />
                <span>
                  <Rich text={o} />
                </span>
                {offen && i === s.richtig && <span className="lq-pad-marke">✓</span>}
                {offen && meine === i && i !== s.richtig && <span className="lq-pad-marke">✗</span>}
              </button>
            ))}
          </div>
        )}

        <div className="lq-boss-serie" aria-live="polite" hidden={phase === 'ende'}>
          {phase === 'frage' && meine != null ? (
            <span className="fd">{zuSpaet ? 'Zu spät – die Zeit war schon um.' : 'Antwort ist angekommen. Schau zum Beamer!'}</span>
          ) : phase === 'aufloesung' && s.wahl != null ? (
            <span className="fd">{s.wahl === s.richtig ? `✓ Richtig! ${s.schaden ?? 0} Schaden` : '✗ Leider falsch. Die richtige Antwort ist markiert.'}</span>
          ) : phase === 'aufloesung' ? (
            <span className="fd">Diesmal keine Antwort von dir.</span>
          ) : (
            <span className="fd">Deine Serie: {s.serie} richtig</span>
          )}
          {phase !== 'ende' && <small>Schnell und richtig = mehr Schaden, ab 3 in Folge doppelt</small>}
          {s.serie >= 3 && phase !== 'ende' && <span className="lq-serie-marke">× 2</span>}
        </div>

        {phase === 'ende' && (
          <>
            {s.truhe && (
              <button type="button" className="lq-knopf lq-gold" onClick={onTruhe}>
                Truhe öffnen
              </button>
            )}
            <button type="button" className="lq-knopf lq-nacht-knopf" onClick={() => onFertig(s.truhe)}>
              Zur Karte
            </button>
          </>
        )}
      </div>
    </main>
  );
}
