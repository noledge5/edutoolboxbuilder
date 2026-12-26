// Checks the lab "Unterricht" (…/labor/unterricht/, docs/plan-unterricht.md, stage 1) in Chromium and WebKit, as the
// teacher would use it: iPad landscape and portrait with touch, and the Mac. Serves dist/labor itself under the Pages
// path (/edutoolboxbuilder/labor/), so the CSP, the pdf.js worker, the WebAssembly files and the manifest are checked
// as built. Draws with a synthetic pencil (pointerType "pen" with pressure), zooms with two fingers, flicks with one,
// taps a task number, switches every variant, opens a PDF made by Chromium, a broken and a password PDF, copies the
// report, types into the sheet's fields (stage 2: Tab, Enter, ⌘Z and Esc in a field, ink over typed text, the input
// bar), uses the bar of stage 3 (menus in both forms, the palette, smoothing, shapes held straight, tape tapped open
// and shut) and of stage 3.2 (every tool in the bar with its settings: the typed text's look, the laser's spotlight,
// an eraser for the marker only, a page cleared and brought back), shapes as hands draw them (stage 4), text boxes put
// anywhere on a page, typed into, moved, resized, deleted (stage 5), pictures inserted, moved, scaled, turned, deleted and
// a photo taken as a page (stage 6), opens made-up lessons of the Baukasten (stage 9), and reloads to see that everything comes back. Screenshots go to the folder given; look at them.
//
//   npm run build:labor && node scripts/labor-unterricht-pruefen.mjs [<ordner>]
//   NUR=chromium node scripts/labor-unterricht-pruefen.mjs     one browser
//   TEIL=1 node scripts/labor-unterricht-pruefen.mjs           all but the parts below (each on a PORT of its own, side by side)
//   TEIL=3 node scripts/labor-unterricht-pruefen.mjs           only the bar of stage 3
//   TEIL=9 node scripts/labor-unterricht-pruefen.mjs           only the own worksheets of stage 9 (GERAET=mac: on one device)
//   PORT=4303 (default)
//
// The CI runs it in both browsers (job „labor“, 25.12.2026); a container without WebKit checks only NUR=chromium. Exit code
// 1 when anything was found.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium, webkit } = require('playwright');

const WURZEL = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(WURZEL, 'dist', 'labor');
const PORT = Number(process.env.PORT ?? 4303);
const BASIS = '/edutoolboxbuilder/labor/';
const URL = `http://127.0.0.1:${PORT}${BASIS}unterricht/`;
const ORDNER = process.argv[2] ?? join(tmpdir(), 'labor-unterricht');
const NUR = process.env.NUR?.split(',').filter(Boolean);

if (!existsSync(join(DIST, 'unterricht', 'index.html'))) {
  console.error('dist/labor/unterricht fehlt: erst npm run build:labor');
  process.exit(2);
}
mkdirSync(ORDNER, { recursive: true });

// — a static server like GitHub Pages —
const TYPEN = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.wasm': 'application/wasm',
  '.webmanifest': 'application/manifest+json',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.webm': 'video/webm',
};
const fehlend = [];
const server = createServer((req, res) => {
  const pfad = decodeURIComponent(new globalThis.URL(req.url, 'http://x').pathname);
  if (!pfad.startsWith(BASIS)) {
    res.writeHead(404).end();
    fehlend.push(pfad);
    return;
  }
  let datei = normalize(join(DIST, pfad.slice(BASIS.length)));
  if (!datei.startsWith(DIST)) return res.writeHead(403).end();
  if (existsSync(datei) && statSync(datei).isDirectory()) datei = join(datei, 'index.html');
  if (!existsSync(datei)) {
    fehlend.push(pfad);
    return res.writeHead(404).end();
  }
  res.writeHead(200, { 'content-type': TYPEN[extname(datei)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
  res.end(readFileSync(datei));
});
await new Promise((ok, nein) => server.once('error', nein).listen(PORT, '127.0.0.1', ok));

// — test files —
/** A PDF whose empty password does not fit: pdf.js asks for a password (RC4, revision 2). */
function passwortPdf() {
  const hex = (n, s) => Array.from({ length: n }, (_, i) => ((i * 37 + s) % 256).toString(16).padStart(2, '0')).join('');
  const objekte = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] >>',
    `<< /Filter /Standard /V 1 /R 2 /O <${hex(32, 3)}> /U <${hex(32, 11)}> /P -4 >>`,
  ];
  let text = '%PDF-1.4\n';
  const stellen = [];
  objekte.forEach((o, i) => {
    stellen.push(text.length);
    text += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = text.length;
  text += `xref\n0 ${objekte.length + 1}\n0000000000 65535 f \n` + stellen.map((s) => `${String(s).padStart(10, '0')} 00000 n \n`).join('');
  text += `trailer\n<< /Size ${objekte.length + 1} /Root 1 0 R /Encrypt 4 0 R /ID [<${hex(16, 5)}> <${hex(16, 5)}>] >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(text, 'latin1');
}

async function testPdf(browser) {
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  const seite = (n, titel) => `<section style="page-break-after:always;font:16px/1.5 Georgia,serif;padding:40px">
    <h1 style="font:700 34px sans-serif;margin:0 0 16px">${titel}</h1>
    <p>Seite ${n} eines Test-PDFs für das Labor Unterricht. Dieser Text muss nach dem Zoomen scharf sein.</p>
    <p style="font-size:9px">Kleingedrucktes: 0123456789 abcdefghijklmnopqrstuvwxyz ÄÖÜ äöü ß – auf das Dreifache gezoomt soll es gestochen scharf sein.</p>
    <svg width="500" height="200" viewBox="0 0 500 200"><rect x="2" y="2" width="496" height="196" fill="none" stroke="#2a63c8" stroke-width="2"/>
    <path d="M10 180 L120 40 L240 150 L360 30 L490 120" fill="none" stroke="#d1392e" stroke-width="3"/></svg>
  </section>`;
  await p.setContent(`<html><body style="margin:0">${seite(1, 'Testseite eins')}${seite(2, 'Testseite zwei')}${seite(3, 'Testseite drei')}</body></html>`);
  const pdf = await p.pdf({ format: 'A4', printBackground: true });
  await ctx.close();
  return pdf;
}

// — in the page —
const HELFER = () => {
  const ziele = new Map();
  /** One pointer event, the target kept from the pointerdown (as a capture would). */
  window.__zeiger = (art, { id = 1, typ = 'pen', x, y, druck = 0.5, groesse = 1 }) => {
    let ziel = art === 'pointerdown' ? document.elementFromPoint(x, y) : ziele.get(id);
    ziel ??= document.elementFromPoint(x, y) ?? document.body;
    if (art === 'pointerdown') ziele.set(id, ziel);
    if (art === 'pointerup' || art === 'pointercancel') ziele.delete(id);
    ziel.dispatchEvent(
      new PointerEvent(art, {
        pointerId: id,
        pointerType: typ,
        isPrimary: true,
        clientX: x,
        clientY: y,
        pressure: art === 'pointerup' ? 0 : druck,
        width: groesse,
        height: groesse,
        button: art === 'pointermove' ? -1 : 0,
        buttons: art === 'pointerup' ? 0 : 1,
        bubbles: true,
        cancelable: true,
        composed: true,
      }),
    );
  };
  const bild = () => new Promise((r) => requestAnimationFrame(() => r()));
  /** Lets time pass without giving the page a turn. A flick and a tap are told by their speed; with timers a slow computer
   *  turns them into a slow drag and a long press. */
  window.__takt = (ms) => {
    const bis = performance.now() + ms;
    while (performance.now() < bis);
  };
  /** A line through the points, one move per frame. */
  window.__strich = async (punkte, opt = {}) => {
    const [a, ...rest] = punkte;
    window.__zeiger('pointerdown', { ...opt, x: a[0], y: a[1], druck: a[2] ?? opt.druck });
    for (const p of rest) {
      await bild();
      window.__zeiger('pointermove', { ...opt, x: p[0], y: p[1], druck: p[2] ?? opt.druck });
    }
    await bild();
    const z = punkte[punkte.length - 1];
    window.__zeiger('pointerup', { ...opt, x: z[0], y: z[1] });
    await bild();
  };
  /** Two fingers apart (faktor > 1) or together around (x, y). */
  /** Two fingers apart; sizes as measured on the teacher's iPad (18.12.2026): a fingertip 63 px, a flat thumb 160 px. */
  window.__kneifen = async (x, y, von, bis, schritte = 12, { a = 63, b = 160, daumenZuerst = false } = {}) => {
    const t = { typ: 'touch' };
    if (daumenZuerst) {
      window.__zeiger('pointerdown', { ...t, groesse: b, id: 12, x: x + von, y });
      await new Promise((r) => setTimeout(r, 40));
      window.__zeiger('pointerdown', { ...t, groesse: a, id: 11, x: x - von, y });
    } else {
      window.__zeiger('pointerdown', { ...t, groesse: a, id: 11, x: x - von, y });
      window.__zeiger('pointerdown', { ...t, groesse: b, id: 12, x: x + von, y });
    }
    for (let i = 1; i <= schritte; i++) {
      await bild();
      const d = von + ((bis - von) * i) / schritte;
      window.__zeiger('pointermove', { ...t, groesse: a, id: 11, x: x - d, y });
      window.__zeiger('pointermove', { ...t, groesse: b, id: 12, x: x + d, y });
    }
    await bild();
    window.__zeiger('pointerup', { ...t, id: 11, x: x - bis, y });
    window.__zeiger('pointerup', { ...t, id: 12, x: x + bis, y });
  };
  window.__kamera = () => {
    const t = document.querySelector('.ul-inhalt')?.style.transform ?? '';
    const m = /translate\(([-\d.e]+)px, ([-\d.e]+)px\)/.exec(t);
    return { x: m ? +m[1] : NaN, y: m ? +m[2] : NaN, skaliert: t.includes('scale'), zoom: +(document.querySelector('.ul-flaeche')?.dataset.zoom ?? NaN) };
  };
  window.__striche = () => +(document.querySelector('.ul-flaeche')?.dataset.striche ?? NaN);
  window.__fehler = [];
  document.addEventListener('securitypolicyviolation', (e) => window.__fehler.push(`CSP: ${e.violatedDirective} ${e.blockedURI}`));
};

/** The checks of one screen: sideways scroll, controls under 44 pt, cut text, page dimmed in Dunkel. */
function bildschirm() {
  const out = [];
  if (document.documentElement.scrollWidth > innerWidth + 1) out.push('Seite scrollt seitwärts');
  for (const el of document.querySelectorAll('.ul-app button, .ul-app input, .ul-app textarea, .ul-labor button')) {
    if (el.closest('.ws-page, [inert], .ul-labor:not(.is-offen)') || el.disabled || el.type === 'file') continue;
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden') continue;
    // a switch inside its label: the whole label is the target
    const r = (el.closest('label') ?? el).getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const vorher = getComputedStyle(el, '::before');
    const extra = vorher.content !== 'none' && vorher.position === 'absolute' ? 12 : 0;
    if (r.width + extra < 44 || r.height + extra < 44) out.push(`klein: ${el.className || el.tagName} „${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30)}“ ${Math.round(r.width)}×${Math.round(r.height)}`);
    if ((r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.left < -1) && !el.closest('.ul-inhalt')) {
      if (!el.closest('.ul-labor-inhalt, .ul-streifen-liste, .ul-uebersicht-gitter, .ul-schiene')) out.push(`außerhalb: ${el.className} ${Math.round(r.left)},${Math.round(r.top)}`);
    }
  }
  for (const el of document.querySelectorAll('.ul-app :is(p, b, span, h2, h3, button)')) {
    if (el.closest('.ws-page, .ul-mini, .ul-seiten-name, .ul-blaettern-text, .ul-pdf-name')) continue;
    const s = getComputedStyle(el);
    if ((s.overflow === 'hidden' || s.textOverflow === 'ellipsis') && el.scrollWidth > el.clientWidth + 2) out.push(`abgeschnitten: ${el.className} „${el.textContent.trim().slice(0, 30)}“`);
  }
  for (const el of document.querySelectorAll('.ul-seite .ws-page')) if (getComputedStyle(el).filter !== 'none') out.push('Blatt gedimmt: ' + getComputedStyle(el).filter);
  // the names under the signs in the rail stay inside their button
  for (const el of document.querySelectorAll('.ul-werkzeug-name')) {
    const r = el.getBoundingClientRect();
    const k = el.closest('button').getBoundingClientRect();
    if (r.width && (r.left < k.left - 0.5 || r.right > k.right + 0.5)) out.push(`Name breiter als sein Knopf: „${el.textContent}“ ${Math.round(r.width)} > ${Math.round(k.width)}`);
  }
  return out;
}

const befunde = [];
const bilder = [];
const finde = (wo, text) => befunde.push(`${wo}: ${text}`);
const pruefe = (wo, ok, text) => ok || finde(wo, text);

const GERAETE = {
  'ipad-quer': { viewport: { width: 1180, height: 820 }, deviceScaleFactor: 2, hasTouch: true },
  'ipad-hoch': { viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, hasTouch: true },
  mac: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, hasTouch: false },
};

async function neueSeite(browser, name, geraet, mehr = {}, dauerhaft = false) {
  const wahl = { ...GERAETE[geraet], ...mehr };
  // WebKit refuses pictures (Blobs) in the storage of a private window, which every newContext is: a profile on the disk
  const ctx = dauerhaft && name === 'webkit' ? await webkit.launchPersistentContext(mkdtempSync(join(tmpdir(), 'labor-profil-')), wahl) : await browser.newContext(wahl);
  await ctx.addInitScript(HELFER);
  const p = await ctx.newPage();
  p.__wo = `${name} ${geraet}${mehr.colorScheme === 'dark' ? ' dunkel' : ''}`;
  p.on('pageerror', (e) => finde(p.__wo, `Fehler: ${e.message}`));
  p.on('console', (m) => {
    const t = m.text();
    if (m.type() === 'error') finde(p.__wo, `Konsole: ${t}`);
    // pdf.js tries to mend the broken test file and says so; anything else it warns about is a finding
    else if (/fake worker|Warning:/i.test(t) && !/Indexing all PDF objects/.test(t)) finde(p.__wo, `Konsole (${m.type()}): ${t}`);
  });
  p.on('requestfailed', (r) => finde(p.__wo, `Laden fehlgeschlagen: ${r.url()} ${r.failure()?.errorText ?? ''}`));
  return { ctx, p };
}

async function laden(p) {
  await p.goto(URL);
  try {
    await p.waitForSelector('.ul-flaeche .ul-seite', { timeout: 15000 });
  } catch (e) {
    await p.screenshot({ path: join(ORDNER, `${p.__wo.replace(/ /g, '-')}-laden-fehler.png`) });
    throw new Error(`Seite lädt nicht: ${(await p.evaluate(() => document.body.innerHTML.slice(0, 400)).catch(() => '?'))}\n${e.message}`);
  }
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(400);
}

/** Until the pages stand still: while the view travels, everything on them is scaled and measures too small. Counted in drawn
 *  frames, not in time: a slow computer may draw none for a while. A view that never comes to rest is reported by the checks
 *  that follow. */
const steht = (p) =>
  p
    .evaluate(
      () =>
        new Promise((fertig) => {
          const ende = performance.now() + 10000;
          let alt = '';
          let gleich = 0;
          const bild = () => {
            const k = window.__kamera();
            const jetzt = JSON.stringify(k);
            gleich = jetzt === alt && !k.skaliert ? gleich + 1 : 0;
            alt = jetzt;
            if (gleich >= 5 || performance.now() > ende) fertig();
            else requestAnimationFrame(bild);
          };
          requestAnimationFrame(bild);
        }),
    )
    .catch(() => {});

/** „Breite einpassen“, until the page stands. */
async function einpassen(p) {
  await p.click('[data-werkzeug="einpassen"]');
  await warte(p, 500);
  await steht(p);
}

async function foto(p, schritt, voll = true) {
  const datei = join(ORDNER, `${p.__wo.replace(/ /g, '-')}-${schritt}.png`);
  await p.screenshot({ path: datei, fullPage: !voll ? false : false });
  bilder.push(datei);
  await steht(p);
  for (const b of await p.evaluate(bildschirm)) finde(`${p.__wo} (${schritt})`, b);
}

const warte = (p, ms) => p.waitForTimeout(ms);
const flaeche = async (p) => p.evaluate(() => {
  const r = document.querySelector('.ul-flaeche').getBoundingClientRect();
  return { x: r.left, y: r.top, b: r.width, h: r.height };
});

/** Text, laser or tape: from the menu of their shared place in the bar (stage 3), whichever form it has. */
async function werkzeugAusMenue(p, v) {
  if ((await p.evaluate(() => document.querySelector('.ul-app').dataset.stift)) === v) return;
  // "Alle in der Leiste" (stage 3.2): the tool has its own button
  const eigen = p.locator(`.ul-leiste .ul-werkzeug[data-werkzeug="${v}"]`);
  if (await eigen.count()) return eigen.first().click();
  // the place shows the tool used last: one tap takes it, if it is the one
  if ((await p.getAttribute('[data-werkzeug="platz"]', 'aria-pressed')) !== 'true') {
    const name = await p.getAttribute('[data-werkzeug="platz"]', 'aria-label');
    if (name === { text: 'Text tippen', laser: 'Laserpointer', band: 'Abdeckband' }[v]) return p.click('[data-werkzeug="platz"]');
    if (name !== 'Mehr Werkzeuge') await p.click('[data-werkzeug="platz"]');
  }
  await p.click('[data-werkzeug="platz"]');
  await p.click(`.ul-menue-eintrag[data-werkzeug="${v}"]`);
  if (await p.locator('.ul-wahl').count()) await p.keyboard.press('Escape');
}

/** Moves a slider in the open choice to a position (0 … 100), as a finger would: React hears the input. */
function regler(p, name, pos) {
  return p.evaluate(
    ({ name, pos }) => {
      const el = document.querySelector(`.ul-wahl input[type="range"][aria-label="${name}"]`);
      if (!el) throw new Error(`Regler ${name} fehlt`);
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, String(pos));
      el.dispatchEvent(new Event('input', { bubbles: true }));
    },
    { name, pos },
  );
}

/**
 * Switches a variant as the lab's panel does (stored, on <html>, announced). The switches the teacher decided are no
 * longer in the panel (21.12.2026), but their code paths are still checked.
 */
async function variante(p, regler, option) {
  await p.evaluate(
    ({ regler, option }) => {
      const k = 'unterricht-labor:varianten';
      const w = JSON.parse(localStorage.getItem(k) ?? '{}');
      w[regler] = option;
      localStorage.setItem(k, JSON.stringify(w));
      document.documentElement.setAttribute(`data-v-${regler}`, option);
      window.dispatchEvent(new Event('ul-varianten'));
    },
    { regler, option },
  );
  await p.waitForTimeout(350);
}

async function lauf(browser, name, pdfBytes) {
  if (process.env.TEIL === '3') return etappe3(browser, name);
  if (process.env.TEIL === '9') return etappe9(browser, name, pdfBytes);
  const wo0 = name;
  // — iPad landscape: the whole flow —
  {
    const { ctx, p } = await neueSeite(browser, name, 'ipad-quer');
    await laden(p);
    await foto(p, '01-start');
    const k0 = await p.evaluate(() => window.__kamera());
    pruefe(p.__wo, !k0.skaliert && k0.zoom > 1.3, `Start nicht eingepasst: ${JSON.stringify(k0)}`);

    // the pencil writes; pressure from the pen
    const f = await flaeche(p);
    const linie = (x0, y0, n = 24, w = 260) => Array.from({ length: n }, (_, i) => [f.x + x0 + (w * i) / (n - 1), f.y + y0 + Math.sin(i / 3) * 10, 0.2 + 0.6 * Math.sin((i / (n - 1)) * Math.PI)]);
    await p.evaluate((pt) => window.__strich(pt, { typ: 'pen', id: 2 }), linie(300, 420));
    await warte(p, 150);
    pruefe(p.__wo, (await p.evaluate(() => window.__striche())) === 1, 'Stiftstrich nicht gespeichert');
    // the hand rests on the glass while writing: nothing moves, nothing is drawn
    const vorHand = await p.evaluate(() => window.__kamera());
    await p.evaluate(async ({ x, y }) => {
      window.__zeiger('pointerdown', { typ: 'touch', id: 30, x: x + 700, y: y + 600, groesse: 120 });
      await window.__strich(
        Array.from({ length: 12 }, (_, i) => [x + 300 + i * 20, y + 520]),
        { typ: 'pen', id: 2 },
      );
      for (let i = 0; i < 8; i++) {
        await new Promise((r) => requestAnimationFrame(r));
        window.__zeiger('pointermove', { typ: 'touch', id: 30, x: x + 700 - i * 15, y: y + 600 - i * 20, groesse: 120 });
      }
      window.__zeiger('pointerup', { typ: 'touch', id: 30, x: x + 600, y: y + 450 });
    }, f);
    await warte(p, 200);
    await steht(p);
    const nachHand = await p.evaluate(() => window.__kamera());
    pruefe(p.__wo, Math.abs(nachHand.y - vorHand.y) < 1 && nachHand.zoom === vorHand.zoom, `Handballen hat die Ansicht bewegt: ${JSON.stringify([vorHand, nachHand])}`);
    pruefe(p.__wo, (await p.evaluate(() => window.__striche())) === 2, 'Handballen hat gezeichnet oder Strich fehlt');
    await foto(p, '02-stift');

    // marker over the text: multiplied, the text stays black
    await p.click('[data-werkzeug="marker"]');
    await p.evaluate((pt) => window.__strich(pt, { typ: 'pen', id: 2 }), linie(120, 232, 16, 420).map(([x, y]) => [x, y - Math.sin(0) * 0, 0.5]));
    await warte(p, 600);
    await foto(p, '03-marker');
    await p.click('[data-werkzeug="marker"]');
    await p.waitForSelector('.ul-wahl');
    await warte(p, 250);
    await foto(p, '04-markerfarben');
    await p.keyboard.press('Escape');
    await p.click('[data-werkzeug="stift"]');
    await p.click('[data-werkzeug="stift"]');
    await p.waitForSelector('.ul-wahl');
    await warte(p, 250);
    await foto(p, '05-stiftfarben');
    // the choice stays open for more (stage 3): colour and width in one go, then it closes with Esc or a stroke
    await p.click('.ul-farbe[aria-label="Blau"]');
    await regler(p, 'Stärke', 60);
    await p.keyboard.press('Escape');
    pruefe(p.__wo, (await p.locator('.ul-wahl').count()) === 0, 'Stiftwahl schließt mit Esc nicht');

    // eraser, undo, redo
    const vorRad = await p.evaluate(() => window.__striche());
    await p.click('[data-werkzeug="radierer"]');
    await p.evaluate(({ x, y }) => window.__strich([[x + 420, y + 380], [x + 420, y + 400], [x + 420, y + 430], [x + 420, y + 460]], { typ: 'pen', id: 2 }), f);
    await warte(p, 150);
    pruefe(p.__wo, (await p.evaluate(() => window.__striche())) === vorRad - 1, 'Radierer hat nicht genau einen Strich entfernt');
    await p.click('[data-werkzeug="zurueck"]');
    pruefe(p.__wo, (await p.evaluate(() => window.__striche())) === vorRad, 'Rückgängig nach Radieren falsch');
    await p.click('[data-werkzeug="vor"]');
    pruefe(p.__wo, (await p.evaluate(() => window.__striche())) === vorRad - 1, 'Wiederholen falsch');
    await p.click('[data-werkzeug="zurueck"]');

    // laser: a trail, never saved
    await werkzeugAusMenue(p, 'laser');
    const vorLaser = await p.evaluate(() => window.__striche());
    await p.evaluate(async ({ x, y }) => {
      const pts = Array.from({ length: 20 }, (_, i) => [x + 200 + i * 18, y + 600 + Math.sin(i / 2) * 40]);
      window.__zeiger('pointerdown', { typ: 'pen', id: 2, x: pts[0][0], y: pts[0][1] });
      for (const q of pts) {
        await new Promise((r) => requestAnimationFrame(r));
        window.__zeiger('pointermove', { typ: 'pen', id: 2, x: q[0], y: q[1] });
      }
    }, f);
    await foto(p, '06-laser');
    await p.evaluate(({ x, y }) => window.__zeiger('pointerup', { typ: 'pen', id: 2, x: x + 560, y: y + 600 }), f);
    pruefe(p.__wo, (await p.evaluate(() => window.__striche())) === vorLaser, 'Laser hat einen Strich gespeichert');
    await p.click('[data-werkzeug="stift"]');
    await warte(p, 600);

    // two fingers zoom; afterwards the pages are laid out at the new size (sharp)
    const vorZoom = await p.evaluate(() => window.__kamera());
    await p.evaluate(({ x, y }) => window.__kneifen(x + 590, y + 400, 60, 150), f);
    await warte(p, 700);
    await steht(p);
    const nachZoom = await p.evaluate(() => window.__kamera());
    pruefe(p.__wo, nachZoom.zoom > vorZoom.zoom * 1.8, `Zoomen mit zwei Fingern: ${vorZoom.zoom} → ${nachZoom.zoom}`);
    pruefe(p.__wo, !nachZoom.skaliert, 'nach dem Zoomen noch per CSS skaliert (unscharf)');
    const massstab = await p.evaluate(() => /scale\(([\d.]+)\)/.exec(document.querySelector('.ul-seite .ws-page').style.transform)?.[1]);
    pruefe(p.__wo, Math.abs(+massstab - nachZoom.zoom) < 0.01, `Blatt nicht neu gesetzt: scale ${massstab}, Zoom ${nachZoom.zoom}`);
    await foto(p, '07-gezoomt');
    await einpassen(p);
    // the thumb first, the finger right after (report 18.12.: zooming did not work at all)
    if (p.__wo.includes(' ipad')) {
      const vorD = await p.evaluate(() => window.__kamera());
      await p.evaluate(({ x, y }) => window.__kneifen(x + 590, y + 400, 60, 150, 12, { daumenZuerst: true }), f);
      await warte(p, 700);
      await steht(p);
      const nachD = await p.evaluate(() => window.__kamera());
      pruefe(p.__wo, nachD.zoom > vorD.zoom * 1.8, `Zoomen, Daumen zuerst: ${vorD.zoom} → ${nachD.zoom}`);
      await einpassen(p);
    }
    const eingepasst = await p.evaluate(() => window.__kamera());
    pruefe(p.__wo, Math.abs(eingepasst.zoom - k0.zoom) < 0.01, `Breite einpassen: ${eingepasst.zoom} statt ${k0.zoom}`);

    // one finger flicks: the view glides on after the finger lifts
    const vorWisch = await p.evaluate(() => window.__kamera());
    await p.evaluate(async ({ x, y }) => {
      const f = { typ: 'touch', id: 21, groesse: 20 };
      window.__zeiger('pointerdown', { ...f, x: x + 600, y: y + 700 });
      for (let i = 1; i <= 8; i++) {
        window.__takt(16);
        window.__zeiger('pointermove', { ...f, x: x + 600, y: y + 700 - i * 45 });
      }
      window.__zeiger('pointerup', { ...f, x: x + 600, y: y + 700 - 360 });
    }, f);
    await warte(p, 500);
    await steht(p);
    const nachWisch = await p.evaluate(() => window.__kamera());
    // where the finger let go depends on the frames drawn by then; where the view comes to rest does not
    pruefe(p.__wo, nachWisch.y < vorWisch.y - 200, `Wischen hat nicht gescrollt: ${vorWisch.y} → ${nachWisch.y}`);
    pruefe(p.__wo, nachWisch.y < vorWisch.y - 360 - 100, `kein Schwung nach dem Loslassen: ${vorWisch.y} → ${nachWisch.y}, der Finger ging 360 weit`);
    await warte(p, 1500);
    await einpassen(p);

    // "Aufgabe heranholen": tap a task number, tap again
    await p.click('[data-werkzeug="seiten"]');
    await p.click('[data-mini="blatt-0"]');
    await p.click('[data-werkzeug="seiten"]');
    await warte(p, 700);
    const nummer = await p.evaluate(() => {
      const alle = [...document.querySelectorAll('.ul-seite[data-seite="blatt-0"] .ws-num')];
      const i = alle.findIndex((e) => {
        const r = e.getBoundingClientRect();
        return r.top > 120 && r.bottom < innerHeight - 40;
      });
      if (i < 0) return null;
      const r = alle[i].getBoundingClientRect();
      return { i, x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    if (!nummer) await foto(p, '08-keine-nummer');
    pruefe(p.__wo, !!nummer, 'keine Aufgabennummer im Blick');
    if (nummer) {
      const vor = await p.evaluate(() => window.__kamera());
      await p.evaluate(async ({ x, y }) => {
        window.__zeiger('pointerdown', { typ: 'touch', id: 41, x, y, groesse: 63 });
        window.__takt(60);
        window.__zeiger('pointerup', { typ: 'touch', id: 41, x, y });
      }, nummer);
      await warte(p, 700);
      await steht(p);
      const heran = await p.evaluate(() => window.__kamera());
      pruefe(p.__wo, heran.zoom > vor.zoom * 1.1, `Aufgabe heranholen: Zoom ${vor.zoom} → ${heran.zoom}`);
      await foto(p, '08-aufgabe');
      // the same number again
      const wieder = await p.evaluate((i) => {
        const r = document.querySelectorAll('.ul-seite[data-seite="blatt-0"] .ws-num')[i].getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      }, nummer.i);
      await p.evaluate(async ({ x, y }) => {
        window.__zeiger('pointerdown', { typ: 'touch', id: 42, x, y, groesse: 63 });
        window.__takt(60);
        window.__zeiger('pointerup', { typ: 'touch', id: 42, x, y });
      }, wieder);
      await warte(p, 700);
      await steht(p);
      const zurueck = await p.evaluate(() => window.__kamera());
      pruefe(p.__wo, Math.abs(zurueck.zoom - vor.zoom) < 0.01, `zweites Tippen bringt nicht zurück: ${zurueck.zoom} statt ${vor.zoom}`);
      // the same with the pencil: it brings the task near and leaves no dot
      const striche0 = await p.evaluate(() => window.__striche());
      const stiftTipp = async (id) => {
        const q = await p.evaluate((i) => {
          const r = document.querySelectorAll('.ul-seite[data-seite="blatt-0"] .ws-num')[i].getBoundingClientRect();
          return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        }, nummer.i);
        await p.evaluate(async ({ x, y, id }) => {
          window.__zeiger('pointerdown', { typ: 'pen', id, x, y });
          window.__takt(60);
          window.__zeiger('pointerup', { typ: 'pen', id, x, y });
        }, { ...q, id });
        await warte(p, 700);
        await steht(p);
        return p.evaluate(() => window.__kamera());
      };
      const stiftHeran = await stiftTipp(43);
      pruefe(p.__wo, stiftHeran.zoom > vor.zoom * 1.1, `Aufgabe heranholen mit dem Stift: Zoom ${vor.zoom} → ${stiftHeran.zoom}`);
      const stiftZurueck = await stiftTipp(44);
      pruefe(p.__wo, Math.abs(stiftZurueck.zoom - vor.zoom) < 0.01, `zweiter Stift-Tipp bringt nicht zurück: ${stiftZurueck.zoom}`);
      pruefe(p.__wo, (await p.evaluate(() => window.__striche())) === striche0, 'Stift-Tipp auf die Nummer hat einen Punkt gesetzt');
    }

    // the solution page is covered until it is shown
    await p.click('[data-werkzeug="seiten"]');
    await p.click('[data-mini="loesung-0"]');
    await warte(p, 700);
    await foto(p, '09-loesung-verdeckt');
    const verdeckt = await p.evaluate(() => ({
      blatt: document.querySelectorAll('.ul-seite[data-seite="loesung-0"] .ws-page').length,
      decke: document.querySelectorAll('.ul-seite[data-seite="loesung-0"] .ul-verdeckt').length,
      mini: document.querySelectorAll('[data-mini="loesung-0"] .ul-mini-blatt').length,
      miniZu: document.querySelectorAll('[data-mini="loesung-0"] .ul-mini-zu').length,
    }));
    pruefe(p.__wo, verdeckt.blatt === 0 && verdeckt.decke === 1 && verdeckt.mini === 0 && verdeckt.miniZu === 1, `Lösung nicht verdeckt: ${JSON.stringify(verdeckt)}`);
    await p.click('.ul-seite[data-seite="loesung-0"] .ul-verdeckt-knopf');
    await warte(p, 500);
    pruefe(p.__wo, (await p.locator('.ul-seite[data-seite="loesung-0"] .ws-page').count()) === 1, 'Lösung lässt sich nicht aufdecken');
    await foto(p, '10-loesung-offen');
    await p.click('[data-werkzeug="seiten"]');
    await warte(p, 500);

    // undo on a page out of view brings that page into view first (the last step is the marker on Blatt 1)
    const blatt0 = () => p.evaluate(() => {
      const r = document.querySelector('.ul-seite[data-seite="blatt-0"]')?.getBoundingClientRect();
      return r ? Math.min(r.bottom, innerHeight) - Math.max(r.top, 0) : 0;
    });
    pruefe(p.__wo, (await blatt0()) < 60, 'Blatt 1 schon vor dem Rückgängig im Blick');
    const vorZurueck = await p.evaluate(() => window.__striche());
    await p.keyboard.press('ControlOrMeta+z');
    await warte(p, 700);
    pruefe(p.__wo, (await p.evaluate(() => window.__striche())) === vorZurueck - 1, 'Rückgängig mit der Taste nimmt nichts zurück');
    pruefe(p.__wo, (await blatt0()) > 200, 'Rückgängig zeigt die Seite nicht, auf der es geschieht');
    await p.keyboard.press('ControlOrMeta+Shift+z');
    await warte(p, 300);
    pruefe(p.__wo, (await p.evaluate(() => window.__striche())) === vorZurueck, 'Wiederholen mit der Taste stellt nichts wieder her');
    await p.click('[data-werkzeug="seiten"]');
    await p.click('[data-mini="loesung-0"]');
    await p.click('[data-werkzeug="seiten"]');
    await warte(p, 800);

    // reload: everything back, at the same place
    const striche = await p.evaluate(() => window.__striche());
    const kVorLaden = await p.evaluate(() => window.__kamera());
    await laden(p);
    // first of all: the note goes away by itself
    pruefe(p.__wo, (await p.locator('.ul-hinweis', { hasText: 'Weiter, wo du warst.' }).count()) === 1, 'kein „Weiter, wo du warst.“');
    await warte(p, 300);
    await steht(p);
    const kNachLaden = await p.evaluate(() => window.__kamera());
    pruefe(p.__wo, (await p.evaluate(() => window.__striche())) === striche, 'nach dem Neuladen fehlen Striche');
    pruefe(p.__wo, Math.abs(kNachLaden.y - kVorLaden.y) < 2 && Math.abs(kNachLaden.zoom - kVorLaden.zoom) < 0.01, `Ansicht nach dem Neuladen nicht dieselbe: ${JSON.stringify([kVorLaden, kNachLaden])}`);
    pruefe(p.__wo, (await p.locator('.ul-seite[data-seite="loesung-0"] .ws-page').count()) === 1 && (await p.locator('.ul-seite[data-seite="loesung-0"] .ul-verdeckt').count()) === 0, 'aufgedeckte Lösung nach dem Neuladen nicht mehr offen');
    await foto(p, '11-neu-geladen');

    // zoomed far out the names above the pages go; a shown solution can still be covered, on the page itself
    await p.evaluate(({ x, y, b }) => window.__kneifen(x + b / 2, y + 400, 260, 60), f);
    await warte(p, 800);
    await steht(p);
    const weit = await p.evaluate(() => ({ zoom: window.__kamera().zoom, namen: document.querySelectorAll('.ul-seiten-name').length, knopf: document.querySelectorAll('.ul-seite[data-seite="loesung-0"] .ul-verdecken.is-auf-seite').length }));
    pruefe(p.__wo, weit.namen === 0 && weit.knopf === 1, `weit weg kein Verdecken auf der Lösung: ${JSON.stringify(weit)}`);
    await foto(p, '11b-weit-weg');
    if (weit.knopf) {
      await p.click('.ul-seite[data-seite="loesung-0"] .ul-verdecken.is-auf-seite');
      await warte(p, 300);
      pruefe(p.__wo, (await p.locator('.ul-seite[data-seite="loesung-0"] .ul-verdeckt').count()) === 1, 'Verdecken auf der Seite verdeckt nicht');
    }
    await einpassen(p);

    // a PDF: opened, written on, zoomed to three times, kept over a reload
    await p.setInputFiles('input[type=file][accept*="pdf"]', { name: 'Test-PDF.pdf', mimeType: 'application/pdf', buffer: pdfBytes });
    await p.waitForSelector('.ul-seite.is-pdf .ul-pdf-grund', { timeout: 20000 });
    await warte(p, 900);
    pruefe(p.__wo, (await p.locator('.ul-hinweis.is-fehler').count()) === 0, 'Fehler beim PDF: ' + (await p.locator('.ul-hinweis').allTextContents()).join(' '));
    const vorPdf = await p.evaluate(() => window.__striche());
    await p.evaluate((pt) => window.__strich(pt, { typ: 'pen', id: 2 }), linie(200, 470, 24, 380));
    await warte(p, 300);
    pruefe(p.__wo, (await p.evaluate(() => window.__striche())) === vorPdf + 1, 'auf dem PDF lässt sich nicht schreiben');
    pruefe(p.__wo, await p.evaluate(() => document.querySelector('.ul-seite.is-pdf') !== null && [...document.querySelectorAll('.ul-seite')].some((e) => e.dataset.seite.startsWith('pdf-'))), 'PDF-Seite nicht im Blick');
    await foto(p, '12-pdf');
    await p.evaluate(({ x, y }) => window.__kneifen(x + 590, y + 420, 40, 120), f);
    await warte(p, 1600);
    await steht(p);
    const pdfZoom = await p.evaluate(() => ({ k: window.__kamera(), scharf: [...document.querySelectorAll('.ul-seite.is-pdf .ul-pdf')].map((e) => e.dataset.scharf), detail: document.querySelectorAll('.ul-pdf-detail').length, grund: [...document.querySelectorAll('.ul-pdf-grund')].map((c) => c.width * c.height) }));
    pruefe(p.__wo, pdfZoom.k.zoom > 3.5, `PDF nicht weit genug gezoomt: ${pdfZoom.k.zoom}`);
    pruefe(p.__wo, pdfZoom.scharf.length > 0 && (pdfZoom.detail > 0 || pdfZoom.scharf.every((s) => s === 'true')), `PDF nach dem Zoomen nicht scharf: ${JSON.stringify(pdfZoom)}`);
    pruefe(p.__wo, pdfZoom.grund.length > 0 && pdfZoom.grund.every((n) => n <= 16_777_216), `PDF-Leinwand zu groß für iOS: ${pdfZoom.grund}`);
    await foto(p, '13-pdf-gezoomt');
    await einpassen(p);
    await laden(p);
    await p.waitForSelector('.ul-seite.is-pdf .ul-pdf-grund', { timeout: 20000 }).catch(() => finde(p.__wo, 'PDF nach dem Neuladen nicht gezeichnet'));
    await warte(p, 500);
    await foto(p, '14-pdf-neu-geladen');

    // broken and password-protected PDFs: a calm message
    await p.setInputFiles('input[type=file][accept*="pdf"]', { name: 'kaputt.pdf', mimeType: 'application/pdf', buffer: Buffer.from('Das ist kein PDF, nur Text.') });
    await p.waitForSelector('.ul-hinweis.is-fehler', { timeout: 10000 }).catch(() => finde(p.__wo, 'keine Meldung bei kaputtem PDF'));
    pruefe(p.__wo, (await p.locator('.ul-hinweis').textContent())?.includes('nicht als PDF lesen'), 'falsche Meldung bei kaputtem PDF');
    await foto(p, '15-pdf-kaputt');
    await p.click('.ul-hinweis button');
    await p.setInputFiles('input[type=file][accept*="pdf"]', { name: 'geheim.pdf', mimeType: 'application/pdf', buffer: passwortPdf() });
    await p.waitForSelector('.ul-hinweis.is-fehler', { timeout: 10000 }).catch(() => finde(p.__wo, 'keine Meldung bei PDF mit Passwort'));
    pruefe(p.__wo, (await p.locator('.ul-hinweis').textContent())?.includes('Passwort'), 'falsche Meldung bei PDF mit Passwort: ' + (await p.locator('.ul-hinweis').textContent()));
    await p.click('.ul-hinweis button');

    // the lab's panel: checklist, 300 test strokes, the report
    await p.click('.ul-labor-chip');
    await p.waitForSelector('.ul-labor.is-offen');
    await warte(p, 300);
    await foto(p, '16-labor');
    // only new points are asked (21.12.): no switch the teacher decided, no item confirmed before
    pruefe(p.__wo, (await p.locator('.ul-labor [data-regler]').count()) === 0, 'Labor zeigt noch entschiedene Regler');
    pruefe(p.__wo, (await p.locator('.ul-punkt').count()) === 6 && (await p.locator('.ul-punkt[data-plan="30"]').count()) === 0, `Prüfliste hat ${await p.locator('.ul-punkt').count()} Punkte statt der 6 neuen`);
    await p.click('.ul-punkt[data-plan="33"] .ul-segment-knopf:has-text("Ja")');
    await p.fill('.ul-punkt[data-plan="33"] textarea', 'Fühlt sich gut an.');
    await p.click('.ul-punkt[data-plan="34"] .ul-segment-knopf:has-text("Teils")');
    const vorTest = await p.evaluate(() => window.__striche());
    await p.click('.ul-hilfe:has-text("300 Teststriche")');
    await warte(p, 500);
    pruefe(p.__wo, (await p.evaluate(() => window.__striche())) === vorTest + 300, '300 Teststriche fehlen');
    await foto(p, '17-teststriche');
    // drawing over 300 strokes: frame time
    await p.evaluate((pt) => window.__strich(pt, { typ: 'pen', id: 2 }), linie(200, 300, 60, 500));
    await p.click('.ul-labor-chip');
    await p.waitForSelector('.ul-labor.is-offen');
    if (name === 'chromium') await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: `http://127.0.0.1:${PORT}` }).catch(() => {});
    await p.click('.ul-bericht .ui-btn');
    await warte(p, 600);
    let bericht = '';
    if (await p.locator('.ul-bericht-text').count()) bericht = await p.inputValue('.ul-bericht-text');
    else if (name === 'chromium') bericht = await p.evaluate(() => navigator.clipboard.readText()).catch(() => '');
    else bericht = (await p.locator('.ul-bericht .ui-btn').textContent())?.includes('kopiert') ? 'kopiert' : '';
    pruefe(p.__wo, !!bericht, 'Bericht weder kopiert noch angezeigt');
    if (bericht.length > 20) {
      writeFileSync(join(ORDNER, `${name}-bericht.txt`), bericht);
      for (const teil of ['Labor Unterricht, Etappe 9: Bericht', 'Gewählt: Anordnung Reihe, Leiste Schwebend, Werkzeuge Alle in der Leiste, Stabilisierung Schnur, Tippen Im Blatt', 'Stift jetzt:', 'Marker jetzt:', 'Band jetzt:', 'Text jetzt:', 'Laser jetzt:', 'Radierer jetzt:', 'Felder mit getipptem Text:', 'Textfelder:', 'Bilder:', 'Lasso:', 'Bildtools:', 'Formen gerade gezogen:', 'Abdeckband:', '1. Bild wählen, ein Bild antippen', ': ja', 'Notiz: Fühlt sich gut an.', 'Stift gesehen: ja', 'Druck: 0,', 'Bildzeit beim Schreiben:', 'PDF-Seiten geöffnet: 3', 'Fließtext jetzt:', 'Fingerkontakt:'])
        pruefe(p.__wo, bericht.includes(teil), `Bericht ohne „${teil}“`);
    }
    await foto(p, '18-bericht');
    // taking a PDF away asks first and says what goes with it
    await p.click('.ul-pdf-liste button[aria-label$="entfernen"]');
    await warte(p, 200);
    pruefe(p.__wo, (await p.locator('.ul-frage-zeile', { hasText: 'Was du darauf geschrieben hast' }).count()) === 1, 'PDF entfernen fragt nicht nach');
    await foto(p, '18b-pdf-fragen');
    await p.click('.ul-frage button:has-text("Behalten")');
    // Neu beginnen: two steps; the checklist stays
    await p.click('.ul-labor-teil button:has-text("Neu beginnen")');
    await foto(p, '19-neu-fragen');
    await p.click('button:has-text("Alles löschen")');
    await warte(p, 600);
    pruefe(p.__wo, (await p.evaluate(() => window.__striche())) === 0, 'Neu beginnen hat nicht alles gelöscht');
    pruefe(p.__wo, (await p.locator('.ul-seite.is-pdf').count()) === 0, 'PDF nach Neu beginnen noch da');
    await laden(p);
    pruefe(p.__wo, (await p.locator('.ul-hinweis', { hasText: 'Weiter' }).count()) === 0, 'nach Neu beginnen trotzdem „Weiter, wo du warst.“');
    await p.click('.ul-labor-chip');
    pruefe(p.__wo, (await p.locator('.ul-punkt[data-plan="33"] .ul-segment-knopf.is-an').textContent()) === 'Ja', 'Prüfliste nach Neu beginnen verloren');
    pruefe(p.__wo, (await p.evaluate(() => window.__fehler)).length === 0, 'CSP: ' + (await p.evaluate(() => window.__fehler)).join(', '));

    // the manifest: own name, scope and start in the lab folder, icons there
    const m = await p.evaluate(async () => {
      const href = document.querySelector('link[rel=manifest]').href;
      const j = await (await fetch(href)).json();
      const abs = (u) => new URL(u, href).href;
      const icons = await Promise.all(j.icons.map(async (i) => (await fetch(abs(i.src))).status));
      const touch = await fetch(document.querySelector('link[rel=apple-touch-icon]').href).then((r) => r.status);
      return { name: j.name, start: abs(j.start_url), scope: abs(j.scope), display: j.display, icons, touch, hier: location.href };
    });
    pruefe(p.__wo, m.name === 'Unterricht · Labor' && m.display === 'standalone', `Manifest: ${JSON.stringify(m)}`);
    pruefe(p.__wo, m.start === URL && m.scope === URL, `Manifest zeigt nicht auf den Laborordner: ${m.start} ${m.scope}`);
    pruefe(p.__wo, m.icons.every((s) => s === 200) && m.touch === 200, `Icons fehlen: ${JSON.stringify(m)}`);
    await ctx.close();
  }

  // — every variant, on the iPad both ways and on the Mac, light and dark —
  for (const geraet of ['ipad-quer', 'ipad-hoch', 'mac']) {
    for (const modus of ['light', 'dark']) {
      if (modus === 'dark' && geraet === 'mac') continue;
      const { ctx, p } = await neueSeite(browser, name, geraet, { colorScheme: modus });
      await laden(p);
      // a little ink so the pictures show it
      const f = await flaeche(p);
      if (geraet === 'ipad-quer' && modus === 'light') {
        // with the finger (no pencil seen yet): a second finger soon after takes the line back, a late one keeps it
        const s0 = await p.evaluate(() => window.__striche());
        const zweiFinger = (spaet) =>
          p.evaluate(
            async ({ x, y, b, spaet }) => {
              const warte = (ms) => new Promise((r) => setTimeout(r, ms));
              const t = { typ: 'touch', groesse: 20 };
              const a = { x: x + b * 0.35, y: y + (spaet ? 420 : 300) };
              window.__zeiger('pointerdown', { ...t, id: 71, ...a });
              const schritte = spaet ? 12 : 2;
              for (let i = 1; i <= schritte; i++) {
                if (spaet) await warte(25);
                else window.__takt(15);
                window.__zeiger('pointermove', { ...t, id: 71, x: a.x + i * 12, y: a.y + Math.sin(i / 2) * 8 });
              }
              if (spaet) await warte(100);
              const e = { x: a.x + schritte * 12, y: a.y };
              window.__zeiger('pointerdown', { ...t, id: 72, x: x + b * 0.7, y: a.y + 80 });
              for (let i = 1; i <= 6; i++) {
                await warte(16);
                window.__zeiger('pointermove', { ...t, id: 71, x: e.x - i * 4, y: e.y - i * 3 });
                window.__zeiger('pointermove', { ...t, id: 72, x: x + b * 0.7 + i * 4, y: a.y + 80 + i * 3 });
              }
              window.__zeiger('pointerup', { ...t, id: 71, x: e.x - 24, y: e.y - 18 });
              window.__zeiger('pointerup', { ...t, id: 72, x: x + b * 0.7 + 24, y: a.y + 98 });
            },
            { ...f, spaet },
          );
        await zweiFinger(false);
        await warte(p, 500);
        pruefe(p.__wo, (await p.evaluate(() => window.__striche())) === s0, 'früher zweiter Finger hat eine Linie hinterlassen');
        await zweiFinger(true);
        await warte(p, 500);
        pruefe(p.__wo, (await p.evaluate(() => window.__striche())) === s0 + 1, 'später zweiter Finger: die Linie bis dahin fehlt');
        // nothing hangs: the next finger line comes out whole, and nothing wet stays behind
        await p.evaluate(({ x, y, b }) => window.__strich(Array.from({ length: 12 }, (_, i) => [x + b * 0.35 + i * 12, y + 600]), { typ: 'touch', id: 75, groesse: 20 }), f);
        await warte(p, 500);
        pruefe(p.__wo, (await p.evaluate(() => window.__striche())) === s0 + 2, 'nach zwei Fingern schreibt der Finger nicht mehr richtig');
        const nass = await p.evaluate(() => {
          const c = document.querySelector('.ul-tinte.is-nass');
          const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
          let n = 0;
          for (let i = 3; i < d.length; i += 4) if (d[i]) n++;
          return n;
        });
        pruefe(p.__wo, nass === 0, `eine nasse Linie bleibt hängen (${nass} Pixel)`);
        await foto(p, 'finger');
        await p.keyboard.press('ControlOrMeta+z');
        await p.keyboard.press('ControlOrMeta+z');
        await einpassen(p);
        pruefe(p.__wo, (await p.evaluate(() => window.__striche())) === s0, 'Fingerlinien nicht zurückgenommen');
      }
      await p.evaluate(({ x, y, b }) => window.__strich(Array.from({ length: 20 }, (_, i) => [x + b * 0.3 + i * 12, y + 360 + Math.sin(i / 2) * 14, 0.6]), { typ: 'pen', id: 2 }), f);
      await warte(p, 600);
      for (const [anordnung, leiste] of [['reihe', 'schwebend'], ['reihe', 'seitenleiste'], ['buehne', 'schwebend'], ['buehne', 'seitenleiste']]) {
        await variante(p, 'anordnung', anordnung);
        await variante(p, 'leiste', leiste);
        await warte(p, 300);
        await foto(p, `v-${anordnung}-${leiste}`);
        if (modus === 'light' || geraet === 'ipad-quer') {
          await p.click('[data-werkzeug="seiten"]');
          await warte(p, 500);
          await foto(p, `v-${anordnung}-${leiste}-seiten`);
          await p.click(anordnung === 'buehne' ? '.ul-uebersicht .ul-rund' : '[data-werkzeug="seiten"]');
          await warte(p, 300);
        }
      }
      if (geraet === 'ipad-hoch' && modus === 'light') {
        // upright the lab covers half the screen: the floating bar steps aside while it is open
        await variante(p, 'leiste', 'schwebend');
        await p.click('.ul-labor-chip');
        await p.waitForSelector('.ul-labor.is-offen');
        await warte(p, 400);
        pruefe(p.__wo, await p.evaluate(() => getComputedStyle(document.querySelector('.ul-schwebe')).visibility === 'hidden'), 'Leiste hochkant unter dem offenen Labor sichtbar');
        await foto(p, 'labor-offen');
        await p.click('.ul-labor-kopf .ul-rund');
        await warte(p, 350);
        if (name === 'chromium') pruefe(p.__wo, await p.evaluate(() => document.activeElement?.classList.contains('ul-labor-chip')), 'Fokus nach dem Schließen nicht zurück am Labor-Knopf');
        await variante(p, 'leiste', 'seitenleiste');
      }
      // the stage: turn the page by swiping and with the buttons
      const vor = await p.locator('.ul-blaettern-text span').textContent();
      await p.evaluate(async ({ x, y, b }) => {
        const f = { typ: 'touch', id: 51, groesse: 20 };
        window.__zeiger('pointerdown', { ...f, x: x + b * 0.75, y: y + 500 });
        for (let i = 1; i <= 8; i++) {
          window.__takt(16);
          window.__zeiger('pointermove', { ...f, x: x + b * 0.75 - i * 30, y: y + 500 + i });
        }
        window.__zeiger('pointerup', { ...f, x: x + b * 0.75 - 240, y: y + 508 });
      }, f);
      await warte(p, 500);
      const nach = await p.locator('.ul-blaettern-text span').textContent();
      if (geraet !== 'mac') pruefe(p.__wo, nach !== vor && nach.startsWith('Seite 2 '), `Wischen blättert nicht: ${vor} → ${nach}`);
      await p.click('[aria-label="Nächste Seite"]');
      await warte(p, 400);
      await foto(p, 'buehne-seite-3');
      if (geraet === 'ipad-quer') {
        // a shown solution on the stage is covered again from the band below
        await p.click('[aria-label="Vorige Seite"]');
        await warte(p, 400);
        await p.click('.ul-seite[data-seite="loesung-0"] .ul-verdeckt-knopf');
        await warte(p, 400);
        pruefe(p.__wo, (await p.locator('.ul-blaettern .ul-verdecken').count()) === 1, 'Bühne: kein Verdecken für die gezeigte Lösung');
        await foto(p, 'buehne-loesung-offen');
        await p.click('.ul-blaettern .ul-verdecken');
        await warte(p, 300);
        pruefe(p.__wo, (await p.locator('.ul-seite[data-seite="loesung-0"] .ul-verdeckt').count()) === 1, 'Bühne: Verdecken verdeckt nicht');
      }
      if (geraet === 'mac') {
        // the Mac: the mouse writes, the wheel scrolls, ctrl + wheel (pinch on the trackpad) zooms
        await variante(p, 'anordnung', 'reihe');
        const vorMaus = await p.evaluate(() => window.__striche());
        await p.mouse.move(f.x + 500, f.y + 500);
        await p.mouse.down();
        for (let i = 1; i <= 15; i++) await p.mouse.move(f.x + 500 + i * 12, f.y + 500 + Math.sin(i / 2) * 15);
        await p.mouse.up();
        await warte(p, 200);
        pruefe(p.__wo, (await p.evaluate(() => window.__striche())) === vorMaus + 1, 'Maus schreibt nicht');
        const k1 = await p.evaluate(() => window.__kamera());
        await p.mouse.wheel(0, 400);
        await warte(p, 400);
        await steht(p);
        const k2 = await p.evaluate(() => window.__kamera());
        // headless Chromium hands the page half the delta at a device pixel ratio of 2; the page scrolls by what it gets
        pruefe(p.__wo, k2.y < k1.y - 150, `Mausrad scrollt nicht: ${k1.y} → ${k2.y}`);
        await p.keyboard.down('Control');
        await p.mouse.wheel(0, -200);
        await p.keyboard.up('Control');
        await warte(p, 500);
        await steht(p);
        const k3 = await p.evaluate(() => window.__kamera());
        pruefe(p.__wo, k3.zoom > k2.zoom * 1.5 && !k3.skaliert, `Strg+Rad zoomt nicht: ${k2.zoom} → ${k3.zoom}`);
        const n = () => p.evaluate(() => window.__striche());
        await p.keyboard.press('ControlOrMeta+z');
        pruefe(p.__wo, (await n()) === vorMaus, '⌘Z nimmt nicht zurück');
        await p.keyboard.press('ControlOrMeta+Shift+z');
        pruefe(p.__wo, (await n()) === vorMaus + 1, '⇧⌘Z stellt nicht wieder her');
        await p.keyboard.press('ControlOrMeta+z');
        await p.keyboard.press('Control+y');
        pruefe(p.__wo, (await n()) === vorMaus + 1, 'Strg+Y stellt nicht wieder her');
        await p.keyboard.press('ControlOrMeta+z');
        pruefe(p.__wo, (await n()) === vorMaus, '⌘Z nimmt nicht zurück');
        await foto(p, 'maus-gezoomt');
        // drag and drop a PDF onto the window
        await p.click('[data-werkzeug="einpassen"]');
        const ok = await p.evaluate(async (b64) => {
          const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
          const dt = new DataTransfer();
          dt.items.add(new File([bytes], 'Gezogen.pdf', { type: 'application/pdf' }));
          window.dispatchEvent(new DragEvent('dragenter', { dataTransfer: dt, bubbles: true, cancelable: true }));
          await new Promise((r) => setTimeout(r, 100));
          const zeigt = !!document.querySelector('.ul-ablage');
          window.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
          return zeigt;
        }, pdfBytes.toString('base64'));
        if (name === 'chromium') {
          pruefe(p.__wo, ok, 'keine Ablagefläche beim Ziehen');
          await p.waitForSelector('.ul-seite.is-pdf .ul-pdf-grund', { timeout: 20000 }).catch(() => finde(p.__wo, 'gezogenes PDF nicht geöffnet'));
          await warte(p, 600);
          await foto(p, 'pdf-gezogen');
        }
      }
      pruefe(p.__wo, (await p.evaluate(() => window.__fehler)).length === 0, 'CSP: ' + (await p.evaluate(() => window.__fehler)).join(', '));
      await ctx.close();
    }
  }
  // — typing (stage 2): fields in the text tool, Tab and Enter, ⌘Z and Esc in a field, ink over typed text, the input
  // bar, a reload —
  for (const geraet of ['ipad-quer', 'mac']) {
    const { ctx, p } = await neueSeite(browser, name, geraet);
    await laden(p);
    const f = await flaeche(p);
    const touch = geraet !== 'mac';
    const ZELLE = '.ul-seite[data-seite="blatt-0"] .ul-eingabe.is-zelle';
    const aktiv = () => p.evaluate(() => (document.activeElement?.classList.contains('ul-eingabe') ? document.activeElement.getAttribute('aria-label') : null));
    /** A tap on a field: with the finger on the iPad (the page focuses it), with the mouse on the Mac. */
    const tippe = async (sel, i = 0) => {
      // the surface does not let the browser scroll it: into view as a teacher would, with the arrow key
      for (let n = 0; n < 12; n++) {
        const lage = await p.evaluate(({ sel, i }) => {
          const r = document.querySelectorAll(sel)[i].getBoundingClientRect();
          return r.bottom > innerHeight - 90 ? 1 : r.top < 90 ? -1 : 0;
        }, { sel, i });
        if (!lage) break;
        await p.keyboard.press(lage > 0 ? 'ArrowDown' : 'ArrowUp');
        await warte(p, 250);
      }
      if (!touch) return p.locator(sel).nth(i).click();
      await p.evaluate(({ sel, i }) => {
        const r = document.querySelectorAll(sel)[i].getBoundingClientRect();
        const x = r.left + r.width / 2;
        const y = r.top + r.height / 2;
        window.__zeiger('pointerdown', { typ: 'touch', id: 81, x, y, groesse: 40 });
        window.__zeiger('pointerup', { typ: 'touch', id: 81, x, y });
      }, { sel, i });
    };
    await p.evaluate(({ x, y, typ }) => window.__strich(Array.from({ length: 10 }, (_, i) => [x + 200 + i * 10, y + 300]), { typ, id: 2 }), { ...f, typ: touch ? 'pen' : 'mouse' });
    await warte(p, 200);
    const striche = await p.evaluate(() => window.__striche());
    const hoeheVor = await p.evaluate(() => document.querySelector('.ul-seite[data-seite="blatt-0"] .ws-table').getBoundingClientRect().height);

    await werkzeugAusMenue(p, 'text');
    await warte(p, 300);
    const felder = await p.evaluate(() => [...document.querySelectorAll('.ul-seite[data-seite="blatt-0"] .ul-eingabe')].map((e) => e.className.split(' ')[1]));
    pruefe(p.__wo, felder.filter((k) => k === 'is-zelle').length === 18 && felder.filter((k) => k === 'is-linien').length === 2 && felder.filter((k) => k === 'is-name').length >= 1, `Felder auf Blatt 1 nicht wie erwartet: ${felder.join(' ')}`);
    // each field has the key its place has in the digital version of the task (data-slot, src/sheet/kennungen.test.tsx)
    const kennungen = await p.evaluate(() => [...document.querySelectorAll('.ul-seite[data-seite="blatt-0"] .ul-eingabe')].map((e) => [e.dataset.stelle, e.parentElement.dataset.slot]));
    pruefe(p.__wo, kennungen.every(([k, slot]) => (slot ? k.endsWith(`:${slot}`) : k.startsWith('kopf:'))) && new Set(kennungen.map(([k]) => k)).size === kennungen.length, `Kennungen der Felder: ${JSON.stringify(kennungen)}`);
    await tippe(ZELLE, 0);
    await warte(p, 200);
    pruefe(p.__wo, (await aktiv()) === 'Aufgabe 2, 0 min (Start), Glas A (offen)', `Antippen der Zelle gibt ihr nicht den Fokus: ${await aktiv()}`);
    await p.keyboard.type('21');
    await p.keyboard.press('Tab');
    await p.keyboard.type('20,5');
    await p.keyboard.press('Enter');
    pruefe(p.__wo, (await aktiv()) === 'Aufgabe 2, 0 min (Start), Unterschied', `Tab und Enter springen nicht weiter: ${await aktiv()}`);
    await p.keyboard.press('Shift+Tab');
    pruefe(p.__wo, (await aktiv()) === 'Aufgabe 2, 0 min (Start), Glas B (Folie)', `Umschalt+Tab springt nicht zurück: ${await aktiv()}`);
    // ⌘Z in a field belongs to the field: the ink stays
    await p.keyboard.press('ControlOrMeta+z');
    pruefe(p.__wo, (await p.evaluate(() => window.__striche())) === striche, '⌘Z im Feld hat Tinte zurückgenommen');
    await p.keyboard.press('Escape');
    pruefe(p.__wo, (await aktiv()) === null, 'Esc lässt das Feld nicht los');
    const werte = await p.evaluate((sel) => [...document.querySelectorAll(sel)].slice(0, 3).map((e) => e.value), ZELLE);
    pruefe(p.__wo, werte[0] === '21', `getippter Text fehlt: ${JSON.stringify(werte)}`);
    pruefe(p.__wo, Math.abs((await p.evaluate(() => document.querySelector('.ul-seite[data-seite="blatt-0"] .ws-table').getBoundingClientRect().height)) - hoeheVor) < 0.5, 'Tippen hat das Blatt verschoben');
    if (touch) {
      // a finger that moves from a field scrolls and does not focus it (once the hint about the text tool is gone)
      await p.keyboard.press('Escape');
      await p.waitForSelector('.ul-hinweis', { state: 'detached', timeout: 12000 }).catch(() => {});
      const k0 = await p.evaluate(() => window.__kamera());
      await p.evaluate((sel) => window.__strich((() => {
        const r = document.querySelectorAll(sel)[1].getBoundingClientRect();
        return Array.from({ length: 10 }, (_, i) => [r.left + 20, r.top + 10 - i * 20]);
      })(), { typ: 'touch', id: 82, groesse: 40 }), ZELLE);
      await warte(p, 600);
      await steht(p);
      const k1 = await p.evaluate(() => window.__kamera());
      pruefe(p.__wo, k1.y < k0.y - 60 && (await aktiv()) === null, `Finger auf einem Feld scrollt nicht: ${k0.y} → ${k1.y}, Fokus ${await aktiv()}`);
      // and back
      await p.evaluate(({ x, y }) => window.__strich(Array.from({ length: 10 }, (_, i) => [x + 120, y + 300 + i * 20]), { typ: 'touch', id: 83, groesse: 40 }), f);
      await warte(p, 600);
    }

    // with the pen the text only shows, and the pen writes over it
    await foto(p, 'tippen-im-blatt');
    await p.click('[data-werkzeug="stift"]');
    await warte(p, 200);
    pruefe(p.__wo, (await p.locator('.ul-eingabe').count()) === 0 && (await p.locator('.ul-getippt', { hasText: '21' }).count()) === 1, 'im Stiftmodus Felder offen oder Text fehlt');
    for (let i = 0; i < 4; i++) await p.keyboard.press('ArrowDown');
    await warte(p, 500);
    const zelle = await p.evaluate(() => {
      const r = document.querySelector('.ul-seite[data-seite="blatt-0"] .ul-getippt.is-zelle').getBoundingClientRect();
      return { x: r.left, y: r.top + r.height / 2 };
    });
    await p.evaluate(({ x, y }) => window.__strich(Array.from({ length: 10 }, (_, i) => [x + i * 8, y]), { typ: 'pen', id: 2 }), zelle);
    await warte(p, 200);
    pruefe(p.__wo, (await p.evaluate(() => window.__striche())) === striche + 1, 'Stift über getipptem Text schreibt nicht');
    // the surface never scrolls itself (the browser does that for a focused field): page and ink stay together
    pruefe(p.__wo, await p.evaluate(() => [...document.querySelectorAll('.ul-flaeche, .ul-buehne, .ul-app')].every((e) => !e.scrollTop && !e.scrollLeft)), 'Fläche selbst gescrollt: Blatt und Tinte liegen auseinander');
    await foto(p, 'tippen-stift-darueber');

    // the input bar: the field's name, the text large, previous and next
    await variante(p, 'tippen', 'leiste');
    await werkzeugAusMenue(p, 'text');
    await tippe(ZELLE, 0);
    await warte(p, 400);
    const leiste = await p.evaluate(() => document.querySelector('.ul-eingabeleiste')?.innerText ?? null);
    pruefe(p.__wo, !!leiste && leiste.includes('Glas A (offen)') && leiste.includes('21'), `Eingabeleiste fehlt oder zeigt das Feld nicht: ${leiste}`);
    await foto(p, 'tippen-leiste');
    await p.click('[aria-label="Nächstes Feld"]');
    pruefe(p.__wo, (await aktiv()) === 'Aufgabe 2, 0 min (Start), Glas B (Folie)', `„Nächstes Feld“ springt nicht: ${await aktiv()}`);
    await p.keyboard.type('!');
    await p.click('.ul-eingabeleiste-fertig');
    await warte(p, 300);
    pruefe(p.__wo, (await aktiv()) === null && (await p.locator('.ul-eingabeleiste').count()) === 0, '„Fertig“ schließt nicht');
    if (touch) {
      // the pencil writes in a field (Scribble): the hand resting meanwhile neither scrolls nor lets the field go
      await tippe(ZELLE, 0);
      await warte(p, 300);
      await steht(p);
      const kH = await p.evaluate(() => window.__kamera());
      await p.evaluate(async (sel) => {
        const r = document.querySelectorAll(sel)[0].getBoundingClientRect();
        const y = r.top + r.height / 2;
        window.__zeiger('pointerdown', { typ: 'pen', id: 91, x: r.left + 10, y });
        const h = { typ: 'touch', id: 92, groesse: 60 };
        window.__zeiger('pointerdown', { ...h, x: r.left + 200, y: y + 120 });
        for (let i = 1; i <= 8; i++) {
          await new Promise((res) => requestAnimationFrame(res));
          window.__zeiger('pointermove', { ...h, x: r.left + 200, y: y + 120 - i * 15 });
        }
        window.__zeiger('pointerup', { ...h, x: r.left + 200, y });
        window.__zeiger('pointerdown', { ...h, id: 93, x: r.left + 320, y: y + 160 });
        window.__zeiger('pointerup', { ...h, id: 93, x: r.left + 320, y: y + 160 });
        window.__zeiger('pointerup', { typ: 'pen', id: 91, x: r.left + 40, y });
      }, ZELLE);
      await warte(p, 400);
      await steht(p);
      const kH2 = await p.evaluate(() => window.__kamera());
      pruefe(p.__wo, Math.abs(kH2.y - kH.y) < 1 && (await aktiv()) === 'Aufgabe 2, 0 min (Start), Glas A (offen)', `Hand beim Schreiben im Feld hat gescrollt oder den Fokus genommen: ${kH.y} → ${kH2.y}, ${await aktiv()}`);
      // the page with the focused field scrolls far away: the bar goes with it
      await p.mouse.move(f.x + f.b / 2, f.y + 300);
      await p.mouse.wheel(0, 9000);
      await warte(p, 900);
      pruefe(p.__wo, (await p.locator('.ul-seite[data-seite="blatt-0"]').count()) === 0, 'Blatt 1 nach dem Scrollen noch da (Prüfung greift nicht)');
      pruefe(p.__wo, (await p.locator('.ul-eingabeleiste').count()) === 0, 'Eingabeleiste bleibt, obwohl ihr Feld mit seiner Seite weg ist');
      await p.mouse.wheel(0, -9000);
      await warte(p, 900);
    }

    // answer lines, further down: a field that gets the focus comes into view; Enter makes a new line there
    await p.evaluate(() => document.querySelectorAll('.ul-seite[data-seite="blatt-0"] .ul-eingabe.is-linien')[1].focus({ preventScroll: true }));
    await warte(p, 700);
    const sicht = await p.evaluate(() => {
      const r = document.querySelectorAll('.ul-seite[data-seite="blatt-0"] .ul-eingabe.is-linien')[1].getBoundingClientRect();
      const v = document.querySelector('.ul-flaeche').getBoundingClientRect();
      return r.top >= v.top + 60 && r.bottom <= v.bottom - 20;
    });
    pruefe(p.__wo, sicht, 'Feld mit Fokus kommt nicht in den Blick');
    await p.keyboard.type('Die Folie hält');
    await p.keyboard.press('Enter');
    await p.keyboard.type('die Wärme zurück.');
    pruefe(p.__wo, (await p.evaluate(() => document.querySelectorAll('.ul-seite[data-seite="blatt-0"] .ul-eingabe.is-linien')[1].value)) === 'Die Folie hält\ndie Wärme zurück.', 'Antwortlinien nehmen keine zwei Zeilen');
    await foto(p, 'tippen-linien');
    await p.click('.ul-eingabeleiste-fertig');

    // a reload: the text is back
    await warte(p, 400);
    await laden(p);
    const nachher = await p.evaluate((sel) => [...document.querySelectorAll(sel)].slice(0, 2).map((e) => e.value), ZELLE);
    // (⌘Z in the field took back "20,5": the field's own undo)
    pruefe(p.__wo, nachher[0] === '21' && nachher[1].endsWith('!'), `nach dem Neuladen fehlt Getipptes: ${JSON.stringify(nachher)}`);
    pruefe(p.__wo, (await p.evaluate(() => window.__fehler)).length === 0, 'CSP: ' + (await p.evaluate(() => window.__fehler)).join(', '));
    await ctx.close();
  }
  if (process.env.TEIL !== '1') {
    await etappe3(browser, name);
    await etappe9(browser, name, pdfBytes);
  }
  void wo0;
}

// — the bar of stage 3: at most eight controls, text, laser and tape in a menu (both forms), the pen's palette,
// smoothing and shapes held straight, tape laid and tapped open and shut, everything kept over a reload —
async function etappe3(browser, name) {
  for (const geraet of ['ipad-quer', 'mac']) {
    const { ctx, p } = await neueSeite(browser, name, geraet);
    await ctx.addInitScript(() => {
      window.__stand = () =>
        new Promise((ok, nein) => {
          const r = indexedDB.open('unterricht-labor');
          r.onerror = nein;
          r.onsuccess = () => {
            const t = r.result.transaction('stand').objectStore('stand').get('stand');
            t.onsuccess = () => ok(t.result);
            t.onerror = nein;
          };
        });
    });
    await laden(p);
    // a new device has "Alle in der Leiste" (3.2); the steps of stage 3 first check the shared place
    pruefe(p.__wo, (await p.locator('.ul-leiste .ul-werkzeug').count()) === 12, 'neues Gerät hat nicht alle Werkzeuge in der Leiste');
    await variante(p, 'werkzeuge', 'zuletzt');
    const touch = geraet !== 'mac';
    const f = await flaeche(p);
    const stand = async () => {
      await warte(p, 700);
      return p.evaluate(() => window.__stand());
    };
    const striche = (s) => s?.tinte?.seiten?.['blatt-0'] ?? [];
    const letzter = async () => striche(await stand()).at(-1);
    const knoepfe = () => p.locator('.ul-leiste .ul-werkzeug').count();
    const werkzeug = () => p.evaluate(() => document.querySelector('.ul-app').dataset.stift);
    const punkte = (s) => Array.from({ length: s.punkte.length / 3 }, (_, i) => [s.punkte[i * 3], s.punkte[i * 3 + 1]]);
    /** A pencil line through the points; held still at the end for `halten` ms before it lifts. */
    const zug = (pts, halten = 0) =>
      p.evaluate(
        async ({ pts, halten }) => {
          const bild = () => new Promise((r) => requestAnimationFrame(() => r()));
          window.__zeiger('pointerdown', { typ: 'pen', id: 5, x: pts[0][0], y: pts[0][1], druck: 0.5 });
          for (const q of pts.slice(1)) {
            await bild();
            window.__zeiger('pointermove', { typ: 'pen', id: 5, x: q[0], y: q[1], druck: 0.5 });
          }
          if (halten) await new Promise((r) => setTimeout(r, halten));
          await bild();
          const z = pts.at(-1);
          window.__zeiger('pointerup', { typ: 'pen', id: 5, x: z[0], y: z[1] });
          await bild();
        },
        { pts, halten },
      );
    const kreis = (cx, cy, r, umlauf = 1.03) => Array.from({ length: 44 }, (_, i) => {
      const t = -Math.PI / 2 + (i / 43) * Math.PI * 2 * umlauf;
      return [cx + Math.cos(t) * r + Math.sin(i) * 1.5, cy + Math.sin(t) * r];
    });

    pruefe(p.__wo, (await knoepfe()) === 9, `Leiste hat ${await knoepfe()} Knöpfe statt 9`);
    // the place shows the tool used last (text at first); one tap takes it, the next opens the menu
    pruefe(p.__wo, (await p.getAttribute('[data-werkzeug="platz"]', 'aria-label')) === 'Text tippen', 'Platz zeigt nicht „Text tippen“');
    await p.click('[data-werkzeug="platz"]');
    pruefe(p.__wo, (await werkzeug()) === 'text' && (await p.locator('.ul-wahl').count()) === 0, 'erster Tipp auf den Platz wählt nicht Text');
    await p.click('[data-werkzeug="platz"]');
    await p.waitForSelector('.ul-wahl.is-menue');
    await warte(p, 250);
    await foto(p, 'l3-menue');
    await p.click('.ul-menue-eintrag[data-werkzeug="band"]');
    pruefe(p.__wo, (await werkzeug()) === 'band' && (await p.locator('.ul-wahl.is-menue .ul-farben').count()) === 1, 'Band gewählt, aber Farbe des Bands fehlt im Menü');
    await warte(p, 250);
    await foto(p, 'l3-menue-band');
    await p.keyboard.press('Escape');
    pruefe(p.__wo, (await p.locator('.ul-wahl').count()) === 0, 'Esc schließt das Menü nicht');

    // a tape over the first lines of text: opaque where it lies, a tap opens it, the next shuts it
    const by = f.y + 250;
    const bx0 = f.x + f.b * 0.3;
    const bx1 = f.x + f.b * 0.62;
    const vorBand = striche(await stand()).length;
    await zug(Array.from({ length: 10 }, (_, i) => [bx0 + ((bx1 - bx0) * i) / 9, by]));
    const band = await letzter();
    pruefe(p.__wo, striche(await stand()).length === vorBand + 1 && band?.art === 'band' && band.punkte.length === 6, `kein Band gelegt: ${JSON.stringify(band)?.slice(0, 120)}`);
    const deckung = () =>
      p.evaluate(({ x, y }) => {
        const c = document.querySelectorAll('.ul-tinte')[1];
        const r = c.getBoundingClientRect();
        const d = devicePixelRatio;
        return c.getContext('2d').getImageData(Math.round((x - r.left) * d), Math.round((y - r.top) * d), 1, 1).data[3];
      }, { x: (bx0 + bx1) / 2 + 2, y: by });
    pruefe(p.__wo, (await deckung()) > 240, `Band deckt nicht: Alpha ${await deckung()}`);
    await foto(p, 'l3-band');
    const antippen = async () => {
      if (touch) {
        await p.evaluate(({ x, y }) => {
          window.__zeiger('pointerdown', { typ: 'touch', id: 40, x, y, groesse: 40 });
          window.__zeiger('pointerup', { typ: 'touch', id: 40, x, y });
        }, { x: (bx0 + bx1) / 2, y: by + 3 });
      } else {
        // the mouse has no finger: on the Mac the tape tool opens and shuts tapes
        await werkzeugAusMenue(p, 'band');
        await p.mouse.click((bx0 + bx1) / 2, by + 3);
      }
      await warte(p, 300);
    };
    await antippen();
    pruefe(p.__wo, (await letzter())?.offen === true && (await deckung()) < 120, `Antippen deckt das Band nicht auf (Alpha ${await deckung()})`);
    await foto(p, 'l3-band-offen');
    await antippen();
    pruefe(p.__wo, !(await letzter())?.offen && (await deckung()) > 240, 'zweites Antippen deckt das Band nicht wieder zu');
    pruefe(p.__wo, striche(await stand()).length === vorBand + 1, 'Antippen hat einen Strich hinterlassen');
    // the pen writes on a tape (a dot too) instead of flipping it
    await p.click('[data-werkzeug="stift"]');
    await zug([[(bx0 + bx1) / 2 + 40, by], [(bx0 + bx1) / 2 + 40, by]]);
    const punktAufBand = await stand();
    pruefe(p.__wo, striche(punktAufBand).length === vorBand + 2 && !striche(punktAufBand).find((x) => x.art === 'band').offen, 'Punkt mit dem Stift auf dem Band hat das Band umgeschaltet statt zu schreiben');
    await p.keyboard.press('ControlOrMeta+z');
    // an open tape stays when the eraser goes over it
    await antippen();
    await p.click('[data-werkzeug="radierer"]');
    await zug(Array.from({ length: 6 }, (_, i) => [(bx0 + bx1) / 2 - 30 + i * 12, by + 2]));
    pruefe(p.__wo, striche(await stand()).some((x) => x.art === 'band' && x.offen), 'Radierer hat das aufgedeckte Band genommen');
    await antippen();

    // the pen: held still at the end, a circle becomes round, a line straight, a box rectangular
    await p.click('[data-werkzeug="stift"]');
    const cx = f.x + f.b * 0.45;
    const cy = f.y + 470;
    await zug(kreis(cx, cy, 55), 800);
    let s = await letzter();
    /** Distances of the points from the middle of their box: all the same on a circle. */
    const radienVon = (st) => {
      const q = punkte(st);
      const mx = (Math.min(...q.map((w) => w[0])) + Math.max(...q.map((w) => w[0]))) / 2;
      const my = (Math.min(...q.map((w) => w[1])) + Math.max(...q.map((w) => w[1]))) / 2;
      return q.map((w) => Math.hypot(w[0] - mx, w[1] - my));
    };
    const radien = radienVon(s);
    pruefe(p.__wo, s?.art === 'stift' && s.glatt === 0 && Math.max(...radien) - Math.min(...radien) < 1.5, `Kreis nicht rund gezogen: Radien ${Math.min(...radien).toFixed(1)} bis ${Math.max(...radien).toFixed(1)}`);
    await zug(Array.from({ length: 16 }, (_, i) => [f.x + f.b * 0.2 + i * 14, f.y + 600 + Math.sin(i * 1.3) * 2.5 + i * 1.2]), 800);
    s = await letzter();
    const lp = punkte(s);
    const [la, lz] = [lp[0], lp.at(-1)];
    const abw = Math.max(...lp.map(([x, y]) => Math.abs((lz[0] - la[0]) * (la[1] - y) - (la[0] - x) * (lz[1] - la[1])) / Math.hypot(lz[0] - la[0], lz[1] - la[1])));
    pruefe(p.__wo, abw < 0.3, `Linie nicht gerade gezogen: Abweichung ${abw.toFixed(2)}`);
    const rx = f.x + f.b * 0.62;
    const ry = f.y + 430;
    const ecken = [[rx, ry], [rx + 150, ry + 3], [rx + 148, ry + 90], [rx - 2, ry + 88], [rx + 1, ry + 6]];
    const kasten = [];
    for (let i = 0; i + 1 < ecken.length; i++) for (let k = 0; k < 8; k++) kasten.push([ecken[i][0] + ((ecken[i + 1][0] - ecken[i][0]) * k) / 8, ecken[i][1] + ((ecken[i + 1][1] - ecken[i][1]) * k) / 8]);
    kasten.push(ecken.at(-1));
    await zug(kasten, 800);
    s = await letzter();
    const kp = punkte(s);
    const xs = kp.map((q) => q[0]);
    const ys = kp.map((q) => q[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const neben = kp.filter(([x, y]) => Math.min(Math.abs(x - x0), Math.abs(x - x1), Math.abs(y - y0), Math.abs(y - y1)) > 0.3).length;
    pruefe(p.__wo, neben === 0, `Rechteck nicht rechteckig: ${neben} Punkte neben den Seiten`);
    // as hands draw them (21.12.: "alles klappt außer die Autoformen nach handgezogenen Kreisen"): round past the start
    // and a little egg-shaped, a triangle, a line almost level
    const handkreis = Array.from({ length: 64 }, (_, i) => {
      const t = -2.2 + (i / 63) * Math.PI * 2 * 1.25;
      const r = 50 * (1 + 0.08 * Math.sin(2 * t + 1));
      return [cx - 200 + Math.cos(t) * r + Math.sin(i * 2.1) * 1.2, cy - 30 + Math.sin(t) * r];
    });
    await zug(handkreis, 800);
    s = await letzter();
    const hr = radienVon(s);
    pruefe(p.__wo, s?.glatt === 0 && Math.max(...hr) - Math.min(...hr) < 1.5, `Handkreis über den Anfang hinaus nicht rund gezogen: Radien ${Math.min(...hr).toFixed(1)} bis ${Math.max(...hr).toFixed(1)}`);
    const dx = f.x + f.b * 0.62;
    const dy = f.y + 630;
    const dEcken = [[dx, dy], [dx + 120, dy + 4], [dx + 58, dy - 95], [dx + 3, dy - 3]];
    const dreieck = [];
    for (let i = 0; i + 1 < dEcken.length; i++) for (let k = 0; k < 10; k++) dreieck.push([dEcken[i][0] + ((dEcken[i + 1][0] - dEcken[i][0]) * k) / 10 + Math.sin(k * 1.7) * 0.8, dEcken[i][1] + ((dEcken[i + 1][1] - dEcken[i][1]) * k) / 10]);
    dreieck.push(dEcken.at(-1));
    await zug(dreieck, 800);
    s = await letzter();
    const dp = punkte(s);
    let knicke = 0;
    for (let i = 1; i + 1 < dp.length; i++) {
      const w1 = Math.atan2(dp[i][1] - dp[i - 1][1], dp[i][0] - dp[i - 1][0]);
      const w2 = Math.atan2(dp[i + 1][1] - dp[i][1], dp[i + 1][0] - dp[i][0]);
      if (Math.abs(Math.atan2(Math.sin(w2 - w1), Math.cos(w2 - w1))) > 0.35) knicke++;
    }
    pruefe(p.__wo, s?.glatt === 0 && knicke === 3, `Dreieck nicht sauber gezogen: ${knicke} Ecken`);
    await zug(Array.from({ length: 15 }, (_, i) => [f.x + f.b * 0.2 + i * 14, f.y + 680 + i * 0.6 + Math.sin(i) * 0.8]), 800);
    s = await letzter();
    const wp = punkte(s);
    pruefe(p.__wo, s?.glatt === 0 && Math.abs(wp[0][1] - wp.at(-1)[1]) < 0.01, `fast waagerechte Linie nicht eingerastet: ${(wp.at(-1)[1] - wp[0][1]).toFixed(2)}`);
    // without holding, a circle stays as drawn
    await zug(kreis(cx + 140, cy + 160, 40));
    s = await letzter();
    pruefe(p.__wo, s.glatt !== 0, 'Kreis ohne Halten wurde trotzdem gerade gezogen');
    // an arrow in one go, held at the end: the shaft, the tip, one side, back to the tip, the other side (stage 7)
    {
      const ax = f.x + f.b * 0.45;
      const ay = f.y + 600;
      const L = 300;
      await zug([...Array.from({ length: 12 }, (_, i) => [ax + (L * i) / 11, ay + Math.sin((i / 11) * Math.PI) * 3]), [ax + L + 4, ay], [ax + L - 40, ay - 26], [ax + L, ay], [ax + L - 40, ay + 26]], 800);
      s = await letzter();
      pruefe(p.__wo, s?.glatt === 0, `Pfeil nicht gerade gezogen: ${JSON.stringify(s && { glatt: s.glatt, n: punkte(s).length })}`);
    }
    await foto(p, 'l3-formen');

    // the pen's choice: the whole palette and a colour of its own, smoothing, shapes on and off
    await p.click('[data-werkzeug="stift"]');
    await p.waitForSelector('.ul-wahl.is-stift');
    pruefe(p.__wo, (await p.locator('.ul-wahl .ul-farben .ul-farbe').count()) === 15, `Palette hat ${await p.locator('.ul-wahl .ul-farben .ul-farbe').count()} Farben statt 14 und eigene`);
    await warte(p, 250);
    await foto(p, 'l3-stift-wahl');
    await p.click('.ul-wahl [aria-label="Lila"]');
    await regler(p, 'Glättung', 100);
    await p.click('.ul-wahl .ul-schalter-zeile');
    pruefe(p.__wo, (await p.getAttribute('.ul-wahl .ul-schalter-zeile', 'aria-checked')) === 'false', 'Schalter „Formen gerade ziehen“ schaltet nicht aus');
    await p.keyboard.press('Escape');
    await zug(kreis(cx - 120, cy + 160, 40), 800);
    s = await letzter();
    pruefe(p.__wo, s.farbe === 'lila' && s.glatt === 0.38, `neue Farbe oder Glättung nicht am Strich: ${s.farbe}, ${s.glatt}`);
    // a snapped shape has no smoothing of its own (glatt 0); a smoothed circle may well come out round
    pruefe(p.__wo, s.glatt !== 0 && punkte(s).length > 20, 'Formen aus, aber der Kreis wurde gerade gezogen');
    // a colour of its own through the system's picker
    await p.click('[data-werkzeug="stift"]');
    await p.locator('.ul-wahl input[type="color"]').fill('#12ab34');
    pruefe(p.__wo, (await p.locator('.ul-wahl .ul-farbe.is-eigen.is-an').count()) === 1, 'eigene Farbe nicht gewählt');
    await p.keyboard.press('Escape');
    pruefe(p.__wo, (await p.evaluate(() => getComputedStyle(document.querySelector('[data-werkzeug="stift"] .ul-farbstrich')).backgroundColor)) === 'rgb(18, 171, 52)', 'eigene Farbe nicht unter dem Stift');

    // stage 3.1: smoothing and stabilisation are felt. A zigzag of ±3 px drawn straight across: without them the
    // wobble is in the line, with them it is (nearly) gone
    const zickzack = (y0) => Array.from({ length: 48 }, (_, i) => [f.x + f.b * 0.15 + i * 6, y0 + (i % 2 ? 3 : -3)]);
    // the wobble in the middle of the line (its ends are pinned to where the pencil came down and lifted)
    const wackeln = (st) => {
      const q = punkte(st);
      const xs = q.map((w) => w[0]);
      const [a, b] = [Math.min(...xs), Math.max(...xs)];
      const ys = q.filter((w) => w[0] > a + (b - a) * 0.2 && w[0] < b - (b - a) * 0.2).map((w) => w[1]);
      return Math.max(...ys) - Math.min(...ys);
    };
    const stiftWahl = async () => {
      if ((await p.locator('.ul-wahl.is-stift').count()) === 0) {
        if ((await werkzeug()) !== 'stift') await p.click('[data-werkzeug="stift"]');
        await p.click('[data-werkzeug="stift"]');
        await p.waitForSelector('.ul-wahl.is-stift');
      }
    };
    await stiftWahl();
    await regler(p, 'Glättung', 0);
    await regler(p, 'Stabilisierung', 0);
    await p.keyboard.press('Escape');
    await zug(zickzack(f.y + 80));
    const rohW = wackeln(await letzter());
    await stiftWahl();
    await regler(p, 'Glättung', 100);
    await p.keyboard.press('Escape');
    await zug(zickzack(f.y + 120));
    const glattW = wackeln(await letzter());
    await stiftWahl();
    await regler(p, 'Glättung', 0);
    await regler(p, 'Stabilisierung', 70);
    pruefe(p.__wo, (await p.locator('.ul-wahl .ul-regler output').nth(2).textContent()) === '70 %', `Stabilisierung zeigt ${await p.locator('.ul-wahl .ul-regler output').nth(2).textContent()}`);
    await p.keyboard.press('Escape');
    await zug(zickzack(f.y + 160));
    const stabilS = await letzter();
    const stabilW = wackeln(stabilS);
    const ende = punkte(stabilS).at(-1);
    // ±3 screen pixels are 6 / zoom page units
    pruefe(p.__wo, rohW > 2.5, `ohne Glättung kein Zickzack im Strich: ${rohW.toFixed(2)}`);
    pruefe(p.__wo, glattW < rohW * 0.25, `Glättung nicht spürbar: ${glattW.toFixed(2)} gegen ${rohW.toFixed(2)}`);
    pruefe(p.__wo, stabilW < rohW * 0.25, `Stabilisierung nicht spürbar: ${stabilW.toFixed(2)} gegen ${rohW.toFixed(2)}`);
    pruefe(p.__wo, Math.abs(ende[0] - punkte(await letzter())[0][0]) > 100, 'stabilisierte Linie fehlt');
    await foto(p, 'l31-glaettung');
    // Nachlauf, the other kind of stabilisation, calms it too
    await variante(p, 'stabil', 'nachlauf');
    await zug(zickzack(f.y + 200));
    const nachW = wackeln(await letzter());
    pruefe(p.__wo, nachW < rohW * 0.5, `Nachlauf nicht spürbar: ${nachW.toFixed(2)} gegen ${rohW.toFixed(2)}`);
    await variante(p, 'stabil', 'schnur');
    await stiftWahl();
    await regler(p, 'Stabilisierung', 0);
    // the width: a slider in millimetres, the bar under the pen grows with it
    const dickeVor = await p.evaluate(() => document.querySelector('[data-werkzeug="stift"] .ul-farbstrich').getBoundingClientRect().height);
    await regler(p, 'Stärke', 100);
    pruefe(p.__wo, (await p.locator('.ul-wahl .ul-regler output').first().textContent()) === '3,0 mm' || (await p.locator('.ul-wahl .ul-regler output').first().textContent()) === '4,0 mm', `Stärke zeigt ${await p.locator('.ul-wahl .ul-regler output').first().textContent()}`);
    const dickeNach = await p.evaluate(() => document.querySelector('[data-werkzeug="stift"] .ul-farbstrich').getBoundingClientRect().height);
    pruefe(p.__wo, dickeNach > dickeVor, `Farbstrich unter dem Stift wächst nicht mit der Stärke: ${dickeVor} → ${dickeNach}`);
    await warte(p, 250);
    await foto(p, 'l31-stift-wahl');
    await regler(p, 'Stärke', 40);
    await p.keyboard.press('Escape');
    await zug([[f.x + f.b * 0.85, f.y + 300], [f.x + f.b * 0.92, f.y + 330]]);
    pruefe(p.__wo, Math.abs((await letzter()).breite - (0.8 + 14.2 * 0.16)) < 0.05, `Stärke nicht am Strich: ${(await letzter()).breite}`);
    // the marker has its own sliders
    await p.click('[data-werkzeug="marker"]');
    await p.click('[data-werkzeug="marker"]');
    await p.waitForSelector('.ul-wahl.is-marker');
    pruefe(p.__wo, (await p.locator('.ul-wahl.is-marker .ul-regler').count()) === 3, 'Marker hat nicht Stärke, Glättung und Stabilisierung');
    await warte(p, 250);
    await foto(p, 'l31-marker-wahl');
    await p.keyboard.press('Escape');

    // the tape: an area, a pattern, a colour of its own, snapping, all open and all shut
    await werkzeugAusMenue(p, 'band');
    await p.click('[data-werkzeug="platz"]');
    await p.waitForSelector('.ul-wahl.is-menue');
    pruefe(p.__wo, (await p.locator('.ul-wahl .ul-muster-knopf').count()) === 4 && (await p.locator('.ul-wahl .ul-farben .ul-farbe').count()) === 11, 'Band: Muster oder Farben fehlen');
    await p.click('.ul-wahl .ul-muster-knopf[aria-label="Karo"]');
    await p.click('.ul-wahl [aria-label="Schwarz"]');
    await warte(p, 250);
    await foto(p, 'l31-band-menue');
    await p.keyboard.press('Escape');
    // a strip drawn 3° off level lies level
    const sx = f.x + f.b * 0.2;
    const sy = f.y + 330;
    await zug(Array.from({ length: 8 }, (_, i) => [sx + i * 30, sy + i * 30 * Math.tan((3 * Math.PI) / 180)]));
    let b1 = await letzter();
    pruefe(p.__wo, b1.art === 'band' && b1.muster === 'karo' && b1.farbe === 'schwarz' && Math.abs(b1.punkte[4] - b1.punkte[1]) < 0.02, `Band nicht eingerastet oder ohne Muster: ${JSON.stringify(b1).slice(0, 160)}`);
    await p.click('[data-werkzeug="platz"]');
    await p.waitForSelector('.ul-wahl.is-menue');
    await p.click('.ul-wahl [role="radiogroup"][aria-label="Form des Bands"] >> text=Fläche');
    await p.click('.ul-wahl [aria-label="Mint"]');
    await p.click('.ul-wahl .ul-muster-knopf[aria-label="Punkte"]');
    await warte(p, 250);
    await foto(p, 'l31-band-flaeche-menue');
    await p.keyboard.press('Escape');
    await zug(Array.from({ length: 8 }, (_, i) => [f.x + f.b * 0.55 + i * 20, f.y + 300 + i * 12]));
    b1 = await letzter();
    pruefe(p.__wo, b1.art === 'band' && b1.flaeche === true && b1.muster === 'punkte', `keine Fläche gelegt: ${JSON.stringify(b1).slice(0, 160)}`);
    await p.click('[data-werkzeug="platz"]');
    await p.waitForSelector('.ul-wahl.is-menue');
    await p.click('.ul-wahl .ul-knopf-klein:has-text("Alle aufdecken")');
    await warte(p, 350);
    pruefe(p.__wo, striche(await stand()).filter((x) => x.art === 'band').every((x) => x.offen), 'Alle aufdecken deckt nicht alle Bänder auf');
    await foto(p, 'l31-alle-offen');
    await p.click('.ul-wahl .ul-knopf-klein:has-text("Alle zudecken")');
    await warte(p, 350);
    pruefe(p.__wo, striche(await stand()).filter((x) => x.art === 'band').every((x) => !x.offen), 'Alle zudecken deckt nicht alle Bänder zu');
    await p.click('.ul-wahl .ul-muster-knopf[aria-label="Karo"]');
    await p.keyboard.press('Escape');
    await foto(p, 'l31-baender');
    await p.click('[data-werkzeug="stift"]');

    // "Mehr": the place says so until a tool from it is in the hand
    await variante(p, 'werkzeuge', 'mehr');
    pruefe(p.__wo, (await p.getAttribute('[data-werkzeug="platz"]', 'aria-label')) === 'Mehr Werkzeuge' && (await knoepfe()) === 9, 'Mehr-Knopf fehlt oder Leiste nicht 9 Knöpfe');
    await p.click('[data-werkzeug="platz"]');
    await p.waitForSelector('.ul-wahl.is-menue');
    await p.click('.ul-menue-eintrag[data-werkzeug="laser"]');
    pruefe(p.__wo, (await werkzeug()) === 'laser' && (await p.getAttribute('[data-werkzeug="platz"]', 'aria-pressed')) === 'true', 'Laser aus dem Mehr-Menü nicht in der Hand');
    await foto(p, 'l3-mehr-laser');
    await variante(p, 'leiste', 'seitenleiste');
    pruefe(p.__wo, (await knoepfe()) === 9, `Seitenleiste hat ${await knoepfe()} Knöpfe statt 9`);
    await p.click('[data-werkzeug="stift"]');
    await p.click('[data-werkzeug="stift"]');
    await p.waitForSelector('.ul-wahl.is-stift');
    await warte(p, 250);
    await foto(p, 'l3-seitenleiste-stift');
    await p.keyboard.press('Escape');
    await p.click('[data-werkzeug="platz"]');
    await p.waitForSelector('.ul-wahl.is-menue');
    await warte(p, 250);
    await foto(p, 'l3-seitenleiste-menue');
    await p.keyboard.press('Escape');

    // stage 3.2: the bar may be wider. Every tool has its own button, and every tool has its settings
    await variante(p, 'leiste', 'schwebend');
    await variante(p, 'werkzeuge', 'einzeln');
    pruefe(p.__wo, (await knoepfe()) === 12, `Leiste hat ${await knoepfe()} Knöpfe statt 12`);
    const leisteBreite = await p.evaluate(() => document.querySelector('.ul-leiste').getBoundingClientRect().width);
    pruefe(p.__wo, leisteBreite < (await p.evaluate(() => innerWidth)) - 120, `Leiste zu breit: ${leisteBreite}`);
    await foto(p, 'l32-leiste');
    const oeffne = async (v) => {
      await werkzeugAusMenue(p, v);
      if (!(await p.locator(`.ul-wahl.is-${v}`).count())) await p.click(`.ul-leiste .ul-werkzeug[data-werkzeug="${v}"]`);
      await p.waitForSelector(`.ul-wahl.is-${v}`);
    };

    // text: colour, face, bold, centred, size; the typed text shows them
    await oeffne('text');
    pruefe(p.__wo, (await p.locator('.ul-wahl [role="radiogroup"][aria-label="Schrift"] [role="radio"]').count()) === 3, 'Text: drei Schriften fehlen');
    await p.click('.ul-wahl [aria-label="Rot"]');
    await p.click('.ul-wahl [role="radio"][aria-label="Handschrift"]');
    await p.click('.ul-wahl [aria-label="Fett"]');
    await p.click('.ul-wahl [aria-label="Zentriert"]');
    await regler(p, 'Größe', 60);
    pruefe(p.__wo, (await p.locator('.ul-wahl .ul-regler output').first().innerText()) === '130 %', 'Textgröße zeigt nicht 130 %');
    await warte(p, 300);
    await foto(p, 'l32-text-wahl');
    await p.keyboard.press('Escape');
    const luecke = '.ul-seite[data-seite="blatt-0"] .ul-eingabe.is-zelle';
    await p.locator(luecke).first().fill('Folie');
    const stil = await p.evaluate((sel) => {
      const el = document.querySelector(sel);
      const c = getComputedStyle(el);
      return { font: c.fontFamily, gewicht: c.fontWeight, farbe: c.color, ausr: c.textAlign, gr: parseFloat(c.fontSize) / parseFloat(getComputedStyle(el.parentElement).fontSize) };
    }, luecke);
    pruefe(p.__wo, stil.font.includes('Kalam') && stil.gewicht === '700' && stil.farbe === 'rgb(209, 57, 46)' && stil.ausr === 'center' && Math.abs(stil.gr - 1.3) < 0.02, `getippter Text folgt den Einstellungen nicht: ${JSON.stringify(stil)}`);
    await p.evaluate(() => document.activeElement?.blur());
    await foto(p, 'l32-text-feld');

    // laser: the spotlight darkens the rest; the dot's trail can be off
    await oeffne('laser');
    await p.click('.ul-wahl [role="radiogroup"][aria-label="Art des Lasers"] >> text=Spotlight');
    await p.click('.ul-wahl [aria-label="Grün"]');
    await warte(p, 250);
    await foto(p, 'l32-laser-wahl');
    await p.click('.ul-wahl [role="radiogroup"][aria-label="Art des Lasers"] >> text=Punkt mit Spur');
    await regler(p, 'Spur', 0);
    pruefe(p.__wo, (await p.locator('.ul-wahl .ul-regler output').last().innerText()) === 'Aus', 'Laserspur 0 zeigt nicht „Aus“');
    await regler(p, 'Spur', 50);
    await p.click('.ul-wahl [role="radiogroup"][aria-label="Art des Lasers"] >> text=Spotlight');
    await p.keyboard.press('Escape');
    const dunkel = await p.evaluate(async ({ x, y }) => {
      const bild = () => new Promise((r) => requestAnimationFrame(() => r()));
      window.__zeiger('pointerdown', { typ: 'pen', id: 9, x, y, druck: 0.5 });
      for (let i = 1; i < 6; i++) {
        await bild();
        window.__zeiger('pointermove', { typ: 'pen', id: 9, x: x + i * 10, y, druck: 0.5 });
      }
      await bild();
      await bild();
      const c = [...document.querySelectorAll('.ul-flaeche canvas.ul-tinte')].at(-1);
      const g = c.getContext('2d');
      const ecke = g.getImageData(4, 4, 1, 1).data[3];
      const r = c.getBoundingClientRect();
      const s = c.width / r.width;
      const mitte = g.getImageData(Math.round((x + 50 - r.left) * s), Math.round((y - r.top) * s), 1, 1).data[3];
      return { ecke, mitte };
    }, { x: f.x + f.b * 0.4, y: f.y + 250 });
    await foto(p, 'l32-spotlight');
    await p.evaluate(({ x, y }) => window.__zeiger('pointerup', { typ: 'pen', id: 9, x, y }), { x: f.x + f.b * 0.4 + 50, y: f.y + 250 });
    pruefe(p.__wo, dunkel.ecke > 100 && dunkel.mitte < 40, `Spotlight dunkelt nicht ab oder nicht hell in der Mitte: ${JSON.stringify(dunkel)}`);

    // eraser: only the marker's strokes; then the whole page, and Rückgängig brings it back
    const ey = f.y + 420;
    await p.click('[data-werkzeug="stift"]');
    await zug(Array.from({ length: 8 }, (_, i) => [f.x + f.b * 0.3 + i * 25, ey]));
    await p.click('[data-werkzeug="marker"]');
    await zug(Array.from({ length: 8 }, (_, i) => [f.x + f.b * 0.3 + i * 25, ey + 4]));
    const vorRad = striche(await stand());
    await oeffne('radierer');
    await regler(p, 'Größe', 100);
    await p.click('.ul-wahl [role="radiogroup"][aria-label="Was der Radierer nimmt"] >> text=Nur Marker');
    await warte(p, 250);
    await foto(p, 'l32-radierer-wahl');
    await p.keyboard.press('Escape');
    await zug(Array.from({ length: 8 }, (_, i) => [f.x + f.b * 0.3 + 80, ey - 40 + i * 12]));
    const nachRad = striche(await stand());
    const zahlArt = (l, a) => l.filter((x) => x.art === a).length;
    pruefe(p.__wo, zahlArt(nachRad, 'stift') === zahlArt(vorRad, 'stift') && zahlArt(nachRad, 'marker') === zahlArt(vorRad, 'marker') - 1, `„Nur Marker“ radiert falsch: ${zahlArt(vorRad, 'stift')}/${zahlArt(vorRad, 'marker')} → ${zahlArt(nachRad, 'stift')}/${zahlArt(nachRad, 'marker')}`);
    await p.click('.ul-leiste .ul-werkzeug[data-werkzeug="radierer"]');
    await p.waitForSelector('.ul-wahl.is-radierer');
    // "Seite leeren" takes what the eraser takes: with "Nur Marker" only the marker's strokes
    // (the only marker stroke is gone already: nothing to take)
    pruefe(p.__wo, (await p.locator('.ul-wahl .ul-knopf-gefahr').innerText()) === 'Kein Marker auf Blatt 1' && (await p.locator('.ul-wahl .ul-knopf-gefahr').isDisabled()), `„Seite leeren“ mit „Nur Marker“ falsch: ${await p.locator('.ul-wahl .ul-knopf-gefahr').innerText()}`);
    await p.click('.ul-wahl [role="radiogroup"][aria-label="Was der Radierer nimmt"] >> text=Alles');
    pruefe(p.__wo, (await p.locator('.ul-wahl .ul-knopf-gefahr').innerText()).startsWith('Blatt 1 leeren'), 'Seite leeren nennt die Seite nicht');
    await p.click('.ul-wahl .ul-knopf-gefahr');
    pruefe(p.__wo, (await p.locator('.ul-wahl .ul-knopf-gefahr').innerText()).startsWith('Wirklich'), '„Seite leeren“ fragt nicht nach');
    await foto(p, 'l32-seite-leeren');
    await p.click('.ul-wahl .ul-knopf-gefahr');
    pruefe(p.__wo, striche(await stand()).length === 0, 'Seite leeren lässt Striche');
    await p.keyboard.press('Escape');
    await p.click('[data-werkzeug="zurueck"]');
    pruefe(p.__wo, striche(await stand()).length === nachRad.length, 'Rückgängig holt die geleerte Seite nicht zurück');

    // tape and pens in their own buttons open their settings too; the rail holds all ten
    await oeffne('band');
    pruefe(p.__wo, (await p.locator('.ul-wahl.is-band .ul-muster-knopf').count()) === 4, 'Band-Knopf öffnet seine Einstellungen nicht');
    await p.keyboard.press('Escape');
    await variante(p, 'leiste', 'seitenleiste');
    pruefe(p.__wo, (await knoepfe()) === 12, `Seitenleiste hat ${await knoepfe()} Knöpfe statt 12`);
    await warte(p, 250);
    await foto(p, 'l32-seitenleiste');
    await p.click('.ul-leiste .ul-werkzeug[data-werkzeug="text"]');
    await p.click('.ul-leiste .ul-werkzeug[data-werkzeug="text"]');
    await p.waitForSelector('.ul-wahl.is-text');
    await warte(p, 250);
    await foto(p, 'l32-seitenleiste-text');
    await p.keyboard.press('Escape');
    await variante(p, 'leiste', 'schwebend');

    // stage 5: a text box where the text tool taps beside the fields; typed into at once, moved, resized, deleted
    await p.click('.ul-leiste .ul-werkzeug[data-werkzeug="text"]');
    await p.keyboard.press('Escape');
    const tippAuf = (x, y, typ = 'pen') =>
      p.evaluate(({ x, y, typ }) => {
        window.__zeiger('pointerdown', { typ, id: 31, x, y });
        window.__zeiger('pointerup', { typ, id: 31, x, y });
      }, { x, y, typ });
    const frei = () => p.locator('.ul-textfeld').count();
    const tfx = f.x + f.b * 0.06;
    const tfy = f.y + 300;
    await tippAuf(tfx, tfy);
    await warte(p, 150);
    pruefe(p.__wo, (await frei()) === 1 && (await p.evaluate(() => document.activeElement?.classList.contains('is-frei'))), 'Tipp auf freie Stelle: kein Textfeld mit Fokus');
    await p.keyboard.type('Treibhaus');
    let tf = (await stand()).textfelder?.['blatt-0'] ?? [];
    pruefe(p.__wo, tf.length === 1 && tf[0].text === 'Treibhaus' && tf[0].stufe === 'mittel', `Textfeld nicht gespeichert: ${JSON.stringify(tf)}`);
    const groesseVor = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.ul-textfeld')).fontSize));
    await p.click('.ul-textfeld-knopf.is-stufe');
    const groesseNach = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.ul-textfeld')).fontSize));
    pruefe(p.__wo, groesseNach > groesseVor * 1.5 && (await p.evaluate(() => document.activeElement?.classList.contains('is-frei'))), `Größe nicht gewechselt (${groesseVor} → ${groesseNach} px) oder Fokus verloren`);
    await warte(p, 200);
    await foto(p, 'l5-textfeld');
    // the handle moves it
    const griff = await p.locator('.ul-textfeld-knopf.is-griff').boundingBox();
    const xVor = (await stand()).textfelder['blatt-0'][0].x;
    await p.mouse.move(griff.x + griff.width / 2, griff.y + griff.height / 2);
    await p.mouse.down();
    for (let i = 1; i <= 6; i++) await p.mouse.move(griff.x + griff.width / 2 + i * 20, griff.y + griff.height / 2 + i * 5);
    await p.mouse.up();
    tf = (await stand()).textfelder['blatt-0'];
    const zz = await p.evaluate(() => +document.querySelector('.ul-flaeche').dataset.zoom);
    pruefe(p.__wo, Math.abs(tf[0].x - xVor - 120 / zz) < 3 && tf[0].text === 'Treibhaus', `Textfeld nicht verschoben: ${xVor} → ${tf[0].x}, erwartet +${(120 / zz).toFixed(1)}`);
    await p.keyboard.press('Escape');
    pruefe(p.__wo, (await frei()) === 1, 'Textfeld mit Text nach Escape weg');
    // a quick drag with one move keeps where it went
    await p.click('.ul-textfeld .ul-eingabe.is-frei');
    const g2 = await p.locator('.ul-textfeld-knopf.is-griff').boundingBox();
    const x2 = (await stand()).textfelder['blatt-0'][0].x;
    await p.mouse.move(g2.x + g2.width / 2, g2.y + g2.height / 2);
    await p.mouse.down();
    await p.mouse.move(g2.x + g2.width / 2 - 60, g2.y + g2.height / 2);
    await p.mouse.up();
    tf = (await stand()).textfelder['blatt-0'];
    pruefe(p.__wo, Math.abs(tf[0].x - x2 + 60 / zz) < 3, `schnelles Ziehen nicht behalten: ${x2} → ${tf[0].x}`);
    await p.keyboard.press('Escape');
    // left empty, it goes; with a finger too (on a touch screen)
    await tippAuf(tfx, tfy + 140, touch ? 'touch' : 'pen');
    await warte(p, 150);
    pruefe(p.__wo, (await frei()) === 2, 'zweites Textfeld fehlt');
    await p.keyboard.press('Escape');
    await warte(p, 150);
    pruefe(p.__wo, (await frei()) === 1, 'leeres Textfeld bleibt');
    // with the pencil, the text shows and the ink goes over it
    await p.click('[data-werkzeug="stift"]');
    pruefe(p.__wo, (await p.locator('.ul-textfeld .ul-getippt.is-frei').textContent()) === 'Treibhaus', 'Text des Textfelds ohne Text-Werkzeug nicht zu sehen');
    const tk = await p.locator('.ul-textfeld').boundingBox();
    const vorTinte = striche(await stand()).length;
    await zug([[tk.x + 4, tk.y + tk.height / 2], [tk.x + tk.width / 2, tk.y + tk.height / 2 + 3], [tk.x + tk.width - 4, tk.y + tk.height / 2]]);
    pruefe(p.__wo, striche(await stand()).length === vorTinte + 1, 'Stift schreibt nicht über ein Textfeld');
    // delete: two taps
    await p.click('.ul-leiste .ul-werkzeug[data-werkzeug="text"]');
    await p.keyboard.press('Escape');
    await p.click('.ul-textfeld .ul-eingabe.is-frei');
    await p.click('.ul-textfeld-knopf.is-weg');
    pruefe(p.__wo, (await frei()) === 1 && (await p.locator('.ul-textfeld-knopf.is-weg.is-sicher').count()) === 1, 'Löschen fragt nicht nach');
    await foto(p, 'l5-textfeld-loeschen');
    await p.click('.ul-textfeld-knopf.is-weg');
    await warte(p, 150);
    pruefe(p.__wo, (await frei()) === 0, 'Textfeld nach zweimal Löschen noch da');
    // one stays for the reload; new boxes come in the size chosen last
    await tippAuf(tfx, tfy);
    await warte(p, 150);
    await p.keyboard.type('Bleibt');
    await p.keyboard.press('Escape');
    tf = (await stand()).textfelder?.['blatt-0'] ?? [];
    pruefe(p.__wo, tf.length === 1 && tf[0].stufe === 'gross', `neues Textfeld nicht in der zuletzt gewählten Größe: ${JSON.stringify(tf)}`);
    await p.click('[data-werkzeug="stift"]');

    // stage 6: pictures. Made in the page, put in through the hidden file field: taken at once, on the page in view
    const bildBytes = async (b, h, typ) =>
      Buffer.from(
        await p.evaluate(
          ({ b, h, typ }) => {
            const c = document.createElement('canvas');
            c.width = b;
            c.height = h;
            const x = c.getContext('2d');
            x.fillStyle = '#eef3fb';
            x.fillRect(0, 0, b, h);
            x.fillStyle = '#2a63c8';
            x.beginPath();
            x.arc(b * 0.3, h * 0.55, Math.min(b, h) * 0.28, 0, Math.PI * 2);
            x.fill();
            x.fillStyle = '#e0533d';
            x.fillRect(b * 0.58, h * 0.25, b * 0.32, h * 0.6);
            x.fillStyle = '#1d2a24';
            x.font = `bold ${Math.round(h > b ? h / 40 : h / 9)}px sans-serif`;
            for (let i = 0; i < (h > b ? 14 : 1); i++) x.fillText(h > b ? 'Schulbuch Seite 42 · Zeile ' + (i + 1) : 'Bild', b * 0.06, h * 0.14 + i * h * 0.065);
            return c.toDataURL(typ, 0.9).split(',')[1];
          },
          { b, h, typ },
        ),
        'base64',
      );
    const bilderAuf = async () => (await stand()).bilder?.['blatt-0'] ?? [];
    const rahmen = () => p.locator('.ul-bild-rahmen').count();
    const mitte = (r) => [r.x + r.width / 2, r.y + r.height / 2];
    /** A drag from one point to another: with the mouse on the Mac, a finger (synthetic) on the iPad. */
    const ziehen = async (x0, y0, x1, y1, typ = touch ? 'touch' : 'mouse') => {
      if (typ === 'mouse') {
        await p.mouse.move(x0, y0);
        await p.mouse.down();
        for (let i = 1; i <= 8; i++) await p.mouse.move(x0 + ((x1 - x0) * i) / 8, y0 + ((y1 - y0) * i) / 8);
        await p.mouse.up();
        return;
      }
      await p.evaluate(
        async ({ x0, y0, x1, y1, typ }) => {
          const bild = () => new Promise((r) => requestAnimationFrame(() => r()));
          window.__zeiger('pointerdown', { typ, id: 41, x: x0, y: y0 });
          for (let i = 1; i <= 8; i++) {
            await bild();
            window.__zeiger('pointermove', { typ, id: 41, x: x0 + ((x1 - x0) * i) / 8, y: y0 + ((y1 - y0) * i) / 8 });
          }
          await bild();
          window.__zeiger('pointerup', { typ, id: 41, x: x1, y: y1 });
        },
        { x0, y0, x1, y1, typ },
      );
    };
    await p.click('.ul-leiste .ul-werkzeug[data-werkzeug="bild"]');
    await p.waitForSelector('.ul-wahl.is-bild');
    pruefe(p.__wo, (await werkzeug()) === 'bild' && (await p.locator('.ul-wahl.is-bild [data-bild-quelle="datei"], .ul-wahl.is-bild [data-bild-quelle="foto"], .ul-wahl.is-bild [data-bild-quelle="seite"]').count()) === 3, 'Bild: die Wahl mit Dateien, Foto und Fotoseite fehlt');
    await warte(p, 250);
    await foto(p, 'l6-bild-wahl');
    await p.keyboard.press('Escape');
    const seiteVor = await p.locator('.ul-seite[data-seite="blatt-0"]').boundingBox();
    await p.setInputFiles('input[data-bild="datei"]', { name: 'Versuch.png', mimeType: 'image/png', buffer: await bildBytes(600, 400, 'image/png') });
    await p.waitForSelector('.ul-bild img', { timeout: 10000 }).catch(() => finde(p.__wo, 'eingefügtes Bild nicht zu sehen'));
    let bl = await bilderAuf();
    pruefe(p.__wo, bl.length === 1 && Math.abs(bl[0].b / bl[0].h - 1.5) < 0.01 && bl[0].b <= 794 * 0.6 + 0.5 && (await werkzeug()) === 'bild' && (await rahmen()) === 1, `Bild nicht eingefügt oder nicht gewählt: ${JSON.stringify(bl)}`);
    let bk = await p.locator('.ul-bild').first().boundingBox();
    pruefe(p.__wo, bk && bk.y > f.y && bk.y + bk.height < f.y + f.h && bk.x > f.x, `neues Bild nicht im sichtbaren Teil: ${JSON.stringify(bk)}`);
    // dragged: it moves, the view does not
    const zb = await p.evaluate(() => +document.querySelector('.ul-flaeche').dataset.zoom);
    let [mx, my] = mitte(await p.locator('.ul-bild-rahmen').boundingBox());
    await ziehen(mx, my, mx + 120, my + 40);
    await warte(p, 100);
    const bx = bl[0].x;
    bl = await bilderAuf();
    const seiteNach = await p.locator('.ul-seite[data-seite="blatt-0"]').boundingBox();
    pruefe(p.__wo, Math.abs(bl[0].x - bx - 120 / zb) < 3 && Math.abs(seiteNach.y - seiteVor.y) < 1, `Bild nicht verschoben (${bx} → ${bl[0].x}, erwartet +${(120 / zb).toFixed(1)}) oder die Seite ist mitgerollt (${seiteVor.y} → ${seiteNach.y})`);
    // the corner scales it, the aspect stays
    const b0 = bl[0].b;
    [mx, my] = mitte(await p.locator('.ul-bild-ecke[data-ecke="ur"]').boundingBox());
    await ziehen(mx, my, mx + 90, my + 60);
    bl = await bilderAuf();
    pruefe(p.__wo, bl[0].b > b0 + 40 && Math.abs(bl[0].b / bl[0].h - 1.5) < 0.01, `Ecke skaliert nicht mit gleichem Seitenverhältnis: ${b0} → ${JSON.stringify(bl[0])}`);
    // the circle turns it, about its middle
    const rk = await p.locator('.ul-bild-rahmen').boundingBox();
    const [dmx, dmy] = mitte(rk);
    const [hx, hy] = mitte(await p.locator('.ul-bild-dreh').boundingBox());
    const rad = Math.hypot(hx - dmx, hy - dmy);
    const w40 = (40 * Math.PI) / 180;
    await ziehen(hx, hy, dmx + Math.sin(w40) * rad, dmy - Math.cos(w40) * rad, 'pen');
    bl = await bilderAuf();
    pruefe(p.__wo, Math.abs(bl[0].drehung - 40) < 3, `Bild nicht gedreht: ${bl[0].drehung}°`);
    await warte(p, 200);
    await foto(p, 'l6-bild');
    await p.click('.ul-bild-knopf.is-drehen');
    bl = await bilderAuf();
    pruefe(p.__wo, bl[0].drehung === 90, `Drehen dreht nicht auf 90°: ${bl[0].drehung}`);
    // duplicated: a second, taken; then both go with two taps each
    await p.click('.ul-bild-knopf.is-doppel');
    bl = await bilderAuf();
    pruefe(p.__wo, bl.length === 2 && bl[1].datei === bl[0].datei && bl[1].x > bl[0].x, `Duplizieren: ${JSON.stringify(bl)}`);
    for (let i = 0; i < 2; i++) {
      await p.click('.ul-bild-knopf.is-weg');
      pruefe(p.__wo, (await p.locator('.ul-bild-knopf.is-weg.is-sicher').count()) === 1, 'Bild löschen fragt nicht nach');
      if (!i) await foto(p, 'l6-bild-loeschen');
      await p.click('.ul-bild-knopf.is-weg');
      await warte(p, 100);
      // the other one is taken again for the next round
      if (!i) {
        pruefe(p.__wo, (await p.locator('.ul-bild').count()) === 1 && (await rahmen()) === 0, 'nach zweimal Löschen ist das Bild noch da oder gewählt');
        [mx, my] = mitte(await p.locator('.ul-bild').first().boundingBox());
        await tippAuf(mx, my, touch ? 'touch' : 'pen');
        await warte(p, 100);
        pruefe(p.__wo, (await rahmen()) === 1, 'Tipp auf ein Bild wählt es nicht');
      }
    }
    pruefe(p.__wo, (await bilderAuf()).length === 0 && (await p.locator('.ul-bild').count()) === 0, 'Bilder nach dem Löschen noch da');
    // one stays: a photo (the camera's field); a tap beside it lets go, the pen writes over it with another tool
    await p.setInputFiles('input[data-bild="kamera"]', { name: 'image.jpg', mimeType: 'image/jpeg', buffer: await bildBytes(1600, 1200, 'image/jpeg') });
    await p.waitForSelector('.ul-bild img', { timeout: 10000 }).catch(() => finde(p.__wo, 'Foto nicht eingefügt'));
    bl = await bilderAuf();
    pruefe(p.__wo, bl.length === 1 && (await rahmen()) === 1, `Foto aufnehmen: ${JSON.stringify(bl)}`);
    bk = await p.locator('.ul-bild').first().boundingBox();
    await tippAuf(f.x + 25, bk.y + bk.height / 2, touch ? 'touch' : 'pen');
    await warte(p, 100);
    pruefe(p.__wo, (await rahmen()) === 0, 'Tipp neben das Bild lässt es nicht los');
    // pasted (⌘V): a second one, then taken away again
    if (await p.evaluate(() => { try { const d = new DataTransfer(); d.items.add(new File(['x'], 'x.png', { type: 'image/png' })); return d.files.length === 1; } catch { return false; } })) {
      const b64 = (await bildBytes(300, 300, 'image/png')).toString('base64');
      await p.evaluate((b64) => {
        const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
        const d = new DataTransfer();
        d.items.add(new File([bytes], 'eingefuegt.png', { type: 'image/png' }));
        document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true }));
      }, b64);
      await warte(p, 400);
      bl = await bilderAuf();
      pruefe(p.__wo, bl.length === 2 && (await rahmen()) === 1, `Einfügen mit ⌘V: ${bl.length} Bilder`);
      await p.click('.ul-bild-knopf.is-weg');
      await p.click('.ul-bild-knopf.is-weg');
      await warte(p, 100);
    }
    await p.click('[data-werkzeug="stift"]');
    pruefe(p.__wo, (await p.evaluate(() => getComputedStyle(document.querySelector('.ul-bild')).pointerEvents)) === 'none', 'Bild mit dem Stift nicht nur zu sehen');
    const vorBild = striche(await stand()).length;
    const bildVorStift = (await bilderAuf())[0];
    await zug([[bk.x + 10, bk.y + bk.height / 2], [bk.x + bk.width / 2, bk.y + bk.height / 2 + 5], [bk.x + bk.width - 10, bk.y + bk.height / 2]]);
    pruefe(p.__wo, striche(await stand()).length === vorBild + 1 && (await bilderAuf()).length === 1, 'Stift schreibt nicht über ein Bild (oder das Bild ging)');
    const bildNachStift = (await bilderAuf())[0];
    pruefe(p.__wo, bildNachStift && bildVorStift && bildNachStift.x === bildVorStift.x && bildNachStift.y === bildVorStift.y && bildNachStift.b === bildVorStift.b, `der Stift hat das Bild bewegt: ${JSON.stringify([bildVorStift, bildNachStift])}`);
    // a copy, then the first one deleted: the copy keeps the bytes they share (checked after the reloads)
    await p.click('.ul-leiste .ul-werkzeug[data-werkzeug="bild"]');
    await p.waitForSelector('.ul-wahl.is-bild');
    await p.keyboard.press('Escape');
    await tippAuf(bk.x + bk.width / 2, bk.y + bk.height / 2, touch ? 'touch' : 'pen');
    await warte(p, 100);
    await p.click('.ul-bild-knopf.is-doppel');
    bl = await bilderAuf();
    const kopie = bl[1]?.id;
    pruefe(p.__wo, bl.length === 2 && bl[1].datei === bl[0].datei && (await rahmen()) === 1, `Kopie für das Neuladen: ${JSON.stringify(bl)}`);
    // the first one taken again at its top left corner (the copy lies further down and right), after a tap beside
    await tippAuf(f.x + 25, bk.y + bk.height / 2, touch ? 'touch' : 'pen');
    await warte(p, 100);
    await tippAuf(bk.x + 6, bk.y + 6, touch ? 'touch' : 'pen');
    await warte(p, 100);
    await p.click('.ul-bild-knopf.is-weg');
    await p.click('.ul-bild-knopf.is-weg');
    await warte(p, 100);
    bl = await bilderAuf();
    pruefe(p.__wo, bl.length === 1 && bl[0].id === kopie, `erstes Bild statt der Kopie gelöscht: ${JSON.stringify(bl)} (Kopie ${kopie})`);
    await p.click('[data-werkzeug="stift"]');
    // a photo as a page of its own (in place of the document camera): made smaller, after the PDFs, the view goes there
    await p.click('.ul-leiste .ul-werkzeug[data-werkzeug="bild"]');
    await p.waitForSelector('.ul-wahl.is-bild');
    await p.keyboard.press('Escape');
    await p.setInputFiles('input[data-bild="seite"]', { name: 'Schulbuch.jpg', mimeType: 'image/jpeg', buffer: await bildBytes(2400, 3200, 'image/jpeg') });
    // decoding a photo takes a slow machine more than a second
    await p.waitForSelector('.ul-seite[data-seite^="foto-"]', { timeout: 10000 }).catch(() => {});
    await warte(p, 300);
    const fs = (await stand()).fotos ?? [];
    const fotoSeite = fs[0] ? `foto-${fs[0].id}` : 'foto-?';
    pruefe(p.__wo, fs.length === 1 && fs[0].h === 2048 && fs[0].b === 1536, `Foto als Seite nicht gespeichert oder nicht verkleinert: ${JSON.stringify(fs)}`);
    await p.waitForSelector(`.ul-seite[data-seite="${fotoSeite}"] .ul-foto img`, { timeout: 10000 }).catch(() => finde(p.__wo, 'Fotoseite fehlt'));
    const fk = await p.locator(`.ul-seite[data-seite="${fotoSeite}"]`).boundingBox();
    pruefe(p.__wo, fk && fk.y < f.y + f.h * 0.5 && fk.y + fk.height > f.y + f.h * 0.5, `nicht zur Fotoseite gesprungen: ${JSON.stringify(fk)}`);
    await p.click('[data-werkzeug="stift"]');
    await zug([[f.x + f.b * 0.3, f.y + f.h * 0.5], [f.x + f.b * 0.45, f.y + f.h * 0.55], [f.x + f.b * 0.6, f.y + f.h * 0.5]]);
    pruefe(p.__wo, ((await stand()).tinte?.seiten?.[fotoSeite] ?? []).length === 1, 'auf der Fotoseite lässt sich nicht schreiben');
    await warte(p, 200);
    await foto(p, 'l6-fotoseite');

    // stage 7: the lasso on the board. Two strokes looped, moved (one step to undo), recoloured, duplicated, copied onto
    // the sheet, deleted there; a new board with squares, duplicated; an arrow drawn in one go and held
    const streifenAuf7 = async () => {
      if (!(await p.locator('.ul-streifen').count())) await p.click('[data-werkzeug="seiten"]');
      await p.waitForSelector('.ul-streifen');
    };
    const tafelStriche7 = async (id = 'tafel') => (await stand()).tinte?.seiten?.[id] ?? [];
    await streifenAuf7();
    await p.click('[data-mini="tafel"]');
    await warte(p, 700);
    const tk7 = await p.locator('.ul-seite[data-seite="tafel"]').boundingBox();
    const tx7 = tk7.x + tk7.width * 0.3;
    const ty7 = Math.max(tk7.y, f.y) + 140;
    await p.click('[data-werkzeug="stift"]');
    await p.keyboard.press('Escape');
    await zug([[tx7, ty7], [tx7 + 60, ty7 + 10], [tx7 + 120, ty7]]);
    await zug([[tx7, ty7 + 50], [tx7 + 60, ty7 + 60], [tx7 + 120, ty7 + 50]]);
    const vorLasso7 = await tafelStriche7();
    await p.click('.ul-leiste .ul-werkzeug[data-werkzeug="lasso"]');
    const loop7 = Array.from({ length: 24 }, (_, i) => {
      const w = (i / 23) * Math.PI * 2;
      return [tx7 + 60 + Math.cos(w) * 110, ty7 + 28 + Math.sin(w) * 75];
    });
    await zug(loop7);
    await warte(p, 150);
    pruefe(p.__wo, (await p.locator('.ul-lasso-rahmen').count()) === 1 && (await p.locator('.ul-lasso-leiste').count()) === 1, 'Lasso: keine Auswahl um die zwei Striche');
    await foto(p, 'l7-lasso');
    const lr7 = await p.locator('.ul-lasso-rahmen').boundingBox();
    const zz7 = await p.evaluate(() => +document.querySelector('.ul-flaeche').dataset.zoom);
    await ziehen(lr7.x + lr7.width / 2, lr7.y + lr7.height / 2, lr7.x + lr7.width / 2 + 80, lr7.y + lr7.height / 2 + 40);
    await warte(p, 150);
    let nachZug7 = await tafelStriche7();
    const dx7 = nachZug7[0]?.punkte[0] - vorLasso7[0]?.punkte[0];
    pruefe(p.__wo, nachZug7.length === vorLasso7.length && Math.abs(dx7 - 80 / zz7) < 4, `Lasso: nicht verschoben (${dx7} statt ${(80 / zz7).toFixed(1)})`);
    await p.click('[data-werkzeug="zurueck"]');
    pruefe(p.__wo, (await tafelStriche7())[0]?.punkte[0] === vorLasso7[0]?.punkte[0], 'Lasso: Rückgängig holt die Striche nicht zurück');
    await p.click('[data-werkzeug="vor"]');
    pruefe(p.__wo, Math.abs((await tafelStriche7())[0]?.punkte[0] - nachZug7[0]?.punkte[0]) < 0.01, 'Lasso: Wiederholen schiebt nicht wieder');
    // the selection is still there after undo and redo
    if (!(await p.locator('.ul-lasso-leiste').count())) await zug(loop7.map(([x, y]) => [x + 80, y + 40]));
    await p.click('.ul-lasso-knopf.is-farbe');
    const farbe7 = await p.locator('.ul-lasso-farben .ul-farbe').nth(4).getAttribute('data-farbe');
    await p.locator('.ul-lasso-farben .ul-farbe').nth(4).click();
    nachZug7 = await tafelStriche7();
    pruefe(p.__wo, nachZug7.slice(-2).every((s) => s.farbe === farbe7), `Lasso: Farbe nicht gewechselt (${farbe7}): ${JSON.stringify(nachZug7.map((s) => s.farbe))}`);
    await p.click('.ul-lasso-knopf.is-doppel');
    pruefe(p.__wo, (await tafelStriche7()).length === vorLasso7.length + 2, 'Lasso: Duplizieren gibt keine zwei neuen Striche');
    await p.click('.ul-lasso-knopf.is-kopieren');
    // onto the sheet: the lasso tapped again shows "Einfügen"
    await streifenAuf7();
    await p.click('[data-mini="blatt-0"]');
    await warte(p, 700);
    const blattVor7 = striche(await stand()).length;
    await p.click('.ul-leiste .ul-werkzeug[data-werkzeug="lasso"]');
    await p.waitForSelector('.ul-wahl .ul-lasso-einfuegen');
    await p.click('.ul-wahl .ul-lasso-einfuegen');
    await warte(p, 150);
    pruefe(p.__wo, striche(await stand()).length === blattVor7 + 2 && (await p.locator('.ul-seite[data-seite="blatt-0"] .ul-lasso-rahmen').count()) === 1, 'Lasso: Einfügen auf dem Blatt fehlt');
    await p.click('.ul-lasso-knopf.is-weg');
    await p.click('.ul-lasso-knopf.is-weg');
    pruefe(p.__wo, striche(await stand()).length === blattVor7 && !(await p.locator('.ul-lasso-rahmen').count()), 'Lasso: zweimal Löschen nimmt die Auswahl nicht weg');
    // a new board with squares, then a copy of it
    await streifenAuf7();
    await p.click('.ul-seiten-aktionen button:has-text("Neue Tafel")');
    await p.click('.ul-vorlage[data-vorlage="kariert"]');
    await warte(p, 900);
    let tf7 = (await stand()).tafeln ?? [];
    const neueTafel7 = tf7[0] ? `tafel-${tf7[0].id}` : 'tafel-?';
    pruefe(p.__wo, tf7.length === 1 && tf7[0].vorlage === 'kariert' && (await p.locator(`.ul-seite[data-seite="${neueTafel7}"] .ul-vorlage-bild.is-kariert`).count()) === 1, `neue Tafel fehlt: ${JSON.stringify(tf7)}`);
    await p.click('[data-werkzeug="stift"]');
    await p.keyboard.press('Escape');
    await streifenAuf7();
    await p.click(`[data-mini="${neueTafel7}"]`);
    await warte(p, 500);
    await p.click('.ul-seite-doppel');
    await warte(p, 900);
    tf7 = (await stand()).tafeln ?? [];
    const kopie7 = tf7[1] ? `tafel-${tf7[1].id}` : 'tafel-?';
    pruefe(p.__wo, tf7.length === 2 && tf7[1].vorlage === 'kariert' && (await tafelStriche7(kopie7)).length === (await tafelStriche7(neueTafel7)).length, `Tafel nicht dupliziert: ${JSON.stringify(tf7)}`);
    await foto(p, 'l7-tafel');
    await p.click('[data-werkzeug="stift"]');
    await p.keyboard.press('Escape');

    // stage 8: the picture tools on the board. A picture snaps to the page's middle, is cut (a corner, then 1:1),
    // mirrored, faded, framed, cut back to whole, duplicated, sent back and replaced
    const tafelBilder8 = async () => (await stand()).bilder?.['tafel'] ?? [];
    if (!(await p.locator('.ul-streifen').count())) await p.click('[data-werkzeug="seiten"]');
    await p.waitForSelector('.ul-streifen');
    await p.click('[data-mini="tafel"]');
    await warte(p, 700);
    await p.click('.ul-leiste .ul-werkzeug[data-werkzeug="bild"]');
    await p.waitForSelector('.ul-wahl.is-bild');
    await p.keyboard.press('Escape');
    await p.setInputFiles('input[data-bild="datei"]', { name: 'Karte.png', mimeType: 'image/png', buffer: await bildBytes(600, 400, 'image/png') });
    await p.waitForSelector('.ul-seite[data-seite="tafel"] .ul-bild-rahmen', { timeout: 10000 }).catch(() => finde(p.__wo, 'Bild auf der Tafel nicht gewählt'));
    let b8 = (await tafelBilder8())[0];
    const sk8 = await p.locator('.ul-seite[data-seite="tafel"]').boundingBox();
    const zoom8 = sk8.width / 794;
    // snapping: its middle 4 screen pixels beside the page's middle lands on it
    let rk8 = await p.locator('.ul-bild-rahmen').boundingBox();
    await ziehen(rk8.x + rk8.width / 2, rk8.y + rk8.height / 2, sk8.x + sk8.width / 2 + 4, rk8.y + rk8.height / 2 + 30);
    await warte(p, 150);
    b8 = (await tafelBilder8())[0];
    pruefe(p.__wo, b8 && Math.abs(b8.x + b8.b / 2 - 397) < 0.2, `Bild rastet nicht an der Seitenmitte ein: Mitte ${b8 && (b8.x + b8.b / 2).toFixed(1)} statt 397`);
    // cutting: a corner in, then a square, then done
    await p.click('.ul-bild-knopf.is-schneiden');
    await p.waitForSelector('.ul-schnitt-rahmen');
    const ek8 = await p.locator('.ul-schnitt-griff[data-schnitt="11"]').boundingBox();
    await ziehen(ek8.x + ek8.width / 2, ek8.y + ek8.height / 2, ek8.x + ek8.width / 2 - 90 * zoom8, ek8.y + ek8.height / 2 - 40 * zoom8);
    await warte(p, 100);
    await p.click('.ul-bild-chip:has-text("1:1")');
    await warte(p, 100);
    await foto(p, 'l8-schnitt');
    const fk8 = await p.locator('.ul-schnitt-rahmen').boundingBox();
    pruefe(p.__wo, fk8 && Math.abs(fk8.width / fk8.height - 1) < 0.03, `Zuschnitt 1:1 nicht quadratisch: ${fk8 && (fk8.width / fk8.height).toFixed(3)}`);
    await p.click('.ul-bild-knopf.is-fertig');
    await warte(p, 150);
    b8 = (await tafelBilder8())[0];
    pruefe(p.__wo, b8?.zuschnitt && Math.abs(b8.b / b8.h - 1) < 0.02 && !(await p.locator('.ul-schnitt').count()), `Zuschnitt nicht übernommen: ${JSON.stringify(b8)}`);
    // more: mirrored, faded, a round frame
    await p.click('.ul-bild-knopf.is-mehr');
    await p.waitForSelector('.ul-bild-mehr');
    await p.click('.ul-bild-knopf.is-spiegel-h');
    await p.locator('.ul-bild-deckkraft input').evaluate((el) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, '50');
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.click('.ul-bild-chip[data-rahmen="kreis"]');
    await warte(p, 150);
    b8 = (await tafelBilder8())[0];
    pruefe(p.__wo, b8?.spiegelH === true && b8.deckkraft === 0.5 && b8.rahmen === 'kreis', `Spiegeln, Deckkraft oder Rahmen fehlen: ${JSON.stringify(b8)}`);
    pruefe(p.__wo, await p.evaluate(() => { const i = document.querySelector('.ul-seite[data-seite="tafel"] .ul-bild .ul-bild-inhalt'); return !!i && getComputedStyle(i).opacity === '0.5' && /matrix\(-1/.test(getComputedStyle(i).transform); }), 'Spiegeln oder Deckkraft nicht zu sehen');
    await foto(p, 'l8-mehr');
    // the whole picture again: the box follows the picture's own aspect
    await p.click('.ul-bild-knopf.is-schneiden');
    await p.waitForSelector('.ul-schnitt-rahmen');
    await p.click('.ul-bild-knopf.is-zurueck');
    await p.click('.ul-bild-knopf.is-fertig');
    await warte(p, 150);
    b8 = (await tafelBilder8())[0];
    pruefe(p.__wo, b8 && !b8.zuschnitt && Math.abs(b8.b / b8.h - 1.5) < 0.02, `„Ganzes Bild“ holt nicht alles zurück: ${JSON.stringify(b8)}`);
    // a copy sent to the back, then the picture replaced by a square one
    await p.click('.ul-bild-knopf.is-doppel');
    await warte(p, 100);
    const kopie8 = (await tafelBilder8())[1]?.id;
    if (!(await p.locator('.ul-bild-mehr').count())) await p.click('.ul-bild-knopf.is-mehr');
    await p.click('.ul-bild-knopf.is-hinten');
    await warte(p, 100);
    let l8 = await tafelBilder8();
    pruefe(p.__wo, l8.length === 2 && l8[0].id === kopie8, `„Nach hinten“ wirkt nicht: ${JSON.stringify(l8.map((b) => b.id))} (Kopie ${kopie8})`);
    const [wahl8] = await Promise.all([p.waitForEvent('filechooser', { timeout: 5000 }).catch(() => null), p.click('.ul-bild-knopf.is-ersetzen')]);
    if (!wahl8) finde(p.__wo, 'Ersetzen öffnet keine Dateiwahl');
    else await wahl8.setFiles({ name: 'Quadrat.png', mimeType: 'image/png', buffer: await bildBytes(400, 400, 'image/png') });
    await warte(p, 900);
    l8 = await tafelBilder8();
    const ersetzt8 = l8.find((b) => b.id === kopie8);
    pruefe(p.__wo, ersetzt8 && ersetzt8.datei !== l8.find((b) => b.id !== kopie8)?.datei && Math.abs(ersetzt8.b / ersetzt8.h - 1) < 0.02 && ersetzt8.spiegelH === true, `Ersetzen: ${JSON.stringify(l8)}`);
    await p.waitForFunction(() => [...document.querySelectorAll('.ul-seite[data-seite="tafel"] .ul-bild img')].every((i) => i.naturalWidth > 0), null, { timeout: 5000 }).catch(() => finde(p.__wo, 'ersetztes Bild nicht zu sehen'));
    await foto(p, 'l8-ersetzt');
    await p.click('[data-werkzeug="stift"]');
    await p.keyboard.press('Escape');
    // back to the photo page: the reload below looks for it in view
    if (!(await p.locator('.ul-streifen').count())) await p.click('[data-werkzeug="seiten"]');
    await p.click(`[data-mini="${fotoSeite}"]`);
    await warte(p, 700);

    // a reload: the settings and the tape are back
    const vorLaden = striche(await stand()).length;
    await laden(p);
    const nach = await stand();
    pruefe(p.__wo, striche(nach).length === vorLaden && nach.stift.glaettung === 0 && nach.stift.stabil === 0 && nach.stift.bandMuster === 'karo' && nach.stift.formen === false && nach.stift.stiftFarbe === '#12ab34' && nach.stift.textSchrift === 'hand' && nach.stift.textGroesse === 130 && nach.stift.laserArt === 'spot' && nach.stift.radiererNur === 'alles' && nach.stift.radiererGroesse === 48, `nach dem Neuladen fehlt etwas: ${JSON.stringify(nach.stift)}`);
    pruefe(p.__wo, nach.bilder?.['blatt-0']?.length === 1 && nach.bilder['blatt-0'][0].id === kopie && nach.fotos?.length === 1, `Bild oder Fotoseite nach dem Neuladen weg: ${JSON.stringify([nach.bilder, nach.fotos])}`);
    pruefe(p.__wo, nach.tafeln?.length === 2 && nach.tafeln[0].vorlage === 'kariert', `Tafeln nach dem Neuladen weg: ${JSON.stringify(nach.tafeln)}`);
    pruefe(p.__wo, (nach.bilder?.['tafel'] ?? []).some((b) => b.rahmen === 'kreis' && b.deckkraft === 0.5 && b.spiegelH === true), `Bildtools nach dem Neuladen weg: ${JSON.stringify(nach.bilder?.['tafel'])}`);
    await p.waitForSelector('.ul-seite.is-foto .ul-foto img', { timeout: 10000 }).catch(() => finde(p.__wo, 'Fotoseite nach dem Neuladen nicht zu sehen'));
    // back to the first sheet through the strip: its picture is drawn from the device's storage
    await p.click('[data-werkzeug="seiten"]');
    await p.click('[data-mini="blatt-0"]');
    await p.waitForSelector('.ul-seite[data-seite="blatt-0"] .ul-bild img', { timeout: 10000 }).catch(() => {});
    await warte(p, 500);
    pruefe(p.__wo, await p.evaluate(() => [...document.querySelectorAll('.ul-seite[data-seite="blatt-0"] .ul-bild img')].some((i) => i.naturalWidth > 0)), 'Bild nach dem Neuladen nicht zu sehen');
    await foto(p, 'l6-neugeladen');
    pruefe(p.__wo, nach.textfelder?.['blatt-0']?.[0]?.text === 'Bleibt' && (await p.locator('.ul-textfeld .ul-getippt.is-frei').textContent()) === 'Bleibt', 'Textfeld nach dem Neuladen weg');
    pruefe(p.__wo, (await p.evaluate(() => window.__fehler)).length === 0, 'CSP: ' + (await p.evaluate(() => window.__fehler)).join(', '));
    // once more: the clean-up at the start must not have taken the bytes the copy still uses
    await laden(p);
    await p.waitForSelector('.ul-seite[data-seite="blatt-0"] .ul-bild img', { timeout: 10000 }).catch(() => {});
    await warte(p, 500);
    const nach2 = await stand();
    pruefe(p.__wo, nach2.bilder?.['blatt-0']?.length === 1 && (await p.evaluate(() => [...document.querySelectorAll('.ul-seite[data-seite="blatt-0"] .ul-bild img')].some((i) => i.naturalWidth > 0))), `Bild nach dem zweiten Neuladen weg: ${JSON.stringify(nach2.bilder)}`);
    await ctx.close();
  }
}

/** Made-up lessons as the Baukasten stores them: every task block as it comes from the toolbox, a teacher page, a picture. */
async function bibliothek() {
  const { createServer: vite } = await import('vite');
  const v = await vite({ configFile: false, root: WURZEL, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true } });
  try {
    const { createBlock, createPage } = await v.ssrLoadModule('/src/model/ops.ts');
    const { demoLibrary } = await v.ssrLoadModule('/src/demo/demoLibrary.ts');
    const { DIGITAL_TASKS } = await v.ssrLoadModule('/src/share/grade.ts');
    const { neueSperre, CODE_LAENGE } = await v.ssrLoadModule('/src/sperre/sperre.ts');
    const lib = demoLibrary();
    const modul = { ...lib.modules[0], id: 'm-test', title: 'Testmodul', subject: 'Geographie', grade: 9 };
    const vorlage = lib.lessons.find((l) => l.doc.pages.length > 0);
    const arten = [...DIGITAL_TASKS];
    const blatt = (type, title, blocks) => ({ ...createPage(), type, title, blocks });
    const seiten = [blatt('lehrkraft', 'Geheim: Nur für die Lehrkraft', [createBlock('text')])];
    for (let i = 0; i < arten.length; i += 2) seiten.push(blatt('arbeitsblatt', arten.slice(i, i + 2).join(' und '), arten.slice(i, i + 2).map((t) => createBlock(t))));
    seiten.push(blatt('arbeitsblatt', 'Mit Bild', [createBlock('image', { image: 'i-test' })]));
    const stunde = (id, number, title, pages) => ({ ...vorlage, id, moduleId: modul.id, number, title, takenOut: undefined, updatedAt: 1000 + number, doc: { ...vorlage.doc, pages } });
    const daten = {
      [`modul:${modul.id}`]: modul,
      'stunde:s-alle': stunde('s-alle', 1, 'Alle Aufgaben', seiten),
      'stunde:s-zwei': stunde('s-zwei', 2, 'Klimazonen der Erde', [blatt('arbeitsblatt', 'Klimazonen', [createBlock('gap', { text: 'In den [[Tropen]] ist es warm.' }), createBlock('open')])]),
      'stunde:s-leer': stunde('s-leer', 3, 'Noch ohne Blatt', []),
    };
    const code = '2468111111'.slice(0, CODE_LAENGE);
    return { daten: JSON.parse(JSON.stringify(daten)), arbeiten: arten, code, sperre: await neueSperre(code) };
  } finally {
    await v.close();
  }
}

const KV = () => {
  const db = () =>
    new Promise((ok, nein) => {
      const r = indexedDB.open('arbeitsblatt-baukasten');
      r.onupgradeneeded = () => r.result.createObjectStore('daten');
      r.onsuccess = () => ok(r.result);
      r.onerror = () => nein(r.error);
    });
  /** Writes into the Baukasten's storage (null deletes). */
  window.__baukasten = async (daten, bild) => {
    let blob = null;
    if (bild) {
      const c = document.createElement('canvas');
      c.width = c.height = 40;
      c.getContext('2d').fillRect(0, 0, 40, 40);
      blob = await new Promise((r) => c.toBlob(r));
    }
    const d = await db();
    const t = d.transaction('daten', 'readwrite');
    const s = t.objectStore('daten');
    for (const [k, v] of Object.entries(daten)) v === null ? s.delete(k) : s.put(v, k);
    if (blob) s.put(blob, bild);
    await new Promise((ok, nein) => ((t.oncomplete = ok), (t.onerror = t.onabort = () => nein(t.error ?? new Error('Speichern abgebrochen')))));
    d.close();
  };
  /** Everything in it but the pictures and the lock, as text. */
  window.__baukastenInhalt = async () => {
    const d = await db();
    const s = d.transaction('daten').objectStore('daten');
    const warte = (r) => new Promise((ok) => (r.onsuccess = () => ok(r.result)));
    const [k, v] = await Promise.all([warte(s.getAllKeys()), warte(s.getAll())]);
    d.close();
    return JSON.stringify(k.map((x, i) => [x, v[i]]).filter(([x]) => !/^(img:|geraet:)/.test(x)));
  };
};

/** Stage 9: the teacher's own worksheets, each with what is written on it, behind the Baukasten's code. */
async function etappe9(browser, name, pdfBytes) {
  const bib = await bibliothek();
  for (const geraet of ['ipad-quer', 'ipad-hoch', 'mac'].filter((g) => !process.env.GERAET || g === process.env.GERAET)) {
    const { ctx, p } = await neueSeite(browser, name, geraet, {}, true);
    p.setDefaultTimeout(10000);
    await ctx.addInitScript(KV);
    const f0 = async () => flaeche(p);
    const zeichne = async (dy = 0) => {
      // a tap on the pen already in hand opens its palette
      if ((await p.evaluate(() => document.querySelector('.ul-app').dataset.stift)) !== 'stift') await p.click('.ul-leiste [data-werkzeug="stift"]');
      const f = await f0();
      await p.evaluate((pt) => window.__strich(pt, { typ: 'pen', id: 2 }), Array.from({ length: 12 }, (_, i) => [f.x + f.b * 0.4 + i * 10, f.y + 330 + dy + (i % 3) * 6]));
      await warte(p, 500);
    };
    const striche = () => p.evaluate(() => window.__striche());
    const liste = async () => {
      if (!(await p.locator('.ul-blatt-knopf').count())) await p.click('[data-werkzeug="seiten"]');
      await p.click('.ul-blatt-knopf');
    };
    const oeffne = async (id) => {
      await liste();
      await p.click(`.ul-bw-zeile[data-blatt="${id}"]`);
      await p.waitForSelector('.ul-bw', { state: 'detached' });
      await warte(p, 700);
    };

    await laden(p);
    // a device without lessons says where they are
    await liste();
    await p.waitForSelector('.ul-bw-leer');
    await warte(p, 300);
    pruefe(p.__wo, (await p.locator('.ul-bw-leer').textContent()).includes('Labor: Unterricht'), 'leere Auswahl sagt nicht, wo die Stunden sind');
    await foto(p, 'l9-1-leer');
    await p.keyboard.press('Escape');
    pruefe(p.__wo, (await p.locator('.ul-bw').count()) === 0, 'Esc schließt die Auswahl nicht');
    await zeichne();
    const beispiel = await striche();
    pruefe(p.__wo, beispiel === 1, `Beispielblatt: ${beispiel} Striche statt 1`);

    await p.evaluate(({ d }) => window.__baukasten(d, 'img:i-test'), { d: bib.daten });
    const vorher = await p.evaluate(() => window.__baukastenInhalt());
    await liste();
    await p.waitForSelector('.ul-bw-modul');
    await warte(p, 300);
    pruefe(p.__wo, (await p.locator('.ul-bw-zeile').count()) === 3, `Auswahl zeigt ${await p.locator('.ul-bw-zeile').count()} Zeilen statt Beispiel und 2 Stunden`);
    await foto(p, 'l9-2-auswahl');
    await p.fill('.ul-bw-suche input', 'klima geo');
    pruefe(p.__wo, (await p.locator('.ul-bw-zeile').allTextContents()).join().includes('Klimazonen') && (await p.locator('.ul-bw-zeile').count()) === 1, 'Suche findet nicht genau die eine Stunde');
    await p.fill('.ul-bw-suche input', 'xyz');
    pruefe(p.__wo, (await p.locator('.ul-bw-leer').textContent()) === 'Kein Blatt gefunden.', 'leere Suche ohne Hinweis');
    await p.keyboard.press('Escape');

    // every task of the toolbox, as printed; the teacher's page never
    await oeffne('s-alle');
    pruefe(p.__wo, (await striche()) === 0, 'Striche vom Beispielblatt liegen auf dem eigenen Blatt');
    if (!(await p.locator('[data-mini]').count())) await p.click('[data-werkzeug="seiten"]');
    const minis = await p.locator('[data-mini]').evaluateAll((els) => els.map((e) => e.dataset.mini));
    const anzahl = Math.ceil(bib.arbeiten.length / 2) + 1;
    pruefe(p.__wo, minis.filter((m) => m.startsWith('blatt-')).length === anzahl && !minis.includes('blatt-0'), `Seiten: ${minis.join(' ')}`);
    pruefe(p.__wo, !(await p.evaluate(() => document.body.innerHTML)).includes('Geheim:'), 'Die Seite für die Lehrkraft ist zu sehen');
    await werkzeugAusMenue(p, 'text');
    const getippt = {};
    for (const m of minis.filter((x) => x.startsWith('blatt-'))) {
      if (!(await p.locator(`[data-mini="${m}"]`).count())) await p.click('[data-werkzeug="seiten"]');
      await p.click(`[data-mini="${m}"]`);
      await p.waitForSelector(`.ul-seite[data-seite="${m}"] .ws-page, .ul-seite[data-seite="${m}"] .ul-block`, { timeout: 8000 }).catch(() => finde(p.__wo, `${m} nicht zu sehen`));
      await warte(p, 450);
      // places to write a word in must have a field; ticks, lines to draw and cards are for the pencil
      const ohne = await p.evaluate((m) => {
        const s = document.querySelector(`.ul-seite[data-seite="${m}"]`);
        return [...s.querySelectorAll(':is(.ws-blank, .ws-blank-lg, .ws-wline, .ws-ex-line, .ws-lines)[data-slot], .ws-syntax-row > [data-slot], .ws-order-box[data-slot]')].filter((e) => !e.querySelector('.ul-eingabe')).map((e) => `${e.className} ${e.dataset.slot}`);
      }, m);
      pruefe(p.__wo, ohne.length === 0, `${m}: Stellen ohne Feld: ${ohne.join(', ')}`);
      const doppelt = await p.evaluate((m) => {
        const k = [...document.querySelectorAll(`.ul-seite[data-seite="${m}"] .ul-eingabe`)].map((e) => e.dataset.stelle);
        return k.filter((x, i) => k.indexOf(x) !== i);
      }, m);
      pruefe(p.__wo, doppelt.length === 0, `${m}: Schlüssel doppelt: ${doppelt.join(', ')}`);
      const felder = p.locator(`.ul-seite[data-seite="${m}"] .ul-eingabe:not(.is-name)`);
      const n = await felder.count();
      for (let i = 0; i < n; i++) await felder.nth(i).evaluate((e, i) => {
        Object.getOwnPropertyDescriptor(e.constructor.prototype, 'value').set.call(e, e.classList.contains('is-kasten') ? String((i % 9) + 1) : 'Wort ' + (i + 1));
        e.dispatchEvent(new Event('input', { bubbles: true }));
      }, i);
      getippt[m] = n;
      if (geraet !== 'mac') await foto(p, `l9-3-${m}`);
    }
    pruefe(p.__wo, Object.values(getippt).reduce((a, b) => a + b, 0) > 40, `nur ${JSON.stringify(getippt)} Felder`);
    pruefe(p.__wo, await p.evaluate(() => [...document.querySelectorAll('.ul-seite .ws-page img, .ul-seite .ul-block img')].some((i) => i.naturalWidth === 40)), 'Bild der Stunde fehlt auf dem Blatt');
    const erste = minis.find((m) => m.startsWith('blatt-'));
    if (!(await p.locator(`[data-mini="${erste}"]`).count())) await p.click('[data-werkzeug="seiten"]');
    await p.click(`[data-mini="${erste}"]`);
    await warte(p, 400);
    await zeichne();
    pruefe(p.__wo, (await striche()) === 1, 'Strich auf dem eigenen Blatt fehlt');

    // another lesson with a PDF of its own, then back: each sheet has its own ink, text and PDFs
    await oeffne('s-zwei');
    pruefe(p.__wo, (await striche()) === 0 && (await p.locator('.ul-getippt').count()) === 0, 'Geschriebenes ist auf das andere Blatt mitgekommen');
    await p.setInputFiles('input[type=file][accept*="pdf"]', { name: 'karte.pdf', mimeType: 'application/pdf', buffer: pdfBytes });
    await p.waitForSelector('.ul-hinweis:has-text("öffnet")', { state: 'detached', timeout: 10000 }).catch(() => {});
    await warte(p, 900);
    await zeichne(20);
    await oeffne('beispiel');
    pruefe(p.__wo, (await striche()) === 1, 'Beispielblatt hat seinen Strich verloren');
    await oeffne('s-alle');
    pruefe(p.__wo, (await striche()) === 1, 'eigenes Blatt hat seinen Strich verloren');
    const texte = () => p.evaluate((m) => [...document.querySelectorAll(`.ul-seite[data-seite="${m}"] :is(.ul-getippt, .ul-eingabe):not(.is-name)`)].map((e) => e.value ?? e.textContent).filter(Boolean).length, erste);
    pruefe(p.__wo, (await texte()) === getippt[erste], `Getipptes: ${await texte()} statt ${getippt[erste]}`);
    pruefe(p.__wo, (await p.locator('.ul-seite.is-pdf, [data-mini^="pdf-"]').count()) === 0, 'PDF vom anderen Blatt ist mitgekommen');
    await foto(p, 'l9-4-zurueck');

    // a reload comes back to the own sheet
    await laden(p);
    pruefe(p.__wo, (await striche()) === 1 && (await texte()) === getippt[erste], 'nach dem Neuladen ist nicht das eigene Blatt offen');

    // changed in the Baukasten since: the written-on version stays until the new one is taken; typed text stays with its tasks
    const geaendert = structuredClone(bib.daten['stunde:s-alle']);
    geaendert.updatedAt = 9999;
    geaendert.doc.pages[1].title = 'Neuer Titel';
    await p.evaluate((d) => window.__baukasten({ 'stunde:s-alle': d }), geaendert);
    await laden(p);
    pruefe(p.__wo, !(await p.locator('.ul-inhalt').first().textContent()).includes('Neuer Titel'), 'beschriebenes Blatt hat sich unter der Tinte geändert');
    pruefe(p.__wo, (await p.locator('.ul-hinweis').textContent().catch(() => ''))?.includes('neue Fassung'), 'kein Hinweis auf die neue Fassung');
    await liste();
    await p.waitForSelector('.ul-bw-neuer');
    await warte(p, 300);
    await foto(p, 'l9-5-neue-fassung');
    await p.click('.ul-bw-neuer button');
    await p.click('.ul-bw-neuer button');
    await warte(p, 900);
    pruefe(p.__wo, (await p.locator('.ul-inhalt').first().textContent()).includes('Neuer Titel'), 'neue Fassung nicht genommen');
    pruefe(p.__wo, (await striche()) === 1 && (await texte()) === getippt[erste], 'neue Fassung hat Geschriebenes verloren');

    // the lab only reads the Baukasten
    const danach = JSON.parse(await p.evaluate(() => window.__baukastenInhalt()));
    pruefe(p.__wo, JSON.stringify(danach.map(([k, v]) => [k, k === 'stunde:s-alle' ? null : v])) === JSON.stringify(JSON.parse(vorher).map(([k, v]) => [k, k === 'stunde:s-alle' ? null : v])), 'das Labor hat im Speicher des Baukastens etwas geändert');

    // the lesson is gone from the Baukasten: what was written on is still to be found
    await p.evaluate(() => window.__baukasten({ 'stunde:s-alle': null }));
    await oeffne('beispiel');
    await liste();
    await p.waitForSelector('.ul-bw-modul:has-text("Nicht mehr im Baukasten")', { timeout: 4000 }).catch(() => finde(p.__wo, 'gelöschte, beschriebene Stunde ist nicht mehr zu finden'));
    await warte(p, 200);
    await foto(p, 'l9-6-nicht-mehr');
    await p.click('.ul-bw-zeile[data-blatt="s-alle"]');
    await warte(p, 700);
    pruefe(p.__wo, (await striche()) === 1, 'beschriebenes Blatt einer gelöschten Stunde öffnet nicht');

    // Neu beginnen clears only this sheet
    await p.click('.ul-labor-chip');
    await p.click('.ul-labor-teil button:has-text("Neu beginnen")');
    await p.click('button:has-text("Alles löschen")');
    await warte(p, 900);
    pruefe(p.__wo, (await p.locator('.ul-hinweis').textContent().catch(() => ''))?.includes('gelöscht'), 'keine Meldung nach Neu beginnen');
    await oeffne('s-zwei');
    pruefe(p.__wo, (await striche()) === 1, 'Neu beginnen hat das andere Blatt geleert');
    if (!(await p.locator('[data-mini]').count())) await p.click('[data-werkzeug="seiten"]');
    pruefe(p.__wo, (await p.locator('[data-mini^="pdf-"]').count()) === 3, 'Neu beginnen hat das PDF des anderen Blatts genommen');

    // the Baukasten's code: before an own sheet at the start and before the list
    await p.evaluate((s) => window.__baukasten({ 'geraet:sperre': s }), bib.sperre);
    await p.goto(URL);
    await p.waitForSelector('.sperre');
    await warte(p, 400);
    pruefe(p.__wo, (await p.locator('.ul-seite').count()) === 0, 'hinter dem Code liegt das Blatt schon offen');
    await foto(p, 'l9-7-code');
    await p.click('.sperre button:has-text("Beispielblatt zeigen")');
    await p.waitForSelector('.ul-flaeche .ul-seite');
    await warte(p, 400);
    pruefe(p.__wo, !(await p.locator('.ul-inhalt').first().textContent()).includes('Klimazonen'), 'ohne Code ist das eigene Blatt offen');
    await liste();
    await p.waitForSelector('.sperre');
    pruefe(p.__wo, (await p.locator('.ul-bw').count()) === 0, 'Auswahl ohne Code offen');
    const vorTasten = await striche();
    await p.evaluate(() => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true })));
    pruefe(p.__wo, (await striche()) === vorTasten, 'Tasten wirken hinter der Sperre');
    const tippe = async (c) => {
      await p.fill('.sperre-code', c);
      await warte(p, 900);
    };
    await tippe('0'.repeat(bib.code.length));
    pruefe(p.__wo, (await p.locator('.sperre-meldung').textContent()).includes('stimmt nicht') && (await p.locator('.ul-bw').count()) === 0, 'falscher Code öffnet oder meldet nichts');
    await p.click('.sperre button:has-text("Abbrechen")');
    pruefe(p.__wo, (await p.locator('.sperre').count()) === 0 && (await p.locator('.ul-bw').count()) === 0, 'Abbrechen schließt den Code nicht');
    await liste();
    await tippe(bib.code);
    await p.waitForSelector('.ul-bw', { timeout: 4000 }).catch(() => finde(p.__wo, 'richtiger Code öffnet die Auswahl nicht'));
    await p.click('.ul-bw-zeile[data-blatt="s-zwei"]').catch(() => {});
    await warte(p, 600);
    pruefe(p.__wo, (await p.locator('.ul-inhalt').first().textContent()).includes('Klimazonen'), 'eigenes Blatt öffnet nach dem Code nicht');
    await foto(p, 'l9-8-nach-code');
    // used just now: no code again
    await liste();
    pruefe(p.__wo, (await p.waitForSelector('.ul-bw', { timeout: 3000 }).then(() => true, () => false)) && (await p.locator('.sperre').count()) === 0, 'Code wird im laufenden Gebrauch noch einmal verlangt');
    await p.keyboard.press('Escape');
    // put aside for a while: a short time nothing happens, after a long one the code comes, without a way around it
    const weg = (minuten) =>
      p.evaluate((ms) => {
        const setze = (v) => {
          Object.defineProperty(document, 'visibilityState', { get: () => v, configurable: true });
          document.dispatchEvent(new Event('visibilitychange'));
        };
        setze('hidden');
        const jetzt = Date.now;
        Date.now = () => jetzt() + ms;
        setze('visible');
      }, minuten * 60_000);
    await weg(5);
    await warte(p, 400);
    pruefe(p.__wo, (await p.locator('.sperre').count()) === 0, 'Code schon nach fünf Minuten Pause');
    await weg(16);
    await p.waitForSelector('.sperre', { timeout: 3000 }).catch(() => finde(p.__wo, 'nach langer Pause fragt das eigene Blatt nicht nach dem Code'));
    pruefe(p.__wo, (await p.locator('.sperre button.btn').count()) === 0 && !(await p.locator('.ul-seite').first().isVisible()), 'hinter dem Code ist das Blatt zu sehen oder zu umgehen');
    await tippe(bib.code);
    pruefe(p.__wo, (await p.locator('.sperre').count()) === 0 && (await striche()) === 1, 'nach der Pause ist das Blatt nicht wieder da');
    pruefe(p.__wo, (await p.evaluate(() => window.__fehler)).length === 0, 'CSP: ' + (await p.evaluate(() => window.__fehler)).join(', '));
    await ctx.close();
  }
}

const browsers = [
  ['chromium', chromium],
  ['webkit', webkit],
].filter(([n]) => !NUR || NUR.includes(n));
let pdfBytes = null;
try {
  const c = await chromium.launch();
  pdfBytes = await testPdf(c);
  await c.close();
  writeFileSync(join(ORDNER, 'test.pdf'), pdfBytes);
  for (const [name, typ] of browsers) {
    const b = await typ.launch();
    try {
      await lauf(b, name, pdfBytes);
    } catch (e) {
      finde(name, `abgebrochen: ${e.stack ?? e}`);
    }
    await b.close();
  }
} finally {
  server.close();
}
for (const f of fehlend) if (!/favicon/.test(f)) finde('Server', `nicht gefunden: ${f}`);
console.log(`${bilder.length} Bilder in ${ORDNER}`);
if (befunde.length) {
  console.log(`\n${befunde.length} Befunde:`);
  for (const b of befunde) console.log('- ' + b);
  process.exit(1);
}
console.log('Keine Befunde.');
