// Paket 1 der Duolingo-Studie on the child's side (Varianten-Labor 06.12.2026): the weekly promise, the hats of the
// weekly goals and the card „Du gegen dich“ under Aufgaben → Woche, „Ich kann …“ after a station or a guard. Logic in
// src/lernquest/selbst.ts; what a device keeps in app/speicher.ts.
import { useState } from 'react';
import { ItemBild, ITEMS } from '../figuren';
import { heute, woche, wochenStart, WOCHENZIEL } from '../rules';
import { KEINE_REKORDE, selbstVergleich, wochenzieleGesamt, WOCHEN_MEILENSTEINE, ZUSAGE_TAGE, zusageDieseWoche } from '../selbst';
import type { Stand } from '../types';
import { ladeRekorde, ladeZusage, merkeZusage } from './speicher';

const tageText = (n: number) => `${n} ${n === 1 ? 'Tag' : 'Tage'}`;

/** „Wochenziel zusagen“: the child promises 3, 4 or 5 learning days this week and sees how far it got. The reward stays
 *  at the weekly goal; more is the child's own extra. */
export function WochenZusage({ kind, tage }: { kind: string; tage: string[] }) {
  const [z, setZ] = useState(() => zusageDieseWoche(ladeZusage(kind)));
  const diese = woche(tage).diese;
  if (z === null)
    return (
      <section className="lq-box lq-zusage">
        <h2>Dein Versprechen</h2>
        <p>An wie vielen Tagen lernst du diese Woche?</p>
        <div className="lq-zusage-wahl" role="group" aria-label="Lerntage diese Woche">
          {ZUSAGE_TAGE.map((n) => (
            <button
              key={n}
              type="button"
              className="lq-knopf lq-hell"
              onClick={() => {
                merkeZusage(kind, { woche: wochenStart(heute()), tage: n });
                setZ(n);
              }}
            >
              {tageText(n)}
            </button>
          ))}
        </div>
        <span className="lq-klein">Das Wochenziel bleibt bei {WOCHENZIEL} Tagen. Mehr ist dein eigenes Extra.</span>
      </section>
    );
  const gehalten = diese >= z;
  return (
    <section className={`lq-box lq-zusage${gehalten ? ' gehalten' : ''}`}>
      <div className="lq-zeile-zwischen">
        <h2>Dein Versprechen</h2>
        <strong>{gehalten ? 'Gehalten!' : `${diese} von ${z} Tagen`}</strong>
      </div>
      <div className="lq-zusage-punkte" aria-hidden>
        {Array.from({ length: z }, (_, i) => (
          <span key={i} className={i < diese ? 'an' : ''} />
        ))}
      </div>
      <span className="lq-klein">{gehalten ? 'Du hast gehalten, was du versprochen hast.' : `Noch ${tageText(z - diese)}. Du schaffst das.`}</span>
    </section>
  );
}

/** The hats of the weekly goals in a row: won ones in colour, the next one named. */
export function WochenHuete({ kind, tage }: { kind: string; tage: string[] }) {
  const g = wochenzieleGesamt(ladeRekorde(kind)?.wochen, tage).length;
  const naechster = WOCHEN_MEILENSTEINE.find((m) => g < m.n);
  return (
    <section className="lq-box lq-huete">
      <div className="lq-zeile-zwischen">
        <h2>Hüte für den Fuchs</h2>
        <strong>{g === 1 ? '1 Wochenziel' : `${g} Wochenziele`}</strong>
      </div>
      <ol>
        {WOCHEN_MEILENSTEINE.map((m) => {
          const item = ITEMS.find((i) => i.id === m.hut);
          const da = g >= m.n;
          return (
            <li key={m.n} className={da ? 'da' : ''} aria-label={`${m.name} beim ${m.n}. Wochenziel${da ? ', gewonnen' : ''}`}>
              {item && <ItemBild item={item} groesse={52} rahmen={false} />}
              <span>{m.n}.</span>
            </li>
          );
        })}
      </ol>
      <span className="lq-klein">{naechster ? `Beim ${naechster.n}. Wochenziel bekommt dein Fuchs ${naechster.akk}.` : 'Alle Hüte gesammelt!'}</span>
    </section>
  );
}

/** „Du gegen dich“: progress against oneself instead of a ranking (Hermes u. a. 2019). */
export function DuGegenDich({ kind, stand }: { kind: string; stand: Stand }) {
  const v = selbstVergleich(stand.tage, stand.leitner);
  const r = ladeRekorde(kind) ?? KEINE_REKORDE;
  const ziele = wochenzieleGesamt(r.wochen, stand.tage).length;
  return (
    <section className="lq-box lq-selbst">
      <h2>Du gegen dich</h2>
      <dl>
        <div>
          <dt>Lerntage diese Woche</dt>
          <dd>
            {v.diese} <small>letzte Woche {v.letzte}</small>
          </dd>
        </div>
        <div>
          <dt>Diese Woche neu im Kopf</dt>
          <dd>
            {v.neuSitzt} <small>Rekord {Math.max(r.sitztWoche, v.neuSitzt)}</small>
          </dd>
        </div>
        <div>
          <dt>Wochenziele geschafft</dt>
          <dd>{ziele}</dd>
        </div>
        <div>
          <dt>Deine beste Woche</dt>
          <dd>{tageText(v.besteWoche)}</dd>
        </div>
        {r.serie > 0 && (
          <div>
            <dt>Längste Serie</dt>
            <dd>
              {r.serie} <small>richtig in Folge</small>
            </dd>
          </div>
        )}
      </dl>
    </section>
  );
}

/** The competences as a list, a tick where they sit. */
export function KannListe({ liste }: { liste: { text: string; ok: boolean }[] }) {
  return (
    <ul className="lq-kann-liste">
      {liste.map((k) => (
        <li key={k.text} className={k.ok ? 'ok' : ''}>
          <span className="lq-kann-marke" aria-hidden>
            {k.ok && (
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            )}
          </span>
          <span className="lq-kann-text">{k.text}</span>
        </li>
      ))}
    </ul>
  );
}

/** „Das kannst du jetzt“ after a station or a guard. */
export function IchKann({ titel, liste }: { titel: string; liste: { text: string; ok: boolean }[] }) {
  return (
    <section className="lq-box lq-ich-kann" aria-label={titel}>
      <h2>{titel}</h2>
      <KannListe liste={liste} />
    </section>
  );
}
