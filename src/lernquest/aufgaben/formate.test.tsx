// Every exercise format is complete (Aufgaben-Werkstatt, 04.12.2026): a new format (an entry in UEBUNGS_ARTEN) fails here
// until it has samples, a reader, a check, a solution text, a screen, a teacher preview, the playtest helper and – where
// FORMATE says so – a place in Claude's instructions and in the boss fight. The steps: .claude/skills/aufgabenformat.
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { fragenAus } from '../boss';
import { kurzText, poolSystem, readUebung } from '../fragenpool';
import { istRichtig, loesungText, merksatz, richtigeAntwort } from '../rules';
import { vorleseTexteVon } from '../stimme';
import { UEBUNGS_ARTEN } from '../types';
import { UebungView } from '../app/Uebungen';
import { BEISPIELE, FORMATE, falscheAntwort } from './beispiele';
import { pruefeFrage } from '../poolPruefung';

const quelle = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), 'utf8');
const helfer = quelle('../../../scripts/spieltest-helfer.js');
const lehrerVorschau = quelle('../teacher/Fragenpool.tsx');
const anweisung = poolSystem();

describe('sample exercises', () => {
  it('have unique ids that match the exercise', () => {
    expect(new Set(BEISPIELE.map((b) => b.id)).size).toBe(BEISPIELE.length);
    for (const b of BEISPIELE) expect(b.u.id, b.id).toBe(b.id);
  });
});

describe.each([...UEBUNGS_ARTEN])('format %s', (art) => {
  const proben = BEISPIELE.filter((b) => b.u.art === art);

  it('has at least two samples and a name', () => {
    expect(proben.length).toBeGreaterThanOrEqual(2);
    expect(FORMATE[art].name).toBeTruthy();
  });

  it('survives the reader (package, pool, sync)', () => {
    for (const b of proben) expect(readUebung(JSON.parse(JSON.stringify(b.u))), b.id).toEqual(b.u);
  });

  it('checks the right answer as right and a wrong one as wrong', () => {
    for (const b of proben) {
      expect(istRichtig(b.u, richtigeAntwort(b.u)), b.id).toBe(true);
      expect(istRichtig(b.u, falscheAntwort(b.u)), b.id).toBe(false);
    }
  });

  it('passes the quality check of the pool without errors', () => {
    for (const b of proben) expect(pruefeFrage(b.u, { lang: b.lang, andere: BEISPIELE.map((x) => x.u) }).filter((x) => x.schwere === 'fehler'), b.id).toEqual([]);
  });

  it('has a solution text, a one-line summary and read-aloud texts', () => {
    for (const b of proben) {
      expect(loesungText(b.u).trim(), b.id).not.toBe('');
      expect(kurzText(b.u).trim(), b.id).not.toBe('');
      expect(() => merksatz(b.u), b.id).not.toThrow();
      expect(Array.isArray(vorleseTexteVon(b.u, b.lang)), b.id).toBe(true);
    }
  });

  it('is drawn on the child’s screen', () => {
    for (const b of proben) {
      const html = renderToStaticMarkup(<UebungView u={b.u} seed="s" locked={false} onChange={() => {}} lang={b.lang} bilder={b.bilder} />);
      expect(html, b.id).toContain(b.u.frage);
    }
  });

  it('is shown in the teacher’s pool preview and solved by the playtest helper', () => {
    expect(lehrerVorschau).toContain(`u.art === '${art}'`);
    expect(helfer).toContain(`u.art === '${art}'`);
  });

  it(`is ${FORMATE[art].prompt ? '' : 'not '}in Claude’s instructions for the pool`, () => {
    expect(anweisung.includes(`"art":"${art}"`)).toBe(FORMATE[art].prompt);
  });

  it(`is ${FORMATE[art].boss ? '' : 'not '}asked in the boss fight`, () => {
    // the boss takes only what fits four answers (a single gap, one right option)
    const gibt = proben.some((b) => fragenAus(b.u).length > 0);
    expect(gibt).toBe(FORMATE[art].boss);
  });
});
