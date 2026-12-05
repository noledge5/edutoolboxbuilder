// The Varianten-Labor stays tidy (04.12.2026): every switch the code reads exists with the right standard, every style
// belongs to a switch, and stored choices from older versions are cleaned.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { bereinigt, ELEMENTE, OFFEN, REGLER, wahlText } from './varianten';

const SRC = new URL('../..', import.meta.url).pathname;
const dateien = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? dateien(p) : /\.(tsx?|css)$/.test(f) && !/\.test\./.test(f) ? [p] : [];
  });

describe('Varianten-Labor', () => {
  it('has unique ids and at least two versions per switch, the first one being today', () => {
    expect(new Set(ELEMENTE.map((e) => e.id)).size).toBe(ELEMENTE.length);
    expect(new Set(REGLER.map((r) => r.id)).size).toBe(REGLER.length);
    for (const r of REGLER) {
      expect(r.optionen.length, r.id).toBeGreaterThanOrEqual(2);
      expect(new Set(r.optionen.map((o) => o.id)).size, r.id).toBe(r.optionen.length);
      expect(r.optionen[0].text, r.id).toMatch(/^Wie heute/);
    }
  });

  it('reads every switch in the code with its standard (the first version)', () => {
    const aufrufe = dateien(SRC).flatMap((d) => [...readFileSync(d, 'utf8').matchAll(/useVariante\('([a-z-]+)', '([a-z-]+)'\)/g)].map((m) => [m[1], m[2], d]));
    expect(aufrufe.length).toBeGreaterThan(0);
    for (const [regler, standard, d] of aufrufe) {
      const r = REGLER.find((x) => x.id === regler);
      expect(r, `${regler} in ${d}`).toBeTruthy();
      expect(standard, `${regler} in ${d}`).toBe(r!.optionen[0].id);
    }
  });

  it('has no styles for switches or versions that do not exist (leftovers after a decision)', () => {
    const css = readFileSync(new URL('./varianten.css', import.meta.url), 'utf8');
    for (const [, regler, option] of css.matchAll(/data-v-([a-z-]+)='([a-z-]+)'/g)) {
      const r = REGLER.find((x) => x.id === regler);
      expect(r, regler).toBeTruthy();
      expect(r!.optionen.map((o) => o.id), `${regler}=${option}`).toContain(option);
      expect(option, `${regler}: today needs no rule`).not.toBe(r!.optionen[0].id);
    }
  });

  it('cleans a stored choice and writes it for the chat', () => {
    // against all switches, so the test does not depend on which are open today; decided switches (antwort-druck, paare-haken since 04.12.2026; held-aufbau, menue-form …, texte, klasse-aufbau …
    // since 05.12.2026) are left out like unknown ones
    expect(bereinigt({ 'richtig-funken': 'sterne', rueckmeldung: 'gleiten', 'antwort-druck': 'huepfen', 'paare-haken': 'farbe', 'held-aufbau': 'umkleide', 'menue-form': 'blatt', 'seiten-wechsel': 'schieben', texte: 'kurz', 'klasse-aufbau': 'reiter', 'laden-zurueck': 'knopf', 'aufgaben-muenze': 'muenze', 'aufgaben-umschalter': 'breit', alt: 'x', 'antworten-gleiten': 'gibt-es-nicht' }, REGLER)).toEqual({ 'richtig-funken': 'sterne' });
    expect(bereinigt(null)).toEqual({});
    expect(wahlText({ 'richtig-funken': 'konfetti' }, '4.12.2026', REGLER)).toBe('Lernquest-Varianten (Labor, 4.12.2026):\n- Extra bei „Richtig“: Konfetti (richtig-funken=konfetti)\nAlles andere wie heute.');
    expect(wahlText({}, '4.12.2026')).toContain('nichts geändert');
  });

  it('shows and applies only switches not yet decided (05.12.2026: only what is new)', () => {
    for (const r of REGLER) if (r.entschieden) expect(r.entschieden, r.id).toMatch(/^\d{2}\.\d{2}\.\d{4}$/);
    expect(OFFEN.every((r) => !r.entschieden)).toBe(true);
    const zu = REGLER.find((r) => r.entschieden);
    if (zu) {
      // a value stored before the decision no longer changes the app and is not handed back to the chat
      expect(bereinigt({ [zu.id]: zu.optionen[1].id })).toEqual({});
      expect(wahlText({ [zu.id]: zu.optionen[1].id }, '5.12.2026')).toContain('nichts geändert');
    }
  });
});
