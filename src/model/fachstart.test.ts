import { describe, expect, it } from 'vitest';
import { exampleRows } from './beispiel';
import { BLOCK_TYPES } from './blockTypes';
import { subjectStart } from './fachstart';
import { printedSteps } from './moreTasks';
import { createBlock } from './ops';

describe('Startinhalt je Fach', () => {
  it('gibt jedem Fach sein eigenes Lösungsbeispiel, jeder Schritt hat rechts sein Gegenstück', () => {
    const all = [createBlock('example'), createBlock('example', subjectStart('example', 'Englisch', 'en')), createBlock('example', subjectStart('example', 'Informatik', 'de'))];
    expect(new Set(all.map((b) => b.props.given)).size).toBe(3);
    for (const b of all) for (const r of exampleRows(b.props)) expect([r.head, r.done, /\[\[/.test(r.yours)], r.head).toEqual([expect.stringMatching(/./), expect.stringMatching(/./), true]);
  });

  it('nimmt in Informatik Programmzeilen zum Ordnen, mit ihrer Einrückung', () => {
    const b = createBlock('order', subjectStart('order', 'Informatik', 'de'));
    expect(printedSteps(b.props, 'x').map((s) => s.text)).toContain('    summe = summe + i');
    expect(subjectStart('order', 'Geographie', 'de')).toBeUndefined();
  });

  it('kennt nur Felder, die der Baustein hat', () => {
    for (const [subject, lang] of [['Englisch', 'en'], ['Informatik', 'de']] as const)
      for (const type of ['example', 'order'] as const) for (const key of Object.keys(subjectStart(type, subject, lang) ?? {})) expect(Object.keys(BLOCK_TYPES[type].defaults), key).toContain(key);
  });
});
