// Datenexport der Auswertung (Paket 1 der Duolingo-Studie, 06.12.2026): the class as a table for the grade list or a
// talk with the parents. A CSV file as German Excel opens it with a double click: UTF-8 with BOM (else umlauts break),
// semicolons (Excel in German takes the comma for decimals) and CRLF. One row per child; the competences of all
// regions as columns, counted like the evaluation on the page (`klassenAuswertung`). Pure, so it is tested without a
// browser.
import type { RegionAuswertung } from './auswertung';
import { regionLabel } from './extra';
import { heute, woche, WOCHENZIEL } from './rules';

/** A child as the export needs it (`KindInfo` of the server). */
export interface ExportKind {
  id: string;
  name: string;
  tage: string[];
}

/** One cell. Text a spreadsheet would run as a formula (=, +, -, @) gets an apostrophe in front; a cell with a
 *  semicolon, a quote, a line break or spaces at its ends is quoted. Empty: not practised yet. */
function zelle(x: string | number | null): string {
  if (x === null) return '';
  if (typeof x === 'number') return String(x);
  const s = /^[=+\-@\t\r]/.test(x) ? `'${x}` : x;
  return /[;"\r\n]/.test(s) || s !== s.trim() ? `"${s.replace(/"/g, '""')}"` : s;
}

/**
 * The CSV of a class: name, learning days in all (as many as the child's record keeps, the last 70), learning days this
 * week, weekly goal this week (ja/nein), then per competence the share that sits in percent (whole numbers; empty when
 * the child has not practised it, „–“ on the page). `tag` is today in Germany.
 */
export function auswertungCsv(kinder: ExportKind[], regionen: RegionAuswertung[], tag = heute()): string {
  const spalten = regionen.flatMap((r) => r.zeilen.map((z) => ({ titel: `${regionLabel(r.m)} – ${z.name} (% sitzt)`, z })));
  const kopf = ['Name', 'Lerntage gesamt', 'Lerntage diese Woche', 'Wochenziel diese Woche', ...spalten.map((s) => s.titel)];
  const zeilen = kinder.map((k) => {
    const diese = woche(k.tage, tag).diese;
    return [
      k.name,
      new Set(k.tage).size,
      diese,
      diese >= WOCHENZIEL ? 'ja' : 'nein',
      ...spalten.map(({ z }) => {
        const a = z.kinder[k.id]?.anteil ?? null;
        return a === null ? null : Math.round(a * 100);
      }),
    ];
  });
  return '\uFEFF' + [kopf, ...zeilen].map((r) => r.map(zelle).join(';')).join('\r\n') + '\r\n';
}

/** „lernquest-5c-2026-12-06.csv“: the class name in small letters without umlauts or spaces, and the day. */
export function csvDateiname(klasse: string, tag = heute()): string {
  const name = klasse
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/, '');
  return `lernquest-${name || 'klasse'}-${tag}.csv`;
}
