// What the child has reached and what today and the week still hold: stars, the daily tasks, the way to the next chest, the
// class task and the week. Rules: rules.ts, tagesweg.ts.
import { useEffect, useRef } from 'react';
import { SymbolMuenze } from '../figuren/symbole';
import { wochenTage } from '../karte';
import { AUFGABE_MUENZEN, heute, mitZahl, STERNE_JE_TRUHE, TAGESAUFGABEN, woche, wochenStart, WOCHENZIEL } from '../rules';
import { dient, tagesWeg, type Schritt } from '../tagesweg';
import type { Avatar } from '../teile';
import type { Stand } from '../types';
import { AUSSCHNITT_KOPF, AvatarBild } from './avatar';
import { spiele } from './feder';
import { TruheIcon } from './Held';
import { AufgabeIcon, HakenIcon, SternIcon } from './icons';
import { salveAus } from './konfetti';
import { ton } from './ton';

/** `vorher`: the stars before this round. Each star won since flies in by itself, rings a step higher than the one before
 *  and bursts (22.12.2026); without it all stars just stand there. */
export function Sterne({ n, vorher = n, gross = false }: { n: number; vorher?: number; gross?: boolean }) {
  const reihe = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const uhren: number[] = [];
    for (let i = vorher; i < n; i++) {
      const stern = reihe.current?.children[i];
      const ab = 420 + (i - vorher) * 340;
      spiele(stern, [{ opacity: 0, transform: 'translateY(-60px) scale(2.6) rotate(-50deg)' }, { opacity: 1, transform: 'none' }], { steif: 360, daempfung: 21 }, { delay: ab });
      uhren.push(
        window.setTimeout(() => {
          ton('stern', i - vorher);
          salveAus(stern ?? null, 22, true);
        }, ab + 130),
      );
    }
    return () => uhren.forEach((t) => window.clearTimeout(t));
  }, [n, vorher]);
  return (
    <span ref={reihe} className={`lq-sterne ${gross ? 'gross' : ''}`} role="img" aria-label={`${n} von 3 Sternen`}>
      {[0, 1, 2].map((i) => (
        <span key={i} className={i < n ? 'an' : ''} aria-hidden>
          <SternIcon />
        </span>
      ))}
    </span>
  );
}

const zaehlerVon = (id: string) => TAGESAUFGABEN.find((t) => t.id === id)?.zaehler ?? '';

/** „Dein Weg heute“ (23.12.2026): the three daily tasks as stops of a path the child's hero walks, the same for the whole
 *  class; the server pays them with the round. `kurz`: one line where there is little room (the dock of the map, karte.css), else
 *  with every task in words. `schritt`: what the button beside it starts, so the line names the task this step serves. */
export function TagesPfad({ stand, avatar, kurz = false, schritt }: { stand: Stand; avatar: Avatar; kurz?: boolean; schritt?: Schritt }) {
  const w = tagesWeg(stand.aufgaben, heute());
  const offen = w.halte.filter((h) => !h.ok);
  const jetzt = (schritt && offen.find((h) => dient(schritt, TAGESAUFGABEN.find((t) => t.id === h.id)!))) || offen[0];
  return (
    <div className={`lq-tagespfad${kurz ? ' kurz' : ''}`}>
      <div className="lq-tagespfad-weg" aria-hidden>
        <span className="lq-tagespfad-linie">
          <span style={{ width: `${(100 * w.fertig) / 3}%` }} />
        </span>
        {w.halte.map((h, i) => (
          <span key={h.id} className={`lq-tagespfad-halt${h.ok ? ' ok' : h === jetzt ? ' dran' : ''}`} style={{ left: `${(100 * (i + 1)) / 3}%` }}>
            {h.ok ? <HakenIcon /> : <AufgabeIcon art={zaehlerVon(h.id)} />}
          </span>
        ))}
        <span className="lq-tagespfad-held" style={{ left: `${(100 * w.fertig) / 3}%` }}>
          <AvatarBild avatar={{ ...avatar, hintergrund: '', begleiter: '', werkzeug: '' }} ausschnitt={AUSSCHNITT_KOPF} />
        </span>
      </div>
      <span className={`lq-tagespfad-ziel${w.fertig === 3 ? ' ok' : ''}`} aria-hidden>
        <SymbolMuenze groesse={22} />
        {w.bonus}
      </span>
      {kurz && (
        <span className="lq-tagespfad-text">
          {jetzt ? (
            <>
              <span className="lq-unsichtbar">Dein Weg heute, {w.fertig} von 3 geschafft. Als Nächstes: </span>
              {jetzt.text}
              {jetzt.ziel > 1 && ` · ${jetzt.n} von ${jetzt.ziel}`}
            </>
          ) : (
            'Dein Weg für heute ist geschafft'
          )}
        </span>
      )}
      <TagesListe stand={stand} />
    </div>
  );
}

/** The three tasks in words, each with its coins. */
export function TagesListe({ stand }: { stand: Stand }) {
  return (
    <ol className="lq-tagespfad-liste">
      {tagesWeg(stand.aufgaben, heute()).halte.map((h) => (
        <li key={h.id} className={h.ok ? 'ok' : ''}>
          <span className="lq-aufgabe-icon" aria-hidden="true">
            {h.ok ? <HakenIcon /> : <AufgabeIcon art={zaehlerVon(h.id)} />}
          </span>
          <span className="lq-aufgabe-text">
            {h.text}
            {h.ok && <span className="lq-unsichtbar"> (geschafft)</span>}
            {!h.ok && h.ziel > 1 && (
              <small>
                {h.n} von {h.ziel}
              </small>
            )}
          </span>
          {/* With a coin, so it says what it is (decided in the Varianten-Labor 05.12.2026; before a bare „+15“). */}
          <small className="lq-gold-zahl lq-mit-muenze">
            <SymbolMuenze groesse={20} />+{AUFGABE_MUENZEN}
            <span className="lq-unsichtbar"> Münzen</span>
          </small>
        </li>
      ))}
    </ol>
  );
}

/** Stufe D, Teil 2: the class collects new stars together this week; only the sum, no ranking. */
/** The class task of the week as it stands today; null on servers without it. */
export function klassenAufgabe(stand: Stand) {
  const a = stand.klassenAufgabe;
  if (!a) return null;
  // A new week since the last answer of the server: nothing collected yet.
  const neu = a.woche !== wochenStart(heute());
  const sterne = neu ? 0 : a.sterne;
  return { ziel: a.ziel, sterne, geschafft: !neu && (a.geschafft || sterne >= a.ziel), eigene: neu ? 0 : (stand.sterneWoche ?? 0) };
}

/** `ohneTitel`: on a sheet that already says so. */
export function KlassenAufgabeBox({ stand, ohneTitel = false }: { stand: Stand; ohneTitel?: boolean }) {
  const a = klassenAufgabe(stand);
  if (!a) return null;
  const { sterne, geschafft, eigene } = a;
  return (
    <section className={ohneTitel ? 'lq-klassenaufgabe' : 'lq-box lq-klassenaufgabe'}>
      <div className="lq-zeile-zwischen">
        {!ohneTitel && <h2>Klassen-Aufgabe</h2>}
        <strong>{geschafft ? 'Geschafft!' : `${sterne} von ${mitZahl(a.ziel, 'Stern', 'Sternen')}`}</strong>
      </div>
      <div className="lq-balken" role="progressbar" aria-label="Sterne der Klasse diese Woche" aria-valuemin={0} aria-valuemax={a.ziel} aria-valuenow={Math.min(sterne, a.ziel)}>
        <span style={{ width: `${Math.min(100, (100 * sterne) / a.ziel)}%` }} />
      </div>
      <span className="lq-klein">
        {geschafft
          ? eigene > 0
            ? 'Ihr habt es zusammen geschafft – deine Truhe wartet beim Helden.'
            : 'Ihr habt es geschafft! Hol dir einen Stern, dann bekommst du auch eine Truhe.'
          : `Sammelt diese Woche zusammen Sterne. Geschafft gibt es eine Truhe für alle, die mitgemacht haben.${eigene > 0 ? ` Von dir: ${eigene}.` : ''}`}
      </span>
    </section>
  );
}

export function Wochenziel({ tage }: { tage: string[] }) {
  const w = woche(tage);
  return (
    <section className="lq-box lq-wochenziel">
      <div className="lq-zeile-zwischen">
        <h2>Wochenziel</h2>
        <strong>{w.diese >= WOCHENZIEL ? 'Wochenziel erreicht!' : `${w.diese} von ${WOCHENZIEL} Tagen`}</strong>
      </div>
      <div className="lq-tage">
        {wochenTage(tage, heute()).map((d) => (
          <span key={d.tag} className={`${d.gelernt ? 'ok' : ''} ${d.heute ? 'heute' : ''}`} role="img" aria-label={`${d.label}${d.gelernt ? ', gelernt' : ''}${d.heute ? ', heute' : ''}`}>
            {d.label}
          </span>
        ))}
      </div>
      <span className="lq-klein">Wochenenden und Ferien setzen nichts zurück.</span>
    </section>
  );
}

/** Stars toward the next chest (je 3 eine Truhe), and the chests waiting. */
export function TruhenFortschritt({ rest, truhen, onOeffnen }: { rest: number; truhen: number; onOeffnen: () => void }) {
  const fehlen = STERNE_JE_TRUHE - rest;
  return (
    <section className="lq-box lq-truhen-fortschritt">
      <span className="lq-truhen-icon">
        <TruheIcon />
      </span>
      <div>
        <h2>{truhen > 1 ? `${truhen} Truhen warten` : truhen ? 'Eine Truhe wartet' : 'Nächste Truhe'}</h2>
        <TruhenSterne rest={rest} />
        <span className="lq-klein">
          {truhen > 0 ? 'Bis zur nächsten noch' : 'Noch'} {mitZahl(fehlen, 'Stern', 'Sterne')}
        </span>
      </div>
      {truhen > 0 && (
        <button type="button" className="lq-knopf lq-gold lq-klein-knopf" onClick={onOeffnen}>
          Öffnen
        </button>
      )}
    </section>
  );
}

/** The stars collected toward the next chest. */
export function TruhenSterne({ rest }: { rest: number }) {
  return (
    <span className="lq-sterne" role="img" aria-label={`${rest} von ${STERNE_JE_TRUHE} Sternen bis zur nächsten Truhe`}>
      {Array.from({ length: STERNE_JE_TRUHE }, (_, i) => (
        <span key={i} className={i < rest ? 'an' : ''} aria-hidden>
          <SternIcon />
        </span>
      ))}
    </span>
  );
}
