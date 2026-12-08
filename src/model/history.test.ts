import { describe, expect, it } from 'vitest';
import { MERGE_MS, historyReducer, initHistory } from './history';
import { updateDocMeta } from './ops';
import { seedDoc } from './seed';

describe('history', () => {
  it('undoes and redoes', () => {
    const d0 = seedDoc();
    const d1 = updateDocMeta(d0, { code: 'A' });
    let s = historyReducer(initHistory(d0), { type: 'commit', doc: d1 });
    s = historyReducer(s, { type: 'undo' });
    expect(s.present).toBe(d0);
    s = historyReducer(s, { type: 'redo' });
    expect(s.present).toBe(d1);
  });

  it('merges quick edits of the same field into one step', () => {
    const d0 = seedDoc();
    let s = initHistory(d0);
    s = historyReducer(s, { type: 'commit', doc: updateDocMeta(d0, { code: 'A' }), mergeKey: 'code', now: 1000 });
    s = historyReducer(s, { type: 'commit', doc: updateDocMeta(d0, { code: 'AB' }), mergeKey: 'code', now: 1000 + MERGE_MS / 2 });
    expect(s.past).toHaveLength(1);
    expect(historyReducer(s, { type: 'undo' }).present).toBe(d0);
  });

  it('starts a new step after a pause or for another field', () => {
    const d0 = seedDoc();
    let s = initHistory(d0);
    s = historyReducer(s, { type: 'commit', doc: updateDocMeta(d0, { code: 'A' }), mergeKey: 'code', now: 1000 });
    s = historyReducer(s, { type: 'commit', doc: updateDocMeta(d0, { code: 'AB' }), mergeKey: 'code', now: 1000 + MERGE_MS * 2 });
    s = historyReducer(s, { type: 'commit', doc: updateDocMeta(d0, { footer: 'F' }), mergeKey: 'footer', now: 1000 + MERGE_MS * 2 + 10 });
    expect(s.past).toHaveLength(3);
  });

  it('folds blocks moved on by themselves into the step of the change, and rebases quick changes back', () => {
    const d0 = seedDoc();
    const code = (d: typeof d0, c: string) => updateDocMeta(d, { code: c });
    // Stand-in for blocks moved on to the next page: a change the edit itself did not make.
    const moved = (d: typeof d0) => updateDocMeta(d, { footer: 'moved' });
    let s = historyReducer(initHistory(d0), { type: 'commit', doc: code(d0, 'A'), mergeKey: 'code', now: 1000 });
    s = historyReducer(s, { type: 'commit', doc: moved(s.present), amend: true });
    expect(s.past).toHaveLength(1);
    expect(s.present.footer).toBe('moved');
    // One undo takes back the change and what moved with it.
    expect(historyReducer(s, { type: 'undo' }).present).toBe(d0);
    // The same field again while the step is open: it starts from the pages before anything moved on.
    s = historyReducer(s, { type: 'commit', doc: code(s.present, 'AB'), mergeKey: 'code', now: 1500, rebase: (d) => code(d, 'AB') });
    expect(s.present.code).toBe('AB');
    expect(s.present.footer).toBe(d0.footer);
    expect(s.past).toHaveLength(1);
    // After a pause the moved blocks stay where they are.
    s = historyReducer(s, { type: 'commit', doc: moved(s.present), amend: true });
    s = historyReducer(s, { type: 'commit', doc: code(s.present, 'ABC'), mergeKey: 'code', now: 1500 + MERGE_MS * 2, rebase: (d) => code(d, 'ABC') });
    expect(s.present.footer).toBe('moved');
    expect(s.past).toHaveLength(2);
    expect(s.unflowed).toBeNull();
  });

  it('clears the redo stack on a new edit', () => {
    const d0 = seedDoc();
    let s = historyReducer(initHistory(d0), { type: 'commit', doc: updateDocMeta(d0, { code: 'A' }) });
    s = historyReducer(s, { type: 'undo' });
    s = historyReducer(s, { type: 'commit', doc: updateDocMeta(d0, { code: 'B' }) });
    expect(s.future).toHaveLength(0);
  });
});
