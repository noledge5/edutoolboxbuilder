// Year plan of a subject and grade: the school year as a strip of weeks with the modules on it, the modules with their
// weeks and start, and every week in a list; printable on A4. Redesigned 26.11.2026 (Dose, stage 3).
import { useId, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { ArrowLeft, CalendarPlus, CalendarRange, ChevronRight, GripVertical, MoreHorizontal, PackageOpen, Printer, Settings2, Sparkles, Undo2, Users, UsersRound } from 'lucide-react';
import { YearPlanAiDialog } from '../ai/YearPlanAiDialog';
import { NumberField } from '../editor/fields';
import { Menu } from '../editor/TopBar';
import { Icon } from '../icons';
import type { Doc, Page } from '../model/types';
import { SheetPage } from '../sheet/SheetPage';
import { topicIcon } from '../topicIcons';
import { PrintFrame } from './ModulePrint';
import { CompetenceYearPrint, CompetenceYearSection } from './CompetenceYearView';
import { footerFor, lessonsOf, modulesOf, progressOf, progressText, subjectsOf } from './model';
import type { ParsedPackage } from './package';
import { follow, useFlip } from './drag';
import { PlanImportDialog } from './PlanImportDialog';
import { SettingsDialog } from '../shell/SettingsDialog';
import type { Library, Module, Settings } from './types';
import { useUndo } from './useUndo';
import { fieldsOf, wordCount } from './wordfields';
import { addDays, BW_2026_27, dayText, freeWeeks, moveModule, planModules, planOverlaps, schoolWeekCount, schoolWeeks, schoolWeeksBetween, type PlannedModule, type PlanWeek } from './yearplan';
import './board.css';
import './module.css';

// The printed plan keeps its colours per module; on screen a module is its code and the subject's tint.
const MODULE_COLORS = ['accent-3', 'accent', 'accent-2', 'accent-4', 'accent-5', 'accent-6', 'accent-7'];
const moduleVars = (k: number) => {
  const r = MODULE_COLORS[k % MODULE_COLORS.length];
  return {
    '--m-bg': `var(--color-${r}-100)`,
    '--m-dot': `var(--color-${r}-600)`,
    '--m-fg': `var(--color-${r}-800)`,
  } as CSSProperties;
};

interface YearPlanViewProps {
  lib: Library;
  subject: string;
  grade: number;
  onBack(): void;
  onChangeModule(m: Module): void;
  onOpenModule(m: Module): void;
  onSetSchoolYear(): void;
  /** Planned together with colleagues on this device (ADR 0002). */
  shared?: boolean;
  /** Opens „Gemeinsam planen“ (absent while the sync per curriculum is not there). */
  onShare?(): void;
  onSaveSettings(s: Settings): void;
  /** The curriculum's Figurenrunde (also to start one where the sidebar has no link yet). */
  onOpenFiguren(): void;
  onExport(): void;
  onImport(pkg: ParsedPackage): void;
}

/** Which planned modules cover a week. */
const modulesInWeek = (planned: PlannedModule[], i: number, weeks: PlanWeek[]) => (weeks[i].holiday ? [] : planned.filter((p) => p.first <= i && i <= p.last));

const addFriday = (monday: string) => {
  const t = Date.parse(monday + 'T00:00:00Z') + 4 * 86_400_000;
  return new Date(t).toISOString().slice(0, 10);
};

const MONTHS = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
/** The month a week belongs to: the month of its Thursday. */
const monthOf = (w: PlanWeek) => Number(addDays(w.monday, 3).slice(5, 7)) - 1;

/** Runs of weeks that belong together: months for the head of the strip, holidays for its hatched columns. */
function runs<T>(weeks: PlanWeek[], key: (w: PlanWeek) => T | null): { key: T; first: number; last: number }[] {
  const out: { key: T; first: number; last: number }[] = [];
  weeks.forEach((w, i) => {
    const k = key(w);
    if (k === null) return;
    const prev = out.at(-1);
    if (prev && prev.key === k && prev.last === i - 1) prev.last = i;
    else out.push({ key: k, first: i, last: i });
  });
  return out;
}

const todayIso = () => new Date().toISOString().slice(0, 10);

const weeksText = (n: number) => `${n} ${n === 1 ? 'Woche' : 'Wochen'}`;
/** The longest a module can be, as in the table. */
const MAX_WEEKS = 40;

/** A drag in the year strip: where the module would go, or how long it would be. */
type Drag = { kind: 'move'; id: string; to: number } | { kind: 'size'; id: string; weeks: number };

export function YearPlanView(p: YearPlanViewProps) {
  /** The print view open: the plan or „Kompetenzen im Jahr“. */
  const [printing, setPrinting] = useState<'plan' | 'kompetenzen' | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [claudeOpen, setClaudeOpen] = useState(false);
  const year = p.lib.settings.schoolYear;
  const modules = modulesOf(p.lib, p.subject, p.grade);
  const weeks = year ? schoolWeeks(year) : [];
  const planned = planModules(modules, weeks);
  const colorOf = new Map(modules.map((m, k) => [m.id, k]));
  const total = schoolWeekCount(weeks);
  const used = modules.reduce((n, m) => n + m.weeks, 0);
  const planCount = modules.filter((m) => m.weeks > 0).length;
  const overlaps = planOverlaps(planned, weeks);
  const free = freeWeeks(planned, weeks);
  const progress = new Map(modules.map((m) => [m.id, progressOf(lessonsOf(p.lib, m.id))]));
  const onlyPlanned = (m: Module) => progress.get(m.id)!.done === 0;

  // Changes made here, taken back one by one with „Rückgängig“ or ⌘Z.
  const undo = useUndo(p.onChangeModule);
  const commit = (changed: Module[], text: string, key = '') => undo.commit(changed, modules, text, key);

  if (printing === 'plan' && year) return <YearPlanPrint {...p} weeks={weeks} planned={planned} colorOf={colorOf} onlyPlanned={onlyPlanned} onClose={() => setPrinting(null)} />;
  if (printing === 'kompetenzen') return <CompetenceYearPrint lib={p.lib} subject={p.subject} grade={p.grade} onClose={() => setPrinting(null)} />;

  return (
    <div className="board mod yp">
      <main className="board-main mod-main">
        <header className="board-band mod-band">
          <div className="mod-band-head">
            <span className="mod-icon" aria-hidden="true">
              <Icon icon={CalendarRange} size={28} />
            </span>
            <div className="board-band-text">
              <nav className="mod-crumbs" aria-label="Pfad">
                <span>{p.subject}</span>
                <Icon icon={ChevronRight} size={14} />
                <button type="button" onClick={p.onBack}>
                  Klasse {p.grade}
                </button>
                <Icon icon={ChevronRight} size={14} />
                <span aria-current="page">Jahresplan</span>
              </nav>
              <h1 className="board-title mod-title">{year ? `Schuljahr ${year.name}` : 'Jahresplan'}</h1>
            </div>
          </div>
          <div className="mod-band-foot">
            {year && (
              <p className="board-meta">
                <span>
                  {total} Schulwochen vom {dayText(year.start, true)} bis {dayText(year.end, true)}
                </span>
                <span>
                  verplant: {used} {used === 1 ? 'Woche' : 'Wochen'} in {planCount} {planCount === 1 ? 'Modul' : 'Modulen'}
                </span>
                <span className={used > total ? 'is-over' : undefined}>{used > total ? `${used - total} Wochen zu viel` : `frei: ${free}`}</span>
              </p>
            )}
            {overlaps.length > 0 && (
              <p className="yp-warn" role="status">
                {overlaps.map((o) => `Modul ${o.a} und ${o.b} überschneiden sich (${o.kw})`).join('; ')}. Leg den Beginn des späteren Moduls hinter das Ende des früheren oder lass ihn leer.
              </p>
            )}
            <div className="board-actions">
              <button type="button" className="btn btn-secondary ui-btn" title="Schuljahr und Ferien" onClick={() => setSettingsOpen(true)}>
                <Icon icon={Settings2} />
                <span className="btn-label">Schuljahr und Ferien</span>
              </button>
              {p.onShare && (
                <button type="button" className={'btn btn-secondary ui-btn' + (p.shared ? ' is-shared' : '')} onClick={p.onShare} title="Mit Kolleg:innen über einen Code gemeinsam planen">
                  <Icon icon={Users} />
                  <span className="btn-label">{p.shared ? 'Gemeinsam geplant' : 'Gemeinsam planen'}</span>
                </button>
              )}
              <button type="button" className="btn btn-secondary ui-btn" onClick={() => setClaudeOpen(true)} title="Claude entwirft den Jahresplan mit Modulen, Kompetenzen und geplanten Stunden">
                <Icon icon={Sparkles} />
                <span className="btn-label">Mit KI bauen</span>
              </button>
              <Menu
                label="Mehr"
                icon={MoreHorizontal}
                items={[
                  {
                    label: 'Importieren …',
                    icon: CalendarPlus,
                    onClick: () => setImportOpen(true),
                  },
                  {
                    label: 'Als Stundenpaket sichern',
                    icon: PackageOpen,
                    onClick: p.onExport,
                  },
                  {
                    label: 'Figurenrunde',
                    icon: UsersRound,
                    onClick: p.onOpenFiguren,
                  },
                ]}
              />
              <button type="button" className="btn btn-primary ui-btn" disabled={!year} onClick={() => setPrinting('plan')}>
                <Icon icon={Printer} />
                Drucken
              </button>
            </div>
          </div>
        </header>

        {!year && (
          <div className="mod-empty">
            <p>Für den Jahresplan fehlt noch das Schuljahr mit den Ferien.</p>
            <div className="mod-empty-actions">
              <button type="button" className="btn btn-primary ui-btn" onClick={p.onSetSchoolYear}>
                Schuljahr {BW_2026_27.name} (Baden-Württemberg) eintragen
              </button>
              <button type="button" className="btn btn-secondary ui-btn" onClick={() => setSettingsOpen(true)}>
                Selbst eintragen …
              </button>
            </div>
          </div>
        )}

        {year && modules.length > 0 && (
          <YearStrip weeks={weeks} modules={modules} onlyPlanned={onlyPlanned} onOpenModule={p.onOpenModule} onCommit={commit} undoText={undo.last} onUndo={undo.undo} said={undo.said} />
        )}

        <section className="mod-section" aria-labelledby="yp-modules-h">
          <h2 id="yp-modules-h" className="mod-h2">
            Module
          </h2>
          {modules.length > 0 ? (
            <>
              <p className="mod-hint">
                Die Module folgen in der Reihenfolge ihrer Nummer aufeinander; Ferienwochen werden übersprungen. Reihenfolge und Dauer lassen sich oben im Jahr ziehen oder hier eintragen. Ein
                Beginn legt fest, ab wann ein Modul läuft; wer das Modul verschiebt, löst es davon. Module, die erst geplant und noch nicht ausgearbeitet sind, erscheinen blasser.
              </p>
              <div className="yp-table-wrap">
                <table className="yp-table">
                  <thead>
                    <tr>
                      <th scope="col">Modul</th>
                      <th scope="col">Stunden</th>
                      <th scope="col">Wochen</th>
                      <th scope="col">Beginn</th>
                      <th scope="col">Zeitraum</th>
                    </tr>
                  </thead>
                  <tbody>
                    {modules.map((m) => {
                      const pl = planned.find((x) => x.module.id === m.id);
                      return (
                        <tr key={m.id} className={onlyPlanned(m) ? 'is-planned' : undefined}>
                          <th scope="row">
                            <button type="button" className="yp-module-link" onClick={() => p.onOpenModule(m)}>
                              <Icon icon={topicIcon(m.icon)} size={16} />
                              <span className="yp-code">M{m.number}</span>
                              <span className="yp-module-name">{m.title}</span>
                            </button>
                            {m.textbook && <span className="yp-book">{m.textbook}</span>}
                            {fieldsOf(m).length > 0 && (
                              <span className="yp-book yp-fields" title={`${wordCount(fieldsOf(m))} Wörter`}>
                                Wortfelder: {fieldsOf(m)
                                  .map((f) => f.name.trim() || 'ohne Namen')
                                  .join(' · ')}
                              </span>
                            )}
                          </th>
                          <td className="yp-progress" data-label="Stunden">
                            {progressText(progress.get(m.id)!)}
                          </td>
                          <td className="yp-weeks-cell" data-label="Wochen">
                            <NumberField
                              label="Wochen"
                              value={m.weeks}
                              min={0}
                              max={40}
                              onChange={(weeks) => commit([{ ...m, weeks, updatedAt: Date.now() }], `M${m.number} „${m.title}“: ${weeksText(weeks)}`, 'weeks:' + m.id)}
                            />
                          </td>
                          <td className="yp-start" data-label="Beginn">
                            <input
                              className="input"
                              type="date"
                              aria-label={`Beginn von Modul ${m.number}`}
                              value={m.start}
                              onChange={(e) =>
                                commit(
                                  [{ ...m, start: e.target.value, updatedAt: Date.now() }],
                                  e.target.value ? `M${m.number} „${m.title}“ beginnt am ${dayText(e.target.value, true)}` : `M${m.number} „${m.title}“ folgt dem Modul davor`,
                                  'start:' + m.id,
                                )
                              }
                            />
                          </td>
                          <td className="yp-period" data-label="Zeitraum">
                            {pl && weeks.length ? (
                              <>
                                <span className="yp-kw-range">
                                  KW {weeks[pl.first].kw} bis {weeks[pl.last].kw}
                                </span>
                                <span className="yp-days">
                                  {dayText(weeks[pl.first].monday)} bis {dayText(addFriday(weeks[pl.last].monday))}
                                </span>
                                {pl.short && <span className="yp-warn">passt nicht mehr ganz ins Schuljahr</span>}
                              </>
                            ) : m.weeks ? (
                              ''
                            ) : (
                              <span className="yp-unplanned">nicht eingeplant</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="mod-empty">
              <p>In diesem Jahrgang gibt es noch keine Module.</p>
              <div className="mod-empty-actions">
                <button type="button" className="btn btn-secondary ui-btn" onClick={() => setImportOpen(true)}>
                  <Icon icon={CalendarPlus} />
                  Jahresplan importieren
                </button>
                <button type="button" className="btn btn-secondary ui-btn" onClick={() => setClaudeOpen(true)}>
                  <Icon icon={Sparkles} />
                  Mit KI bauen
                </button>
              </div>
            </div>
          )}
        </section>

        <CompetenceYearSection lib={p.lib} subject={p.subject} grade={p.grade} onOpenModule={p.onOpenModule} onPrint={() => setPrinting('kompetenzen')} />

        {year && (
          <section className="mod-section" aria-labelledby="yp-weeks-h">
            <h2 id="yp-weeks-h" className="mod-h2">
              Woche für Woche
            </h2>
            <div className="yp-table-wrap">
              <table className="ypw">
                <thead>
                  <tr>
                    <th scope="col">KW</th>
                    <th scope="col">Datum</th>
                    <th scope="col">Unterricht</th>
                  </tr>
                </thead>
                <tbody>
                  {weeks.map((w, i) => {
                    const here = modulesInWeek(planned, i, weeks);
                    return (
                      <tr key={w.monday} className={w.holiday ? 'is-holiday' : undefined}>
                        <td className="ypw-kw">{w.kw}</td>
                        <td className="ypw-dates">
                          {dayText(w.monday)} bis {dayText(addFriday(w.monday))}
                        </td>
                        <td className="ypw-what">
                          {w.holiday ? (
                            <span className="ypw-holiday">{w.holiday}</span>
                          ) : (
                            here.map((x) => (
                              <span key={x.module.id} className={'ypw-chip' + (onlyPlanned(x.module) ? ' is-planned' : '')}>
                                <span className="yp-code">M{x.module.number}</span>
                                {x.module.title}
                              </span>
                            ))
                          )}
                          {!w.holiday && w.days < 5 && w.days > 0 && <span className="ypw-short">{w.days} Schultage</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
      {settingsOpen && <SettingsDialog settings={p.lib.settings} subjects={subjectsOf(p.lib)} onSave={p.onSaveSettings} onClose={() => setSettingsOpen(false)} />}
      {importOpen && (
        <PlanImportDialog
          lib={p.lib}
          subject={p.subject}
          grade={p.grade}
          onImport={(pkg) => {
            setImportOpen(false);
            p.onImport(pkg);
          }}
          onClose={() => setImportOpen(false)}
        />
      )}
      {claudeOpen && (
        <YearPlanAiDialog
          lib={p.lib}
          subject={p.subject}
          grade={p.grade}
          onApply={(pkg) => {
            setClaudeOpen(false);
            p.onImport(pkg);
          }}
          onClose={() => setClaudeOpen(false)}
        />
      )}
    </div>
  );
}

/** The school year as a strip: a column per week, the months on top, holidays hatched, one row per module with its
 *  weeks as a bar, and a line at this week. A module moves up or down by its grip (or its bar), and gets longer or
 *  shorter by the right edge of its bar; the keyboard does both on the grip and the edge. */
function YearStrip({
  weeks,
  modules,
  onlyPlanned,
  onOpenModule,
  onCommit,
  undoText,
  onUndo,
  said,
}: {
  weeks: PlanWeek[];
  /** The modules in plan order. */
  modules: Module[];
  onlyPlanned(m: Module): boolean;
  onOpenModule(m: Module): void;
  onCommit(changed: Module[], text: string, key?: string): void;
  /** The change „Rückgängig“ would take back, empty when there is none. */
  undoText: string;
  onUndo(): void;
  said: string;
}) {
  const stripRef = useRef<HTMLDivElement>(null);
  const hintId = useId();
  const [drag, setDrag] = useState<Drag | null>(null);
  // While dragging, the strip shows the plan as it would be; it is saved when the pointer lets go.
  const draft = !drag ? modules : drag.kind === 'move' ? moveModule(modules, drag.id, drag.to) : modules.map((m) => (m.id === drag.id ? { ...m, weeks: drag.weeks } : m));
  const planned = planModules(draft, weeks);
  const rowOf = new Map(draft.map((m, i) => [m.id, i]));
  const shown = new Map(draft.map((m) => [m.id, m]));
  const months = runs(weeks, monthOf);
  const holidays = runs(weeks, (w) => w.holiday || null);
  const today = todayIso();
  const now = weeks.findIndex((w) => w.monday <= today && today < addDays(w.monday, 7));
  const col = (i: number) => i + 2;

  const move = (m: Module, to: number, key = '') => {
    const next = moveModule(modules, m.id, to);
    const changed = next.filter((x) => !modules.includes(x));
    const at = next.findIndex((x) => x.id === m.id);
    onCommit(changed, `„${m.title}“ ist jetzt Modul ${at + 1}${m.start && !next[at].start ? ', ohne festen Beginn' : ''}`, key);
  };
  const resize = (m: Module, w: number, key = '') => {
    if (w !== m.weeks) onCommit([{ ...m, weeks: w, updatedAt: Date.now() }], `M${m.number} „${m.title}“: ${weeksText(w)}`, key);
  };

  const startMove = (e: ReactPointerEvent<HTMLElement>, m: Module) => {
    const strip = stripRef.current;
    if (e.button !== 0 || !strip) return;
    const from = modules.indexOf(m);
    let to = from;
    follow(e, {
      // On a bar a finger rests a moment first, so swiping over the plan still scrolls; the grip moves at once.
      delay: e.pointerType === 'touch' && !e.currentTarget.classList.contains('yp-grip') ? 350 : 0,
      start: () => setDrag({ kind: 'move', id: m.id, to }),
      move: (_x, y) => {
        // The head row and the module rows are equally high.
        const r = strip.getBoundingClientRect();
        const next = Math.max(0, Math.min(modules.length - 1, Math.floor(((y - r.top) / r.height) * (modules.length + 1)) - 1));
        if (next === to) return;
        to = next;
        setDrag({ kind: 'move', id: m.id, to });
      },
      end: () => {
        setDrag(null);
        move(m, to);
      },
      cancel: () => setDrag(null),
    });
  };

  const startSize = (e: ReactPointerEvent<HTMLElement>, m: Module, pl: PlannedModule) => {
    const ticks = stripRef.current?.querySelector('.yp-ticks')?.getBoundingClientRect();
    if (e.button !== 0 || !ticks) return;
    const width = ticks.width / weeks.length;
    let w = m.weeks;
    follow(e, {
      start: () => setDrag({ kind: 'size', id: m.id, weeks: w }),
      move: (x) => {
        // The edge snaps to the nearest line between two weeks.
        const next = Math.min(MAX_WEEKS, schoolWeeksBetween(weeks, pl.first, Math.round((x - ticks.left) / width) - 1));
        if (next === w) return;
        w = next;
        setDrag({ kind: 'size', id: m.id, weeks: w });
      },
      end: () => {
        setDrag(null);
        resize(m, w);
      },
      cancel: () => setDrag(null),
    });
  };

  const onGripKey = (e: ReactKeyboardEvent, m: Module) => {
    const from = modules.indexOf(m);
    const to = ({ ArrowUp: from - 1, ArrowDown: from + 1, Home: 0, End: modules.length - 1 } as Record<string, number>)[e.key];
    if (to === undefined) return;
    e.preventDefault();
    if (to >= 0 && to < modules.length && to !== from) move(m, to, 'move:' + m.id);
  };
  const onSizeKey = (e: ReactKeyboardEvent, m: Module) => {
    const d = ({ ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 4, PageDown: -4 } as Record<string, number>)[e.key];
    if (!d) return;
    e.preventDefault();
    resize(m, Math.max(1, Math.min(MAX_WEEKS, m.weeks + d)), 'weeks:' + m.id);
  };

  // Rows and bars glide to their new place instead of jumping.
  useFlip(stripRef);

  return (
    <section className="mod-section" aria-labelledby="yp-strip-h">
      <div className="yp-strip-head">
        <h2 id="yp-strip-h" className="mod-h2">
          Das Jahr im Überblick
        </h2>
        <span className="said-line" aria-live="polite">
          {said}
        </span>
        <button type="button" className="btn btn-secondary ui-btn" disabled={!undoText} onClick={onUndo} title={undoText ? `Rückgängig: ${undoText} (⌘Z)` : 'Noch nichts geändert'}>
          <Icon icon={Undo2} />
          Rückgängig
        </button>
      </div>
      <p id={hintId} className="mod-hint">
        Zieh ein Modul am Griff nach oben oder unten, um die Reihenfolge zu ändern, und am rechten Rand seines Balkens, um es länger oder kürzer zu machen. Mit der Tastatur: auf dem Griff Pfeil hoch
        oder runter, auf dem Rand Pfeil links oder rechts.
      </p>
      <div className="yp-strip-wrap">
        <div
          ref={stripRef}
          className={'yp-strip' + (drag ? ' is-dragging' : '')}
          style={
            {
              '--weeks': weeks.length,
              '--rows': modules.length,
            } as CSSProperties
          }
        >
          <span className="yp-ticks" aria-hidden="true" />
          {months.map((r) => (
            <span key={r.first} className="yp-month" style={{ gridColumn: `${col(r.first)} / ${col(r.last) + 1}` }}>
              {r.last - r.first >= 1 && (
                <>
                  <span className="yp-month-name">{MONTHS[r.key]}</span>
                  {r.last - r.first >= 2 && <span className="yp-month-kw">KW {weeks[r.first].kw}</span>}
                </>
              )}
            </span>
          ))}
          {holidays.map((r) => (
            <span
              key={r.first}
              className="yp-off"
              style={{ gridColumn: `${col(r.first)} / ${col(r.last) + 1}` }}
              title={`${r.key}: KW ${weeks[r.first].kw}${r.last > r.first ? ' bis ' + weeks[r.last].kw : ''}`}
            >
              {modules.length >= 3 && r.last > r.first && <span className="yp-off-name">{r.key}</span>}
            </span>
          ))}
          {now >= 0 && (
            <span className="yp-now" style={{ gridColumn: col(now) }}>
              <span className="yp-now-label">heute</span>
            </span>
          )}
          {/* In the order of the saved plan, so a dragged row keeps its place in the page (and the pointer) while it moves. */}
          {modules.map((saved) => {
            const m = shown.get(saved.id)!;
            const row = rowOf.get(m.id)! + 2;
            const pl = planned.find((x) => x.module.id === m.id);
            const dragged = drag?.id === m.id;
            const name = `Modul ${m.number} „${m.title}“`;
            return (
              <div key={m.id} className={'yp-row' + (dragged ? ' is-dragged' : '')}>
                <div className="yp-row-head" style={{ gridRow: row }} data-flip={'h' + m.id}>
                  <button
                    type="button"
                    className="yp-grip"
                    aria-label={`${name} verschieben`}
                    aria-describedby={hintId}
                    aria-keyshortcuts="ArrowUp ArrowDown"
                    title="Ziehen, um die Reihenfolge zu ändern"
                    onPointerDown={(e) => startMove(e, saved)}
                    onKeyDown={(e) => onGripKey(e, saved)}
                  >
                    <Icon icon={GripVertical} size={16} />
                  </button>
                  <button type="button" className="yp-row-label" onClick={() => onOpenModule(saved)} title={`Modul ${m.number}: ${m.title}`}>
                    <span className="yp-code">M{m.number}</span>
                    <span className="yp-row-name">{m.title}</span>
                  </button>
                </div>
                {pl ? (
                  <>
                    <span
                      className={'yp-bar' + (onlyPlanned(m) ? ' is-planned' : '') + (pl.short ? ' is-short' : '')}
                      data-flip={'b' + m.id}
                      style={{
                        gridRow: row,
                        gridColumn: `${col(pl.first)} / ${col(pl.last) + 1}`,
                      }}
                      title={`Modul ${m.number}: KW ${weeks[pl.first].kw} bis ${weeks[pl.last].kw}, ${weeksText(m.weeks)}${pl.short ? ', passt nicht mehr ganz ins Schuljahr' : ''}`}
                      onPointerDown={(e) => startMove(e, saved)}
                    />
                    <span className="yp-bar-label" data-flip={'l' + m.id} style={{ gridRow: row, gridColumnStart: col(pl.first) }} aria-hidden="true">
                      M{m.number}
                      {dragged && drag.kind === 'size' && <span className="yp-bar-weeks"> · {weeksText(m.weeks)}</span>}
                    </span>
                    <span
                      role="slider"
                      tabIndex={0}
                      className="yp-size"
                      data-flip={'s' + m.id}
                      style={{ gridRow: row, gridColumn: col(pl.last) }}
                      aria-label={`Dauer von ${name}`}
                      aria-describedby={hintId}
                      aria-valuemin={1}
                      aria-valuemax={MAX_WEEKS}
                      aria-valuenow={m.weeks}
                      aria-valuetext={weeksText(m.weeks)}
                      title="Ziehen, um das Modul länger oder kürzer zu machen"
                      onPointerDown={(e) => startSize(e, saved, pl)}
                      onKeyDown={(e) => onSizeKey(e, saved)}
                    />
                  </>
                ) : (
                  <span className="yp-none" style={{ gridRow: row }}>
                    <span className="yp-none-text">nicht eingeplant</span>
                    <button type="button" className="yp-plan-btn" onClick={() => resize(saved, 1)}>
                      Einplanen
                    </button>
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

// One school year (about 46 weeks) fits on one A4 page.
const WEEKS_PER_PAGE = 48;

function YearPlanPrint(
  p: YearPlanViewProps & {
    weeks: PlanWeek[];
    planned: PlannedModule[];
    colorOf: Map<string, number>;
    onlyPlanned(m: Module): boolean;
    onClose(): void;
  },
) {
  const year = p.lib.settings.schoolYear!;
  const doc: Doc = {
    icon: 'calendar',
    lang: 'de',
    help: false,
    footer: footerFor(p.lib.settings, p.subject),
    code: `K${p.grade} · Jahresplan`,
    pages: [],
  };
  const page: Page = {
    title: `Jahresplan ${p.subject}`,
    kicker: `Klasse ${p.grade} · Schuljahr ${year.name}`,
    type: 'lehrkraft',
    form: 'allein',
    nameField: 'aus',
    blocks: [],
  };
  const chunks: number[][] = [];
  for (let i = 0; i < p.weeks.length; i += WEEKS_PER_PAGE) chunks.push(p.weeks.slice(i, i + WEEKS_PER_PAGE).map((_, k) => i + k));
  return (
    <div className="app is-preview">
      <header className="topbar" data-noprint="1">
        <button type="button" className="iconbtn topbar-back" onClick={p.onClose} title="Zurück zum Jahresplan" aria-label="Zurück zum Jahresplan">
          <Icon icon={ArrowLeft} size={18} />
        </button>
        <div className="topbar-icon">
          <Icon icon={CalendarRange} size={20} />
        </div>
        <div className="topbar-name">
          <div className="topbar-title">Jahresplan drucken</div>
          <div className="topbar-place">
            {p.subject} · Klasse {p.grade} · {year.name}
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
            {chunks.map((rows, k) => (
              <PrintFrame key={k}>
                <SheetPage doc={doc} page={page} index={k} editing={false} hideForm>
                  <div className="ws-full yp-print">
                    {rows.map((i) => {
                      const w = p.weeks[i];
                      const here = modulesInWeek(p.planned, i, p.weeks);
                      return (
                        <div key={w.monday} className={'yp-prow' + (w.holiday ? ' is-holiday' : '')}>
                          <span className="yp-kw">KW {w.kw}</span>
                          <span className="yp-dates">
                            {dayText(w.monday)} bis {dayText(addFriday(w.monday))}
                          </span>
                          <span className="yp-what">
                            {w.holiday ? (
                              <span className="yp-holiday">{w.holiday}</span>
                            ) : (
                              here.map((x) => (
                                <span key={x.module.id} className={'yp-chip' + (p.onlyPlanned(x.module) ? ' is-planned' : '')} style={moduleVars(p.colorOf.get(x.module.id) ?? 0)}>
                                  {x.first === i ? `Modul ${x.module.number}: ${x.module.title}${x.module.textbook ? ` · ${x.module.textbook}` : ''}` : `Modul ${x.module.number}`}
                                </span>
                              ))
                            )}
                          </span>
                          <span className="yp-notes" />
                        </div>
                      );
                    })}
                  </div>
                </SheetPage>
              </PrintFrame>
            ))}
          </div>
        </main>
      </div>
    </div>
  );
}
