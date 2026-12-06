// Reading the JSON out of Claude's answer: a code fence, text around it, two blocks, backticks inside a string (code in
// Informatik), a comma left before a closing bracket or a raw line break inside a string all still read.

export type JsonFound = { ok: true; value: unknown } | { ok: false; error: string; truncated?: boolean };

/** End of the balanced {…} that starts at `start` (strings respected), or -1 when it never closes. */
function closingBrace(text: string, start: number): number {
  let depth = 0;
  let inStr = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (inStr) {
      if (c === BS) i++;
      else if (c === '"') inStr = false;
    } else if (c === '"') inStr = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return i;
  }
  return -1;
}

const BS = String.fromCharCode(92);
const NL = String.fromCharCode(10);
const CR = String.fromCharCode(13);
const TAB = String.fromCharCode(9);

/** Light repairs outside the content: raw line breaks and tabs inside strings, commas before } or ]. */
export function repairJson(src: string): string {
  let out = '';
  let inStr = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inStr) {
      if (c === BS) {
        out += c + (src[i + 1] ?? '');
        i++;
        continue;
      }
      if (c === '"') inStr = false;
      out += c === NL ? BS + 'n' : c === CR ? '' : c === TAB ? BS + 't' : c;
      continue;
    }
    if (c === '"') inStr = true;
    if (c === ',') {
      let j = i + 1;
      while (j < src.length && /\s/.test(src[j])) j++;
      if (src[j] === '}' || src[j] === ']') continue;
    }
    out += c;
  }
  return out;
}

const parse = (s: string): { ok: true; value: unknown } | { ok: false; error: unknown } => {
  try {
    return { ok: true, value: JSON.parse(s) };
  } catch (e) {
    try {
      return { ok: true, value: JSON.parse(repairJson(s)) };
    } catch {
      return { ok: false, error: e };
    }
  }
};

/** Where JSON.parse stopped, as " (Zeile 12, Spalte 5: „…ausschnitt…“)". */
function where(src: string, e: unknown): string {
  const msg = e instanceof Error ? e.message : '';
  const pos = /position (\d+)/.exec(msg);
  const lc = /line (\d+) column (\d+)/.exec(msg);
  let at = pos ? Number(pos[1]) : -1;
  if (at < 0 && lc) at = src.split(NL).slice(0, Number(lc[1]) - 1).reduce((n, l) => n + l.length + 1, 0) + Number(lc[2]) - 1;
  if (at < 0) return '';
  const before = src.slice(0, at);
  const line = before.split(NL).length;
  const col = at - before.lastIndexOf(NL);
  return ` (Zeile ${line}, Spalte ${col}: „${src.slice(Math.max(0, at - 30), at + 30).replace(/\s+/g, ' ')}“)`;
}

/**
 * The JSON object in an answer. Every top-level {…} is tried (strings respected) and the largest that reads wins, so an
 * example in the text or a second block does not get in the way.
 */
export function extractJson(text: string): JsonFound {
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  let best: { value: unknown; size: number } | null = null;
  let failed: { body: string; error: unknown } | null = null;
  let truncated = false;
  let tries = 0;
  for (let i = src.indexOf('{'); i >= 0 && tries < 200; tries++) {
    const end = closingBrace(src, i);
    if (end < 0) {
      truncated = true;
      break;
    }
    const body = src.slice(i, end + 1);
    const r = parse(body);
    if (r.ok && typeof r.value === 'object' && r.value !== null) {
      if (!best || body.length > best.size) best = { value: r.value, size: body.length };
      i = src.indexOf('{', end + 1);
    } else {
      if (!r.ok && (!failed || body.length > failed.body.length)) failed = { body, error: r.error };
      i = src.indexOf('{', i + 1);
    }
  }
  if (best && !(truncated && best.size < 200)) return { ok: true, value: best.value };
  if (truncated) return { ok: false, truncated: true, error: 'Die Antwort bricht mitten im JSON ab (zu lang oder abgeschnitten). Bitte Claude, das Paket noch einmal vollständig auszugeben.' };
  if (failed) return { ok: false, error: `Das JSON ist fehlerhaft${where(failed.body, failed.error)}.` };
  return { ok: false, error: 'In der Antwort steht kein JSON.' };
}
