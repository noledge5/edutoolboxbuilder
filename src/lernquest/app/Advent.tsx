// The Advent calendar on the map (04.12.2026; rules in ../advent.ts). A small door in the top bar (or a band, lab), a window
// with 24 doors in a fixed mixed order like a real calendar (lab: „advent-tueren“; the rule: „advent-regel“). Today's door waits for a round; an open door swings open
// once (remembered on the device) and shows one of the companions – the rarest on the 24th. No coins, no server change.
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ADVENT_TUEREN, adventTag, offeneTueren, tuerZustand } from '../advent';
import { BEGLEITER_ITEMS } from '../figuren/begleiter';
import { ItemBild } from '../figuren/Figur';
import { SymbolStern } from '../figuren/symbole';
import { useVariante } from '../labor/useVariante';
import { gemischt } from '../rules';
import { ton } from './ton';

/** Door n shows animal n: the companions from common to legendary, the Sternenhirsch last. */
const TIERE = [...BEGLEITER_ITEMS].sort((a, b) => a.seltenheit - b.seltenheit || a.name.localeCompare(b.name, 'de'));
const ausgepacktSchluessel = (kind: string) => `lernquest:advent:${kind}`;
const ladeAusgepackt = (kind: string): number[] => {
  try {
    const x = JSON.parse(localStorage.getItem(ausgepacktSchluessel(kind)) ?? '[]');
    return Array.isArray(x) ? x.filter((n) => Number.isInteger(n)) : [];
  } catch {
    return [];
  }
};

/** Today's state of the calendar for this child: open doors (rule from the lab), unpacked ones (on the device). */
function useAdvent(tage: string[], tag: string, kind: string) {
  const nachholen = useVariante('advent-regel', 'nachholen') === 'nachholen';
  const heute = adventTag(tag);
  const offen = useMemo(() => offeneTueren(tage, tag, nachholen), [tage, tag, nachholen]);
  const [ausgepackt, setAusgepackt] = useState<number[]>(() => ladeAusgepackt(kind));
  const auspacken = (n: number) => {
    const neuListe = [...new Set([...ausgepackt, n])];
    setAusgepackt(neuListe);
    try {
      localStorage.setItem(ausgepacktSchluessel(kind), JSON.stringify(neuListe));
    } catch {
      // private mode: the door swings again next time
    }
  };
  const neu = [...offen].filter((n) => !ausgepackt.includes(n)).length;
  return { heute, offen, ausgepackt, auspacken, neu, nachholen };
}

/** The calendar on the map: `knopf` a small door in the top bar (always in sight), `band` a band above the chest.
 *  Both are placed; the lab switch „advent-platz“ says which one shows. */
export function Advent({ art, tage, tag, kind, onRunde }: { art: 'knopf' | 'band'; tage: string[]; tag: string; kind: string; onRunde: () => void }) {
  const platz = useVariante('advent-platz', 'kopf');
  const a = useAdvent(tage, tag, kind);
  const [auf, setAuf] = useState(false);
  if (a.heute === null || (art === 'knopf') !== (platz === 'kopf')) return null;
  const fenster = auf && <AdventFenster {...a} tag={tag} onRunde={() => (setAuf(false), onRunde())} onClose={() => setAuf(false)} />;
  const zustand = a.neu > 0 ? (a.neu === 1 ? 'Ein Türchen wartet auf dich!' : `${a.neu} Türchen warten auf dich!`) : a.offen.has(a.heute) ? 'Heute schon offen – bis morgen!' : 'Spiel heute eine Runde, dann geht dein Türchen auf.';
  if (art === 'knopf')
    return (
      <>
        <button type="button" className={`lq-advent-knopf${a.neu > 0 ? ' wartet' : ''}`} aria-label={`Adventskalender, ${a.offen.size} von ${ADVENT_TUEREN} offen. ${zustand}`} title="Adventskalender" onClick={() => setAuf(true)}>
          <span className="lq-advent-tuerchen" aria-hidden>
            {a.heute}
          </span>
          {a.neu > 0 && (
            <span className="lq-advent-punkt" aria-hidden>
              {a.neu}
            </span>
          )}
        </button>
        {fenster}
      </>
    );
  return (
    <section className="lq-box lq-advent">
      <button type="button" className="lq-advent-band" onClick={() => setAuf(true)}>
        <span className="lq-advent-stern" aria-hidden>
          <SymbolStern groesse={30} />
        </span>
        <span className="lq-advent-text">
          <strong>Adventskalender</strong>
          <span>{zustand}</span>
        </span>
        <b className="lq-advent-zahl">
          {a.offen.size}/{ADVENT_TUEREN}
        </b>
      </button>
      {fenster}
    </section>
  );
}

function AdventFenster({ offen, tag, nachholen, ausgepackt, auspacken, onRunde, onClose }: { offen: Set<number>; tag: string; nachholen: boolean; ausgepackt: number[]; auspacken: (n: number) => void; onRunde: () => void; onClose: () => void }) {
  const heute = adventTag(tag) ?? 1;
  const reihe = useVariante('advent-tueren', 'gemischt') === 'reihe';
  const ordnung = useMemo(() => {
    const alle = Array.from({ length: ADVENT_TUEREN }, (_, i) => i + 1);
    return reihe ? alle : gemischt(alle, `advent-${tag.slice(0, 4)}`);
  }, [tag, reihe]);
  const [wahl, setWahl] = useState<number>(heute);
  const [schwingt, setSchwingt] = useState<number | null>(null);
  useEffect(() => {
    const taste = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', taste);
    return () => window.removeEventListener('keydown', taste);
  }, [onClose]);
  const tippen = (n: number) => {
    setWahl(n);
    if (offen.has(n) && !ausgepackt.includes(n)) {
      setSchwingt(n);
      auspacken(n);
      ton('stern');
      window.setTimeout(() => setSchwingt((s) => (s === n ? null : s)), 900);
    }
  };
  const z = tuerZustand(wahl, offen, tag);
  const tier = TIERE[wahl - 1];
  return createPortal(
    <div className="lq-dialog-grund lq-advent-grund" role="dialog" aria-modal="true" aria-labelledby="lq-advent-titel" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="lq-dialog lq-advent-fenster">
        <div className="lq-zeile-zwischen">
          <h2 id="lq-advent-titel">Adventskalender</h2>
          <button type="button" className="lq-x" aria-label="Schließen" onClick={onClose}>
            ×
          </button>
        </div>
        <div className="lq-advent-tueren">
          {ordnung.map((n) => {
            const zs = tuerZustand(n, offen, tag);
            return (
              <button
                key={n}
                type="button"
                className={`lq-tuer ${zs}${zs === 'offen' && !ausgepackt.includes(n) ? ' neu' : ''}${schwingt === n ? ' schwingt' : ''}${wahl === n ? ' gewaehlt' : ''}`}
                aria-label={`Türchen ${n}: ${zs === 'offen' ? (ausgepackt.includes(n) || schwingt === n ? TIERE[n - 1].name : 'offen, tippen zum Auspacken') : zs === 'heute' ? 'heute, wartet auf eine Runde' : zs === 'verpasst' ? 'verpasst' : 'noch zu'}`}
                onClick={() => tippen(n)}
              >
                {zs === 'offen' && (ausgepackt.includes(n) || schwingt === n) ? (
                  <span className="lq-tuer-tier">
                    <ItemBild item={TIERE[n - 1]} groesse={44} rahmen={false} />
                  </span>
                ) : (
                  <span className="lq-tuer-zahl">{n}</span>
                )}
                {schwingt === n && <span className="lq-tuer-fluegel" aria-hidden />}
              </button>
            );
          })}
        </div>
        <div className="lq-advent-info" role="status">
          {z === 'offen' && (ausgepackt.includes(wahl) || schwingt === wahl) ? (
            <>
              <span className="lq-advent-gross" aria-hidden>
                <ItemBild item={tier} groesse={72} rahmen={false} />
              </span>
              <p>
                Hinter Türchen {wahl}: <b>{tier.name}</b>
              </p>
            </>
          ) : z === 'offen' ? (
            <p>Türchen {wahl} ist offen – tippe es an!</p>
          ) : z === 'heute' ? (
            <>
              <p>Türchen {wahl} geht auf, sobald du heute eine Runde spielst.</p>
              <button type="button" className="lq-knopf" onClick={onRunde}>
                Jetzt eine Runde spielen
              </button>
            </>
          ) : z === 'verpasst' ? (
            <p>{nachholen ? `Türchen ${wahl} holst du nach: Jeder Lerntag öffnet sein Türchen und ein verpasstes.` : `Türchen ${wahl} war an seinem Tag dran – das nächste Mal klappt es!`}</p>
          ) : (
            <p>Türchen {wahl} ist am {wahl}. Dezember dran.</p>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
