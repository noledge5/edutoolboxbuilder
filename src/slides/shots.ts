// Slides as pictures for the Folien-Agent's look at its own slides. A slide drawn in the page is copied with the page's
// style rules, its fonts and its pictures (as data) into an SVG and painted on a canvas, as a JPEG for Claude. Also
// measured: text a box cuts off or that runs off the slide. Where the browser does not give the picture (an old Safari
// taints the canvas), the look goes on with the measurements alone.
import type { ClaudeImage } from '../ai/slidesAgent';

/** Whether a font's unicode-range holds the code point ('' is everything). */
export function coversRange(range: string, cp: number): boolean {
  if (!range.trim()) return true;
  return range.split(',').some((part) => {
    const m = /U\+([0-9A-F?]+)(?:-([0-9A-F]+))?/i.exec(part.trim());
    if (!m) return false;
    const lo = parseInt(m[1].replace(/\?/g, '0'), 16);
    const hi = m[2] ? parseInt(m[2], 16) : parseInt(m[1].replace(/\?/g, 'F'), 16);
    return cp >= lo && cp <= hi;
  });
}

/** Font files a German or English slide needs: Latin with umlauts (A) and the IPA of vocabulary (ɔ). */
const neededFont = (range: string) => coversRange(range, 0x41) || coversRange(range, 0x254);

/** A text in short for a finding: „On Monday I have …“. */
export function snippet(text: string, max = 40): string {
  const t = text.replace(/\s+/g, ' ').trim();
  return `„${t.length > max ? `${t.slice(0, max).replace(/\s+\S*$/, '')} …` : t}“`;
}

const ownText = (el: Element) =>
  // The look of changed parts (a <style> in the slide) is no text.
  el.tagName === 'STYLE' ? '' : [...el.childNodes]
    .filter((n) => n.nodeType === Node.TEXT_NODE)
    .map((n) => n.textContent ?? '')
    .join('')
    .trim();

/** What a reader at the back would miss: a slide too full for its content, text a box cuts off, text that runs off
 *  the slide at the side (at most four). */
export function slideProblems(slide: HTMLElement): string[] {
  const box = slide.getBoundingClientRect();
  const out: string[] = [];
  const reported: Element[] = [];
  // Too full: the lowest text is below the slide (often the footer, pushed out by a long text above it).
  let lowest = box.bottom;
  let longest: { text: string; el: HTMLElement } | null = null;
  for (const el of slide.querySelectorAll<HTMLElement>('*')) {
    const own = ownText(el);
    if (!own) continue;
    lowest = Math.max(lowest, el.getBoundingClientRect().bottom);
    if (!longest || own.length > longest.text.length) longest = { text: own, el };
  }
  const tall = lowest > box.bottom + 4;
  if (tall && longest) out.push(`Die Folie ist zu voll: Der Inhalt ist etwa ${Math.max(1, Math.round(((lowest - box.bottom) / box.height) * 100))} % zu hoch; am längsten ist ${snippet(longest.text)}.`);
  for (const el of slide.querySelectorAll<HTMLElement>('*')) {
    if (out.length >= 4) break;
    if (reported.some((r) => r.contains(el))) continue;
    const text = el.textContent?.trim() ?? '';
    if (!text) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
    const clips = /hidden|clip|auto|scroll/.test(cs.overflowX + cs.overflowY);
    if (clips && (el.scrollHeight > el.clientHeight + 3 || el.scrollWidth > el.clientWidth + 3)) {
      out.push(`${snippet(text)} ist abgeschnitten.`);
      reported.push(el);
      continue;
    }
    const own = ownText(el);
    if (!own) continue;
    const r = el.getBoundingClientRect();
    if (r.width && (r.left < box.left - 4 || r.right > box.right + 4 || r.top < box.top - 4 || (!tall && r.bottom > box.bottom + 4))) {
      out.push(`${snippet(own)} ragt über den Rand der Folie.`);
      reported.push(el);
    }
  }
  return out;
}

const dataOf = (blob: Blob) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = () => rej(r.error);
    r.readAsDataURL(blob);
  });

const fonts = new Map<string, Promise<string>>();
const fontData = (url: string) => {
  let p = fonts.get(url);
  if (!p) {
    p = fetch(url)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
      .then(dataOf)
      .catch(() => '');
    fonts.set(url, p);
  }
  return p;
};

/** Whether a style rule can touch the slides: it names one of their classes, or no class at all (:root, html, *). */
function touches(rule: CSSRule, classes: Set<string>): boolean {
  const text = rule instanceof CSSStyleRule ? rule.selectorText : rule.cssText;
  const named = [...text.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]);
  return rule instanceof CSSStyleRule ? !named.length || named.some((c) => classes.has(c)) : named.some((c) => classes.has(c));
}

/** The page's style rules the slides need, without fonts (only those: the whole app's rules would make every picture
 *  a megabyte of text). */
function styleRules(classes: Set<string>): string {
  const out: string[] = [];
  for (const sheet of [...document.styleSheets]) {
    try {
      for (const rule of [...sheet.cssRules]) if (!(rule instanceof CSSFontFaceRule) && touches(rule, classes)) out.push(rule.cssText);
    } catch {
      // A sheet from another origin cannot be read.
    }
  }
  return out.join('\n');
}

/** The fonts the slides use, as @font-face rules with the font files as data (an SVG picture loads nothing itself). */
async function fontFaces(used: Set<string>): Promise<string> {
  const out: Promise<string>[] = [];
  for (const sheet of [...document.styleSheets]) {
    let list: CSSRule[];
    try {
      list = [...sheet.cssRules];
    } catch {
      continue;
    }
    for (const rule of list) {
      if (!(rule instanceof CSSFontFaceRule)) continue;
      const s = rule.style;
      const family = s.getPropertyValue('font-family');
      const range = s.getPropertyValue('unicode-range');
      if (!used.has(family.replace(/["']/g, '').trim().toLowerCase()) || !neededFont(range)) continue;
      const src = /url\((["']?)([^"')]+)\1\)/.exec(s.getPropertyValue('src'));
      if (!src) continue;
      const url = new URL(src[2], sheet.href ?? document.baseURI).href;
      out.push(
        fontData(url).then((data) =>
          data ? `@font-face{font-family:${family};font-style:${s.getPropertyValue('font-style') || 'normal'};font-weight:${s.getPropertyValue('font-weight') || '400'};${range ? `unicode-range:${range};` : ''}src:url(${data})}` : '',
        ),
      );
    }
  }
  return (await Promise.all(out)).join('\n');
}

/** What the pictures of these slides need from the page: their style rules and fonts (once per look). */
export async function shotStyle(slides: HTMLElement[]): Promise<string> {
  const classes = new Set<string>(['sl-box-frame']);
  const fonts = new Set<string>();
  for (const slide of slides)
    for (const el of [slide, ...slide.querySelectorAll('*')]) {
      for (const c of el.classList) classes.add(c);
      for (const f of getComputedStyle(el).fontFamily.split(',')) fonts.add(f.replace(/["']/g, '').trim().toLowerCase());
    }
  return `${styleRules(classes)}\n${await fontFaces(fonts)}`.replaceAll(']]>', ']] >');
}

/** Whether a canvas has see-through parts (then PNG, else the picture's transparent parts turn black in a JPEG). */
function seeThrough(c: HTMLCanvasElement): boolean {
  const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
  for (let i = 3; i < d.length; i += 4 * 37) if (d[i] < 250) return true;
  return false;
}

/** The pictures of the copy as data, at about the size they are drawn; what cannot be drawn is left out. */
function inlinePictures(orig: HTMLElement, copy: HTMLElement, scale: number) {
  const from = [...orig.querySelectorAll('img')];
  const to = [...copy.querySelectorAll('img')];
  from.forEach((img, k) => {
    const target = to[k];
    if (!target) return;
    try {
      if (!img.complete || !img.naturalWidth) throw new Error('not loaded');
      const r = img.getBoundingClientRect();
      const w = Math.max(1, Math.round(Math.min(img.naturalWidth, Math.max(r.width, r.height * (img.naturalWidth / img.naturalHeight)) * scale * 1.5)));
      const c = document.createElement('canvas');
      c.width = w;
      c.height = Math.max(1, Math.round((w * img.naturalHeight) / img.naturalWidth));
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      target.setAttribute('src', seeThrough(c) ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.85));
    } catch {
      target.removeAttribute('src');
    }
  });
  // Pictures from elsewhere (a video's still) would not load in the SVG: left out.
  for (const el of copy.querySelectorAll<HTMLElement>('[style*="url("]')) el.style.backgroundImage = 'none';
  for (const el of copy.querySelectorAll('video, iframe, audio, canvas')) el.remove();
}

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => rej(new Error('Die Folie ließ sich nicht zeichnen.'));
    img.src = src;
  });

/** One slide (at its full size in the page) as a JPEG `width` pixels wide, with the style of `shotStyle`. Throws where
 *  the browser refuses. */
export async function slideShot(slide: HTMLElement, css: string, width = 1024): Promise<ClaudeImage> {
  const w = slide.offsetWidth;
  const h = slide.offsetHeight;
  const scale = width / w;
  const copy = slide.cloneNode(true) as HTMLElement;
  copy.style.transform = 'none';
  inlinePictures(slide, copy, scale);
  const outer = getComputedStyle(slide.parentElement ?? slide);
  const xml =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><foreignObject x="0" y="0" width="${w}" height="${h}">` +
    `<div xmlns="http://www.w3.org/1999/xhtml" class="sl-box-frame" style="position:relative;width:${w}px;height:${h}px;overflow:hidden;margin:0;font-family:${outer.fontFamily.replace(/"/g, "'")};color:${outer.color}">` +
    `<style><![CDATA[${css}]]></style>${new XMLSerializer().serializeToString(copy)}</div></foreignObject></svg>`;
  // Control characters (pasted from elsewhere) are not allowed in XML: the whole picture would fail.
  const clean = xml.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
  const img = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(clean)}`);
  await img.decode?.().catch(() => {});
  const c = document.createElement('canvas');
  c.width = width;
  c.height = Math.round(h * scale);
  const g = c.getContext('2d')!;
  // Safari sometimes paints fonts and pictures of an SVG only on the second try.
  for (let k = 0; k < 2; k++) {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    if (k === 0) await new Promise((r) => setTimeout(r, 150));
  }
  if (blank(c)) throw new Error('Die Folie kam leer aus dem Zeichnen.');
  return { type: 'image/jpeg', data: c.toDataURL('image/jpeg', 0.82).split(',')[1] ?? '' };
}

/** A picture of one colour: the browser drew nothing (better no picture than a wrong one for Claude). */
function blank(c: HTMLCanvasElement): boolean {
  const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
  const step = Math.max(4, Math.floor(d.length / 4 / 997) * 4);
  for (let i = step; i < d.length; i += step) if (Math.abs(d[i] - d[0]) + Math.abs(d[i + 1] - d[1]) + Math.abs(d[i + 2] - d[2]) > 24) return false;
  return true;
}
