// Labor Unterricht, stage 2: typing on the worksheet (docs/plan-unterricht.md, S1 and decision 8). The places to type
// in are found on the printed page itself: gaps, empty table cells, answer lines and the name fields. Each has a key
// from its task and its place in it ("<block>:<n>", "kopf:<n>"; the block by its position on the page, because the
// demo lesson makes new block ids at every load), so the text stays with the task, not with coordinates (decision 4).
// What is typed is kept per page, on this device, like the ink.

export type StellenArt = 'luecke' | 'zelle' | 'linien' | 'name';

export interface Stelle {
  key: string;
  art: StellenArt;
  el: HTMLElement;
  /** Read out and shown in the input bar: "Aufgabe 2, 3 min, Glas A (offen)". */
  name: string;
  /** Answer lines: how many. */
  zeilen?: number;
}

/** Typed text by page and place. */
export type Eingaben = Record<string, Record<string, string>>;

export const MAX_TEXT = 2000;

const istObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);

/** Stored text read back leniently: what is not text is left out, empty places and pages too. */
export function eingabenLesen(raw: unknown): Eingaben {
  const out: Eingaben = {};
  if (!istObj(raw)) return out;
  for (const [seite, stellen] of Object.entries(raw)) {
    if (!istObj(stellen)) continue;
    const s: Record<string, string> = {};
    for (const [k, v] of Object.entries(stellen)) if (typeof v === 'string' && v.trim()) s[k] = v.slice(0, MAX_TEXT);
    if (Object.keys(s).length) out[seite] = s;
  }
  return out;
}

/** The text of one place set; an empty text takes the place (and an empty page) away. Unchanged: the same object. */
export function setzeEingabe(e: Eingaben, seite: string, stelle: string, text: string): Eingaben {
  const t = text.slice(0, MAX_TEXT);
  if ((e[seite]?.[stelle] ?? '') === t) return e;
  const s = { ...(e[seite] ?? {}) };
  if (t) s[stelle] = t;
  else delete s[stelle];
  const out = { ...e };
  if (Object.keys(s).length) out[seite] = s;
  else delete out[seite];
  return out;
}

export const anzahlEingaben = (e: Eingaben) => Object.values(e).reduce((n, s) => n + Object.values(s).filter((t) => t.trim()).length, 0);

/** Without the pages whose ids start with one of these (a PDF taken away). */
export const ohneSeiten = (e: Eingaben, praefix: string) => Object.fromEntries(Object.entries(e).filter(([k]) => !(k + '-').startsWith(praefix)));

const kurz = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').replace(/:$/, '').trim();

/** The name of a place, from what stands around it on the page. */
export function stellenName(o: { art: StellenArt; aufgabe?: string; nr: number; anzahl: number; zeile?: string; spalte?: string; feld?: string }): string {
  if (o.art === 'name') return kurz(o.feld) || 'Name';
  const teile = [o.aufgabe ? `Aufgabe ${o.aufgabe}` : ''];
  if (o.art === 'zelle') teile.push(kurz(o.zeile), kurz(o.spalte));
  else if (o.art === 'linien') teile.push('Antwort');
  else teile.push(o.anzahl > 1 ? `Lücke ${o.nr}` : 'Lücke');
  return teile.filter(Boolean).join(', ') || 'Feld';
}

/** An empty table cell is a place to write in; one with text or a gap of its own is not. */
const leereZelle = (el: Element) => !el.textContent?.trim() && !el.querySelector('.ws-blank, .ws-blank-lg');

/** The places to type in on a sheet page as rendered (the page's element, with the blocks marked by data-block). */
export function stellenFinden(wurzel: Element): Stelle[] {
  const out: Stelle[] = [];
  wurzel.querySelectorAll<HTMLElement>('.ws-name-row').forEach((row, n) => {
    const el = row.querySelector<HTMLElement>('.ws-line');
    if (el) out.push({ key: `kopf:${n}`, art: 'name', el, name: stellenName({ art: 'name', nr: n + 1, anzahl: 1, feld: row.querySelector('b')?.textContent }) });
  });
  wurzel.querySelectorAll<HTMLElement>('[data-block]').forEach((block) => {
    const id = block.dataset.block!;
    const aufgabe = block.dataset.aufgabe;
    const roh = [...block.querySelectorAll<HTMLElement>('.ws-blank, .ws-blank-lg, .ws-table-cell, .ws-lines')].filter((el) => !el.classList.contains('ws-table-cell') || leereZelle(el));
    const luecken = roh.filter((el) => !el.classList.contains('ws-table-cell') && !el.classList.contains('ws-lines')).length;
    let lueckeNr = 0;
    roh.forEach((el, n) => {
      const key = `${id}:${n}`;
      if (el.classList.contains('ws-lines')) {
        const zeilen = el.querySelectorAll(':scope > div:not(.ws-lines-answer)').length || 1;
        out.push({ key, art: 'linien', el, zeilen, name: stellenName({ art: 'linien', aufgabe, nr: 1, anzahl: 1 }) });
      } else if (el.classList.contains('ws-table-cell')) {
        const row = el.parentElement;
        const zellen = row ? [...row.children] : [];
        const spalteNr = zellen.indexOf(el);
        const kopf = block.querySelector('.ws-table-head')?.children[spalteNr];
        out.push({ key, art: 'zelle', el, name: stellenName({ art: 'zelle', aufgabe, nr: n + 1, anzahl: 1, zeile: row?.querySelector('.ws-table-label')?.textContent, spalte: kopf?.textContent }) });
      } else {
        lueckeNr++;
        out.push({ key, art: 'luecke', el, name: stellenName({ art: 'luecke', aufgabe, nr: lueckeNr, anzahl: luecken }) });
      }
    });
  });
  return out;
}

/** The next (or previous) field to type in on the pages in view, in reading order; null at the end. */
export function nachbarFeld(von: Element, r: 1 | -1): HTMLElement | null {
  const alle = [...(von.closest('.ul-inhalt')?.querySelectorAll<HTMLElement>('.ul-eingabe') ?? [])];
  const i = alle.indexOf(von as HTMLElement);
  return i < 0 ? null : (alle[i + r] ?? null);
}
