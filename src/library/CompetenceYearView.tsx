// „Kompetenzen im Jahr“ in the year plan: the areas of the Bildungsplan × the modules of a grade, with the gaps and
// the areas that come back in several modules; printable on A4 (competenceyear.ts).
import type { CSSProperties } from 'react';
import { ArrowLeft, CalendarRange, Printer } from 'lucide-react';
import { Icon } from '../icons';
import type { Doc, Page } from '../model/types';
import { SheetPage } from '../sheet/SheetPage';
import { competenceYear, type CompetenceYear, type YearCompetence, type YearRow } from './competenceyear';
import { MeasuredPages } from './ModulePrint';
import { footerFor } from './model';
import type { Library, Module } from './types';
import './module.css';

const modulesText = (n: number) => `${n} ${n === 1 ? 'Modul' : 'Modulen'}`;

/** One line about the year: how many areas of the plan come up, the gaps, the areas in several modules. */
export function yearSummary(y: CompetenceYear): string {
  const parts: string[] = [];
  const plan = y.rows.filter((r) => r.fromPlan).length;
  if (y.template) parts.push(`${plan - y.gaps.length} von ${plan} Bereichen des Bildungsplans kommen in den Kompetenzrastern vor`);
  else parts.push(`${y.rows.filter((r) => r.domain).length} Bereiche aus den Kompetenzrastern`);
  if (y.gaps.length) parts.push(`${y.gaps.length === 1 ? 'eine Lücke' : `${y.gaps.length} Lücken`}`);
  if (y.repeated.length) parts.push(`${y.repeated.length === 1 ? 'ein Bereich' : `${y.repeated.length} Bereiche`} in mehreren Modulen`);
  return parts.join(', ') + '.';
}

const label = (r: YearRow) => r.domain || 'Ohne Bereich';
const isGap = (r: YearRow) => r.fromPlan && r.count === 0;
const tagOf = (r: YearRow) => (isGap(r) ? 'Lücke' : r.domain && r.count >= 2 ? `in ${modulesText(r.count)}` : '');
const compTitle = (x: YearCompetence) => (x.lessons ? `Stunde ${x.lessons}` : 'Noch in keiner Stunde');

interface SectionProps {
  lib: Library;
  subject: string;
  grade: number;
  onOpenModule(m: Module): void;
  onPrint(): void;
}

export function CompetenceYearSection({ lib, subject, grade, onOpenModule, onPrint }: SectionProps) {
  const y = competenceYear(lib, subject, grade);
  if (!y.modules.length) return null;
  const open = y.rows.some((r) => r.cells.some((c) => c.some((x) => !x.lessons)));
  return (
    <section className="mod-section ky" aria-labelledby="yp-comp-h">
      <div className="ky-head">
        <h2 id="yp-comp-h" className="mod-h2">
          Kompetenzen im Jahr
        </h2>
        {y.total > 0 && (
          <button type="button" className="btn btn-secondary ui-btn" onClick={onPrint}>
            <Icon icon={Printer} />
            Kompetenzen drucken
          </button>
        )}
      </div>
      {y.total === 0 ? (
        <div className="mod-empty">
          <p>Noch keine Kompetenzraster in Klasse {grade}. Trag sie im Modul unter „Kompetenzraster“ ein, dann zeigt sich hier, welche Bereiche des Bildungsplans das Jahr abdeckt.</p>
        </div>
      ) : (
        <>
          <p className="mod-hint">
            {yearSummary(y)} Je Bereich die Kompetenzen der Module{open ? '; gestrichelt: noch in keiner Stunde' : ''}. Ein Klick auf ein Modul öffnet es.
          </p>
          <div className="yp-table-wrap">
            <table className="ky-table">
              <thead>
                <tr>
                  <th scope="col">Bereich</th>
                  {y.modules.map((m) => (
                    <th key={m.id} scope="col">
                      <button type="button" className="ky-module" onClick={() => onOpenModule(m)} title={`Modul ${m.number} öffnen`}>
                        <span className="yp-code">M{m.number}</span>
                        <span className="ky-module-name">{m.title}</span>
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {y.rows.map((r) => (
                  <tr key={label(r)} className={isGap(r) ? 'is-gap' : undefined}>
                    <th scope="row">
                      <span className="ky-domain">{label(r)}</span>
                      {tagOf(r) && <span className={'ky-tag' + (isGap(r) ? ' is-gap' : '')}>{tagOf(r)}</span>}
                    </th>
                    {r.cells.map((cell, i) => (
                      <td key={y.modules[i].id}>
                        {cell.map((x) => (
                          <span key={x.c.id} className={'ky-comp' + (x.lessons ? '' : ' is-open')} title={compTitle(x)}>
                            {x.c.area.trim() || 'ohne Namen'}
                          </span>
                        ))}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

/** Rough height of a printed row before it could be measured: the fullest cell, about 16 characters a line. */
const rowEstimate = (r: YearRow) => 18 + Math.max(2, ...r.cells.map((c) => c.reduce((h, x) => h + Math.ceil((x.c.area.length || 10) / 16), 0) * 15 + c.length * 6));

interface PrintProps {
  lib: Library;
  subject: string;
  grade: number;
  onClose(): void;
}

export function CompetenceYearPrint({ lib, subject, grade, onClose }: PrintProps) {
  const y = competenceYear(lib, subject, grade);
  const year = lib.settings.schoolYear;
  const doc: Doc = { icon: 'calendar', lang: 'de', help: false, footer: footerFor(lib.settings, subject), code: `K${grade} · Kompetenzen`, pages: [] };
  const page: Page = {
    title: `Kompetenzen im Jahr: ${subject}`,
    kicker: `Klasse ${grade}${year ? ` · Schuljahr ${year.name}` : ''}`,
    type: 'lehrkraft',
    form: 'allein',
    nameField: 'aus',
    blocks: [],
  };
  const cols = { gridTemplateColumns: `minmax(0, 1.25fr) repeat(${y.modules.length}, minmax(0, 1fr))` } as CSSProperties;
  return (
    <div className="app is-preview">
      <header className="topbar" data-noprint="1">
        <button type="button" className="iconbtn topbar-back" onClick={onClose} title="Zurück zum Jahresplan" aria-label="Zurück zum Jahresplan">
          <Icon icon={ArrowLeft} size={18} />
        </button>
        <div className="topbar-icon">
          <Icon icon={CalendarRange} size={20} />
        </div>
        <div className="topbar-name">
          <div className="topbar-title">Kompetenzen im Jahr drucken</div>
          <div className="topbar-place">
            {subject} · Klasse {grade}
          </div>
        </div>
        <button type="button" className="btn btn-primary ui-btn" onClick={() => window.print()}>
          <Icon icon={Printer} />
          <span className="btn-label">Drucken / PDF</span>
        </button>
      </header>
      <div className="workspace">
        <main className="canvas">
          <div className="pages">
            <MeasuredPages
              items={y.rows}
              estimate={rowEstimate}
              fallback={[760, 820]}
              scale={1}
              render={(rows, i) => (
                <SheetPage doc={doc} page={page} index={i} editing={false} hideForm>
                  <div className="ws-full">
                    {i === 0 && (
                      <p className="ws-text ky-intro">
                        {yearSummary(y)} Gestrichelt: noch in keiner Stunde.
                      </p>
                    )}
                    <div className="ky-ptable" data-rows="">
                      <div className="ky-prow is-head" style={cols}>
                        <div>Bereich</div>
                        {y.modules.map((m) => (
                          <div key={m.id}>
                            <b>M{m.number}</b> {m.title}
                          </div>
                        ))}
                      </div>
                      {rows.map((r) => (
                        <div key={label(r)} className={'ky-prow' + (isGap(r) ? ' is-gap' : '')} style={cols} data-row="">
                          <div className="ky-pdomain">
                            {label(r)}
                            {tagOf(r) && <span className="ky-ptag">{tagOf(r)}</span>}
                          </div>
                          {r.cells.map((cell, k) => (
                            <div key={y.modules[k].id}>
                              {cell.map((x) => (
                                <span key={x.c.id} className={'ky-pcomp' + (x.lessons ? '' : ' is-open')}>
                                  {x.c.area.trim() || 'ohne Namen'}
                                </span>
                              ))}
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>
                </SheetPage>
              )}
            />
          </div>
        </main>
      </div>
    </div>
  );
}
