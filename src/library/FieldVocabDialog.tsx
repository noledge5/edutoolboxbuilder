// „Vokabelliste aus den Wortfeldern“: the chosen word fields become a lesson „Vocabulary“, one list per field and a
// word web when there are several (vocabPages in src/ai/vocab.ts).
import { useState } from 'react';
import { BookA } from 'lucide-react';
import { Icon } from '../icons';
import { useDialog } from '../ui/useDialog';
import type { WordField } from './types';
import { SourceChecks, initialSources, type WordSource } from './VocabTestDialog';
import { fieldEntries } from './wordfields';

interface FieldVocabDialogProps {
  fields: WordField[];
  /** Fields ticked at the start; all when absent. */
  chosen?: string[];
  onCreate(fields: WordField[]): void;
  onClose(): void;
}

export const fieldLabel = (f: WordField) => `Wortfeld „${f.name.trim() || 'ohne Namen'}“`;

/** Each word field with complete words as a source of words. */
export const fieldSources = (fields: WordField[]): WordSource[] =>
  fields.map((f) => ({ id: f.id, label: fieldLabel(f), entries: fieldEntries([f]) })).filter((s) => s.entries.length);

export function FieldVocabDialog({ fields, chosen, onCreate, onClose }: FieldVocabDialogProps) {
  const sources = fieldSources(fields);
  const [on, setOn] = useState(() => initialSources(sources, chosen));
  const picked = fields.filter((f) => on.has(f.id) && sources.some((s) => s.id === f.id));
  const n = fieldEntries(picked).length;
  useDialog(() => onClose());
  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label="Vokabelliste aus den Wortfeldern" onClick={(e) => e.stopPropagation()}>
        <div className="dialog-title">Vokabelliste aus den Wortfeldern</div>
        <p className="dialog-body">
          Daraus entsteht eine eigene Stunde „Vocabulary“: je Wortfeld eine Liste mit Englisch, Deutsch und Beispielsatz, bei mehreren Wortfeldern dazu ein Wortnetz zum Ergänzen. Bilder setzt du danach im
          Panel der Liste ein. Wörter ohne Deutsch bleiben draußen.
        </p>
        <SourceChecks sources={sources} on={on} onChange={setOn} />
        {sources.length === 1 && (
          <p className="dialog-body">
            {sources[0].label}: {n} {n === 1 ? 'Wort' : 'Wörter'}.
          </p>
        )}
        <div className="dialog-actions">
          <button type="button" className="btn btn-secondary ui-btn" onClick={onClose}>
            Abbrechen
          </button>
          <button type="button" className="btn btn-primary ui-btn" disabled={!n} onClick={() => onCreate(picked)}>
            <Icon icon={BookA} />
            Stunde anlegen
          </button>
        </div>
      </div>
    </div>
  );
}
