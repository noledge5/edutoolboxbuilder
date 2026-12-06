// Boss-Rückblick at the projector (06.12.2026): the hardest questions of the fight once more, the solution only on
// request, only class shares.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { RueckblickFrage } from './app/Boss';
import { frageMerken, rueckblickWeiter, schwersteFragen, type GemerkteFrage } from './bossRueckblick';
import type { BossBeamerStand } from './server';

type Stand = Parameters<typeof frageMerken>[1];
const stand = (frage: number, phase: BossBeamerStand['phase'], verteilung: number[] | null, richtig: number | null = 0): Stand => ({
  phase,
  frage,
  text: `Frage ${frage}`,
  aussage: '',
  optionen: ['A', 'B', 'C', 'D'],
  richtig,
  verteilung,
});

describe('Boss-Rückblick: remembering', () => {
  it('remembers a question once it is resolved, not while it runs', () => {
    expect(frageMerken([], stand(0, 'frage', null, null))).toEqual([]);
    expect(frageMerken([], stand(-1, 'warten', null, null))).toEqual([]);
    const l = frageMerken([], stand(0, 'aufloesung', [4, 3, 2, 1]));
    expect(l).toEqual([{ frage: 0, text: 'Frage 0', aussage: '', optionen: ['A', 'B', 'C', 'D'], richtig: 0, antworten: 10, richtige: 4 }]);
  });

  it('keeps the same list when nothing is new, and takes the last question from the end', () => {
    const l = frageMerken([], stand(0, 'aufloesung', [4, 3, 2, 1]));
    expect(frageMerken(l, stand(0, 'aufloesung', [4, 3, 2, 1]))).toBe(l);
    const m = frageMerken(l, stand(1, 'ende', [1, 5, 0, 0], 1));
    expect(m.map((f) => [f.frage, f.richtige, f.antworten])).toEqual([
      [0, 4, 10],
      [1, 5, 6],
    ]);
  });

  it('picks at most three: lowest share right first, never one that all got right or nobody answered', () => {
    let l: GemerkteFrage[] = [];
    for (const [i, v] of [[6, 0, 0, 0], [2, 4, 0, 0], [0, 0, 0, 0], [1, 1, 1, 1], [5, 1, 0, 0], [3, 3, 0, 0]].entries()) l = frageMerken(l, stand(i, 'aufloesung', v));
    expect(schwersteFragen(l).map((f) => f.frage)).toEqual([3, 1, 5]);
    expect(schwersteFragen(l, 5).map((f) => f.frage)).toEqual([3, 1, 5, 4]);
  });

  it('steps: solution, next question, back to the result after the last', () => {
    expect(rueckblickWeiter({ i: 0, loesung: false }, 2)).toEqual({ i: 0, loesung: true });
    expect(rueckblickWeiter({ i: 0, loesung: true }, 2)).toEqual({ i: 1, loesung: false });
    expect(rueckblickWeiter({ i: 1, loesung: true }, 2)).toBeNull();
  });
});

describe('Boss-Rückblick at the projector', () => {
  const f: GemerkteFrage = { frage: 4, text: 'Welcher Satz ist richtig?', aussage: '', optionen: ['There is a book.', 'There are a book.', 'There am a book.', 'There be a book.'], richtig: 0, antworten: 25, richtige: 10 };

  it('first shows the question without the solution', () => {
    const html = renderToStaticMarkup(<RueckblickFrage f={f} loesung={false} karten={false} />);
    expect(html).toContain('Welcher Satz ist richtig?');
    expect(html).toContain('There is a book.');
    expect(html).not.toContain('richtig ');
    expect(html).not.toContain('richtige Antwort');
    expect(html).not.toContain('%');
    expect(html).toContain('Überlegt noch einmal');
  });

  it('then the right answer and the share of the class, nothing per child', () => {
    const html = renderToStaticMarkup(<RueckblickFrage f={f} loesung karten />);
    expect(html).toContain('lq-antwort a0 richtig');
    expect(html).toContain('lq-antwort a1 aus');
    expect(html).toContain('Im Kampf richtig: 40 %');
    expect(html).toContain('richtige Antwort');
    expect(html).toContain('>A<');
  });
});
