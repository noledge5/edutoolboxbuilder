// Vocabulary test from the module's word fields and the vocabulary lists of its sheets: a random choice of words
// becomes a new lesson with a test page.
import { useState } from 'react';
import { Shuffle } from 'lucide-react';
import { NumberField, SegField } from '../editor/fields';
import { Icon } from '../icons';
import type { TestDirection, VocabEntry } from '../model/language';
import { useDialog } from '../ui/useDialog';
import { uniqueEntries } from './wordfields';

export interface VocabTestOptions {
  count: number;
  direction: TestDirection;
  fold: boolean;
  gradeScale: boolean;
}

/** Where words can come from: a word field, or the vocabulary lists of the module's sheets. */
export interface WordSource {
  id: string;
  label: string;
  entries: VocabEntry[];
}

const words = (n: number) => `${n} ${n === 1 ? 'Wort' : 'Wörter'}`;

/** Ticks for the sources of words (only when there is more than one), with the number of words of each. */
export function SourceChecks({ sources, on, onChange }: { sources: WordSource[]; on: Set<string>; onChange(on: Set<string>): void }) {
  if (sources.length < 2) return null;
  return (
    <fieldset className="field wf-sources">
      <legend>Wörter aus</legend>
      {sources.map((s) => (
        <label key={s.id} className="check-row">
          <input
            type="checkbox"
            checked={on.has(s.id)}
            onChange={(e) => onChange(new Set(e.target.checked ? [...on, s.id] : [...on].filter((x) => x !== s.id)))}
          />
          <span>
            {s.label} <span className="wf-count">({words(s.entries.length)})</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

/** The sources ticked at the start: the chosen ones, or all. */
export const initialSources = (sources: WordSource[], chosen?: string[]) => new Set(chosen?.length ? chosen : sources.map((s) => s.id));

interface VocabTestDialogProps {
  sources: WordSource[];
  /** Sources ticked at the start (a test from one word field); all when absent. */
  chosen?: string[];
  onCreate(o: VocabTestOptions, entries: VocabEntry[]): void;
  onClose(): void;
}

export function VocabTestDialog({ sources, chosen, onCreate, onClose }: VocabTestDialogProps) {
  const [on, setOn] = useState(() => initialSources(sources, chosen));
  const entries = uniqueEntries(sources.filter((s) => on.has(s.id)).flatMap((s) => s.entries));
  const available = entries.length;
  const [o, setO] = useState<VocabTestOptions>({ count: 10, direction: 'de-en', fold: false, gradeScale: true });
  const count = Math.max(1, Math.min(o.count, available));
  useDialog(() => onClose());
  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label="Vokabeltest erstellen" onClick={(e) => e.stopPropagation()}>
        <div className="dialog-title">Vokabeltest erstellen</div>
        <p className="dialog-body">
          {sources.length > 1 ? `Gewählt: ${words(available)}.` : `${sources[0]?.label ?? 'Wörter'}: ${words(available)}.`} Der Baukasten wählt zufällig aus und legt eine neue Stunde mit dem
          Test an. Jeder Aufruf mischt neu.
        </p>
        <SourceChecks sources={sources} on={on} onChange={setOn} />
        <NumberField label="Anzahl Wörter" value={count} min={1} max={Math.max(1, available)} onChange={(n) => setO({ ...o, count: n })} />
        <SegField<TestDirection>
          label="Richtung"
          value={o.direction}
          options={[
            { v: 'de-en', l: 'Deutsch → Englisch' },
            { v: 'en-de', l: 'Englisch → Deutsch' },
            { v: 'mixed', l: 'Gemischt' },
          ]}
          onPick={(direction) => setO({ ...o, direction })}
        />
        <SegField<boolean>
          label="Art"
          value={o.fold}
          options={[
            { v: false, l: 'Test (Lösung in der Lösungsfassung)' },
            { v: true, l: 'Knicktest zum Üben' },
          ]}
          onPick={(fold) => setO({ ...o, fold })}
        />
        <SegField<boolean>
          label="Notenschlüssel"
          value={o.gradeScale}
          options={[
            { v: true, l: 'Dazu' },
            { v: false, l: 'Ohne' },
          ]}
          onPick={(gradeScale) => setO({ ...o, gradeScale })}
        />
        <div className="dialog-actions">
          <button type="button" className="btn btn-secondary ui-btn" onClick={onClose}>
            Abbrechen
          </button>
          <button type="button" className="btn btn-primary ui-btn" disabled={!available} onClick={() => onCreate({ ...o, count }, entries)}>
            <Icon icon={Shuffle} />
            Test erstellen
          </button>
        </div>
      </div>
    </div>
  );
}
