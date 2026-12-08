// The Wortfelder of a module (tab „Wortfelder“): each field a small table (Englisch, Deutsch, Beispielsatz) to type in,
// or a list pasted at once, one word per line („mother = Mutter“), also straight from a table. A3 of
// docs/plan-gemeinsam-2027.md.
import { useLayoutEffect, useMemo, useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react';
import { BookA, ClipboardPaste, MoreHorizontal, Plus, Shuffle, Trash2, X } from 'lucide-react';
import { Menu } from '../editor/TopBar';
import { Icon } from '../icons';
import { useDialog } from '../ui/useDialog';
import { addWords, emptyWord, fieldEntries, fieldsFromVocab, mergeFields, newWordField, parseWords, wordCount, wordKey } from './wordfields';
import type { FieldWord, Lesson, WordField } from './types';

interface WordFieldsProps {
  fields: WordField[];
  /** The module's lessons, for „Aus den Vokabellisten übernehmen“. */
  lessons: Lesson[];
  /** Typing: saved at once, without a step of „Rückgängig“. */
  onType(fields: WordField[]): void;
  /** Adding a field, pasting and deleting: one step of „Rückgängig“. */
  onCommit(fields: WordField[], text: string): void;
  /** „Vokabelliste …“ and „Vokabeltest …“: the dialogs, with these fields ticked (all when absent). */
  onList(chosen?: string[]): void;
  onTest(chosen?: string[]): void;
}

type Col = keyof FieldWord;
const COLS: { col: Col; label: string; lang: string; placeholder: string }[] = [
  { col: 'en', label: 'Englisch', lang: 'en', placeholder: 'mother' },
  { col: 'de', label: 'Deutsch', lang: 'de', placeholder: 'Mutter' },
  { col: 'example', label: 'Beispielsatz', lang: 'en', placeholder: 'Beispielsatz (wahlweise)' },
];
const count = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
const isEmpty = (w: FieldWord) => !w.en.trim() && !w.de.trim() && !w.example.trim();
/** A paste that is a list (several lines, table cells or „englisch = deutsch“), not a single word. */
const isList = (text: string) => /\n|\t|=/.test(text.trim());

export function WordFields({ fields, lessons, onType, onCommit, onList, onTest }: WordFieldsProps) {
  const [pasteInto, setPasteInto] = useState<WordField | null>(null);
  // The field to focus after the next render (a new row, a new field).
  const focus = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (!focus.current) return;
    const el = document.querySelector<HTMLInputElement>(focus.current);
    focus.current = null;
    el?.focus();
  });
  const fromLists = useMemo(() => fieldsFromVocab(lessons.map((l) => l.doc)), [lessons]);
  const known = new Set(fields.flatMap((f) => f.words.map((w) => wordKey(w.en))));
  const newFromLists = fromLists.reduce((n, f) => n + f.words.filter((w) => !known.has(wordKey(w.en))).length, 0);

  const put = (f: WordField) => fields.map((x) => (x.id === f.id ? f : x));
  const cell = (f: WordField, i: number, col: Col) => `[data-word="${f.id}:${i}:${col}"]`;
  const name = (f: WordField) => (f.name.trim() ? `„${f.name.trim()}“` : 'ohne Namen');

  const addField = () => {
    const f = newWordField();
    focus.current = `[data-field-name="${f.id}"]`;
    onCommit([...fields, f], 'Neues Wortfeld');
  };
  const addRow = (f: WordField, at = f.words.length) => {
    const words = [...f.words];
    words.splice(at, 0, emptyWord());
    focus.current = cell(f, at, 'en');
    onType(put({ ...f, words }));
  };
  const removeRow = (f: WordField, i: number, refocus = false) => {
    const w = f.words[i];
    const next = put({ ...f, words: f.words.filter((_, k) => k !== i) });
    if (refocus) focus.current = i > 0 ? cell(f, i - 1, 'en') : `[data-field-name="${f.id}"]`;
    if (isEmpty(w)) onType(next);
    else onCommit(next, `„${w.en || w.de}“ aus ${name(f)} gelöscht`);
  };
  const insert = (f: WordField, words: FieldWord[], at = f.words.length) => {
    const before = f.words.slice(0, at);
    const after = f.words.slice(at);
    const added = addWords([...before, ...after], words).slice(before.length + after.length);
    if (!added.length) return 0;
    focus.current = cell(f, at + added.length - 1, 'en');
    onCommit(put({ ...f, words: [...before, ...added, ...after] }), `${count(added.length, 'Wort', 'Wörter')} in ${name(f)} eingefügt`);
    return added.length;
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>, f: WordField, i: number, col: Col) => {
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      e.preventDefault();
      // On to the next word; after the last one a new row.
      if (i + 1 < f.words.length) document.querySelector<HTMLInputElement>(cell(f, i + 1, col))?.focus();
      else addRow(f);
    } else if (e.key === 'Backspace' && col === 'en' && isEmpty(f.words[i])) {
      e.preventDefault();
      removeRow(f, i, true);
    }
  };
  const onPaste = (e: ClipboardEvent<HTMLInputElement>, f: WordField, i: number) => {
    const text = e.clipboardData.getData('text');
    if (!isList(text)) return;
    const words = parseWords(text);
    if (!words.length) return;
    e.preventDefault();
    // Into an empty row the list replaces it; otherwise it comes after the word.
    if (isEmpty(f.words[i])) insert({ ...f, words: f.words.filter((_, k) => k !== i) }, words, i);
    else insert(f, words, i + 1);
  };

  const takeLists = () => {
    const next = mergeFields(fields, fromLists);
    onCommit(next, `${count(wordCount(next) - wordCount(fields), 'Wort', 'Wörter')} aus den Vokabellisten übernommen`);
  };
  const fromListsButton = newFromLists > 0 && (
    <button type="button" className="btn btn-secondary ui-btn" onClick={takeLists}>
      Aus den Vokabellisten übernehmen ({count(newFromLists, 'Wort', 'Wörter')})
    </button>
  );

  if (!fields.length)
    return (
      <div className="mod-empty">
        <p>
          Noch keine Wortfelder. Ein Wortfeld ist eine Gruppe von Wörtern zu einem Thema, z. B. „family“: je Wort Englisch und Deutsch, wahlweise mit Beispielsatz. Die KI kennt die Wortfelder, wenn sie
          Stunden dieses Moduls plant.
        </p>
        <div className="mod-empty-actions">
          <button type="button" className="btn btn-secondary ui-btn" onClick={addField}>
            <Icon icon={Plus} />
            Neues Wortfeld
          </button>
          {fromListsButton}
        </div>
      </div>
    );

  return (
    <div className="wf-wrap">
      {fields.map((f) => (
        <section key={f.id} className="wf" aria-label={`Wortfeld ${f.name || 'ohne Namen'}`}>
          <div className="wf-head">
            <input
              className="input is-quiet wf-name"
              data-field-name={f.id}
              aria-label="Name des Wortfelds"
              placeholder="Name, z. B. family"
              lang="en"
              value={f.name}
              onChange={(e) => onType(put({ ...f, name: e.target.value }))}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return;
                e.preventDefault();
                if (f.words.length) document.querySelector<HTMLInputElement>(cell(f, 0, 'en'))?.focus();
                else addRow(f);
              }}
            />
            <span className="wf-count">{count(f.words.filter((w) => !isEmpty(w)).length, 'Wort', 'Wörter')}</span>
            <div className="wf-tools">
              <button type="button" className="btn btn-secondary ui-btn" onClick={() => setPasteInto(f)}>
                <Icon icon={ClipboardPaste} />
                Liste einfügen …
              </button>
              <Menu
                label="Mehr"
                icon={MoreHorizontal}
                className="lrow-more"
                items={[
                  ...(fieldEntries([f]).length
                    ? [
                        { label: 'Vokabelliste daraus …', icon: BookA, onClick: () => onList([f.id]) },
                        { label: 'Vokabeltest daraus …', icon: Shuffle, onClick: () => onTest([f.id]) },
                      ]
                    : []),
                  { label: 'Wortfeld löschen', icon: Trash2, onClick: () => onCommit(fields.filter((x) => x.id !== f.id), `Wortfeld ${name(f)} gelöscht`) },
                ]}
              />
            </div>
          </div>
          {f.words.length > 0 && (
            <table className="wf-table">
              <thead>
                <tr>
                  {COLS.map((c) => (
                    <th key={c.col} scope="col">
                      {c.label}
                    </th>
                  ))}
                  <th scope="col" aria-label="Löschen" />
                </tr>
              </thead>
              <tbody>
                {f.words.map((w, i) => (
                  <tr key={i}>
                    {COLS.map((c) => (
                      <td key={c.col} className={'wf-' + c.col}>
                        <input
                          className="input is-quiet"
                          data-word={`${f.id}:${i}:${c.col}`}
                          lang={c.lang}
                          aria-label={`${c.label}, Wort ${i + 1}`}
                          placeholder={i === 0 ? c.placeholder : c.col === 'example' ? 'Beispielsatz' : ''}
                          value={w[c.col]}
                          onChange={(e) => onType(put({ ...f, words: f.words.map((x, k) => (k === i ? { ...x, [c.col]: e.target.value } : x)) }))}
                          onKeyDown={(e) => onKey(e, f, i, c.col)}
                          onPaste={(e) => onPaste(e, f, i)}
                        />
                      </td>
                    ))}
                    <td className="wf-del">
                      <button type="button" className="iconbtn" title="Wort löschen" aria-label={`„${w.en || w.de || `Wort ${i + 1}`}“ löschen`} onClick={() => removeRow(f, i)}>
                        <Icon icon={X} size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <button type="button" className="wf-add" onClick={() => addRow(f)}>
            <Icon icon={Plus} size={16} />
            Wort
          </button>
        </section>
      ))}
      <div className="wf-actions">
        <button type="button" className="btn btn-secondary ui-btn" onClick={addField}>
          <Icon icon={Plus} />
          Neues Wortfeld
        </button>
        {fromListsButton}
        {fieldEntries(fields).length > 0 && (
          <>
            <button type="button" className="btn btn-secondary ui-btn" onClick={() => onList()}>
              <Icon icon={BookA} />
              Vokabelliste …
            </button>
            <button type="button" className="btn btn-secondary ui-btn" onClick={() => onTest()}>
              <Icon icon={Shuffle} />
              Vokabeltest …
            </button>
          </>
        )}
      </div>
      <p className="mod-hint">Eine Liste einfügen: je Zeile „englisch = deutsch“, wahlweise mit „| Beispielsatz“. Zeilen aus einer Tabelle gehen auch direkt in die Felder. Enter springt zum nächsten Wort.</p>
      {pasteInto && (
        <WordListDialog
          field={pasteInto}
          onAdd={(words) => {
            const f = fields.find((x) => x.id === pasteInto.id);
            setPasteInto(null);
            if (f) insert(f, words);
          }}
          onClose={() => setPasteInto(null)}
        />
      )}
    </div>
  );
}

/** „Liste einfügen …“: a list typed or pasted, one word per line; shows what it reads before anything is added. */
function WordListDialog({ field, onAdd, onClose }: { field: WordField; onAdd(words: FieldWord[]): void; onClose(): void }) {
  useDialog(() => onClose());
  const [text, setText] = useState('');
  const words = parseWords(text);
  const known = new Set(field.words.map((w) => wordKey(w.en)));
  const fresh = words.filter((w) => !w.en || !known.has(wordKey(w.en)));
  const noGerman = fresh.filter((w) => !w.de).length;
  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div className="dialog wf-dialog" role="dialog" aria-modal="true" aria-labelledby="wf-dialog-h" onClick={(e) => e.stopPropagation()}>
        <div id="wf-dialog-h" className="dialog-title">
          Wörter in {field.name.trim() ? `„${field.name.trim()}“` : 'das Wortfeld'} einfügen
        </div>
        <p className="dialog-body">Je Zeile ein Wort: „englisch = deutsch“, wahlweise mit „| Beispielsatz“. Eine Liste aus dem Lehrbuch oder einer Tabelle geht auch.</p>
        <div className="field">
          <label htmlFor="wf-list">Wörter</label>
          <textarea
            id="wf-list"
            className="input wf-list"
            rows={10}
            autoFocus
            spellCheck={false}
            placeholder={'mother = Mutter\nfather = Vater | My father is a cook.\nto live = wohnen, leben'}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </div>
        <p className="mod-hint" aria-live="polite">
          {!words.length
            ? 'Noch keine Wörter erkannt.'
            : `${count(fresh.length, 'neues Wort', 'neue Wörter')}${words.length > fresh.length ? `, ${words.length - fresh.length} schon im Wortfeld` : ''}${noGerman ? `, ${noGerman} ohne Deutsch` : ''}.`}
        </p>
        <div className="dialog-actions">
          <button type="button" className="btn btn-secondary ui-btn" onClick={onClose}>
            Abbrechen
          </button>
          <button type="button" className="btn btn-primary ui-btn" disabled={!fresh.length} onClick={() => onAdd(fresh)}>
            <Icon icon={ClipboardPaste} />
            {fresh.length ? `${count(fresh.length, 'Wort', 'Wörter')} einfügen` : 'Einfügen'}
          </button>
        </div>
      </div>
    </div>
  );
}
