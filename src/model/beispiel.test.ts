import { describe, expect, it } from 'vitest';
import { exampleRows } from './beispiel';
import { createBlock } from './ops';
import { gradeTask, stripSolutions, taskSlots } from '../share/grade';

const steps = 'Maßstab lesen | 1 cm sind 50 000 cm.\nMalnehmen | 4 · 50 000 cm = 200 000 cm\nUmrechnen | 200 000 cm = 2 km';
const yours = '1 cm sind [[25 000]] cm.\n[[6 · 25 000 cm = 150 000 cm]]';

describe('Lösungsbeispiel', () => {
  it('stellt jeden Schritt neben den eigenen; fehlt einer, bleibt eine Linie', () => {
    expect(exampleRows({ steps, yours })).toEqual([
      { head: 'Maßstab lesen', done: '1 cm sind 50 000 cm.', yours: '1 cm sind [[25 000]] cm.' },
      { head: 'Malnehmen', done: '4 · 50 000 cm = 200 000 cm', yours: '[[6 · 25 000 cm = 150 000 cm]]' },
      { head: 'Umrechnen', done: '200 000 cm = 2 km', yours: '___' },
    ]);
  });

  it('gibt mit „nur Linien“ nichts vor', () => {
    expect(exampleRows({ steps, yours, fade: 'linien' }).map((r) => r.yours)).toEqual(['[[1 cm sind 25 000 cm.]]', '[[6 · 25 000 cm = 150 000 cm]]', '___']);
  });

  it('ist digital lösbar, und die Testfassung enthält die Lösung nicht', () => {
    const b = createBlock('example', { steps, yours });
    expect(taskSlots(b).map((s) => [s.key, s.expected, s.label])).toEqual([
      ['e0-0', '25 000', 'Maßstab lesen'],
      ['e1-0', '6 · 25 000 cm = 150 000 cm', 'Malnehmen'],
      ['e2-0', '', 'Umrechnen'],
    ]);
    expect(gradeTask(b, { 'e0-0': '25 000', 'e1-0': 'falsch' })).toMatchObject({ right: 1, total: 2 });
    for (const mode of ['', 'linien']) {
      const test = stripSolutions({ ...b, props: { ...b.props, fade: mode } });
      expect(JSON.stringify(test)).not.toContain('150 000');
      expect(JSON.stringify(test)).not.toContain('25 000 cm');
      expect(taskSlots(test).map((s) => s.key)).toEqual(['e0-0', 'e1-0', 'e2-0']);
    }
  });

  it('fragt „Weißt du noch?“ digital ab: kurze Antworten zählen, lange nicht', () => {
    const b = createBlock('warmup', { items: 'Nenne ein Treibhausgas. | CO₂ | Stunde 1\nErkläre den Treibhauseffekt. | Gase halten einen Teil der Wärme zurück. | Stunde 1' });
    expect(taskSlots(b).map((s) => [s.kind, s.expected])).toEqual([
      ['text', 'CO₂'],
      ['free', ''],
    ]);
    expect(JSON.stringify(stripSolutions(b))).not.toContain('CO₂');
    expect(taskSlots(stripSolutions(b)).map((s) => s.key)).toEqual(taskSlots(b).map((s) => s.key));
  });
});
