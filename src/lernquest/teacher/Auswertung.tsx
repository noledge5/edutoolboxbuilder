// Stufe 4 on the teacher's page: progress per child and competence of a region (module), from the children's review
// cards. Same look as the competence tab of the handout evaluation (`EvaluationView`). Since 06.12.2026 the whole
// class can be downloaded as a table (CSV for Excel, `datenexport.ts`).
import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { Icon } from '../../icons';
import type { Library } from '../../library/types';
import { downloadBlob } from '../../storage/backup';
import { aufgabeKurz, BOX_SITZT, klassenAuswertung } from '../auswertung';
import { auswertungCsv, csvDateiname } from '../datenexport';
import { istExtraModul, regionLabel } from '../extra';
import type { KlasseInfo } from '../server';

const pct = (x: number | null) => (x === null ? '–' : `${Math.round(x * 100)} %`);
const tone = (x: number | null) => (x === null ? '' : x >= 0.8 ? ' is-good' : x >= 0.5 ? ' is-mid' : ' is-low');

export function Auswertung({ lib, klasse }: { lib: Library; klasse: KlasseInfo }) {
  const kinder = useMemo(() => klasse.kinder.filter((k) => !k.geloescht), [klasse]);
  // Every region at once (unlocked Extra-Pakete are regions too, one row per topic): the export takes them all. The
  // class object changes when the server answers.
  const regionen = useMemo(() => klassenAuswertung(lib, klasse.stunden, kinder), [lib, klasse.stunden, kinder]);
  const [wahl, setWahl] = useState('');
  const r = regionen.find((x) => x.m.id === wahl) ?? regionen[0];
  const m = r?.m;
  const herunterladen = () => downloadBlob(new Blob([auswertungCsv(kinder, regionen)], { type: 'text/csv;charset=utf-8' }), csvDateiname(klasse.name));

  return (
    <section className="lqt-card">
      <div className="lqt-head">
        <div>
          <h2>Fortschritt je Kompetenz</h2>
          <p className="lqt-hint">
            Aus dem Wiederholen jedes Kindes: Eine Übung „sitzt“, wenn sie mindestens zweimal hintereinander richtig war (Kasten {BOX_SITZT} von 5). Die Prozente sind der Anteil der Übungen einer Kompetenz, die sitzen; „–“ heißt noch nicht geübt. Die Zuordnung zur Kompetenz kommt aus den
            Aufgaben der Stunden; Fragen aus dem Fragenpool zählen für die Kompetenzen, die das Raster bei ihrer Stunde nennt (Feld „Stunde(n)“; leer: die Stunden, deren Aufgaben die Kompetenz verknüpfen). Sie bleibt auf diesem Gerät. Extra-Pakete haben keine Kompetenzen: Dort steht eine Zeile je Thema.
          </p>
        </div>
        <div className="lqt-actions">
          <button
            type="button"
            className="btn btn-secondary ui-btn"
            onClick={herunterladen}
            disabled={!kinder.length}
            title="CSV-Datei für Excel oder Numbers: eine Zeile je Kind mit Lerntagen, Wochenziel und dem Anteil, der je Kompetenz sitzt (alle Regionen)"
          >
            <Icon icon={Download} />
            Als Tabelle herunterladen
          </button>
        </div>
      </div>
      {!m || !r ? (
        <p className="lib-empty">Schalte zuerst Stunden frei.</p>
      ) : (
        <>
          {regionen.length > 1 && (
            <div className="lqt-filter">
              <select className="input" value={m.id} onChange={(e) => setWahl(e.target.value)} aria-label="Modul">
                {regionen.map(({ m: x }) => (
                  <option key={x.id} value={x.id}>
                    {regionLabel(x)}
                  </option>
                ))}
              </select>
            </div>
          )}
          {!r.zeilen.length && istExtraModul(m.id) && <p className="ev-empty">Die Extra-Pakete dieser Region haben noch keine freigegebenen Übungen.</p>}
          {!r.zeilen.length && !istExtraModul(m.id) && <p className="ev-empty">Keine Übung der freigeschalteten Stunden ist mit einer Kompetenz verknüpft. Im Arbeitsblatt im Panel einer Aufgabe unter „Kompetenz“ verknüpfen.</p>}
          <div className="ev-cards">
            {r.zeilen.map((z) => {
              const hilfe = kinder.filter((k) => z.kinder[k.id]?.hilfe);
              return (
                <section key={z.id} className="ev-card">
                  <div className="ev-card-head">
                    <b>{z.name}</b>
                    <span>
                      {z.aufgaben} {z.aufgaben === 1 ? 'Übung' : 'Übungen'}
                    </span>
                    <span className={'ev-share' + tone(z.anteil)}>{pct(z.anteil)} sitzt</span>
                  </div>
                  <div className="ev-students">
                    {kinder.map((k) => {
                      const x = z.kinder[k.id];
                      return (
                        <span key={k.id} className={'ev-chip' + tone(x?.anteil ?? null)} title={x ? `${x.geuebt} von ${x.aufgaben} geübt, ${x.sitzt} sitzen, ${x.wackelt} zuletzt falsch` : undefined}>
                          {k.name} {pct(x?.anteil ?? null)}
                        </span>
                      );
                    })}
                  </div>
                  {hilfe.length > 0 && (
                    <p className="ev-help">
                      <b>Brauchen Hilfe:</b> {hilfe.map((k) => k.name).join(', ')}
                    </p>
                  )}
                </section>
              );
            })}
          </div>
          {r.schwer.length > 0 && (
            <section className="ev-card lqt-schwer" aria-labelledby="lqt-schwer-titel">
              <div className="ev-card-head">
                <b id="lqt-schwer-titel">Diese Aufgaben fallen der Klasse schwer</b>
                <span>zuletzt falsch beantwortet</span>
              </div>
              <ol>
                {r.schwer.map((s) => (
                  <li key={s.key} title={`Zuletzt falsch: ${s.namen.join(', ')}`}>
                    <span>{aufgabeKurz(s.u)}</span>
                    <span className="ev-share is-low">
                      {s.falsch} von {s.geuebt}
                    </span>
                  </li>
                ))}
              </ol>
              <p className="lqt-hint">Gut für eine kurze Wiederholung im Unterricht. Gezählt ist die letzte Antwort jedes Kindes im Wiederholen; die Namen stehen im Tooltip.</p>
            </section>
          )}
          {r.ohneKompetenz > 0 && (
            <p className="lqt-hint">
              {r.ohneKompetenz === 1 ? '1 Übung ist keiner Kompetenz dieses Moduls zugeordnet und fehlt hier.' : `${r.ohneKompetenz} Übungen sind keiner Kompetenz dieses Moduls zugeordnet und fehlen hier.`}
            </p>
          )}
        </>
      )}
    </section>
  );
}
