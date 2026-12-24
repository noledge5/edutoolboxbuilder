import { useId, useState } from 'react';
import { Eye, Printer } from 'lucide-react';
import { Icon } from '../icons';
import { ALL_LEVELS, type TestGroup } from '../model/variants';
import { SegField } from './fields';
import { useDialog } from '../ui/useDialog';

export interface PrintMode {
  solutions: boolean;
  bw: boolean;
  /** Levels whose tasks are printed ('1' G, '2' M, '3' E). */
  levels: string[];
  group: TestGroup;
  /** The sheet, or the Korrekturbogen of a test (tasks with points). */
  what: 'sheet' | 'grading';
  /** Two pages shrunk to A5 side by side on an A4 sheet held sideways. */
  twoUp: boolean;
}

export const DEFAULT_PRINT: PrintMode = { solutions: false, bw: false, levels: ALL_LEVELS, group: '', what: 'sheet', twoUp: false };

interface PrintDialogProps {
  mode: PrintMode;
  /** The document has pages "Für die Lehrkraft" (printed only with the solution sheet). */
  hasTeacherPages: boolean;
  /** Tasks have levels: a version with only some levels can be printed. */
  hasLevels: boolean;
  /** Tasks whose answers or entries group B gets in another order. */
  canShuffle: boolean;
  /** Pages (labels) with a picture block that has no picture yet: it prints as an empty space. */
  emptyImages?: string[];
  /** Pages (labels) with a block that still has the sample text of a scaffold or an untouched new line. */
  unfilled?: string[];
  /** Tasks have points: a Korrekturbogen can be printed. */
  canGrade?: boolean;
  onPreview(mode: PrintMode): void;
  onPrint(mode: PrintMode): void;
  onClose(): void;
}

const LEVELS = [
  { v: '1', l: '★ G' },
  { v: '2', l: '★★ M' },
  { v: '3', l: '★★★ E' },
];

/** Choose student or solution sheet, colour or black-and-white copy master, levels and test group before printing. */
export function PrintDialog({ mode, hasTeacherPages, hasLevels, canShuffle, emptyImages = [], unfilled = [], canGrade = false, onPreview, onPrint, onClose }: PrintDialogProps) {
  const [m, setM] = useState(mode);
  const levelsId = useId();
  useDialog(() => onClose());
  const toggleLevel = (l: string) => {
    const levels = m.levels.includes(l) ? m.levels.filter((x) => x !== l) : [...m.levels, l].sort();
    if (levels.length) setM({ ...m, levels });
  };
  const someLevels = hasLevels && m.levels.length < ALL_LEVELS.length;
  const grading = canGrade && m.what === 'grading';
  return (
    <div className="dialog-backdrop" data-noprint="1" onClick={onClose}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label="Drucken" onClick={(e) => e.stopPropagation()}>
        <div className="dialog-title">Drucken / PDF</div>
        {canGrade && (
          <SegField<PrintMode['what']>
            label="Was drucken?"
            value={m.what}
            options={[
              { v: 'sheet', l: 'Arbeitsblatt' },
              { v: 'grading', l: 'Korrekturbogen' },
            ]}
            onPick={(what) => setM({ ...m, what })}
          />
        )}
        {!grading && emptyImages.length > 0 && (
          <p className="dialog-body print-warn" role="status">
            {emptyImages.length === 1 ? 'Ein Bildfeld ist' : `${emptyImages.length} Bildfelder sind`} noch leer ({[...new Set(emptyImages)].join(', ')}). Auf dem Blatt bleibt dort eine leere Fläche.
          </p>
        )}
        {!grading && unfilled.length > 0 && (
          <p className="dialog-body print-warn" role="status">
            {unfilled.length === 1 ? 'Ein Baustein hat' : `${unfilled.length} Bausteine haben`} noch den Platzhalter-Text ({[...new Set(unfilled)].join(', ')}).
          </p>
        )}
        {!grading && (
          <>
            <SegField<boolean>
              label="Fassung"
              value={m.solutions}
              options={[
                { v: false, l: 'Schülerfassung' },
                { v: true, l: 'Lösungsfassung' },
              ]}
              onPick={(solutions) => setM({ ...m, solutions })}
            />
            <SegField<boolean>
              label="Druck"
              value={m.bw}
              options={[
                { v: false, l: 'Farbe' },
                { v: true, l: 'S/W-Kopiervorlage' },
              ]}
              onPick={(bw) => setM({ ...m, bw })}
            />
            <SegField<boolean>
              label="Format"
              value={m.twoUp}
              options={[
                { v: false, l: 'A4' },
                { v: true, l: 'Zwei Seiten auf ein Blatt (A5)' },
              ]}
              onPick={(twoUp) => setM({ ...m, twoUp })}
            />
          </>
        )}
        {hasLevels && (
          <div className="field">
            <label id={levelsId}>Aufgaben auf dem Blatt (Niveau)</label>
            <div className="seg-pills" role="group" aria-labelledby={levelsId}>
              {LEVELS.map((o) => {
                const on = m.levels.includes(o.v);
                return (
                  <button key={o.v} type="button" aria-pressed={on} className={'seg-pill' + (on ? ' is-on' : '')} onClick={() => toggleLevel(o.v)}>
                    {o.l}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        <SegField<TestGroup>
          label="Testgruppe"
          value={m.group}
          options={[
            { v: '', l: 'keine' },
            { v: 'A', l: 'Gruppe A' },
            { v: 'B', l: 'Gruppe B' },
          ]}
          onPick={(group) => setM({ ...m, group })}
        />
        <p className="dialog-body print-hint">
          {grading ? (
            <>
              Der Korrekturbogen listet jede Aufgabe mit Punkten und Kompetenz, dazu Summe und Notenschlüssel. Zwei Bögen stehen auf einer A4-Seite zum Zerschneiden (bei sehr vielen Aufgaben einer): Druck so viele Exemplare wie die halbe Klasse.{' '}
              {someLevels ? 'Er passt zu den gewählten Niveaus.' : ''}
            </>
          ) : (
            <>
              {m.twoUp ? 'Je zwei Seiten stehen verkleinert auf A5 nebeneinander auf einem A4-Blatt quer, zum Falten oder Schneiden. Im Druckdialog „Querformat“ lassen.' : ''}{' '}
              {m.solutions ? 'Die Lösungsfassung zeigt die hinterlegten Lösungen in den Lücken, Tabellen, Schreiblinien und beim Ankreuzen und Zuordnen.' : 'Die Schülerfassung zeigt keine Lösungen.'}{' '}
              {hasTeacherPages && (m.solutions ? 'Die Seiten „Für die Lehrkraft“ sind dabei.' : 'Die Seiten „Für die Lehrkraft“ werden nicht gedruckt.')}{' '}
              {m.bw ? 'Die S/W-Kopiervorlage ersetzt Farbflächen durch Umrisse, damit Kopien sauber bleiben.' : ''}{' '}
              {someLevels ? 'Aufgaben der anderen Niveaus fallen weg (Aufgaben ohne Niveau bleiben); Nummern, Punkte und Notenschlüssel passen sich an, im Fußband steht das Niveau.' : ''}{' '}
              {m.group === 'B'
                ? canShuffle
                  ? 'Gruppe B hat die Antworten beim Ankreuzen, Zuordnen und Richtig/Falsch und die Einträge (Sätze ordnen, Umformen, Vokabeltest, Bild-Vokabeln, Bingo, Reihenfolge, Sortieren, Wörter am Zeitstrahl) in anderer Reihenfolge; Kreuzworträtsel und Wortgitter sind anders angeordnet. Die Lösungsfassung passt dazu.'
                  : 'Auf diesem Blatt gibt es nichts zu mischen: Gruppe B sieht aus wie Gruppe A.'
                : m.group === 'A'
                  ? 'Gruppe A ist das Blatt, wie es ist, mit „Gruppe A“ im Kopfband.'
                  : ''}
            </>
          )}
        </p>
        <div className="dialog-actions">
          <button type="button" className="btn btn-secondary ui-btn" onClick={onClose}>
            Abbrechen
          </button>
          <button type="button" className="btn btn-secondary ui-btn" onClick={() => onPreview(m)}>
            <Icon icon={Eye} />
            Vorschau
          </button>
          <button type="button" className="btn btn-primary ui-btn" onClick={() => onPrint(m)}>
            <Icon icon={Printer} />
            Drucken
          </button>
        </div>
      </div>
    </div>
  );
}
