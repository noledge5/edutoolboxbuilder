// „Gemischte Übung“: tasks of the lessons so far become a new practice sheet (model/uebung.ts), without AI. The teacher
// sees the choice before it is made and can leave tasks out or have others drawn.
import { useMemo, useState } from 'react';
import { Plus, Shuffle } from 'lucide-react';
import { SegField } from '../editor/fields';
import { BLOCK_ICONS, Icon } from '../icons';
import { slideText, type EarlierLesson } from '../model/abruf';
import { BLOCK_TYPES } from '../model/blockTypes';
import { minutesText, taskMinutes } from '../model/lerncheck';
import { ageOf } from '../model/look';
import { mixPractice, practicePages, practiceRecall, practiceTasks, practiceWords } from '../model/uebung';
import { str } from '../model/text';
import type { Block, Page } from '../model/types';
import { useDialog } from '../ui/useDialog';
import { gradeLabel } from './model';
import type { Module } from './types';

/** "Ergänze." says little: a short instruction gets the beginning of what stands below it. */
function taskText(b: Block): string {
  const prompt = slideText(str(b.props.prompt));
  const more = prompt.length > 28 ? '' : slideText(str(b.props.text) || str(b.props.items) || str(b.props.left)).replace(/\s*\n\s*/g, ', ');
  return [prompt, more.length > 70 ? `${more.slice(0, 68).trimEnd()} …` : more].filter(Boolean).join(' ').replace(/…\s*\./g, '…') || BLOCK_TYPES[b.type].label;
}

interface PracticeDialogProps {
  module: Module;
  /** The worked-out lessons of the module and of earlier ones, the last first. */
  earlier: EarlierLesson[];
  onCreate(pages: Page[]): void;
  onClose(): void;
}

export function PracticeDialog({ module: m, earlier, onCreate, onClose }: PracticeDialogProps) {
  useDialog(() => onClose());
  const [minutes, setMinutes] = useState(20);
  const hasBefore = earlier.some((e) => !e.sameModule);
  const [all, setAll] = useState(false);
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1000));
  const [off, setOff] = useState<Set<string>>(new Set());
  const lessons = useMemo(() => (all ? earlier : earlier.filter((e) => e.sameModule)), [earlier, all]);
  const tasks = useMemo(() => practiceTasks(lessons), [lessons]);
  const mix = useMemo(() => mixPractice(tasks, minutes, seed), [tasks, minutes, seed]);
  const chosen = mix.filter((t) => !off.has(t.block.id));
  const sum = chosen.reduce((n, t) => n + t.minutes, 0);
  const wordTest = useMemo(() => practiceWords(lessons, seed), [lessons, seed]);
  const [withWords, setWithWords] = useState(true);
  const words = withWords ? wordTest : null;
  const recall = practiceRecall(lessons, chosen, seed, m.lang, !!words);
  const count = recall ? recall.split('\n').length : 0;
  const age = ageOf(m.grade);
  const total = sum + count + (words ? taskMinutes(words, age) : 0);
  const redraw = () => {
    setSeed(seed + 1);
    setOff(new Set());
  };
  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div className="dialog practice-dialog" role="dialog" aria-modal="true" aria-labelledby="practice-h" onClick={(e) => e.stopPropagation()}>
        <div id="practice-h" className="dialog-title">
          Gemischte Übung
        </div>
        <p className="dialog-body">
          Aufgaben aus früheren Stunden, durcheinander statt nach Thema. So muss die Klasse jedes Mal selbst erkennen, was gefragt ist. Dabei sind nur Aufgaben mit Lösung, die ohne das alte Blatt gehen.
        </p>
        <SegField<number>
          label="Länge"
          value={minutes}
          options={[
            { v: 10, l: '10 Min.' },
            { v: 20, l: '20 Min.' },
            { v: 30, l: '30 Min.' },
          ]}
          onPick={setMinutes}
        />
        {hasBefore && (
          <label className="check-row">
            <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} />
            <span>Auch aus früheren Modulen von {gradeLabel(m)}</span>
          </label>
        )}
        {mix.length ? (
          <ul className="practice-list" aria-label="Aufgaben für das Blatt">
            {mix.map((t) => (
              <li key={t.block.id}>
                <label className="check-row">
                  <input
                    type="checkbox"
                    checked={!off.has(t.block.id)}
                    onChange={(e) => setOff(new Set(e.target.checked ? [...off].filter((x) => x !== t.block.id) : [...off, t.block.id]))}
                  />
                  <Icon icon={BLOCK_ICONS[t.block.type]} size={16} />
                  <span>
                    {taskText(t.block)}
                    <small>
                      {t.where} · {BLOCK_TYPES[t.block.type].label}
                    </small>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        ) : (
          <p className="practice-empty">
            Noch keine passende Aufgabe{hasBefore && !all ? ' in diesem Modul' : ''}. Es braucht ausgearbeitete Stunden mit Aufgaben, bei denen eine Lösung eingetragen ist.
          </p>
        )}
        {wordTest && (
          <label className="check-row">
            <input type="checkbox" checked={withWords} onChange={(e) => setWithWords(e.target.checked)} />
            <span>Dazu {str(wordTest.props.rows).split('\n').length} Vokabeln als Knicktest</span>
          </label>
        )}
        {mix.length + (words ? 1 : 0) > 0 && (
          <p className="practice-sum" aria-live="polite">
            {chosen.length} {chosen.length === 1 ? 'Aufgabe' : 'Aufgaben'}, {minutesText(total)}
            {count > 0 && ` Davor ${count === 1 ? 'eine Frage' : `${count} Fragen`} „Weißt du noch?“, am Ende die Selbstkontrolle.`}
            {count === 0 && ' Am Ende die Selbstkontrolle.'}
            {mix.length === tasks.length && total < minutes * 0.75 && ' Mehr passende Aufgaben gibt es bisher nicht.'}
          </p>
        )}
        <div className="dialog-actions">
          <button type="button" className="btn btn-ghost ui-btn" disabled={mix.length < 2 && !words} onClick={redraw}>
            <Icon icon={Shuffle} />
            Neu mischen
          </button>
          <button type="button" className="btn btn-secondary ui-btn" onClick={onClose}>
            Abbrechen
          </button>
          <button
            type="button"
            className="btn btn-primary ui-btn"
            disabled={!chosen.length && !words}
            onClick={() => onCreate(practicePages(chosen, { lang: m.lang, kicker: `${gradeLabel(m)} · ${m.title}`, recall, words }))}
          >
            <Icon icon={Plus} />
            Als neue Stunde anlegen
          </button>
        </div>
      </div>
    </div>
  );
}
