// The Korrekturbogen as it is previewed and printed: two identical slips on an A4 page to cut apart (one when the test
// has many tasks). Rendered instead of the sheet when "Korrekturbogen" is chosen in the print dialog.
import { useMemo } from 'react';
import { pointText } from '../model/language';
import type { Doc } from '../model/types';
import { grading, type Grading } from './grading';

/** More tasks than this and one slip takes the whole page. */
const TWO_UP_ROWS = 14;

function Slip({ g, title }: { g: Grading; title: string }) {
  const lang = g.language > 0;
  return (
    <section className="grading-slip">
      <header className="grading-head">
        <div>
          <h2>Korrekturbogen</h2>
          <p>{title}</p>
        </div>
        <p className="grading-name">
          Name <span />
        </p>
      </header>
      <table className="grading-table">
        <thead>
          <tr>
            <th scope="col">Aufgabe</th>
            <th scope="col">Kompetenz</th>
            <th scope="col" className="is-num">
              {lang ? 'Inhalt' : 'Punkte'}
            </th>
            {lang && (
              <th scope="col" className="is-num">
                Sprache
              </th>
            )}
            <th scope="col" className="is-num">
              erreicht
            </th>
          </tr>
        </thead>
        <tbody>
          {g.rows.map((r, i) => (
            <tr key={i}>
              <td>
                <b>{r.label}</b> {r.prompt}
              </td>
              <td>{r.competence}</td>
              <td className="is-num">{pointText(r.points)}</td>
              {lang && <td className="is-num">{r.langPoints ? pointText(r.langPoints) : ''}</td>}
              <td className="grading-blank" />
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" colSpan={2}>
              Summe
            </th>
            <td className="is-num">{pointText(g.content)}</td>
            {lang && <td className="is-num">{pointText(g.language)}</td>}
            <td className="grading-blank" />
          </tr>
        </tfoot>
      </table>
      <div className="grading-grades" aria-label="Notenschlüssel">
        {g.ranges.map((r) => (
          <div key={r.grade}>
            <b>{r.grade}</b>
            <span>{r.from === r.to ? pointText(r.from) : `${pointText(r.to)}–${pointText(r.from)}`}</span>
          </div>
        ))}
      </div>
      <div className="grading-sign">
        <p>
          Punkte <span /> / {pointText(g.total)}
        </p>
        <p>
          Note <span />
        </p>
        <p className="is-wide">
          Bemerkung <span />
        </p>
      </div>
    </section>
  );
}

export function GradingSheets({ doc, title, names, zoom }: { doc: Doc; title: string; names: ReadonlyMap<string, string>; zoom: number }) {
  const g = useMemo(() => grading(doc, names), [doc, names]);
  const two = g.rows.length <= TWO_UP_ROWS;
  return (
    <main className="canvas grading-canvas">
      <div className="pages">
        <div className="page-frame">
          <div className="grading-page" style={{ zoom }}>
            <Slip g={g} title={title} />
            {two && <div className="grading-cut" aria-hidden="true" />}
            {two && <Slip g={g} title={title} />}
          </div>
        </div>
      </div>
    </main>
  );
}
