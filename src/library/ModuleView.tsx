// One module: its lessons with their sheets, the competence grid, and the module's data in a side panel; A4 prints of
// the content overview and the grid. Redesigned 26.11.2026 (Dose, stage 3): lessons first, details on request.
import { memo, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BetweenHorizontalEnd,
  BetweenHorizontalStart,
  BookA,
  ChevronRight,
  ClipboardCheck,
  Copy,
  Download,
  FileInput,
  FileText,
  GripVertical,
  Info,
  ListChecks,
  MoreHorizontal,
  NotebookPen,
  PackageOpen,
  Plus,
  Printer,
  Shapes,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  SquarePen,
  Table,
  Trash2,
  Undo2,
  UserRound,
  X,
} from 'lucide-react';
import { vocabOf, type VocabEntry } from '../model/language';
import { vocabPages } from '../ai/vocab';
import { VocabTestDialog, type VocabTestOptions, type WordSource } from './VocabTestDialog';
import { FieldVocabDialog, fieldSources } from './FieldVocabDialog';
import { VocabAiDialog } from '../ai/VocabAiDialog';
import { ModulePlanAiDialog } from '../ai/ModulePlanAiDialog';
import type { ModulePlan } from '../ai/moduleplan';
import { PagePreview } from '../sheet/PagePreview';
import type { Page } from '../model/types';
import { IconPickerField, NumberField } from '../editor/fields';
import { Menu, SlidesMenu } from '../editor/TopBar';
import { Icon } from '../icons';
import { THEMES } from '../model/themes';
import { topicIcon } from '../topicIcons';
import { ModulePages, ModulePrint, usePageFit, type PrintKind } from './ModulePrint';
import { competenceLessons, competenceLinks, docForLesson, earlierLessons, isWorkedOut, lessonsOf, linkLabel, modulesOf, newCompetence, progressOf, progressText, takenOutOf, type CompetenceLink } from './model';
import { follow, settle, useFlip } from './drag';
import { moveLesson, moveLessonTo, numbered, orderHints, putBack, takeOut } from './lessonorder';
import { MoveLessonDialog } from './MoveLessonDialog';
import { PracticeDialog } from './PracticeDialog';
import { useUndo } from './useUndo';
import { WordFields } from './WordFieldsTab';
import { fieldsDraft, fieldsOf, mergeFields, moduleVocab, wordCount } from './wordfields';
import { domainsFor } from './curriculum';
import { isLessonRole, LESSON_ROLES, roleLabel } from './planning';
import { planModules, schoolWeeks } from './yearplan';
import { ageOf, DEFAULT_MODULE_LOOK, ENG_VARIANTS, FACH_LABELS, fachOf, HEAD_FONTS, lookFor, lookKey, LOOK_NAMES, type EngVariant, type Fach, type HeadFont, type ModuleLook } from '../model/look';
import type { Competence, Lesson, Library, Material, MeineFassung, Module, Nachbereitung, Settings } from './types';
import { reviewText, statusLabel } from './nachbereitung';
import { asMine, sharedNews } from './meinefassung';
import { agoText } from '../sync/AutoSyncPanel';
import { STATUS_ICONS } from './NachbereitungDialog';
import { MaterialPool } from './MaterialPool';
import { materialOf } from './material';
import { GRADES } from './types';
import './board.css';
import './module.css';

interface ModuleViewProps {
  module: Module;
  lessons: Lesson[];
  subjects: string[];
  settings: Settings;
  onBack(): void;
  onChange(m: Module): void;
  onDelete(): void;
  /** A new lesson, at the end or at place `at` (0 = first). */
  onAddLesson(at?: number): void;
  /** A new lesson „Klassenarbeit“ (role Leistungsnachweis), opened with „Mit KI bauen“. */
  onAddExam(): void;
  onOpenLesson(l: Lesson): void;
  onOpenSlides(l: Lesson): void;
  /** „Mit KI bauen: Folien“ for a lesson (opens its slides with it). */
  onSlidesAi?(l: Lesson): void;
  /** English words of the grade's vocabulary lists; with it, "Vokabelliste mit Claude" makes a lesson of `pages`. */
  knownVocab: string[];
  onVocabLesson(pages: Page[]): void;
  /** A new lesson „Gemischte Übung“ with these pages. */
  onPracticeLesson(pages: Page[]): void;
  /** Opens the lesson's slides and starts presenting. */
  onPresent(l: Lesson): void;
  onDeleteSlides(l: Lesson): void;
  onChangeLesson(l: Lesson): void;
  onDuplicateLesson(l: Lesson): void;
  /** Planned together with colleagues: lessons show who changed them last (not when it was the teacher herself). */
  shared?: boolean;
  myName?: string;
  /** The teacher's Nachbereitung of held lessons (private) and opening it for a lesson. */
  reviews: Nachbereitung[];
  /** Meine Fassung of lessons: the row shows its sheets and says so. */
  mine: MeineFassung[];
  onReview(l: Lesson): void;
  onDeleteLesson(l: Lesson): void;
  onImportFile(file: File): void;
  /** Saves the module with all lessons as a Stundenpaket file. */
  onExportPackage(): void;
  /** Saves the module's words (word fields and vocabulary lists) as CSV. */
  onExportVocab(): void;
  onVocabTest(o: VocabTestOptions, entries: VocabEntry[]): void;
  /** The whole library, for planning the module with Claude (school year, other modules). */
  lib: Library;
  /** Applies Claude's module plan: worked-out lessons stay, planned ones are replaced. */
  onApplyPlan(plan: ModulePlan): void;
  /** A worksheet PDF becomes a new lesson (read with Claude in the lesson's editor). */
  onImportPdf(file: File): void;
  /** Puts the blocks of a task, a picture, an audio file or a link of the Materialpool at the end of the lesson and opens it. */
  onInsertMaterial(x: Material, lesson: Lesson): void;
  /** A new lesson from material of the Materialpool (a PDF is read like „Neue Stunde aus PDF“). */
  onMaterialLesson(x: Material): void;
}

type Tab = 'inhalt' | 'raster' | 'woerter';

const count = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;

export function ModuleView(p: ModuleViewProps) {
  const m = p.module;
  const [tab, setTab] = useState<Tab>('inhalt');
  const [printing, setPrinting] = useState<PrintKind | null>(null);
  // A new module (no lessons yet) opens with its data; an existing one with its lessons only.
  const [detailsOpen, setDetailsOpen] = useState(() => p.lessons.length === 0);
  const [iconOpen, setIconOpen] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const pdfInput = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<Module>) => p.onChange({ ...m, ...patch, updatedAt: Date.now() });
  // Esc closes the module's data panel, unless a dialog above it takes the key.
  useEffect(() => {
    if (!detailsOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('.dialog') && setDetailsOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [detailsOpen]);

  /** The open „Vokabeltest“ or „Vokabelliste aus den Wortfeldern“ dialog, with the word fields ticked at the start. */
  const [test, setTest] = useState<{ chosen?: string[] } | null>(null);
  const [listOf, setListOf] = useState<{ chosen?: string[] } | null>(null);
  const [vocabAiOpen, setVocabAiOpen] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [gridMode, setGridMode] = useState<'ansicht' | 'bearbeiten'>(m.competences.length ? 'ansicht' : 'bearbeiten');
  /** The lesson whose „Verschieben …“ dialog is open. */
  const [moving, setMoving] = useState<Lesson | null>(null);
  const [practice, setPractice] = useState(false);
  // The Wortfelder have their own steps; taking one back changes only the Wortfelder of the module as it is now.
  const latest = useRef(m);
  latest.current = m;
  // Lessons moved here and the Materialpool changed, taken back one by one with „Rückgängig“ or ⌘Z; a step of the
  // pool puts back only the module's material.
  const undo = useUndo<Lesson | Module>((x) => ('moduleId' in x ? p.onChangeLesson(x) : p.onChange({ ...latest.current, material: x.material ?? [], updatedAt: x.updatedAt })), tab === 'inhalt');
  const wordUndo = useUndo<Module>((x) => p.onChange({ ...latest.current, wordFields: x.wordFields ?? [], updatedAt: x.updatedAt }), tab === 'woerter');
  const fields = fieldsOf(m);
  const commitFields = (wordFields: Module['wordFields'], text: string) => wordUndo.commit([{ ...m, wordFields, updatedAt: Date.now() }], [m], text);
  // Wortfelder belong to language modules; another module shows the tab once it has some.
  const wordsTab = m.lang === 'en' || /englisch|english/i.test(m.subject) || fields.length > 0;
  const commitLessons = (changed: Lesson[], text: string, key = '') => undo.commit(changed, p.lib.lessons, text, key);
  const commitMaterial = (update: (material: Material[]) => Material[], text: string, key = '') => {
    const now = latest.current;
    const next = { ...now, material: update(materialOf(now)), updatedAt: Date.now() };
    latest.current = next;
    undo.commit([next], [now], text, key);
  };
  // Lessons taken out of the order (CONTEXT.md: Materialpool), the last taken out first.
  const pool = takenOutOf(p.lib, m.id);
  const docs = p.lessons.map((l) => l.doc);
  const listWords = vocabOf(docs);
  const vocabCount = moduleVocab(m, docs).length;
  // Words for a test: each word field, and the vocabulary lists of the sheets.
  const fieldSrc = fieldSources(fields);
  const wordSources: WordSource[] = [...fieldSrc, ...(listWords.length ? [{ id: 'listen', label: 'Vokabellisten der Stunden', entries: listWords }] : [])];
  const kicker = `${m.lang === 'en' ? 'Class' : 'Klasse'} ${m.grade} · Unit ${m.number}`;
  const noVocab = () =>
    window.alert('In diesem Modul gibt es noch keine Vokabeln. Lege im Reiter „Wortfelder“ Wörter an oder in einer Stunde den Baustein „Vokabelliste“ (Toolbox: Wortschatz & Grammatik).');
  if (printing) return <ModulePrint kind={printing} module={m} lessons={p.lessons} settings={p.settings} onClose={() => setPrinting(null)} />;

  const progress = progressOf(p.lessons);
  const planned = p.lessons.length - progress.done;
  // Where the module sits in the school year (from the year plan of its class).
  const year = p.lib.settings.schoolYear;
  const weeks = year ? schoolWeeks(year) : [];
  const place = weeks.length && m.weeks > 0 ? planModules(modulesOf(p.lib, m.subject, m.grade), weeks).find((x) => x.module.id === m.id) : undefined;
  const openIcon = () => {
    setDetailsOpen(true);
    setIconOpen(true);
  };

  return (
    <div className="board mod">
      <main className="board-main mod-main">
        <header className="board-band mod-band">
          <div className="mod-band-head">
            <button type="button" className="mod-icon" title="Symbol ändern" aria-label="Symbol ändern" onClick={openIcon}>
              <Icon icon={topicIcon(m.icon)} size={28} />
            </button>
            <div className="board-band-text">
              <nav className="mod-crumbs" aria-label="Pfad">
                <span>{m.subject}</span>
                <Icon icon={ChevronRight} size={14} />
                <button type="button" onClick={p.onBack}>
                  Klasse {m.grade}
                </button>
                <Icon icon={ChevronRight} size={14} />
                <span aria-current="page">Modul {m.number}</span>
              </nav>
              <h1 className="board-title mod-title">{m.title || 'Ohne Thema'}</h1>
              {m.description && <p className="mod-desc">{m.description}</p>}
            </div>
          </div>
          <div className="mod-band-foot">
            <p className="board-meta">
              <span>{progressText(progress)}</span>
              {m.weeks > 0 && <span>{count(m.weeks, 'Schulwoche', 'Schulwochen') + (place ? `, KW ${weeks[place.first].kw} bis ${weeks[place.last].kw}` : '')}</span>}
              <span>{count(m.competences.length, 'Kompetenz', 'Kompetenzen')}</span>
              {m.textbook && <span>{m.textbook}</span>}
            </p>
            <div className="board-actions">
              <button
                type="button"
                className={'btn btn-secondary ui-btn' + (detailsOpen ? ' is-on' : '')}
                aria-expanded={detailsOpen}
                aria-controls="mod-details"
                title="Moduldaten"
                onClick={() => setDetailsOpen((o) => !o)}
              >
                <Icon icon={SlidersHorizontal} />
                <span className="btn-label">Moduldaten</span>
              </button>
              <Menu
                label="Drucken"
                icon={Printer}
                items={[
                  {
                    label: 'Inhaltsübersicht',
                    icon: ListChecks,
                    onClick: () => setPrinting('inhalt'),
                  },
                  {
                    label: 'Kompetenzraster',
                    icon: Table,
                    onClick: () => setPrinting('raster'),
                  },
                  {
                    label: 'Symbolkarte für die Klasse',
                    icon: Shapes,
                    onClick: () => setPrinting('symbole'),
                  },
                ]}
              />
              {(m.lang === 'en' || vocabCount > 0) && (
                <Menu
                  label="Vokabeln"
                  icon={BookA}
                  items={[
                    ...(m.lang === 'en'
                      ? [
                          {
                            label: 'Vokabelliste mit KI …',
                            icon: Sparkles,
                            onClick: () => setVocabAiOpen(true),
                          },
                        ]
                      : []),
                    ...(fieldSrc.length
                      ? [
                          {
                            label: 'Vokabelliste aus den Wortfeldern …',
                            icon: BookA,
                            onClick: () => setListOf({}),
                          },
                        ]
                      : []),
                    {
                      label: 'Vokabeltest erstellen …',
                      icon: Shuffle,
                      onClick: () => (vocabCount ? setTest({}) : noVocab()),
                    },
                    {
                      label: 'Vokabeln als CSV (Anki, Quizlet)',
                      icon: Download,
                      onClick: () => (vocabCount ? p.onExportVocab() : noVocab()),
                    },
                  ]}
                />
              )}
              <Menu
                label="Modul"
                icon={SquarePen}
                items={[
                  {
                    label: 'Mit KI bauen …',
                    icon: Sparkles,
                    onClick: () => setPlanOpen(true),
                  },
                  {
                    label: 'Klassenarbeit mit KI …',
                    icon: ClipboardCheck,
                    onClick: p.onAddExam,
                  },
                  {
                    label: 'Gemischte Übung aus früheren Stunden …',
                    icon: Shuffle,
                    onClick: () => setPractice(true),
                  },
                  {
                    label: 'PDF als Stunde einpflegen …',
                    icon: FileText,
                    onClick: () => pdfInput.current?.click(),
                  },
                  {
                    label: 'Arbeitsblatt-Datei als Stunde importieren …',
                    icon: FileInput,
                    onClick: () => fileInput.current?.click(),
                  },
                  {
                    label: 'Als Stundenpaket sichern',
                    icon: PackageOpen,
                    onClick: p.onExportPackage,
                  },
                  { label: 'Modul löschen', icon: Trash2, onClick: p.onDelete },
                ]}
              />
              <button type="button" className="btn btn-primary ui-btn" onClick={() => p.onAddLesson()}>
                <Icon icon={Plus} />
                Neue Stunde
              </button>
            </div>
          </div>
          <input
            ref={pdfInput}
            type="file"
            accept=".pdf,application/pdf"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) p.onImportPdf(f);
            }}
          />
          <input
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) p.onImportFile(f);
            }}
          />
        </header>

        <div className={'mod-layout' + (detailsOpen ? ' has-details' : '')}>
          <div className="mod-content">
            <div className="mod-tabbar">
              <div className="mod-tabs" role="tablist" aria-label="Modul">
                <button type="button" role="tab" id="mod-tab-inhalt" aria-controls="mod-panel" aria-selected={tab === 'inhalt'} className="mod-tab" onClick={() => setTab('inhalt')}>
                  Stunden <span className="mod-tab-count">{p.lessons.length}</span>
                </button>
                <button type="button" role="tab" id="mod-tab-raster" aria-controls="mod-panel" aria-selected={tab === 'raster'} className="mod-tab" onClick={() => setTab('raster')}>
                  Kompetenzraster <span className="mod-tab-count">{m.competences.length}</span>
                </button>
                {wordsTab && (
                  <button type="button" role="tab" id="mod-tab-woerter" aria-controls="mod-panel" aria-selected={tab === 'woerter'} className="mod-tab" onClick={() => setTab('woerter')} title={`${wordCount(fields)} Wörter`}>
                    Wortfelder <span className="mod-tab-count">{fields.length}</span>
                  </button>
                )}
              </div>
              {tab === 'inhalt' && (p.lessons.length > 0 || pool.length > 0 || materialOf(m).length > 0) && (
                <div className="mod-tab-tools">
                  <span className="said-line" aria-live="polite">
                    {undo.said}
                  </span>
                  <button type="button" className="btn btn-secondary ui-btn" disabled={!undo.last} onClick={undo.undo} title={undo.last ? `Rückgängig: ${undo.last} (⌘Z)` : 'Noch nichts verschoben'}>
                    <Icon icon={Undo2} />
                    Rückgängig
                  </button>
                </div>
              )}
              {tab === 'woerter' && fields.length > 0 && (
                <div className="mod-tab-tools">
                  <span className="said-line" aria-live="polite">
                    {wordUndo.said}
                  </span>
                  <button type="button" className="btn btn-secondary ui-btn" disabled={!wordUndo.last} onClick={wordUndo.undo} title={wordUndo.last ? `Rückgängig: ${wordUndo.last} (⌘Z)` : 'Noch nichts eingefügt oder gelöscht'}>
                    <Icon icon={Undo2} />
                    Rückgängig
                  </button>
                </div>
              )}
              {tab === 'raster' && (
                <div className="mod-tab-tools">
                  <div className="seg-pills" role="radiogroup" aria-label="Kompetenzraster">
                    {(['ansicht', 'bearbeiten'] as const).map((k) => (
                      <button key={k} type="button" role="radio" aria-checked={gridMode === k} className={'seg-pill' + (gridMode === k ? ' is-on' : '')} onClick={() => setGridMode(k)}>
                        {k === 'ansicht' ? 'Übersicht' : 'Bearbeiten'}
                      </button>
                    ))}
                  </div>
                  <button type="button" className="btn btn-secondary ui-btn" onClick={() => setPrinting('raster')}>
                    <Icon icon={Printer} />
                    Für die Klasse drucken
                  </button>
                </div>
              )}
            </div>

            <div id="mod-panel" role="tabpanel" aria-labelledby={`mod-tab-${tab}`} className="mod-panel">
              {tab === 'inhalt' ? (
                <>
                  <LessonList {...p} planned={planned} onPlan={() => setPlanOpen(true)} onImport={() => fileInput.current?.click()} onCommit={commitLessons} onMove={setMoving} />
                  <MaterialPool module={m} lessons={p.lessons} takenOut={pool.length} onChange={commitMaterial} onInsert={p.onInsertMaterial} onMakeLesson={p.onMaterialLesson}>
                    <LessonPool module={m} lessons={p.lessons} pool={pool} onOpen={p.onOpenLesson} onPlace={setMoving} onCommit={commitLessons} onDelete={p.onDeleteLesson} />
                  </MaterialPool>
                </>
              ) : tab === 'woerter' ? (
                <WordFields
                  fields={fields}
                  lessons={p.lessons}
                  onType={(wordFields) => set({ wordFields })}
                  onCommit={commitFields}
                  onList={(chosen) => setListOf({ chosen })}
                  onTest={(chosen) => setTest({ chosen })}
                />
              ) : gridMode === 'ansicht' ? (
                <GridPreview {...p} onEdit={() => setGridMode('bearbeiten')} />
              ) : (
                <CompetenceGrid competences={m.competences} domains={domainsFor(m.subject, m.lang)} links={competenceLinks(p.lessons)} onChange={(competences) => set({ competences })} />
              )}
            </div>
          </div>

          {detailsOpen && (
            <aside id="mod-details" className="mod-details" aria-labelledby="mod-details-h">
              <div className="mod-details-head">
                <h2 id="mod-details-h" className="mod-h2">
                  Moduldaten
                </h2>
                <button type="button" className="iconbtn" title="Moduldaten schließen" aria-label="Moduldaten schließen" onClick={() => setDetailsOpen(false)}>
                  <Icon icon={X} />
                </button>
              </div>
              <ModuleDetails m={m} subjects={p.subjects} iconOpen={iconOpen} onIconOpen={setIconOpen} set={set} />
            </aside>
          )}
        </div>
      </main>
      {vocabAiOpen && (
        <VocabAiDialog
          scope="module"
          grade={m.grade}
          topic={m.title}
          lang={m.lang}
          kicker={kicker}
          sources={p.lessons.filter(isWorkedOut).map((l) => ({
            title: `Stunde ${l.number}: ${l.title}`,
            doc: l.doc,
          }))}
          known={p.knownVocab}
          onClose={() => setVocabAiOpen(false)}
          onApply={(pages) => {
            setVocabAiOpen(false);
            p.onVocabLesson(pages);
          }}
          onFields={(more) => p.onChange({ ...latest.current, wordFields: mergeFields(fieldsOf(latest.current), more), updatedAt: Date.now() })}
        />
      )}
      {planOpen && (
        <ModulePlanAiDialog
          lib={p.lib}
          module={m}
          onClose={() => setPlanOpen(false)}
          onApply={(plan) => {
            setPlanOpen(false);
            p.onApplyPlan(plan);
          }}
        />
      )}
      {test && (
        <VocabTestDialog
          sources={wordSources}
          chosen={test.chosen}
          onCreate={(o, entries) => {
            setTest(null);
            p.onVocabTest(o, entries);
          }}
          onClose={() => setTest(null)}
        />
      )}
      {listOf && (
        <FieldVocabDialog
          fields={fields}
          chosen={listOf.chosen}
          onClose={() => setListOf(null)}
          onCreate={(picked) => {
            setListOf(null);
            const topic = picked.length === 1 ? picked[0].name.trim() || m.title : m.title;
            p.onVocabLesson(vocabPages(fieldsDraft(topic, picked), { lang: m.lang, kicker }));
          }}
        />
      )}
      {practice && (
        <PracticeDialog
          module={m}
          earlier={earlierLessons(p.lib, m, Infinity)}
          onClose={() => setPractice(false)}
          onCreate={(pages) => {
            setPractice(false);
            p.onPracticeLesson(pages);
          }}
        />
      )}
      {moving && (
        <MoveLessonDialog
          lib={p.lib}
          module={m}
          lesson={moving}
          onClose={() => setMoving(null)}
          onMove={(target, at) => {
            setMoving(null);
            const into = target.id === m.id ? p.lessons : lessonsOf(p.lib, target.id);
            const changed = moving.takenOut ? putBack(m, target, into, moving, at) : moveLessonTo(m, p.lessons, target, into, moving.id, at);
            const now = changed.find((x) => x.id === moving.id);
            if (!now) return;
            const lost = moving.competences.length > 0 && now.competences.length < moving.competences.length;
            commitLessons(
              changed,
              target.id === m.id
                ? `„${moving.title}“ ist ${moving.takenOut ? 'wieder' : 'jetzt'} Stunde ${now.number}`
                : `„${moving.title}“ ist jetzt Stunde ${now.number} in Modul ${target.number}${lost ? ', ohne Kompetenzen dieses Moduls' : ''}`,
            );
            // The row the dialog came from may be gone (from the pool, or into another module): the keyboard goes on at
            // the lesson, or at „Neue Stunde“.
            requestAnimationFrame(() => {
              if (document.activeElement && document.activeElement !== document.body) return;
              document.querySelector<HTMLElement>(target.id === m.id ? `[data-grip="${moving.id}"]` : '.mod-add')?.focus({ preventScroll: true });
            });
          }}
        />
      )}
    </div>
  );
}

/** The module's data, grouped: topic, class, time, sheets. Every field saves at once. */
function ModuleDetails({ m, subjects, iconOpen, onIconOpen, set }: { m: Module; subjects: string[]; iconOpen: boolean; onIconOpen(o: boolean): void; set(patch: Partial<Module>): void }) {
  return (
    <div className="mod-details-body">
      <section className="mod-group" aria-labelledby="mod-g-thema">
        <h3 id="mod-g-thema" className="mod-h3">
          Thema
        </h3>
        <div className="field">
          <label htmlFor="m-title">Thema des Moduls</label>
          <input
            id="m-title"
            className="input"
            value={m.title}
            // A new module asks for its topic first.
            autoFocus={m.title === 'Neues Modul'}
            onFocus={(e) => m.title === 'Neues Modul' && e.currentTarget.select()}
            onChange={(e) => set({ title: e.target.value })}
          />
        </div>
        <div className="mod-pair">
          <NumberField label="Modul-Nr." value={m.number} min={1} max={99} onChange={(number) => set({ number })} />
          <div className="field">
            <span className="mod-label">Symbol</span>
            <button type="button" className={'btn btn-secondary ui-btn mod-icon-btn' + (iconOpen ? ' is-on' : '')} aria-expanded={iconOpen} onClick={() => onIconOpen(!iconOpen)}>
              <Icon icon={topicIcon(m.icon)} size={18} />
              {iconOpen ? 'Fertig' : 'Ändern'}
            </button>
          </div>
        </div>
        {iconOpen && <IconPickerField label="Themen-Symbol (gilt für alle Arbeitsblätter des Moduls)" value={m.icon} onPick={(icon) => set({ icon })} />}
        <div className="field">
          <label htmlFor="m-desc">Kurzbeschreibung (erscheint in der Inhaltsübersicht)</label>
          <textarea id="m-desc" className="input" rows={3} value={m.description} onChange={(e) => set({ description: e.target.value })} />
        </div>
      </section>

      <section className="mod-group" aria-labelledby="mod-g-klasse">
        <h3 id="mod-g-klasse" className="mod-h3">
          Klasse
        </h3>
        <div className="mod-pair">
          <div className="field">
            <label htmlFor="m-subject">Fach</label>
            <select id="m-subject" className="input" value={m.subject} onChange={(e) => set({ subject: e.target.value })}>
              {subjects.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="m-grade">Klasse</label>
            <select id="m-grade" className="input" value={m.grade} onChange={(e) => set({ grade: Number(e.target.value) })}>
              {GRADES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="field">
          <label htmlFor="m-book">Lehrwerk (nur falls genutzt, z. B. Green Line 1, Unit 2)</label>
          <input id="m-book" className="input" value={m.textbook} onChange={(e) => set({ textbook: e.target.value })} />
        </div>
      </section>

      <section className="mod-group" aria-labelledby="mod-g-zeit">
        <h3 id="mod-g-zeit" className="mod-h3">
          Zeit im Schuljahr
        </h3>
        <div className="mod-pair">
          <NumberField label="Dauer in Schulwochen" value={m.weeks} min={0} max={40} onChange={(weeks) => set({ weeks })} />
          <div className="field">
            <label htmlFor="m-start">Beginn</label>
            <input id="m-start" className="input" type="date" value={m.start} aria-describedby="m-start-hint" onChange={(e) => set({ start: e.target.value })} />
          </div>
        </div>
        <p id="m-start-hint" className="mod-hint">
          Ohne Beginn folgt das Modul auf das vorige.
        </p>
      </section>

      <section className="mod-group" aria-labelledby="mod-g-blatt">
        <h3 id="mod-g-blatt" className="mod-h3">
          Blätter und Folien
        </h3>
        <div className="field">
          <label htmlFor="m-lang">Sprache der Blätter</label>
          <select id="m-lang" className="input" value={m.lang} onChange={(e) => set({ lang: e.target.value === 'en' ? 'en' : 'de' })}>
            <option value="de">Deutsch</option>
            <option value="en">Englisch</option>
          </select>
        </div>
        {m.lang === 'en' && (
          <div className="field">
            <label htmlFor="m-help">Deutsche Hilfe unter Aufträgen</label>
            <select id="m-help" className="input" value={m.help ? 'ja' : 'nein'} onChange={(e) => set({ help: e.target.value === 'ja' })}>
              <option value="ja">zeigen</option>
              <option value="nein">ausblenden</option>
            </select>
          </div>
        )}
        <LookFields m={m} onChange={(look) => set({ look })} />
      </section>
    </div>
  );
}

/** The competence grid as the class gets it: the printed A4 page on the desk, scaled to the width of the panel. */
function GridPreview(p: ModuleViewProps & { onEdit(): void }) {
  const [ref, scale] = usePageFit();
  if (p.module.competences.length === 0)
    return (
      <div className="mod-empty">
        <p>Noch keine Kompetenzen. Je Zeile eine Kompetenz mit „Ich kann …“-Sätzen für G, M und E; gedruckt wird ein Raster zum Ankreuzen.</p>
        <button type="button" className="btn btn-secondary ui-btn" onClick={p.onEdit}>
          <Icon icon={Plus} />
          Kompetenzen anlegen
        </button>
      </div>
    );
  return (
    <div className="mod-desk">
      <div ref={ref} className="lib-grid-preview">
        <ModulePages kind="raster" module={p.module} lessons={p.lessons} settings={p.settings} scale={scale} />
      </div>
    </div>
  );
}

/** The competences a (planned) lesson works on, as chips; one more is added from the module's grid. */
function LessonCompetences({ lesson: l, competences, onChange }: { lesson: Lesson; competences: Competence[]; onChange(l: Lesson): void }) {
  const set = (ids: string[]) => onChange({ ...l, competences: ids, updatedAt: Date.now() });
  const mine = l.competences.map((id) => competences.find((c) => c.id === id)).filter((c): c is Competence => !!c);
  const rest = competences.filter((c) => !l.competences.includes(c.id));
  const name = (c: Competence) => c.area || c.g || 'Kompetenz';
  return (
    <div className="lrow-comps">
      {mine.map((c) => (
        <span key={c.id} className="lrow-comp" title={name(c)}>
          {name(c).length > 34 ? name(c).slice(0, 33) + '…' : name(c)}
          <button type="button" aria-label={`„${name(c)}“ entfernen`} onClick={() => set(l.competences.filter((x) => x !== c.id))}>
            <Icon icon={X} size={13} />
          </button>
        </span>
      ))}
      {rest.length > 0 && (
        <select className="input is-quiet lrow-comp-add" aria-label="Kompetenz zuordnen" value="" onChange={(e) => e.target.value && set([...l.competences, e.target.value])}>
          <option value="">{mine.length ? '+ Kompetenz' : 'Kompetenzen zuordnen …'}</option>
          {rest.map((c) => (
            <option key={c.id} value={c.id}>
              {name(c)}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

/** Size of the tray and of one sheet in it (A4 at 0.12). */
const TRAY_W = 168;
const SHEET_SCALE = 0.12;
const SHEET_W = Math.round(794 * SHEET_SCALE);
const FAN = 26;

/** A worked-out lesson's sheets fanned in its tray: the first in front, at most three. Drawn again only when the
 *  module or the lesson's document changes, not on every keystroke in its title. */
const LessonSheets = memo(
  function LessonSheets({ m, l }: { m: Module; l: Lesson }) {
    const doc = docForLesson(m, l);
    const sheets = doc.pages.flatMap((pg, k) => (pg.back ? [] : [k])).slice(0, 3);
    const left0 = Math.round((TRAY_W - SHEET_W - FAN * (sheets.length - 1)) / 2);
    return (
      <>
        {sheets.map((k, i) => (
          <span
            key={k}
            className="lrow-sheet"
            style={
              {
                left: left0 + i * FAN,
                top: 14 + i * 4,
                zIndex: sheets.length - i,
              } as CSSProperties
            }
          >
            <PagePreview doc={doc} p={k} scale={SHEET_SCALE} />
          </span>
        ))}
      </>
    );
  },
  (a, b) => a.m === b.m && a.l.doc === b.l.doc && a.l.number === b.l.number,
);

/** Moves a lesson by hand: by its grip (pointer or arrow keys) or from its menu. */
interface LessonPoolProps {
  module: Module;
  /** The module's lessons in their order, where a lesson goes back in. */
  lessons: Lesson[];
  pool: Lesson[];
  onOpen(l: Lesson): void;
  /** „Einsetzen an …“: the dialog with module and place. */
  onPlace(l: Lesson): void;
  onCommit(changed: Lesson[], text: string, key?: string): void;
  onDelete(l: Lesson): void;
}

/** The lessons taken out of the order (CONTEXT.md: Materialpool). They do not count, and the KI and Lernquest leave
 *  them out; „Wieder einsetzen“ puts one back where it was. */
function LessonPool({ module, lessons, pool, onOpen, onPlace, onCommit, onDelete }: LessonPoolProps) {
  if (!pool.length) return null;
  // The keyboard stays here: on the next lesson of the pool, or on „Neue Stunde“ just above when it is empty.
  const keepFocus = (l: Lesson) => {
    const i = pool.indexOf(l);
    const next = pool[i + 1] ?? pool[i - 1];
    requestAnimationFrame(() => document.querySelector<HTMLElement>(next ? `[data-back="${next.id}"]` : '.mod-add')?.focus({ preventScroll: true }));
  };
  return (
    <div className="mod-pool-lessons">
      <h3 className="mod-pool-sub">Herausgenommene Stunden</h3>
      <p className="mod-hint">Sie zählen nicht mit, die KI und Lernquest lassen sie aus. „Wieder einsetzen“ bringt eine Stunde an ihre alte Stelle.</p>
      <ul className="mod-pool-list" aria-label="Herausgenommene Stunden">
        {pool.map((l) => {
          const sheets = l.doc.pages.filter((pg) => !pg.back).length;
          const meta = [
            `war S${l.number}`,
            roleLabel(l.role),
            isWorkedOut(l) ? count(sheets, 'Blatt', 'Blätter') : 'geplant',
            l.slides.length ? count(l.slides.length, 'Folie', 'Folien') : '',
          ].filter(Boolean);
          return (
            <li key={l.id} className="prow">
              <div className="prow-main">
                <span className="prow-title">{l.title || 'Ohne Thema'}</span>
                <span className="prow-meta">{meta.join(' · ')}</span>
              </div>
              <div className="prow-actions">
                <button
                  type="button"
                  className="btn btn-secondary ui-btn"
                  data-back={l.id}
                  onClick={() => {
                    const changed = putBack(module, module, lessons, l);
                    keepFocus(l);
                    onCommit(changed, `„${l.title}“ ist wieder Stunde ${changed[0].number}`);
                  }}
                >
                  <Icon icon={ArchiveRestore} />
                  Wieder einsetzen
                </button>
                <Menu
                  label="Mehr"
                  icon={MoreHorizontal}
                  className="lrow-more"
                  items={[
                    { label: 'Öffnen', icon: FileText, onClick: () => onOpen(l) },
                    { label: 'Einsetzen an …', icon: ArrowUpDown, onClick: () => onPlace(l) },
                    {
                      label: 'In den Papierkorb',
                      icon: Trash2,
                      onClick: () => {
                        keepFocus(l);
                        onDelete(l);
                      },
                    },
                  ]}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

interface LessonListProps extends ModuleViewProps {
  planned: number;
  onPlan(): void;
  onImport(): void;
  /** Saves lessons changed by moving them as one step of „Rückgängig“. */
  onCommit(changed: Lesson[], text: string, key?: string): void;
  onMove(l: Lesson): void;
}

function LessonList(p: LessonListProps) {
  const listRef = useRef<HTMLOListElement>(null);
  // While dragging, the list shows the lessons as they would be; they are saved when the pointer lets go.
  const [drag, setDrag] = useState<{ id: string; to: number } | null>(null);
  const dragRef = useRef(drag);
  dragRef.current = drag;
  /** Where the pointer is, and where it holds the dragged row (from its top). */
  const pointer = useRef<{ y: number; grab: number } | null>(null);
  const refocus = useRef<string | null>(null);
  const lessons = drag ? moveLesson(p.module, p.lessons, drag.id, drag.to) : p.lessons;
  const hints = orderHints(p.lessons);
  useFlip(listRef, drag ? drag.id : '');

  /** Keeps the dragged row under the pointer, and finds its place: after every other row whose middle is above its middle. */
  const place = () => {
    const list = listRef.current;
    const d = dragRef.current;
    const pt = pointer.current;
    const li = d && list?.querySelector<HTMLElement>(`[data-flip="${d.id}"]`);
    if (!list || !d || !pt || !li) return;
    const top = pt.y - list.getBoundingClientRect().top - pt.grab;
    li.style.transform = `translateY(${Math.round(top - li.offsetTop)}px)`;
    const mid = top + li.offsetHeight / 2;
    let to = 0;
    for (const x of list.querySelectorAll<HTMLElement>('[data-flip]')) if (x !== li && x.offsetTop + x.offsetHeight / 2 < mid) to++;
    if (to !== d.to) setDrag({ id: d.id, to });
  };
  useLayoutEffect(() => {
    if (dragRef.current) place();
    if (refocus.current) {
      listRef.current?.querySelector<HTMLElement>(`[data-grip="${refocus.current}"]`)?.focus();
      refocus.current = null;
    }
  });

  const move = (l: Lesson, to: number, key = '') => {
    const next = moveLesson(p.module, p.lessons, l.id, to);
    const n = next.findIndex((x) => x.id === l.id) + 1;
    p.onCommit(
      next.filter((x) => !p.lessons.includes(x)),
      `„${l.title}“ ist jetzt Stunde ${n}`,
      key,
    );
  };

  const startDrag = (e: ReactPointerEvent<HTMLElement>, l: Lesson) => {
    const li = e.currentTarget.closest<HTMLElement>('[data-flip]');
    const scroller = e.currentTarget.closest<HTMLElement>('.board');
    if (e.button !== 0 || !li) return;
    const grab = e.clientY - li.getBoundingClientRect().top;
    let frame = 0;
    // Near the top or bottom edge the page scrolls along, faster the closer the pointer is.
    const scroll = () => {
      const pt = pointer.current;
      if (scroller && pt) {
        const r = scroller.getBoundingClientRect();
        const v = pt.y < r.top + 72 ? -(r.top + 72 - pt.y) / 4 : pt.y > r.bottom - 72 ? (pt.y - r.bottom + 72) / 4 : 0;
        if (v) {
          scroller.scrollTop += Math.round(Math.max(-24, Math.min(24, v)));
          place();
        }
      }
      frame = requestAnimationFrame(scroll);
    };
    const done = () => {
      cancelAnimationFrame(frame);
      settle(li);
      pointer.current = null;
      setDrag(null);
    };
    follow(e, {
      start: () => {
        pointer.current = { y: e.clientY, grab };
        setDrag({ id: l.id, to: p.lessons.indexOf(l) });
        frame = requestAnimationFrame(scroll);
      },
      move: (_x, y) => {
        pointer.current = { y, grab };
        place();
      },
      end: () => {
        const to = dragRef.current?.to;
        done();
        if (to !== undefined) move(l, to);
      },
      cancel: done,
    });
  };

  /** Takes a lesson out into the Materialpool; the keyboard stays in the list, on the next lesson. */
  const putAside = (l: Lesson) => {
    const i = p.lessons.indexOf(l);
    refocus.current = (p.lessons[i + 1] ?? p.lessons[i - 1])?.id ?? null;
    p.onCommit(takeOut(p.module, p.lessons, l.id), `„${l.title}“ liegt jetzt im Materialpool`);
  };

  /** Moves a lesson into the trash; the ones after it move up, the keyboard stays in the list. */
  const remove = (l: Lesson) => {
    const i = p.lessons.indexOf(l);
    refocus.current = (p.lessons[i + 1] ?? p.lessons[i - 1])?.id ?? null;
    p.onDeleteLesson(l);
  };

  const onGripKey = (e: ReactKeyboardEvent, l: Lesson) => {
    const from = p.lessons.indexOf(l);
    const to = ({ ArrowUp: from - 1, ArrowDown: from + 1, Home: 0, End: p.lessons.length - 1 } as Record<string, number>)[e.key];
    if (to === undefined) return;
    e.preventDefault();
    if (to < 0 || to >= p.lessons.length || to === from) return;
    refocus.current = l.id;
    move(l, to, 'move:' + l.id);
  };

  if (p.lessons.length === 0)
    return (
      <div className="mod-empty">
        <p>Noch keine Stunden. Lege die erste an, lass die KI das Modul planen oder importiere eine Arbeitsblatt-Datei.</p>
        <div className="mod-empty-actions">
          <button type="button" className="btn btn-secondary ui-btn" onClick={p.onPlan}>
            <Icon icon={Sparkles} />
            Mit KI bauen …
          </button>
          <button type="button" className="btn btn-secondary ui-btn" onClick={p.onImport}>
            <Icon icon={FileInput} />
            Arbeitsblatt-Datei importieren …
          </button>
        </div>
      </div>
    );
  return (
    <div className="mod-lessons-wrap">
      {p.planned > 0 && <p className="mod-hint">Geplante Stunden haben noch kein Blatt. „Ausarbeiten“ öffnet das leere Arbeitsblatt.</p>}
      {p.lessons.some((l, i) => l.number !== i + 1) && (
        // Lessons from before moving by hand may have a gap or a double: one click closes it.
        <p className="mod-hint mod-gap">
          Die Stundennummern haben eine Lücke oder doppelte Nummern.
          <button type="button" className="btn btn-secondary ui-btn" onClick={() => p.onCommit(numbered(p.module, p.lessons).filter((x) => !p.lessons.includes(x)), 'Stunden neu nummeriert')}>
            Neu nummerieren (1 bis {p.lessons.length})
          </button>
        </p>
      )}
      <ol ref={listRef} className={'mod-lessons' + (drag ? ' is-dragging' : '')} aria-describedby="mod-lessons-hint">
        {lessons.map((l) => {
          const saved = p.lessons.find((x) => x.id === l.id)!;
          const planned = !isWorkedOut(l);
          const open = () => p.onOpenLesson(saved);
          const set = (patch: Partial<Lesson>) => p.onChangeLesson({ ...saved, ...patch, updatedAt: Date.now() });
          const at = p.lessons.indexOf(saved);
          const own = p.mine.find((f) => f.lessonId === l.id);
          return (
            <li key={l.id} data-flip={l.id} className={'lrow' + (planned ? ' is-planned' : '') + (drag?.id === l.id ? ' is-dragged' : '')}>
              {/* The sheets open the lesson too; the button "Öffnen" is the one keyboard and screen readers use. */}
              <button type="button" className="lrow-tray" tabIndex={-1} aria-hidden="true" onClick={open}>
                <span className="lrow-fan">{planned ? <span className="lrow-blank" /> : <LessonSheets m={p.module} l={own ? asMine(l, own) : l} />}</span>
                {planned && <span className="mcard-stamp">geplant</span>}
              </button>
              <div className="lrow-main">
                <div className="lrow-head">
                  <button
                    type="button"
                    className="lrow-grip"
                    data-grip={l.id}
                    aria-label={`Stunde ${l.number} „${l.title}“ verschieben`}
                    aria-describedby="mod-lessons-hint"
                    aria-keyshortcuts="ArrowUp ArrowDown"
                    title="Ziehen, um die Reihenfolge zu ändern"
                    onPointerDown={(e) => startDrag(e, saved)}
                    onKeyDown={(e) => onGripKey(e, saved)}
                  >
                    <Icon icon={GripVertical} size={16} />
                  </button>
                  <span className="lrow-num" title={`Stunde ${l.number}`}>
                    S{l.number}
                  </span>
                  <input
                    className="input is-quiet lrow-title"
                    aria-label="Thema der Stunde"
                    data-lesson-title={l.id}
                    value={l.title}
                    // Enter: the title is done, a second Enter opens the lesson.
                    onKeyDown={(e) => {
                      if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
                      e.preventDefault();
                      e.currentTarget.closest('.lrow')?.querySelector<HTMLButtonElement>('.lrow-actions .btn')?.focus();
                    }}
                    onChange={(e) => {
                      const title = e.target.value;
                      // While the first sheet still carries the lesson's title (or none of its own), it follows.
                      const first = saved.doc.pages[0];
                      const follows = first && (first.title === saved.title || first.title === 'Neues Arbeitsblatt');
                      set(follows ? { title, doc: { ...saved.doc, pages: [{ ...first, title }, ...saved.doc.pages.slice(1)] } } : { title });
                    }}
                  />
                </div>
                {!planned && (
                  <ul className="lrow-pages" aria-label="Seiten">
                    {l.doc.pages.map((pg, k) =>
                      // A back page belongs to the sheet before it.
                      pg.back ? null : (
                        <li key={k}>
                          <span className="lrow-page-title">
                            {pg.title}
                            {l.doc.pages[k + 1]?.back && ' + Rückseite'}
                          </span>
                          <span className="lrow-page-type">{THEMES[pg.type].label}</span>
                        </li>
                      ),
                    )}
                  </ul>
                )}
                <div className="lrow-fields">
                  <input
                    className="input is-quiet lrow-book"
                    aria-label="Seiten im Lehrwerk"
                    placeholder="Lehrwerk, z. B. SB S. 36"
                    value={l.textbook}
                    onChange={(e) => set({ textbook: e.target.value })}
                  />
                  {(planned || l.plan || l.role) && (
                    <>
                      <select
                        className={'input is-quiet lrow-role' + (l.role ? ' is-set' : '')}
                        aria-label="Rolle der Stunde im Modul"
                        title="Rolle der Stunde im Modul"
                        value={l.role}
                        onChange={(e) =>
                          set({
                            role: isLessonRole(e.target.value) ? e.target.value : '',
                          })
                        }
                      >
                        <option value="">Rolle …</option>
                        {LESSON_ROLES.map((r) => (
                          <option key={r.v} value={r.v}>
                            {r.short}
                          </option>
                        ))}
                      </select>
                      <input
                        className="input is-quiet lrow-plan"
                        aria-label="Planung der Stunde"
                        placeholder="Planung: Was passiert in der Stunde?"
                        value={l.plan}
                        onChange={(e) => set({ plan: e.target.value })}
                      />
                    </>
                  )}
                </div>
                {(planned || l.competences.length > 0) && p.module.competences.length > 0 && <LessonCompetences lesson={saved} competences={p.module.competences} onChange={p.onChangeLesson} />}
                {p.shared && saved.changedBy && saved.changedBy !== p.myName && (
                  <p className="lrow-by">
                    geändert von {saved.changedBy}
                    {saved.updatedAt ? ` · ${agoText(saved.updatedAt)}` : ''}
                  </p>
                )}
                {own && (
                  <p className="lrow-by lrow-mine">
                    <Icon icon={UserRound} size={13} />
                    Meine Fassung{sharedNews(saved, own, p.myName) ? ' · die gemeinsame Stunde wurde seither geändert' : ''}
                  </p>
                )}
                {(() => {
                  const r = p.reviews.find((x) => x.lessonId === l.id);
                  if (!r) return null;
                  return (
                    <button type="button" className={'lrow-review' + (r.status ? ' is-' + r.status : '')} title={`Nachbereitung: ${reviewText(r)}`} onClick={() => p.onReview(saved)}>
                      <Icon icon={r.status ? STATUS_ICONS[r.status] : NotebookPen} size={15} />
                      <span>
                        <b>{r.status ? statusLabel(r.status) : 'Nachbereitung'}</b>
                        {r.note.trim() ? ` · ${r.note.trim().split('\n')[0]}` : ''}
                      </span>
                    </button>
                  );
                })()}
                {!drag &&
                  hints
                    .filter((h) => h.lessonId === l.id)
                    .map((h) => (
                      <p key={h.text} className="lrow-hint">
                        <Icon icon={Info} size={14} />
                        {h.text}
                      </p>
                    ))}
              </div>
              <div className="lrow-actions">
                <button type="button" className="btn btn-secondary ui-btn" onClick={open}>
                  {planned ? 'Ausarbeiten' : 'Öffnen'}
                </button>
                <SlidesMenu className="lib-slides-btn" count={(own ?? l).slides.length} onOpen={() => p.onOpenSlides(saved)} onPresent={() => p.onPresent(saved)} onDelete={() => p.onDeleteSlides(saved)} onAi={p.onSlidesAi && (() => p.onSlidesAi!(saved))} />
                <Menu
                  label="Mehr"
                  icon={MoreHorizontal}
                  className="lrow-more"
                  items={[
                    { label: 'Verschieben …', icon: ArrowUpDown, onClick: () => p.onMove(saved) },
                    { label: 'Neue Stunde davor', icon: BetweenHorizontalStart, onClick: () => p.onAddLesson(at) },
                    { label: 'Neue Stunde danach', icon: BetweenHorizontalEnd, onClick: () => p.onAddLesson(at + 1) },
                    { label: 'Duplizieren', icon: Copy, onClick: () => p.onDuplicateLesson(saved) },
                    { label: 'Nachbereitung …', icon: NotebookPen, onClick: () => p.onReview(saved) },
                    { label: 'Stunde löschen', icon: Trash2, onClick: () => remove(saved) },
                  ]}
                />
                <button type="button" className="iconbtn" title="In den Materialpool" aria-label={`Stunde ${l.number} „${l.title}“ in den Materialpool`} onClick={() => putAside(saved)}>
                  <Icon icon={Archive} />
                </button>
              </div>
            </li>
          );
        })}
      </ol>
      <p id="mod-lessons-hint" className="mod-hint">
        Zieh eine Stunde am Griff an eine andere Stelle, mit der Tastatur Pfeil hoch oder runter auf dem Griff. In ein anderes Modul und an eine bestimmte Stelle geht es über „Mehr“.
      </p>
      <button type="button" className="mod-add" onClick={() => p.onAddLesson()}>
        <Icon icon={Plus} />
        Neue Stunde
      </button>
    </div>
  );
}

interface CompetenceGridProps {
  competences: Competence[];
  /** Areas of the Bildungsplan to choose from (empty: free text). */
  domains: readonly string[];
  links: Map<string, CompetenceLink[]>;
  onChange(c: Competence[]): void;
}

const LEVELS = [
  { k: 'g', code: 'G', name: 'grundlegend' },
  { k: 'm', code: 'M', name: 'mittel' },
  { k: 'e', code: 'E', name: 'erweitert' },
] as const;

function CompetenceGrid({ competences, domains, links, onChange }: CompetenceGridProps) {
  const update = (i: number, patch: Partial<Competence>) => onChange(competences.map((c, k) => (k === i ? { ...c, ...patch } : c)));
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= competences.length) return;
    const next = [...competences];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <div className="cgrid">
      <p className="mod-hint">
        Je Zeile eine Kompetenz mit „Ich kann …“-Sätzen für die Niveaus G (grundlegend), M (mittel) und E (erweitert). Gedruckt wird ein Raster zum Ankreuzen für die Klasse. Aufgaben verknüpfst du im
        Arbeitsblatt: Aufgabe auswählen und rechts die Kompetenz einstellen.
      </p>
      <ol className="cgrid-rows">
        {competences.map((c, i) => (
          <li key={c.id} className="crow">
            <div className="crow-head">
              <span className="crow-num" aria-hidden="true">
                {i + 1}
              </span>
              <input
                id={'a' + c.id}
                className="input is-quiet crow-title"
                aria-label="Kompetenz"
                value={c.area}
                placeholder="Kompetenz, z. B. Den Treibhauseffekt erklären"
                onChange={(e) => update(i, { area: e.target.value })}
              />
              <div className="crow-actions">
                <button type="button" className="iconbtn" title="Nach oben" aria-label="Nach oben" disabled={i === 0} onClick={() => move(i, -1)}>
                  <Icon icon={ArrowUp} />
                </button>
                <button type="button" className="iconbtn" title="Nach unten" aria-label="Nach unten" disabled={i === competences.length - 1} onClick={() => move(i, 1)}>
                  <Icon icon={ArrowDown} />
                </button>
                <button type="button" className="iconbtn is-danger" title="Löschen" aria-label="Löschen" onClick={() => onChange(competences.filter((_, k) => k !== i))}>
                  <Icon icon={Trash2} />
                </button>
              </div>
            </div>
            <div className="crow-meta">
              <div className="field crow-domain">
                <label htmlFor={'d' + c.id}>Bereich</label>
                <input
                  id={'d' + c.id}
                  className="input"
                  list={domains.length ? 'comp-domains' : undefined}
                  value={c.domain}
                  placeholder={domains[0] ?? 'z. B. Erkenntnisgewinnung'}
                  onChange={(e) => update(i, { domain: e.target.value })}
                />
              </div>
              <div className="field crow-lessons">
                <label htmlFor={'l' + c.id}>Stunde(n)</label>
                <input
                  id={'l' + c.id}
                  className="input"
                  value={c.lessons}
                  placeholder={competenceLessons({ ...c, lessons: '' }, links.get(c.id)) || '2, 3'}
                  onChange={(e) => update(i, { lessons: e.target.value })}
                />
              </div>
              <p className="crow-links">{links.get(c.id)?.length ? <>Verknüpfte Aufgaben: {links.get(c.id)!.map(linkLabel).join(', ')}</> : <>Keine Aufgabe verknüpft.</>}</p>
            </div>
            <div className="crow-levels">
              {LEVELS.map((lv) => (
                <div key={lv.k} className="field crow-level">
                  <label htmlFor={lv.k + c.id}>
                    <span className="crow-code">{lv.code}</span>
                    {lv.name}
                  </label>
                  <textarea id={lv.k + c.id} className="input" rows={3} value={c[lv.k]} onChange={(e) => update(i, { [lv.k]: e.target.value })} />
                </div>
              ))}
            </div>
          </li>
        ))}
      </ol>
      {competences.length === 0 && <p className="lib-empty">Noch keine Kompetenzen.</p>}
      {domains.length > 0 && (
        <datalist id="comp-domains">
          {domains.map((d) => (
            <option key={d} value={d} />
          ))}
        </datalist>
      )}
      <div className="cgrid-add">
        <button type="button" className="btn btn-secondary ui-btn" onClick={() => onChange([...competences, newCompetence(competences.at(-1)?.domain ?? '')])}>
          <Icon icon={Plus} />
          Kompetenz
        </button>
        {domains.length > 0 && (
          <select
            className="input cgrid-template"
            value=""
            aria-label="Kompetenz für einen Bereich des Bildungsplans hinzufügen"
            onChange={(e) => {
              if (e.target.value === '*') onChange([...competences, ...domains.map((d) => newCompetence(d))]);
              else if (e.target.value) onChange([...competences, newCompetence(e.target.value)]);
            }}
          >
            <option value="">Bereich aus dem Bildungsplan hinzufügen …</option>
            {domains.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
            <option value="*">Alle Bereiche auf einmal</option>
          </select>
        )}
      </div>
    </div>
  );
}

/** Design of the module's sheets and slides: the subject's form (by grade), another subject's, or neutral ("Organisch" on slides). */
function LookFields({ m, onChange }: { m: Module; onChange(look: ModuleLook): void }) {
  const ml = m.look ?? DEFAULT_MODULE_LOOK;
  const own = fachOf(m.subject);
  const age = ageOf(m.grade);
  const look = lookFor(m);
  // Sheets take the subject's form; the names of the old designs only matter for the slides.
  const nameOf = (f: Fach) => `${FACH_LABELS[f]} (Folien: ${f === 'eng' && age === 1 ? 'Englisch 5 und 6' : LOOK_NAMES[f][age - 1]})`;
  const fonts = look ? HEAD_FONTS[lookKey(look)] : null;
  return (
    <>
      <div className="field">
        <label htmlFor="m-look">Fach-Design der Blätter und Folien</label>
        <select id="m-look" className="input" value={ml.theme} onChange={(e) => onChange({ ...ml, theme: e.target.value as ModuleLook['theme'] })}>
          <option value="auto">{own ? `Wie das Fach: ${nameOf(own)}` : 'Wie das Fach: neutral (Folien: Organisch)'}</option>
          <option value="organisch">Neutral (Folien: Organisch)</option>
          {(Object.keys(FACH_LABELS) as Fach[]).map((f) => (
            <option key={f} value={f}>
              {nameOf(f)}
            </option>
          ))}
        </select>
      </div>
      {look?.fach === 'eng' && look.age === 1 && (
        <div className="field">
          <label htmlFor="m-look-x">Variante der Folien</label>
          <select id="m-look-x" className="input" value={ml.variant} onChange={(e) => onChange({ ...ml, variant: e.target.value as EngVariant })}>
            {ENG_VARIANTS.map((v) => (
              <option key={v.v} value={v.v}>
                {v.l}
              </option>
            ))}
          </select>
        </div>
      )}
      {fonts && (
        <div className="field">
          <label htmlFor="m-look-h">Schrift der Folien-Überschriften</label>
          <select id="m-look-h" className="input" value={ml.head} onChange={(e) => onChange({ ...ml, head: e.target.value as HeadFont })}>
            <option value="a">{fonts[0]}</option>
            <option value="b">{fonts[1]}</option>
            <option value="o">Caprasimo (wie Organisch)</option>
          </select>
        </div>
      )}
    </>
  );
}
