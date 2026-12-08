// „Rückgängig“ for changes made by hand in one view (dragging modules or lessons): a list of steps, each with the
// things as they were before, taken back one by one with the button or ⌘Z.
import { useEffect, useRef, useState } from 'react';

interface Step<T> {
  /** Steps on the same thing in quick succession (typing a number, arrow keys) go back together. */
  key: string;
  text: string;
  at: number;
  before: T[];
}

/**
 * `put` saves one thing. `commit(changed, current, text, key)` saves the changed things as one step; `current` are the
 * things as they are now, to remember them. `undo` puts the things of the last step back (newer, so a sync keeps
 * them). `said` is what the last change or undo did, to show and read out; `last` what „Rückgängig“ would take back.
 * ⌘Z (Ctrl+Z) undoes too, unless a field or a dialog has the key, or the list is not `active` (another one on the
 * same page has ⌘Z).
 */
export function useUndo<T extends { id: string; updatedAt: number }>(put: (x: T) => void, active = true) {
  const [steps, setSteps] = useState<Step<T>[]>([]);
  const [said, setSaid] = useState('');
  const commit = (changed: T[], current: T[], text: string, key = '') => {
    if (!changed.length) return;
    const before = changed.map((c) => current.find((x) => x.id === c.id)).filter((x): x is T => !!x);
    for (const c of changed) put(c);
    const at = Date.now();
    setSteps((s) => {
      const last = s.at(-1);
      if (key && last?.key === key && at - last.at < 1500) return [...s.slice(0, -1), { key, text, at, before: [...last.before, ...before.filter((b) => !last.before.some((x) => x.id === b.id))] }];
      return [...s.slice(-49), { key, text, at, before }];
    });
    setSaid(text);
  };
  const undo = () => {
    const last = steps.at(-1);
    if (!last) return;
    const at = Date.now();
    for (const x of last.before) put({ ...x, updatedAt: at });
    setSteps((s) => s.slice(0, -1));
    setSaid(`Zurückgenommen: ${last.text}`);
  };
  const undoRef = useRef(undo);
  undoRef.current = undo;
  const activeRef = useRef(active);
  activeRef.current = active;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!activeRef.current || !(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'z') return;
      const t = e.target instanceof Element ? e.target : null;
      if (t?.closest('input, textarea, select, [contenteditable="true"]') || document.querySelector('.dialog')) return;
      e.preventDefault();
      undoRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return { commit, undo, said, last: steps.at(-1)?.text ?? '' };
}
