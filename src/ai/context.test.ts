import { describe, expect, it } from 'vitest';
import type { Doc } from '../model/types';
import { lessonTerms, materialsOf } from './context';

const block = (type: string, props: Record<string, string>) => ({ id: type + Math.random(), type, span: 12, props });
const doc = (blocks: ReturnType<typeof block>[], teacher: ReturnType<typeof block>[] = []) =>
  ({
    pages: [
      { title: 'L', kicker: '', type: 'lehrkraft', form: 'allein', nameField: 'aus', blocks: teacher },
      { title: 'S', kicker: '', type: 'uebung', form: 'allein', nameField: 'name', blocks },
    ],
  }) as unknown as Doc;

describe('lessonTerms', () => {
  it('collects the Wortspeicher, Merksatz gaps, bold words and picture labels of the student pages', () => {
    const d = doc(
      [
        block('wordbank', { words: 'Treibhauseffekt\nCO₂' }),
        block('merksatz', { text: 'Der [[natürliche]] Treibhauseffekt hält die Erde [[warm / wärmer]].' }),
        block('text', { text: 'Das **Klimadiagramm** zeigt Temperatur.', mat: 'M2' }),
        block('image', { labels: 'Atmosphäre\nTreibhauseffekt' }),
      ],
      [block('text', { text: '**Nur für die Lehrkraft**' })],
    );
    expect(lessonTerms(d)).toEqual(['Treibhauseffekt', 'CO₂', 'natürliche', 'warm', 'wärmer', 'Klimadiagramm', 'Atmosphäre']);
  });

  it('lists the material numbers a sheet already uses, in order', () => {
    const d = doc([block('text', { text: 'a', mat: 'M3' }), block('image', { mat: 'm 1' }), block('text', { text: 'b', mat: 'M3' })]);
    expect(materialsOf(d)).toEqual(['M1', 'M3']);
  });
});
