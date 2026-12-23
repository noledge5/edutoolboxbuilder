// The hero's path (pfad.ts; 23.12.2026): every level brings coins or a chest, at every fourth a talent point with a real
// advantage in rounds and boss fights. Rewards wait until the child fetches them; talents can be moved any time.
import { useEffect, useRef, useState } from 'react';
import { heldenstufe, mitZahl, titel } from '../rules';
import { lohn, oeffnet, pfadOffen, TALENTE, TALENT_JE, TALENT_MAX, talentPunkte, talentSumme, type TalentId } from '../pfad';
import { lqText, pfadHolen, talenteSetzen } from '../server';
import type { Stand } from '../types';
import { SymbolStern, SymbolStufe } from '../figuren/symbole';
import { HerzIcon, Meldung, MuenzIcon, SeitenKopf, TruheIcon, type Aktion } from './Held';
import { salveAus } from './konfetti';
import { ton } from './ton';
import './dorfzwei.css';

const TalentIcon = ({ id }: { id: TalentId }) => (id === 'fleiss' ? <MuenzIcon /> : id === 'mut' ? <HerzIcon /> : id === 'glueck' ? <TruheIcon /> : <SymbolStufe groesse={28} />);

export function HeldenpfadSeite({ stand, aktion, setStand, onZurueck, onTruhe }: { stand: Stand; aktion: Aktion; setStand: (s: Stand) => void; onZurueck: () => void; onTruhe: () => void }) {
  const h = heldenstufe(stand.xp);
  const pfad = stand.pfad ?? 1;
  const offen = pfadOffen(pfad, h.stufe);
  const punkte = talentPunkte(h.stufe);
  const frei = punkte - talentSumme(stand.talente);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [geholt, setGeholt] = useState('');
  const knopf = useRef<HTMLDivElement>(null);
  const hier = useRef<HTMLLIElement>(null);
  useEffect(() => hier.current?.scrollIntoView?.({ block: 'center' }), []);

  const tun = async (f: () => Promise<void>) => {
    setBusy(true);
    setMsg('');
    try {
      await f();
    } catch (e) {
      setMsg(lqText(e));
    } finally {
      setBusy(false);
    }
  };
  const holen = () =>
    tun(async () => {
      const r = await aktion(pfadHolen);
      setStand(r.stand);
      setGeholt([r.muenzen ? `${r.muenzen} Münzen` : '', r.truhen ? mitZahl(r.truhen, 'Truhe', 'Truhen') : ''].filter(Boolean).join(' und '));
      ton('truhe');
      salveAus(knopf.current, 40, true);
    });
  const setzen = (id: TalentId, d: 1 | -1) =>
    tun(async () => {
      setStand(await aktion((t) => talenteSetzen(t, { ...stand.talente, [id]: (stand.talente?.[id] ?? 0) + d })));
      ton(d > 0 ? 'stern' : 'tipp');
    });

  const bis = Math.max(h.stufe + 8, 12);
  return (
    <div className="lqd-pfadseite">
      <SeitenKopf titel="Heldenpfad" onZurueck={onZurueck} kicker={`Heldenstufe ${h.stufe} · ${titel(h.stufe)}`} />
      <Meldung text={msg} />
      <div className="lqd-holen" ref={knopf}>
        {offen.stufen.length > 0 ? (
          <>
            <p>
              <b>{mitZahl(offen.stufen.length, 'Belohnung wartet', 'Belohnungen warten')}</b>
              <span>{[offen.muenzen ? `${offen.muenzen} Münzen` : '', offen.truhen ? mitZahl(offen.truhen, 'Truhe', 'Truhen') : ''].filter(Boolean).join(' und ')}</span>
            </p>
            <button type="button" className="lq-knopf lq-gold" disabled={busy} aria-busy={busy} onClick={() => void holen()}>
              Abholen
            </button>
          </>
        ) : (
          <>
            <p role="status">
              <b>{geholt ? `${geholt} geholt!` : `Weiter zu Stufe ${h.stufe + 1}`}</b>
              <span>Mit jeder Runde sammelst du Erfahrung.</span>
            </p>
            {geholt && stand.truhen > 0 && (
              <button type="button" className="lq-knopf lq-gold" onClick={onTruhe}>
                Truhe öffnen
              </button>
            )}
          </>
        )}
      </div>

      <section className="lq-box">
        <div className="lq-zeile-zwischen">
          <h2>Talente</h2>
          <strong>{frei > 0 ? mitZahl(frei, 'Punkt frei', 'Punkte frei') : punkte ? 'alle verteilt' : `ab Stufe ${TALENT_JE}`}</strong>
        </div>
        <p className="lq-klein">Alle {TALENT_JE} Stufen bekommst du einen Punkt. Du kannst jederzeit umverteilen.</p>
        <ul className="lqd-talente">
          {TALENTE.map((t) => {
            const n = stand.talente?.[t.id] ?? 0;
            return (
              <li key={t.id} className={n ? 'an' : ''}>
                <TalentIcon id={t.id} />
                <span>
                  <b>{t.name}</b>
                  <small>{t.text}</small>
                </span>
                <span className="lqd-talent-wahl">
                  <button type="button" aria-label={`${t.name}: einen Punkt weniger`} disabled={busy || n < 1} onClick={() => void setzen(t.id, -1)}>
                    −
                  </button>
                  <span aria-label={`${n} von ${TALENT_MAX} Punkten`} role="img">
                    {Array.from({ length: TALENT_MAX }, (_, i) => (
                      <i key={i} className={i < n ? 'an' : ''} />
                    ))}
                  </span>
                  <button type="button" aria-label={`${t.name}: einen Punkt mehr`} disabled={busy || n >= TALENT_MAX || frei < 1} onClick={() => void setzen(t.id, 1)}>
                    +
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <ol className="lqd-pfad" aria-label="Stufen und Belohnungen">
        {Array.from({ length: bis - 1 }, (_, i) => bis - i).map((s) => {
          const l = lohn(s);
          const auf = oeffnet(s);
          const lage = s > h.stufe ? 'spaeter' : s > Math.max(1, pfad) ? 'offen' : 'geholt';
          return (
            <li key={s} ref={s === h.stufe ? hier : undefined} className={`${lage}${s === h.stufe ? ' hier' : ''}`} aria-current={s === h.stufe ? 'step' : undefined}>
              <span className="lqd-pfad-stufe">{s}</span>
              <span className="lqd-pfad-lohn">
                <b>
                  {l.truhe ? <TruheIcon /> : <MuenzIcon />}
                  {l.truhe ? '1 Truhe' : `${l.muenzen} Münzen`}
                </b>
                {l.talent && (
                  <b>
                    <SymbolStern groesse={22} />1 Talentpunkt
                  </b>
                )}
                {auf.map((a) => (
                  <small key={a}>{a}</small>
                ))}
              </span>
              <span className="lqd-pfad-lage">{lage === 'geholt' ? 'geholt' : lage === 'offen' ? 'bereit' : ''}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
