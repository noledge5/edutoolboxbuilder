// Walkthrough of the Baukasten with Playwright, run in CI on every push: the sample library of `npm run demo`
// (src/demo), on a Mac screen and an iPad held both ways. It opens the overview, a module, the year plan, a lesson and the
// Figurenrunde Englisch 5 with a Figurenbogen (on the Mac with a portrait from the image model, played by the walkthrough),
// and on the Mac also the shortcut list, the search, the print dialog and „Mit KI bauen“ with a broken answer pasted
// (the error box must offer the repair request; nothing is sent anywhere), a new Klassenarbeit from the module, and in
// the year plan a module dragged to another place and longer, then taken back with ⌘Z, and in the module a lesson
// dragged to the top and one moved down with the keyboard, both taken back. Every screen is checked for sideways
// scrolling, things sticking out to the right, pages that are too full and errors in the console. On every device it
// then builds a sheet (scripts/baukasten-rundgang-bauen.mjs) from an empty page: a structure of the subject, writing with
// Tab and Enter, „+“ and "/", pulling lines and width, gaps by tapping, the pages as small pictures; and it presents a lesson (scripts/baukasten-rundgang-praesentieren.mjs): turning slides, pencil, mouse and finger,
// Rückgängig, a blank board, the Mitschrift saved while writing, kept and opened again after reloading, „Weiter, wo du
// warst?“ after a reload while presenting, the Referentenansicht.
// Chromium runs all of it. WebKit (the engine of Safari) runs the screens of every device, the Figurenrunde and
// Präsentieren; the Mac's long tour stays in Chromium (Playwright's WebKit keeps no files in the browser's storage, so
// audio and pictures fail there, and it would add a good minute). BK_ENGINE=chromium or BK_ENGINE=webkit runs one of
// them (default: chromium,webkit); WebKit needs `npx playwright install webkit` once. BK_GERAET=mac (or ipad-quer, ipad)
// runs only these devices, e.g. several runs side by side.
// `npm run rundgang:baukasten [ordner]` starts its own demo server on port 5191, or on BK_PORT (two runs at once need
// two ports and two folders); BK_URL points at a running demo dev server instead (`npm run demo`: the walkthrough
// writes its lessons through the app's modules, which a built app does not offer). Screenshots go to the folder
// (default: the system's temp folder), WebKit's start with "webkit-". Exit code 1 on findings; known ones (each with a
// TODO in the code) are listed but do not fail the run. A step that breaks off is a finding with a picture
// (…-abbruch.png); the other devices and engines still run.
import { createRequire } from "node:module";
import { mkdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { bauen, ruck } from "./baukasten-rundgang-bauen.mjs";
import { praesentieren, schliessen } from "./baukasten-rundgang-praesentieren.mjs";
import { schueler } from "./baukasten-rundgang-schueler.mjs";

const require = createRequire(import.meta.url);
const { chromium, webkit } = require("playwright");
const ORDNER = process.argv[2] || join(tmpdir(), "baukasten-rundgang");
const PORT = Number(process.env.BK_PORT || 5191);
const BROWSER = { chromium, webkit };
const ENGINES = [...new Set((process.env.BK_ENGINE || "chromium,webkit").split(",").map((e) => e.trim()).filter(Boolean))];
if (!ENGINES.length) throw new Error("BK_ENGINE: keine Engine (chromium, webkit)");
for (const e of ENGINES) if (!Object.hasOwn(BROWSER, e)) throw new Error(`BK_ENGINE: „${e}“ gibt es nicht (chromium, webkit)`);
if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) throw new Error(`BK_PORT: „${process.env.BK_PORT}“ ist kein Port`);
const GERAETE = [
  ["mac", 1280, 800],
  ["ipad-quer", 1180, 820],
  ["ipad", 820, 1180],
];
/** Every device in every engine, engine by engine. */
const NUR = (process.env.BK_GERAET || "").split(",").filter(Boolean);
const LAEUFE = ENGINES.flatMap((engine) => GERAETE.filter(([g]) => !NUR.length || NUR.includes(g)).map((g) => [engine, ...g]));
if (!LAEUFE.length) throw new Error(`BK_GERAET: „${process.env.BK_GERAET}“ gibt es nicht (${GERAETE.map(([g]) => g).join(", ")})`);
const MODUL = "demo-geo9-m1";
/** A short tone as a WAV file (8 kHz, 16 bit, mono) for the Materialpool. */
function ton(seconds = 2, rate = 8000) {
  const n = seconds * rate;
  const b = Buffer.alloc(44 + n * 2);
  b.write("RIFF", 0);
  b.writeUInt32LE(36 + n * 2, 4);
  b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write("data", 36);
  b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 440 * i) / rate) * 8000), 44 + i * 2);
  return b;
}
const STUNDE = "demo-geo9-m1-s1";

/** Checks of one screen, run in the page. */
function pruefen() {
  const vw = innerWidth;
  const out = [];
  if (document.documentElement.scrollWidth > vw + 1) out.push("Seite scrollt seitwärts");
  const scrollt = (el) => {
    // html and body clip sideways on purpose, so only boxes inside the page count
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement)
      if (/auto|scroll|hidden|clip/.test(getComputedStyle(a).overflowX)) return true;
    return false;
  };
  for (const el of document.querySelectorAll("body *")) {
    if (el.closest("svg, [data-noprint-scroll]")) continue;
    const s = getComputedStyle(el);
    if (s.display === "none" || s.visibility === "hidden" || +s.opacity < 0.05) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1 || el.children.length) continue;
    const text = (el.innerText || "").trim();
    if (text && r.right > vw + 2 && !scrollt(el))
      out.push("ragt raus: " + el.tagName.toLowerCase() + " „" + text.slice(0, 30) + "“");
  }
  for (const w of document.querySelectorAll(".page-warn")) out.push("Seite zu voll: " + w.textContent.trim());
  return [...new Set(out)];
}

/** Errors of a page go into fehler: uncaught ones and errors in the console. */
function beobachten(page, fehler) {
  page.on("pageerror", (e) => fehler.push("Fehler: " + e.message));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const t = m.text();
    // the demo's server address is dead on purpose (no sync, no handouts)
    if (/127\.0\.0\.1:9|ERR_CONNECTION_REFUSED|Failed to load resource/.test(t)) return;
    fehler.push("Konsole: " + t.slice(0, 200));
  });
}

async function main() {
  let server = null;
  let url = process.env.BK_URL;
  if (!url) {
    const { createServer } = await import("vite");
    server = await createServer({ mode: "demo", server: { port: PORT, strictPort: true }, logLevel: "warn" });
    await server.listen();
    url = `http://localhost:${PORT}/`;
  }
  mkdirSync(ORDNER, { recursive: true });
  const alleFunde = [];
  /** Real bugs the walkthrough knows and leaves for later (each with a TODO in the code): listed, no failure. */
  const bekannt = [];
  const browsers = {};
  try {
    // All engines first, so a missing one shows at once and not after the others.
    for (const e of ENGINES) browsers[e] = await BROWSER[e].launch();
    for (const [engine, geraet, w, h] of LAEUFE) {
      const browser = browsers[engine];
      // WebKit's pictures and findings start with "webkit-"; Chromium's are named as before.
      const vorsatz = engine === "chromium" ? "" : `${engine}-`;
      const funde = [];
      const ctx = await browser.newContext({ viewport: { width: w, height: h } });
      const page = await ctx.newPage();
      const fehler = [];
      beobachten(page, fehler);
      let n = 0;
      const schau = async (name) => {
        await page.waitForTimeout(400);
        const f = [...(await page.evaluate(pruefen)), ...fehler.splice(0)];
        await page.screenshot({ path: join(ORDNER, `${vorsatz}${geraet}-${String(++n).padStart(2, "0")}-${name}.png`) });
        for (const x of f) funde.push(`${geraet} ${name}: ${x}`);
        console.log(`${f.length ? "✗" : "✓"} ${vorsatz}${geraet} ${name}${f.length ? " – " + f.join("; ") : ""}`);
      };
      const zu = async (hash, warte) => {
        await page.goto(url + hash);
        await page.waitForSelector(warte, { timeout: 20000 });
      };

      try {
        await zu("#/", ".board-main");
        await page.waitForSelector(".board-modules", { timeout: 20000 });
        await schau("uebersicht");
        await zu(`#/modul/${MODUL}`, ".mod-main");
        await schau("modul");
        await zu("#/jahresplan?fach=Geographie&klasse=9", ".yp");
        await schau("jahresplan");
        await zu(`#/stunde/${STUNDE}`, ".page-frame [data-page-body]");
        // the editor moves blocks of a too full page on; give it a moment
        await page.waitForTimeout(1500);
        await schau("stunde");


        // The Mac's long tour only in Chromium (see the top of this file).
        if (geraet === "mac" && engine === "chromium") {
          const dialog = page.locator('[role="dialog"]');
          const offen = async (name) => {
            await dialog.first().waitFor({ state: "visible", timeout: 10000 });
            await schau(name);
            await page.keyboard.press("Escape");
            await dialog.first().waitFor({ state: "hidden", timeout: 5000 }).catch(() => {
              funde.push(`${geraet} ${name}: Esc schließt den Dialog nicht`);
            });
          };
          await page.locator("body").click({ position: { x: 5, y: 400 } });
          await page.keyboard.press("?");
          await offen("tastenkuerzel");

          await page.keyboard.press("ControlOrMeta+k");
          await dialog.first().waitFor({ state: "visible", timeout: 10000 });
          await page.keyboard.type("Klima");
          await page.waitForTimeout(500);
          await offen("suche");

          await page.getByRole("button", { name: "Drucken / PDF" }).click();
          await offen("drucken");

          await page.locator("button.menu-claude").click();
          await page.getByRole("menuitem", { name: "Mit KI bauen …" }).click();
          await dialog.first().waitFor({ state: "visible", timeout: 10000 });
          const feld = page.locator('textarea[aria-label="Antwort aus dem Chat"]');
          await feld.waitFor({ state: "visible", timeout: 10000 });
          await feld.fill('{ "format": "arbeitsblatt-baukasten-paket", "stunden": [ { "titel": "Klima" ');
          await page.getByRole("button", { name: "Antwort einlesen" }).click();
          const reparatur = page.getByRole("button", { name: "Reparatur-Auftrag kopieren" });
          await reparatur.waitFor({ state: "visible", timeout: 5000 }).catch(() => {
            funde.push(`${geraet} ki: kaputte Antwort ohne „Reparatur-Auftrag kopieren“`);
          });
          await offen("ki-kaputte-antwort");

          // Klassenarbeit from the module: a new lesson opens with „Mit KI bauen“ set to Klassenarbeit
          await zu(`#/modul/${MODUL}`, ".mod-main");
          await page.getByRole("button", { name: "Modul", exact: true }).click();
          await page.getByRole("menuitem", { name: "Klassenarbeit mit KI …" }).click();
          await dialog.first().waitFor({ state: "visible", timeout: 15000 });
          const ka = await page.getByRole("radio", { name: "Klassenarbeit" }).getAttribute("aria-checked").catch(() => null);
          if (ka !== "true") funde.push(`${geraet} klassenarbeit: „Klassenarbeit“ ist nicht gewählt`);
          if (!(await page.getByText("Was geprüft wird").isVisible())) funde.push(`${geraet} klassenarbeit: die Kompetenzen fehlen`);
          await offen("klassenarbeit");

          // Year plan: drag module 3 to the top by its grip, drag the end of module 1 one week on, take both back
          await zu("#/jahresplan?fach=Geographie&klasse=9", ".yp-strip");
          const reihe = () =>
            page.$$eval(".yp-row-head", (els) =>
              els
                .map((h) => [+getComputedStyle(h).gridRowStart, h.querySelector(".yp-row-name").textContent])
                .sort((a, b) => a[0] - b[0])
                .map((x) => x[1])
                .join(" | "),
            );
          const vorher = await reihe();
          const griff = await page.getByRole("button", { name: /^Modul 3 .* verschieben$/ }).boundingBox();
          const oben = await page.locator(".yp-row-head").first().evaluate((h) => h.parentElement.parentElement.getBoundingClientRect().top + 52);
          await page.mouse.move(griff.x + griff.width / 2, griff.y + griff.height / 2);
          await page.mouse.down();
          await page.mouse.move(griff.x + griff.width / 2, oben, { steps: 8 });
          await page.mouse.up();
          const gezogen = await reihe();
          if (gezogen.split(" | ")[0] !== vorher.split(" | ")[2]) funde.push(`${geraet} jahresplan: Modul 3 lässt sich nicht nach oben ziehen (${gezogen})`);
          // the rows glide to their new place first
          await page.waitForTimeout(400);
          const erstes = gezogen.split(" | ")[0];
          const dauer = page.getByRole("slider", { name: new RegExp("^Dauer von Modul \\d+ „" + erstes) });
          const vorWochen = Number(await dauer.getAttribute("aria-valuenow"));
          const rand = await dauer.boundingBox();
          const woche = await page.locator(".yp-ticks").evaluate((el) => el.getBoundingClientRect().width / +getComputedStyle(el.parentElement).getPropertyValue("--weeks"));
          await page.mouse.move(rand.x + rand.width / 2, rand.y + rand.height / 2);
          await page.mouse.down();
          await page.mouse.move(rand.x + rand.width / 2 + woche, rand.y + rand.height / 2, { steps: 6 });
          await page.mouse.up();
          const laenger = Number(await dauer.getAttribute("aria-valuenow"));
          if (laenger !== vorWochen + 1) funde.push(`${geraet} jahresplan: der Rand verlängert nicht um eine Woche (${vorWochen} → ${laenger})`);
          await schau("jahresplan-gezogen");
          await page.keyboard.press("ControlOrMeta+z");
          await page.keyboard.press("ControlOrMeta+z");
          await page.waitForTimeout(300);
          const zurueck = await reihe();
          if (Number(await dauer.getAttribute("aria-valuenow")) !== vorWochen) funde.push(`${geraet} jahresplan: ⌘Z nimmt die längere Dauer nicht zurück`);
          if (zurueck !== vorher) funde.push(`${geraet} jahresplan: ⌘Z stellt die Reihenfolge nicht wieder her (${zurueck})`);

          // Kompetenzen im Jahr: areas × modules of English 6 with gaps, printed on A4
          await zu("#/jahresplan?fach=Englisch&klasse=6", ".ky-table");
          const bereiche = await page.locator(".ky-table tbody tr").count();
          const luecken = await page.locator(".ky-table tr.is-gap").count();
          if (bereiche < 12 || !luecken) funde.push(`${geraet} jahresplan: „Kompetenzen im Jahr“ zeigt nicht die Bereiche des Bildungsplans mit Lücken (${bereiche} Zeilen, ${luecken} Lücken)`);
          await page.locator(".ky").scrollIntoViewIfNeeded();
          await schau("jahresplan-kompetenzen");
          await page.getByRole("button", { name: "Kompetenzen drucken" }).click();
          await page.waitForSelector(".page-frame .ky-ptable");
          await schau("jahresplan-kompetenzen-druck");
          await page.getByRole("button", { name: "Zurück zum Jahresplan" }).click();
          await page.waitForSelector(".ky-table");

          // Gemeinsam planen (B1): a code for the colleagues of Englisch 6, then off again on this device
          await zu("#/jahresplan?fach=Englisch&klasse=6", ".board-actions");
          await page.getByRole("button", { name: "Gemeinsam planen" }).click();
          await page.locator("#gm-name").fill("Rundgang");
          await page.getByRole("button", { name: "Code für die Kolleg:innen" }).click();
          await page.waitForSelector(".gm-dialog .pair-qr", { timeout: 5000 }).catch(() => funde.push(`${geraet} gemeinsam: kein Code mit QR für die Kolleg:innen`));
          // B3: the room syncs at once (the demo has no server, so it says offline)
          await page.waitForSelector(".gm-dialog .gm-sync .auto-sync-status:not(.is-laeuft)", { timeout: 8000 }).catch(() => funde.push(`${geraet} gemeinsam: kein Stand des Abgleichs im Dialog`));
          // B4: a KI-Schlüssel for the colleagues; „Schlüssel teilen“ only with a key typed in
          await page.locator(".gm-dialog .gm-key > summary").click();
          const teilen = page.getByRole("button", { name: "Schlüssel teilen" });
          if (!(await teilen.count()) || !(await teilen.isDisabled())) funde.push(`${geraet} gemeinsam: „Schlüssel teilen“ fehlt oder geht ohne Schlüssel`);
          await schau("jahresplan-gemeinsam");
          await page.locator(".gm-dialog .gm-key").scrollIntoViewIfNeeded();
          await schau("jahresplan-gemeinsam-schluessel");

          // Meine Fassung (B1): in a lesson of the shared curriculum made, changed, switched to the shared one, deleted
          await page.getByRole("button", { name: "Fertig" }).click();
          await zu("#/stunde/demo-eng6-m1-s2", ".ed-mine");
          await page.waitForTimeout(800);
          const bloecke = () => page.locator(".page-frame [data-block-id]").count();
          const gemeinsamAnfang = await bloecke();
          await page.getByRole("radio", { name: "Meine Fassung anlegen" }).click();
          await page.waitForSelector(".ed-mine.is-mine", { timeout: 5000 }).catch(() => funde.push(`${geraet} meine fassung: lässt sich nicht anlegen`));
          await page.locator(".page-frame [data-block-id]").first().click();
          await page.keyboard.press("Delete");
          await page.waitForTimeout(600);
          if ((await bloecke()) !== gemeinsamAnfang - 1) funde.push(`${geraet} meine fassung: ein Baustein lässt sich nicht löschen`);
          await schau("stunde-meine-fassung");
          await page.getByRole("radio", { name: "Gemeinsame Stunde" }).click();
          await page.waitForTimeout(600);
          if ((await bloecke()) !== gemeinsamAnfang) funde.push(`${geraet} meine fassung: die gemeinsame Stunde hat sich mit geändert`);
          await page.getByRole("radio", { name: "Meine Fassung" }).click();
          await page.waitForSelector(".ed-mine.is-mine", { timeout: 5000 });
          page.once("dialog", (d) => d.accept());
          await page.getByRole("button", { name: "Meine Fassung löschen" }).click();
          await page.waitForTimeout(600);
          if ((await page.locator(".ed-mine.is-mine").count()) || (await bloecke()) !== gemeinsamAnfang) funde.push(`${geraet} meine fassung: Löschen wirkt nicht`);
          await zu("#/jahresplan?fach=Englisch&klasse=6", ".board-actions");
          await page.getByRole("button", { name: "Gemeinsam geplant" }).click();
          page.once("dialog", (d) => d.accept());
          await page.getByRole("button", { name: "Nicht mehr gemeinsam" }).click();
          await page.waitForTimeout(200);
          if (!(await page.getByRole("button", { name: "Gemeinsam planen" }).count())) funde.push(`${geraet} gemeinsam: „Nicht mehr gemeinsam“ wirkt nicht`);

          // Module: drag the last lesson to the top by its grip, move the first one down with the keyboard, take both back
          await zu(`#/modul/${MODUL}`, ".mod-lessons");
          const stunden = () => page.$$eval(".mod-lessons > li .lrow-title", (els) => els.map((e) => e.value).join(" | "));
          const anfang = await stunden();
          const letzte = page.locator(".lrow-grip").last();
          await letzte.scrollIntoViewIfNeeded();
          const lg = await letzte.boundingBox();
          // to the top edge of the page and hold there: the page scrolls along up to the first lesson
          const rand2 = await page.locator(".board").evaluate((b) => b.getBoundingClientRect().top + 16);
          await page.mouse.move(lg.x + lg.width / 2, lg.y + lg.height / 2);
          await page.mouse.down();
          await page.mouse.move(lg.x + lg.width / 2, lg.y - 20, { steps: 4 });
          await page.mouse.move(lg.x + lg.width / 2, rand2, { steps: 16 });
          await page.waitForTimeout(2000);
          await page.mouse.move(lg.x + lg.width / 2, rand2 + 2);
          await page.waitForTimeout(200);
          await page.mouse.up();
          await page.waitForTimeout(400);
          const oben2 = await stunden();
          if (oben2.split(" | ")[0] !== anfang.split(" | ").at(-1)) funde.push(`${geraet} modul: die letzte Stunde lässt sich nicht nach oben ziehen (${oben2})`);
          await schau("modul-gezogen");
          await page.locator(".lrow-grip").first().focus();
          await page.keyboard.press("ArrowDown");
          await page.waitForTimeout(300);
          if ((await stunden()).split(" | ")[1] !== oben2.split(" | ")[0]) funde.push(`${geraet} modul: Pfeil runter auf dem Griff verschiebt die Stunde nicht`);
          await page.keyboard.press("ControlOrMeta+z");
          await page.waitForTimeout(200);
          await page.keyboard.press("ControlOrMeta+z");
          await page.waitForTimeout(300);
          if ((await stunden()) !== anfang) funde.push(`${geraet} modul: ⌘Z stellt die Stunden nicht wieder her (${await stunden()})`);

          // Materialpool: take the second lesson out, put it back where it was
          const zweite = anfang.split(" | ")[1];
          await page.locator(".mod-lessons > li").nth(1).getByRole("button", { name: /in den Materialpool$/ }).click();
          await page.waitForTimeout(300);
          const ohne = await stunden();
          const imPool = await page.$$eval(".prow-title", (els) => els.map((e) => e.textContent));
          if (ohne.includes(zweite) || !imPool.includes(zweite)) funde.push(`${geraet} modul: „In den Materialpool“ nimmt die Stunde nicht heraus (${ohne} / Pool: ${imPool.join(", ")})`);
          await page.locator(".mod-pool").scrollIntoViewIfNeeded();
          await schau("modul-materialpool");
          await page.locator(".prow").filter({ hasText: zweite }).getByRole("button", { name: "Wieder einsetzen" }).click();
          await page.waitForTimeout(300);
          if ((await stunden()) !== anfang || (await page.locator(".mod-pool-lessons").count())) funde.push(`${geraet} modul: „Wieder einsetzen“ bringt die Stunde nicht an ihre Stelle (${await stunden()})`);

          // Materialpool with files: an audio file goes in, then into lesson 2 as „Hörverstehen“ that plays there
          await zu("#/modul/demo-eng6-m1", ".mod-pool");
          await page.locator(".mod-pool input[type=file]").setInputFiles({ name: "Dialogue at school.wav", mimeType: "audio/wav", buffer: ton() });
          await page.waitForSelector(".mrow.is-audio .audio-play", { timeout: 10000 }).catch(() => funde.push(`${geraet} materialpool: Die Audiodatei erscheint nicht im Materialpool`));
          await page.locator(".mod-pool").scrollIntoViewIfNeeded();
          await schau("modul-materialpool-dateien");
          await page.locator(".mrow.is-audio").getByRole("button", { name: "In eine Stunde …" }).click();
          await page.locator("#insert-lesson").selectOption({ index: 1 });
          await page.getByRole("button", { name: "Einfügen und öffnen" }).click();
          await page.waitForSelector(".ws-listen-play .audio-play", { timeout: 10000 }).catch(() => funde.push(`${geraet} materialpool: Die Stunde zeigt kein „Hörverstehen“ mit Abspielknopf`));
          await page.waitForTimeout(400);
          await schau("stunde-audio");

          // Materialpool in the editor: a task from the toolbox onto the sheet, and back into the pool
          const bausteine = () => page.locator(".canvas [data-block-id]").count();
          const poolEintraege = () => page.locator(".tb-group.is-pool .tb-item").count();
          const blattVorher = await bausteine();
          const poolVorher = await poolEintraege();
          await page.locator(".tb-group.is-pool .tb-item", { hasText: "Match the times" }).click();
          await page.waitForTimeout(300);
          if ((await bausteine()) !== blattVorher + 1) funde.push(`${geraet} materialpool: Die Aufgabe aus der Toolbox kommt nicht aufs Blatt`);
          await page.getByRole("button", { name: "In den Materialpool" }).first().click();
          await page.waitForTimeout(300);
          if ((await bausteine()) !== blattVorher || (await poolEintraege()) !== poolVorher + 1) funde.push(`${geraet} materialpool: „In den Materialpool“ nimmt den Baustein nicht vom Blatt in den Pool`);
          await page.locator(".tb-group.is-pool").scrollIntoViewIfNeeded();
          await schau("stunde-materialpool-toolbox");

          // Nachbereitung: Stunde 2 shows the one of Stunde 1 at the top; in the module it opens from the lesson row
          if (!(await page.locator(".ed-note.is-review").count())) funde.push(`${geraet} nachbereitung: Stunde 2 zeigt die Nachbereitung von Stunde 1 nicht oben`);
          await zu("#/modul/demo-eng6-m1", ".lrow-review");
          await page.locator(".lrow-review").first().click();
          await page.waitForSelector(".nb-dialog", { timeout: 5000 }).catch(() => funde.push(`${geraet} nachbereitung: Der Dialog öffnet sich nicht aus der Stunde`));
          await schau("modul-nachbereitung");
          await page.locator(".nb-dialog").getByRole("button", { name: "Abbrechen" }).click();

          // Lern-Check: names what is missing, puts it on the sheet with one tap, and counts it
          await zu("#/stunde/demo-geo9-m1-s2", ".lc-button");
          await page.waitForTimeout(1200);
          const stand = async () => Number(/(\d) von/.exec(await page.locator(".lc-button").innerText())?.[1]);
          const vorCheck = await stand();
          for (const was of ["„Weißt du noch?“ einfügen", "Selbstkontrolle einfügen"]) {
            await page.locator(".lc-button").click();
            if (was.startsWith("„")) await schau("lerncheck");
            await page.locator(".lc-acts").getByRole("button", { name: was }).click({ timeout: 5000 });
            await page.waitForTimeout(700);
          }
          if ((await stand()) !== vorCheck + 2) funde.push(`${geraet} lerncheck: Zwei Verbesserungen zählen nicht (${vorCheck} → ${await stand()})`);
          if (!(await page.locator(".canvas .ws-control").allInnerTexts()).join(" ").includes("Glas B")) funde.push(`${geraet} lerncheck: Die Selbstkontrolle holt die Lösung von Aufgabe „Vorhersage“ nicht`);
          await schau("lerncheck-danach");

          // Gemischte Übung: a sheet of earlier tasks, with recall, words and the solutions to compare
          await zu("#/modul/demo-eng6-m1", ".mod-main");
          await page.locator(".mod-main").getByRole("button", { name: "Modul", exact: true }).click();
          await page.getByRole("menuitem", { name: /Gemischte Übung aus früheren Stunden/ }).click();
          await page.waitForSelector(".practice-dialog", { timeout: 5000 });
          await schau("gemischte-uebung");
          await page.locator(".practice-dialog").getByRole("button", { name: "Als neue Stunde anlegen" }).click();
          await page.waitForSelector(".canvas .ws-control", { timeout: 15000 }).catch(() => funde.push(`${geraet} gemischte übung: Das Blatt endet nicht mit der Selbstkontrolle`));
          await page.waitForTimeout(1200);
          for (const [was, ort] of [["„Do you remember?“", ".ws-warm"], ["Knicktest", ".ws-fold"]]) if (!(await page.locator(`.canvas ${ort}`).count())) funde.push(`${geraet} gemischte übung: ${was} fehlt auf dem Blatt`);
          await schau("gemischte-uebung-blatt");

          // Wortfelder of an English module: paste a list into the first field, take it back
          await zu("#/modul/demo-eng6-m2", ".mod-tabs");
          await page.getByRole("tab", { name: /Wortfelder/ }).click();
          await page.waitForSelector(".wf");
          const woerter = () => page.locator(".wf").first().locator("tbody tr").count();
          const vorWoerter = await woerter();
          await page.locator(".wf").first().getByRole("button", { name: "Liste einfügen …" }).click();
          await page.locator("#wf-list").fill("cousin = Cousin, Cousine\nbaby = Baby | The baby is cute.");
          await page.locator(".wf-dialog .btn-primary").click();
          if ((await woerter()) !== vorWoerter + 2) funde.push(`${geraet} wortfelder: „Liste einfügen“ fügt nicht zwei Wörter ein (${vorWoerter} → ${await woerter()})`);
          await schau("modul-wortfelder");
          await page.getByRole("button", { name: "Rückgängig" }).click();
          if ((await woerter()) !== vorWoerter) funde.push(`${geraet} wortfelder: Rückgängig nimmt die eingefügten Wörter nicht zurück`);

          // From the word fields: the test dialog offers each field, the list becomes a lesson with one list per field
          await page.getByRole("button", { name: "Vokabeltest …" }).click();
          const test = page.getByRole("dialog", { name: "Vokabeltest erstellen" });
          if ((await test.locator(".check-row").count()) < 2) funde.push(`${geraet} wortfelder: Der Vokabeltest bietet die Wortfelder nicht zur Wahl an`);
          await schau("modul-wortfelder-test");
          await page.keyboard.press("Escape");
          await page.getByRole("button", { name: "Vokabelliste …" }).click();
          await page.getByRole("dialog", { name: "Vokabelliste aus den Wortfeldern" }).getByRole("button", { name: "Stunde anlegen" }).click();
          await page.waitForSelector(".page-frame [data-page-body]");
          const listen = await page.locator(".ws-vocab").count();
          if (listen < 2) funde.push(`${geraet} wortfelder: Die Vokabelliste hat nicht je Wortfeld eine Liste (${listen})`);
          await schau("stunde-vokabelliste");

          // A larger image: what no longer fits slides on to the next page by itself; one undo takes both back
          await zu(`#/stunde/${STUNDE}`, ".page-frame [data-page-body]");
          await page.waitForTimeout(3500);
          const seiten = () => page.locator(".page-frame").count();
          const vorSeiten = await seiten();
          await page.locator("[data-block-id]:has(.ws-figure)").first().click({ position: { x: 20, y: 5 } });
          await page.getByLabel("Höhe in px").fill("600");
          await page.waitForTimeout(400);
          if ((await seiten()) !== vorSeiten + 1) funde.push(`${geraet} stunde: Bei größerem Bild rutscht nichts auf die nächste Seite (${vorSeiten} → ${await seiten()} Seiten)`);
          await schau("stunde-nachgerutscht");
          await page.getByRole("button", { name: "Rückgängig" }).click();
          await page.waitForTimeout(300);
          if ((await seiten()) !== vorSeiten) funde.push(`${geraet} stunde: Rückgängig holt die weitergerutschten Bausteine nicht zurück`);

          // Lösungsblatt: long solutions show in full – over more lines, wrapped on their line, inside the page (09.12.2026)
          const lang = "Long ago people rode horses on the left so that they could hold their sword in the right hand. Later Britain kept this rule for cars, while most other countries changed to the right. Today only about a third of the world drives on the left.";
          const satz = "The children have been waiting for the school bus since half past seven this morning";
          await page.evaluate(
            async ([stunde, lang, satz]) => {
              const s = await import("/src/storage/library.ts");
              const lib = await s.loadLibrary();
              const l = lib.lessons.find((x) => x.id === stunde);
              const b = (id, type, span, props) => ({ id, type, span, props: { prompt: "Aufgabe", competence: "", level: "", points: "", mat: "", ...props } });
              const blocks = [
                b("lang-open", "open", 12, { lines: 2, solution: lang }),
                b("lang-gap", "gap", 12, { text: `Der Treibhauseffekt ist [[ein natürlicher Vorgang, ohne den es auf der Erde viel zu kalt wäre]] und wird durch [[CO₂]] verstärkt.` }),
                b("lang-transform", "transform", 6, { items: `He waits. | present perfect progressive | ${satz}.` }),
                b("lang-mediation", "mediation", 6, { source: "Das Hallenbad ist am Montag geschlossen.", lines: 1, solution: lang }),
                b("lang-pics", "picvocab", 12, { items: "🐶 | a small brown dog with a very long tail\n🐱 | cat", cols: 4 }),
              ];
              await s.saveLesson({ ...l, id: "rundgang-loesung", number: 99, title: "Lange Lösungen", doc: { ...l.doc, pages: [{ ...l.doc.pages[0], back: false, blocks }] }, updatedAt: Date.now() });
            },
            [STUNDE, lang, satz],
          );
          // A fresh load reads the new lesson from storage. Going there by the address only (and reloading) was a race:
          // the running app does not know the lesson yet and may first turn the address into the overview.
          await page.goto("about:blank");
          await page.goto(url + "#/stunde/rundgang-loesung");
          await page.waitForSelector(".page-frame [data-page-body]", { timeout: 20000 });
          await page.waitForTimeout(1500);
          await page.getByRole("button", { name: "Drucken / PDF" }).click();
          await dialog.first().waitFor({ state: "visible", timeout: 10000 });
          await dialog.first().getByText("Lösungsfassung", { exact: true }).click();
          await dialog.first().getByText("Vorschau", { exact: true }).click();
          await page.waitForSelector(".ws-page.is-solution", { timeout: 10000 });
          await page.waitForTimeout(500);
          const ganz = await page.evaluate(() => {
            const out = [];
            for (const el of document.querySelectorAll(".ws-lines-answer, .ws-wline-answer, .has-answer")) {
              const r = el.getBoundingClientRect();
              const name = "„" + el.textContent.trim().slice(0, 24) + "“";
              const block = el.closest("[data-block-id]")?.getBoundingClientRect();
              const body = el.closest(".ws-body")?.getBoundingClientRect();
              if (el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2) out.push(`${name} ist abgeschnitten`);
              if (block && (r.right > block.right + 1 || r.left < block.left - 1)) out.push(`${name} ragt aus der Aufgabe`);
              if (body && (r.bottom > body.bottom + 1 || r.right > body.right + 1)) out.push(`${name} geht über die Seite hinaus`);
              if (el.classList.contains("ws-lines-answer")) {
                const linien = [...el.parentElement.children].filter((c) => c !== el);
                const letzte = linien[linien.length - 1]?.getBoundingClientRect();
                if (!letzte || r.bottom > letzte.bottom + 2) out.push(`${name} ist länger als die Linien`);
              }
              const linie = el.closest(".ws-wline")?.getBoundingClientRect();
              if (linie && r.top < linie.top - 2) out.push(`${name} schreibt über den Text darüber`);
            }
            return out;
          });
          for (const x of ganz) funde.push(`${geraet} lösungsblatt: ${x}`);
          if (!ganz.length && (await page.locator(".ws-lines-answer").count()) < 2) funde.push(`${geraet} lösungsblatt: die langen Lösungen fehlen`);
          await schau("loesungsblatt-lang");

          // Writing lines: 9 mm apart (34 px) in grades 5–6, 28 px above; a line of the answer is as high as a line (24.12.2026)
          await page.evaluate(
            async ([stunde, lang]) => {
              const s = await import("/src/storage/library.ts");
              const lib = await s.loadLibrary();
              const l = lib.lessons.find((x) => x.id === stunde);
              const b = (id, type, props) => ({ id, type, span: 12, props: { prompt: "Write.", competence: "", level: "", points: "", mat: "", ...props } });
              const blocks = [b("lin-open", "open", { lines: 2, solution: lang }), b("lin-write", "writing", { starters: "My name is …\nI live in …", lines: 2, checklist: "" })];
              await s.saveLesson({ ...l, id: "rundgang-linien", number: 98, title: "Schreiblinien", doc: { ...l.doc, pages: [{ ...l.doc.pages[0], back: false, blocks }] }, updatedAt: Date.now() });
            },
            ["demo-eng6-m1-s2", lang],
          );
          for (const [stunde, soll, einzeln] of [["rundgang-linien", 34, 34], ["rundgang-loesung", 28, 26]]) {
            await page.goto("about:blank");
            await page.goto(url + "#/stunde/" + stunde);
            await page.waitForSelector(".page-frame .ws-lines-answer", { timeout: 20000 });
            await page.waitForTimeout(500);
            const mass = await page.evaluate(() => {
              const blatt = document.querySelector(".page-frame");
              const hoch = (q) => [...new Set([...blatt.querySelectorAll(q)].map((e) => e.offsetHeight))].join("/");
              const antwort = [...blatt.querySelectorAll(".ws-lines-answer")];
              return {
                linie: hoch(".ws-lines > div:not(.ws-lines-answer)"),
                einzeln: Math.min(...[...blatt.querySelectorAll(".ws-wline")].map((e) => parseFloat(getComputedStyle(e).minHeight))), // a long answer wraps and makes its line higher
                text: [...new Set(antwort.map((e) => getComputedStyle(e).lineHeight))].join("/"),
                reicht: antwort.every((e) => e.offsetHeight <= e.parentElement.offsetHeight + 2),
              };
            });
            if (mass.linie !== String(soll) || mass.text !== soll + "px" || mass.einzeln !== einzeln || !mass.reicht)
              funde.push(`${geraet} schreiblinien ${stunde}: ${JSON.stringify(mass)}, erwartet ${soll} und ${einzeln} px`);
            if (soll === 34) await schau("schreiblinien-klasse-6");
          }

          // „Mit KI bauen: Folien“ (Folien-Agent, Schritt 1): an answer from the chat shows as slides, is taken over, undo brings the old ones back
          await zu(`#/folien/${STUNDE}`, ".sl-app");
          const folienVorher = await page.locator(".sl-thumb-wrap").count();
          await page.locator(".sl-ai-btn, .sl-empty .btn-primary").first().click();
          await page.waitForSelector(".sl-ai-dialog", { timeout: 10000 });
          if (folienVorher) await page.getByRole("radio", { name: "Neu aus der Stunde" }).click();
          const kiAntwort = { slides: [{ layout: "title", title: "Zwei Kurven", text: "Hängen CO₂ und Temperatur zusammen?" }, { layout: "full", title: "Was zeigt die Kurve?", search: "keeling curve", describe: "CO₂-Kurve vom Mauna Loa" }, { layout: "exit", title: "Ein Zusammenhang ist noch kein [[Beweis]]." }] };
          await page.locator('.sl-ai-dialog textarea[aria-label="Antwort aus dem Chat"]').fill("```json\n" + JSON.stringify(kiAntwort) + "\n```");
          await page.getByRole("button", { name: "Antwort einlesen" }).click();
          await page.waitForSelector(".sl-ai-grid > li", { timeout: 10000 }).catch(() => funde.push(`${geraet} folien-ki: die Antwort zeigt keine Folien`));
          if ((await page.locator(".sl-ai-grid > li").count()) !== 3) funde.push(`${geraet} folien-ki: die Vorschau zeigt nicht 3 Folien`);
          await schau("folien-ki");
          await page.getByRole("button", { name: "Übernehmen" }).click();
          await page.waitForTimeout(400);
          if ((await page.locator(".sl-thumb-wrap").count()) !== 3) funde.push(`${geraet} folien-ki: nach „Übernehmen“ stehen nicht die 3 neuen Folien da`);
          // Folien bearbeiten wie Keynote: the heading chosen on the slide gets bigger, Rückgängig takes it back
          try {
            const ueberschrift = page.locator('.sl-stage-frame .sl-slide [data-part="title"]').first();
            const vor = (await ueberschrift.boundingBox())?.height ?? 0;
            const b = await ueberschrift.boundingBox();
            await page.mouse.click(b.x + Math.min(30, b.width / 2), b.y + b.height / 2);
            await page.getByRole("toolbar", { name: "Teil der Folie gestalten" }).getByRole("button", { name: "Größer", exact: true }).click({ timeout: 5000 });
            await page.waitForTimeout(300);
            const nach = (await ueberschrift.boundingBox())?.height ?? 0;
            if (!(nach > vor * 1.08)) funde.push(`${geraet} folien-teil: „Größer“ macht die Überschrift nicht größer (${Math.round(vor)} → ${Math.round(nach)})`);
            await schau("folien-teil");
            await page.getByRole("button", { name: "Rückgängig" }).click();
            await page.waitForTimeout(300);
            if (Math.abs(((await ueberschrift.boundingBox())?.height ?? 0) - vor) > 1) funde.push(`${geraet} folien-teil: Rückgängig holt die alte Größe nicht zurück`);
            // Pulled and let go at once: the part lies where the hand was last
            const x = (await ueberschrift.boundingBox()).x;
            await ruck(page, '.sl-stage-frame .sl-slide [data-part="title"] >> nth=0', [[40, 40], [100, 60]], ".sl-overlay");
            const weg = (await ueberschrift.boundingBox()).x - x;
            if (Math.abs(weg - 100) > 15) funde.push(`${geraet} folien-teil: schnell losgelassen liegt die Überschrift ${Math.round(weg)} statt 100 px weiter rechts`);
            if (weg) await page.getByRole("button", { name: "Rückgängig" }).click();
            await page.waitForTimeout(300);
          } catch (e) {
            funde.push(`${geraet} folien-teil: ${e.message.split("\n")[0]}`);
          }
          // Freie Elemente: a new text field, the bar over it duplicates it, Rückgängig takes both back
          try {
            const vorher = await page.locator(".sl-handle-box").count();
            await page.locator(".sl-insert").getByRole("button", { name: "Textfeld" }).click();
            await page.getByRole("toolbar", { name: "Element gestalten" }).getByRole("button", { name: /Duplizieren/ }).click({ timeout: 5000 });
            await page.waitForTimeout(300);
            if ((await page.locator(".sl-handle-box").count()) !== vorher + 2) funde.push(`${geraet} folien-element: „Duplizieren“ in der Leiste legt keine Kopie an`);
            await schau("folien-element");
            const kopie = page.locator(".sl-handle-box.is-on");
            const y = (await kopie.boundingBox()).y;
            await ruck(page, ".sl-handle-box.is-on", [[0, -30], [0, -80]]);
            const weg = (await kopie.boundingBox()).y - y;
            if (Math.abs(weg + 80) > 15) funde.push(`${geraet} folien-element: schnell losgelassen liegt das Element ${Math.round(-weg)} statt 80 px höher`);
            if (weg) await page.getByRole("button", { name: "Rückgängig" }).click();
            await page.getByRole("button", { name: "Rückgängig" }).click();
            await page.getByRole("button", { name: "Rückgängig" }).click();
            await page.waitForTimeout(300);
            if ((await page.locator(".sl-handle-box").count()) !== vorher) funde.push(`${geraet} folien-element: Rückgängig nimmt Textfeld und Kopie nicht zurück`);
          } catch (e) {
            funde.push(`${geraet} folien-element: ${e.message.split("\n")[0]}`);
          }
          await page.getByRole("button", { name: "Rückgängig" }).click();
          await page.waitForTimeout(300);
          if ((await page.locator(".sl-thumb-wrap").count()) !== folienVorher) funde.push(`${geraet} folien-ki: Rückgängig holt die alten Folien nicht zurück`);

          // Folien-Agent (Schritt 2) with a key on the device: Claude, Openverse and Commons are played by the walkthrough
          // (nothing leaves the machine). Questions as cards, build, a picture with its source, the slides as pictures for
          // Claude's look, the improved slides in the preview.
          const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
          const sse = (text) => {
            const ev = (type, data) => `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;
            return (
              ev("message_start", { message: { id: "msg_rundgang", type: "message", role: "assistant", model: "claude-opus-5-5", content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 8000, output_tokens: 1 } } }) +
              ev("content_block_start", { index: 0, content_block: { type: "text", text: "" } }) +
              ev("content_block_delta", { index: 0, delta: { type: "text_delta", text } }) +
              ev("content_block_stop", { index: 0 }) +
              ev("message_delta", { delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 2000 } }) +
              ev("message_stop", {})
            );
          };
          const agentBilder = [];
          await page.route("https://api.anthropic.com/**", async (route) => {
            const req = route.request();
            if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
            const content = JSON.parse(req.postData() ?? "{}").messages?.[0]?.content ?? "";
            const user = typeof content === "string" ? content : (content.find((c) => c.type === "text")?.text ?? "");
            let answer;
            if (user.includes('{"questions"')) answer = { questions: [{ question: "Wie willst du einsteigen?", suggestion: "Mit der Kurve als Bildimpuls." }] };
            else if (user.includes("Du hast die Folien")) {
              agentBilder.push(typeof content === "string" ? 0 : content.filter((c) => c.type === "image").length);
              const list = JSON.parse(user.split("Die Folien:\n\n")[1].split("\n\n")[0]);
              list[0].title = "Zwei Kurven, ein Zusammenhang?";
              answer = { findings: ["Folie 1: Leitfrage in den Titel genommen."], slides: list };
            } else answer = kiAntwort;
            return route.fulfill({ status: 200, headers: { ...cors, "content-type": "text/event-stream" }, body: sse("```json\n" + JSON.stringify(answer) + "\n```") });
          });
          const jpg = readFileSync(new URL("../src/lernquest/werkstatt/vorlage.jpg", import.meta.url));
          await page.route("https://api.openverse.org/**", (route) =>
            /\/thumb\//.test(route.request().url())
              ? route.fulfill({ status: 200, headers: { ...cors, "content-type": "image/jpeg" }, body: jpg })
              : route.fulfill({ status: 200, headers: { ...cors, "content-type": "application/json" }, body: JSON.stringify({ page_count: 1, results: [{ id: "rundgang-1", title: "Keeling curve", width: 1600, height: 1000, creator: "Jo Doe", license: "by", license_version: "2.0", foreign_landing_url: "https://example.org/1", source: "flickr" }] }) }),
          );
          await page.route("https://commons.wikimedia.org/**", (route) => route.fulfill({ status: 200, headers: { ...cors, "content-type": "application/json" }, body: "{}" }));
          await page.evaluate(() =>
            import("/src/ai/useAi.ts").then((m) => m.setAiSettings({ provider: "anthropic", key: "sk-ant-rundgang", models: { big: "claude-opus-5-5", small: "claude-sonnet-5-5" }, limit: 0, imageKey: "", imageModel: "google/gemini-3.1-flash-image", month: "2026-12", spent: 0, log: [] })),
          );
          await page.locator(".sl-ai-btn").first().click();
          await page.waitForSelector(".sl-ai-dialog", { timeout: 10000 });
          await page.locator(".sl-ai-dialog").getByRole("button", { name: "Folien bauen" }).click();
          const karten = await page.waitForSelector(".sl-ai-questions", { timeout: 20000 }).catch(() => null);
          if (!karten) funde.push(`${geraet} folien-agent: keine Rückfragen als Karten`);
          else {
            await page.locator(".sl-ai-dialog").getByRole("button", { name: "Folien bauen" }).click();
            await page.waitForSelector(".sl-ai-grid > li", { timeout: 60000 }).catch(() => funde.push(`${geraet} folien-agent: es kommen keine Folien`));
            const labels = await page.locator(".sl-ai-grid > li > span").allTextContents();
            if (labels.length !== 3) funde.push(`${geraet} folien-agent: die Vorschau zeigt nicht 3 Folien`);
            if (labels.some((l) => l.includes("Bild fehlt"))) funde.push(`${geraet} folien-agent: das Bild aus Openverse fehlt`);
            if (agentBilder[0] !== 3) funde.push(`${geraet} folien-agent: Claude bekam ${agentBilder[0] ?? 0} statt 3 Folien als Bild`);
            if (!(await page.locator(".sl-ai-dialog details[open] li").allTextContents()).some((t) => t.includes("Leitfrage"))) funde.push(`${geraet} folien-agent: was Claude nachgebessert hat, steht nicht da`);
            await schau("folien-agent");
            await page.getByRole("button", { name: "Übernehmen" }).click();
            await page.waitForTimeout(400);
            const titel = await page.locator(".sl-thumb-wrap").first().textContent();
            if (!titel?.includes("ein Zusammenhang?")) funde.push(`${geraet} folien-agent: die nachgebesserten Folien sind nicht übernommen`);
          }
          await page.evaluate(() => import("/src/ai/useAi.ts").then((m) => m.setAiSettings(null)));
          await page.unrouteAll({ behavior: "ignoreErrors" });
        }
        // Figurenrunde Englisch 5: Claude's proposal taken over, Lena's Figurenbogen open. On the Mac her portrait is made
        // by the image model (played by the walkthrough, nothing leaves the machine) and appears on the sheet.
        try {
          await zu("#/figuren?fach=Englisch&klasse=5", ".fig");
          await page.getByRole("button", { name: "Figurenrunde für Englisch 5 übernehmen" }).click();
          await page.waitForSelector(".fig-card", { timeout: 5000 });
          if ((await page.locator(".fig-card").count()) !== 8) funde.push(`${geraet} figurenrunde: nach „übernehmen“ stehen nicht 8 Figuren da`);
          await schau("figurenrunde");
          await page.locator(".fig-card", { hasText: "Lena Weber" }).click();
          await page.waitForSelector(".fig-sheet", { timeout: 5000 });
          // The portrait is a picture in the browser's storage: Chromium only (see the top of this file).
          if (geraet === "mac" && engine === "chromium") {
            const bildKi = [];
            const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
            const jpg = readFileSync(new URL("../src/lernquest/werkstatt/vorlage.jpg", import.meta.url)).toString("base64");
            await page.route("https://openrouter.ai/**", (route) => {
              if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
              bildKi.push(JSON.parse(route.request().postData() ?? "{}"));
              return route.fulfill({ status: 200, headers: { ...cors, "content-type": "application/json" }, body: JSON.stringify({ model: "google/gemini-3.1-flash-image", usage: { cost: 0.04 }, choices: [{ message: { images: [{ image_url: { url: "data:image/jpeg;base64," + jpg } }] } }] }) });
            });
            await page.evaluate(() =>
              import("/src/ai/useAi.ts").then((m) => m.setAiSettings({ provider: "anthropic", key: "sk-ant-rundgang", models: { big: "claude-opus-5-5", small: "claude-sonnet-5-5" }, limit: 0, imageKey: "sk-or-rundgang", imageModel: "google/gemini-3.1-flash-image", month: "2026-12", spent: 0, log: [] })),
            );
            await page.locator(".fig-pic.is-portrait").getByRole("button", { name: "Erzeugen" }).click();
            await page.waitForSelector(".fig-pic.is-portrait .fig-pic-open img", { timeout: 10000 }).catch(() => funde.push(`${geraet} figurenbogen: das erzeugte Porträt erscheint nicht`));
            const prompt = JSON.stringify(bildKi[0]?.messages ?? "");
            if (!prompt.includes("Realistic photograph") || !prompt.includes("ponytail")) funde.push(`${geraet} figurenbogen: der Bildauftrag nimmt Lenas Aussehen nicht mit`);
            await page.evaluate(() => import("/src/ai/useAi.ts").then((m) => m.setAiSettings(null)));
            await page.unroute("https://openrouter.ai/**");
          }
          await schau("figurenbogen");
        } catch (e) {
          funde.push(`${geraet} figurenrunde: ${e.message.split("\n")[0]}`);
        }
      } catch (e) {
        // A step that broke off: a finding with a picture; the next device or engine still runs.
        funde.push(`${geraet}: abgebrochen – ${e.message.split("\n")[0]}`);
        for (const x of fehler.splice(0)) funde.push(`${geraet}: ${x}`);
        await page.screenshot({ path: join(ORDNER, `${vorsatz}${geraet}-abbruch.png`) }).catch(() => {});
      } finally {
        await schliessen(ctx);
      }
      // The child's page has one size to check (a phone), so it runs with one device.
      if (geraet === "ipad") await schueler({ browser, vorsatz, url, ordner: ORDNER, funde, pruefen, beobachten });
      await bauen({ browser, vorsatz, geraet, w, h, url, ordner: ORDNER, funde, pruefen, beobachten }).catch((e) => funde.push(`${geraet} bauen: abgebrochen – ${e.message.split("\n")[0]}`));
      await praesentieren({ browser, engine, vorsatz, geraet, w, h, url, ordner: ORDNER, vorlage: STUNDE, funde, bekannt, pruefen, beobachten }).catch((e) =>
        funde.push(`${geraet} präsentieren: abgebrochen – ${e.message.split("\n")[0]}`),
      );
      alleFunde.push(...funde.map((f) => vorsatz + f));
    }
  } catch (e) {
    // Only what is not one device's step: an engine that does not start, a page that does not open.
    console.error(e);
    alleFunde.push(`Rundgang abgebrochen: ${e.message.split("\n")[0]}`);
  } finally {
    for (const b of Object.values(browsers)) await b.close();
    await server?.close();
  }
  console.log(`\nBilder: ${ORDNER}`);
  if (bekannt.length) console.log(`\n${bekannt.length} bekannte Funde (je ein TODO im Rundgang, kein Abbruch):\n` + bekannt.map((f) => "- " + f).join("\n"));
  if (alleFunde.length) {
    console.log(`\n${alleFunde.length} Funde:\n` + alleFunde.map((f) => "- " + f).join("\n"));
    process.exit(1);
  }
  console.log("Keine Funde.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
