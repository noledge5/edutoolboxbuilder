import { describe, expect, it } from 'vitest';
import { extractJson, repairJson } from './json';

const pkg = { format: 'arbeitsblatt-baukasten-paket', version: 2, modules: [{ title: 'Klima', lessons: [] }] };
const FENCE = '```';

describe('extractJson', () => {
  it('reads a fenced block with text around it', () => {
    const r = extractJson('Hier ist dein Paket:\n' + FENCE + 'json\n' + JSON.stringify(pkg) + '\n' + FENCE + '\nViel Erfolg!');
    expect(r).toEqual({ ok: true, value: pkg });
  });

  it('takes the largest object when there are two blocks or an example before it', () => {
    const r = extractJson('Format wie {"a":1}. ' + FENCE + 'json\n{"x": 2}\n' + FENCE + '\n' + FENCE + 'json\n' + JSON.stringify(pkg, null, 2) + '\n' + FENCE);
    expect(r).toEqual({ ok: true, value: pkg });
  });

  it('keeps backticks and braces inside strings', () => {
    const code = { code: 'print("' + FENCE + '")\nif x { y }', modules: [] };
    expect(extractJson(FENCE + 'json\n' + JSON.stringify(code) + '\n' + FENCE)).toEqual({ ok: true, value: code });
  });

  it('skips {{placeholders}} before the object', () => {
    expect(extractJson('{{dein Paket}} \n' + JSON.stringify(pkg))).toEqual({ ok: true, value: pkg });
  });

  it('repairs a trailing comma and a raw line break in a string', () => {
    const r = extractJson('{"a": [1, 2,], "t": "Zeile 1\nZeile 2",}');
    expect(r).toEqual({ ok: true, value: { a: [1, 2], t: 'Zeile 1\nZeile 2' } });
    expect(repairJson('{"t": "a, }"}')).toBe('{"t": "a, }"}');
  });

  it('says when the answer was cut off, and where broken JSON breaks', () => {
    const cut = extractJson(FENCE + 'json\n{"modules": [{"title": "Klima", "lessons": [');
    expect(cut.ok).toBe(false);
    expect(!cut.ok && cut.error).toMatch(/bricht mitten im JSON ab/);
    const bad = extractJson('{"a": 1 "b": 2}');
    expect(!bad.ok && bad.error).toMatch(/fehlerhaft/);
    expect(extractJson('nichts hier')).toEqual({ ok: false, error: 'In der Antwort steht kein JSON.' });
  });
});
