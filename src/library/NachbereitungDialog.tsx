// The Nachbereitung of a lesson (CONTEXT.md): after the lesson, how far the class got and what stays open. Opened from
// the module, from the lesson's menu and after presenting for a while.
import { useState } from 'react';
import { CircleCheck, CircleX, Contrast, NotebookPen, Trash2, type LucideIcon } from 'lucide-react';
import { Icon } from '../icons';
import { useDialog } from '../ui/useDialog';
import { dayOf, GESCHAFFT, REVIEW_NOTE_MAX } from './nachbereitung';
import type { Geschafft, Nachbereitung } from './types';
import './module.css';

export const STATUS_ICONS: Record<Geschafft, LucideIcon> = { ja: CircleCheck, teilweise: Contrast, nein: CircleX };

interface Props {
  /** „Stunde 3: Telling the time“ */
  label: string;
  review: Nachbereitung | null;
  /** Right after presenting: asks „Wie lief die Stunde?“. */
  afterPresenting?: boolean;
  onSave(status: Geschafft | '', note: string): void;
  onDelete(): void;
  onClose(): void;
}

export function NachbereitungDialog({ label, review, afterPresenting, onSave, onDelete, onClose }: Props) {
  useDialog(() => onClose());
  const [status, setStatus] = useState<Geschafft | ''>(review?.status ?? '');
  const [note, setNote] = useState(review?.note ?? '');
  const empty = !status && !note.trim();
  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <form
        className="dialog nb-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="nb-h"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (!empty) onSave(status, note.trim());
        }}
      >
        <div id="nb-h" className="dialog-title">
          {afterPresenting ? 'Wie lief die Stunde?' : 'Nachbereitung'}
        </div>
        <p className="dialog-body">
          <b>{label}</b>
          <br />
          Nur für dich, auch im gemeinsamen Curriculum. Die nächste Stunde zeigt sie oben, und die KI plant damit weiter.
        </p>
        <div className="seg-pills nb-status" role="group" aria-label="Wie weit kam die Klasse?">
          {GESCHAFFT.map((g) => (
            <button key={g.v} type="button" className={'seg-pill nb-pill is-' + g.v + (status === g.v ? ' is-on' : '')} aria-pressed={status === g.v} onClick={() => setStatus(status === g.v ? '' : g.v)}>
              <Icon icon={STATUS_ICONS[g.v]} size={16} />
              {g.short}
            </button>
          ))}
        </div>
        <div className="field">
          <label htmlFor="nb-note">Was lief, was ist offen?</label>
          <textarea
            id="nb-note"
            className="input"
            rows={4}
            maxLength={REVIEW_NOTE_MAX}
            autoFocus={!afterPresenting}
            placeholder="z. B. Aufgabe 4 nicht geschafft; „quarter to“ nächste Stunde noch einmal üben."
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !empty) {
                e.preventDefault();
                onSave(status, note.trim());
              }
            }}
          />
        </div>
        <div className="dialog-actions">
          {review && (
            <button type="button" className="btn btn-secondary ui-btn is-danger nb-delete" onClick={onDelete} title={`Nachbereitung vom ${dayOf(review.at)} löschen`}>
              <Icon icon={Trash2} />
              Löschen
            </button>
          )}
          <button type="button" className="btn btn-secondary ui-btn" onClick={onClose}>
            {afterPresenting ? 'Später' : 'Abbrechen'}
          </button>
          <button type="submit" className="btn btn-primary ui-btn" disabled={empty}>
            <Icon icon={NotebookPen} />
            Festhalten
          </button>
        </div>
      </form>
    </div>
  );
}
