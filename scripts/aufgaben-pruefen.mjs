// Checks every exercise of the Aufgaben-Werkstatt (lernquest/aufgaben.html, 04.12.2026) at three sizes: it plays each one
// right and wrong through the real screen (scripts/spieltest-helfer.js), expects „Richtig“ and „Nicht ganz“, and checks
// each screen like the walkthrough (sideways scroll, cut text, small buttons, answers under the footer, errors in the
// console). Screenshots and an overview page (index.html) go to the folder given.
//
//   npm run spieltest                      (in another terminal)
//   npm run aufgaben [-- <ordner>]         all samples
//   npm run aufgaben -- <ordner> --datei pool.json [--lang de]   Claude's answer from a file, only those
//   NUR=luecke-drei,bild-emoji npm run aufgaben   some samples
//
// Exit code 1 when anything was found.
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pruefen } from "./seitenpruefung.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const args = process.argv.slice(2);
const wert = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const ORDNER = args[0] && !args[0].startsWith("--") ? args[0] : join(tmpdir(), "lernquest-aufgaben");
const URL = (process.env.LQ_URL ?? "http://localhost:4174/lernquest/") + "aufgaben.html";
const DATEI = wert("--datei");
const LANG = wert("--lang") === "de" ? "de" : "en";
const NUR = process.env.NUR?.split(",").filter(Boolean);
const GERAETE = [
  ["handy", 390, 844],
  ["klein", 375, 667],
  ["ipad", 820, 1180],
];

mkdirSync(ORDNER, { recursive: true });
const browser = await chromium.launch({ args: ["--explicitly-allowed-ports=9"] });

// Which exercises: the samples, or the ones read from the file (in each browser context's own storage).
async function idsIn(ctx) {
  const p = await ctx.newPage();
  await p.goto(URL);
  await p.waitForFunction(() => Array.isArray(window.__aufgabenIds));
  let ids = await p.evaluate(() => window.__aufgabenIds);
  let fehler = [];
  if (DATEI) {
    const text = readFileSync(DATEI, "utf8");
    const r = await p.evaluate(([t, l]) => window.__eigeneEinlesen(t, l), [text, LANG]);
    ids = r.ids;
    fehler = r.fehler;
  }
  await p.close();
  return { ids: NUR ? ids.filter((id) => NUR.includes(id)) : ids, fehler };
}

async function geraet([name, w, h]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true, isMobile: w < 600 });
  await ctx.addInitScript(() => setInterval(() => (window.__breiteste = Math.max(window.__breiteste || 0, document.documentElement.scrollWidth)), 50));
  const { ids, fehler: lesen } = await idsIn(ctx);
  const befunde = lesen.map((f) => "Einlesen: " + f);
  const bilder = {};
  const p = await ctx.newPage();
  p.on("pageerror", (e) => befunde.push(`${p.__id}: Fehler: ${e}`));
  p.on("console", (m) => m.type() === "error" && !/Failed to load resource|ERR_/.test(m.text()) && befunde.push(`${p.__id}: Konsole: ${m.text()}`));
  const foto = async (id, schritt) => {
    const datei = `${id}-${name}-${schritt}.png`;
    await p.screenshot({ path: join(ORDNER, datei) });
    (bilder[id] ??= []).push(datei);
    for (const b of await p.evaluate(pruefen)) befunde.push(`${id} (${schritt}): ${b}`);
  };
  for (const id of ids) {
    p.__id = id;
    for (const richtig of [true, false]) {
      try {
        await p.goto(`${URL}?spiel=${encodeURIComponent(id)}&n=${Date.now()}`);
        await p.waitForSelector(".lq-uebung", { timeout: 8000 });
        await p.waitForFunction(() => window.T && window.__aufgabe, null, { timeout: 8000 });
        await p.waitForTimeout(500);
        if (richtig) await foto(id, "start");
        await p.evaluate((r) => window.T.solve(r), richtig);
        await p.waitForTimeout(900);
        const fuss = (await p.locator(".lq-fuss").getAttribute("class")) ?? "";
        const soll = richtig ? "ok" : "nein";
        if (!fuss.split(" ").includes(soll)) befunde.push(`${id}: ${richtig ? "richtig" : "falsch"} gelöst, aber die Rückmeldung ist „${fuss}“`);
        await foto(id, richtig ? "richtig" : "falsch");
      } catch (e) {
        befunde.push(`${id}: ging nicht (${String(e).split("\n")[0]})`);
      }
    }
  }
  await ctx.close();
  return { name, w, h, ids, befunde: [...new Set(befunde)], bilder };
}

const ergebnisse = await Promise.all(GERAETE.map(geraet));
await browser.close();

// one page with every screenshot, by exercise
const ids = ergebnisse[0].ids;
const zeilen = ids
  .map((id) => `<section><h2>${id}</h2><div>${ergebnisse.flatMap((e) => (e.bilder[id] ?? []).map((b) => `<figure><img src="${b}" loading="lazy"><figcaption>${b.replace(id + "-", "").replace(".png", "")}</figcaption></figure>`)).join("")}</div></section>`)
  .join("");
writeFileSync(
  join(ORDNER, "index.html"),
  `<!doctype html><meta charset="utf-8"><title>Aufgaben-Prüfung</title><style>body{font:14px system-ui;margin:16px;background:#fbf6e9}section div{display:flex;gap:8px;overflow-x:auto;align-items:start}img{height:420px;border:1px solid #ddd;border-radius:8px}figure{margin:0}h2{font-size:15px;margin:18px 0 6px}</style><h1>Aufgaben-Prüfung</h1>${zeilen}`,
);
let zahl = 0;
for (const e of ergebnisse) {
  console.log(`${e.name} (${e.w}×${e.h}): ${e.ids.length} Aufgaben, ${e.befunde.length ? e.befunde.length + " Befunde" : "ok"}`);
  for (const b of e.befunde) console.log("  " + b);
  zahl += e.befunde.length;
}
console.log(`Bilder: ${join(ORDNER, "index.html")}`);
process.exit(zahl ? 1 : 0);
