// The strip above a lesson of a gemeinsames Curriculum (in the editor and the slides): which version is shown, the
// shared lesson (changes count for everyone) or Meine Fassung (only the teacher sees it), and what a colleague changed
// in the shared lesson since she made hers.
import { Info, Trash2, UserRound, UsersRound } from 'lucide-react';
import { Icon } from '../icons';

export interface MineBarProps {
  /** Meine Fassung is shown (else the shared lesson). */
  mine: boolean;
  /** The teacher has a Meine Fassung of this lesson. */
  has: boolean;
  /** What a colleague changed since („Anna hat … geändert …“); '' when nothing. */
  news: string;
  onShow(mine: boolean): void;
  onCreate(): void;
  onDelete(): void;
  onSeen(): void;
}

export function MineBar({ mine, has, news, onShow, onCreate, onDelete, onSeen }: MineBarProps) {
  return (
    <>
      <div className={'ed-note ed-mine' + (mine ? ' is-mine' : '')}>
        <Icon icon={mine ? UserRound : UsersRound} size={16} />
        <div className="seg-pills ed-mine-seg" role="radiogroup" aria-label="Welche Fassung">
          <button type="button" role="radio" aria-checked={!mine} className={'seg-pill' + (!mine ? ' is-on' : '')} onClick={() => mine && onShow(false)}>
            Gemeinsame Stunde
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={mine}
            className={'seg-pill' + (mine ? ' is-on' : '')}
            title={has ? 'Deine eigene Fassung dieser Stunde' : 'Eine Kopie der gemeinsamen Stunde, die nur du siehst'}
            onClick={() => (mine ? undefined : has ? onShow(true) : onCreate())}
          >
            {has ? 'Meine Fassung' : 'Meine Fassung anlegen'}
          </button>
        </div>
        <span className="ed-mine-text">
          {mine ? 'Nur du siehst sie. Die gemeinsame Stunde bleibt, wie sie ist.' : 'Änderungen gelten für alle im gemeinsamen Curriculum.'}
        </span>
        {mine && (
          <button type="button" className="btn btn-ghost ui-btn ed-note-ai" onClick={onDelete} aria-label="Meine Fassung löschen" title="Meine Fassung löschen; die gemeinsame Stunde bleibt">
            <Icon icon={Trash2} size={15} />
            <span className="ed-mine-del">Löschen</span>
          </button>
        )}
      </div>
      {has && news && (
        <div className="ed-note ed-mine-news">
          <Icon icon={Info} size={16} />
          <span>{news}</span>
          {mine && (
            <button type="button" className="btn btn-secondary ui-btn ed-note-ai" onClick={() => onShow(false)}>
              Ansehen
            </button>
          )}
          <button type="button" className="btn btn-secondary ui-btn ed-note-ai" onClick={onSeen} title="Den Hinweis ausblenden, bis die gemeinsame Stunde wieder geändert wird">
            Gesehen
          </button>
        </div>
      )}
    </>
  );
}
