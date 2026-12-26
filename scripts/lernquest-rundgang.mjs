// Walkthrough of the Lernquest kid app with Playwright: plays it like a child (signing in, map, class with village, hero, shop,
// tasks, review, a chest, a round with a wrong and a right answer, result) on four screens and checks every screen for
// sideways scrolling, cut text, buttons under 40 px, answers hidden under the check bar and console errors, and with
// axe-core for barriers (contrast, names, roles).
// Also the projector of a boss fight (16:9 and 4:3). The boss fight goes through waiting, a question, the answer, the reveal and the win with faked server answers,
// then the Boss-Rückblick by keyboard (Page Down starts it, Enter shows the solution, „Fertig“ goes back to the result).
// Run `npm run spieltest` first, then `npm run rundgang [ordner]` (screenshots go there; default: the system's temp
// folder). LQ_URL points elsewhere (e.g. http://localhost:5181/lernquest/ for `npm run demo`). Exit code 1 on findings.
// LQ_VARIANTEN='{"held-aufbau":"reiter"}' walks with choices of the Varianten-Labor (development server only).
// Uses the made-up child of scripts/spieltest-daten.js; the dead server's answers for the chest and the class are faked.
import { createRequire } from "node:module";
import { mkdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { pruefen } from "./seitenpruefung.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const HIER = dirname(fileURLToPath(import.meta.url));
const URL = process.env.LQ_URL || "http://localhost:4174/lernquest/";
const ORDNER = process.argv[2] || join(tmpdir(), "lernquest-rundgang");
const DATEN = readFileSync(join(HIER, "spieltest-daten.js"), "utf8");
const WELT = readFileSync(join(HIER, "spieltest-welt.js"), "utf8");
const AXE = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const HELFER = readFileSync(join(HIER, "spieltest-helfer.js"), "utf8");
const GERAETE = [
  ["handy", 390, 844],
  ["klein", 375, 667],
  ["ipad", 820, 1180],
  ["quer", 1180, 820],
];

/** Everything that is checked on a page: our own rules (seitenpruefung.mjs) and, on the phone and the wide iPad, axe-core
 *  (contrast, names of buttons, roles; WCAG 2.2 A and AA). One rule of axe is off (experimental there): it wants every drawn
 *  number of a button, like the count on a badge, word for word in the button's spoken name. The damage over the boss is left
 *  out: it is always caught fading away. */
async function seite(p, geraet) {
  const befunde = await p.evaluate(pruefen);
  if (geraet !== "handy" && geraet !== "quer") return befunde;
  if (!(await p.evaluate(() => !!window.axe))) await p.evaluate(AXE);
  const axe = await p.evaluate(async () => {
    const r = await window.axe.run({ exclude: [".lq-schaden"] }, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"], rules: { "label-content-name-mismatch": { enabled: false } }, resultTypes: ["violations"] });
    return r.violations.flatMap((v) => v.nodes.slice(0, 3).map((n) => `axe ${v.id}: ${n.target.join(" ")} (${(n.any[0]?.message || n.all[0]?.message || v.help).slice(0, 160)})`));
  });
  return [...befunde, ...axe];
}

/** What the dead server (127.0.0.1:9) answers in this walkthrough. */
const KLASSE = {
  lq_klasse_ansicht: {
    klasse: "5b",
    tage: 9,
    kinder: [
      { name: "Mia K.", avatar: {}, ich: true },
      {
        name: "Ali",
        avatar: {
          frisur: "locken",
          haut: 3,
          kleidung: "kapuzenpulli",
          kopf: "kappe",
        },
        ich: false,
      },
      {
        name: "Bea",
        avatar: { frisur: "zoepfe", haut: 0, kleidung: "latzhose" },
        ich: false,
      },
      {
        name: "Can",
        avatar: {
          frisur: "kurz",
          haut: 4,
          kleidung: "trikot",
          kopf: "wollmuetze",
        },
        ich: false,
      },
      {
        name: "Dana",
        avatar: { frisur: "bob", haut: 1, kleidung: "regenjacke" },
        ich: false,
      },
    ],
  },
  lq_dorf: {
    an: true,
    projekt: {
      id: "p1",
      gebaeude: "baeckerei",
      ziel: 1000,
      stand: 420,
      belohnung: null,
      helfer: 5,
    },
    fertig: [
      {
        gebaeude: "brunnen",
        belohnung: null,
        fertig: "2026-11-20",
        stifter: [],
      },
      {
        gebaeude: "bruecke",
        belohnung: null,
        fertig: "2026-11-24",
        stifter: [],
      },
    ],
    woche: 30,
    haeuser: {
      an: true,
      ich: 2,
      plaetze: [
        { stufe: 1 },
        { stufe: 2 },
        { stufe: 3 },
        { stufe: null },
        { stufe: 0 },
        { stufe: 2 },
      ],
    },
  },
};

/** What a child's phone gets from `lq_boss_stand` in each phase (Welcome to school, question 3 of 6, 24 children). */
function bossStand(boss) {
  if (!boss) return undefined;
  const { phase, wahl } = boss;
  const offen = phase === "aufloesung" || phase === "ende";
  return {
    id: "b1",
    titel: "Welcome to school",
    boss: 0,
    phase,
    modus: "geraete",
    frage: phase === "warten" ? -1 : 2,
    fragen: 6,
    lp: phase === "ende" ? 0 : phase === "aufloesung" ? 58 : 70,
    lpMax: 120,
    herzen: 3,
    sieg: phase === "ende" ? true : null,
    rest: 14000,
    kinder: 24,
    antworten: 17,
    optionen: [
      "There is a book on the table.",
      "There are a book on the table.",
      "There am a book on the table.",
      "There be a book.",
    ],
    richtig: offen ? 0 : null,
    dabei: true,
    serie: 3,
    truhe: phase === "ende",
    wahl,
    schaden: phase === "aufloesung" && wahl === 0 ? 12 : null,
  };
}

/** The projector of a boss fight (teacher's device: a teacher key in this browser), through all phases. */
async function beamerRundgang(browser, [geraet, w, h]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const p = await ctx.newPage();
  const befunde = [];
  p.on("pageerror", (e) => befunde.push("Fehler: " + e));
  const ID = "11111111-2222-3333-4444-555555555555";
  let phase = "warten";
  await p.route("http://127.0.0.1:9/**", (r) => {
    if (r.request().method() === "OPTIONS")
      return r.fulfill({
        status: 204,
        headers: {
          "access-control-allow-origin": "*",
          "access-control-allow-headers": "*",
          "access-control-allow-methods": "*",
        },
      });
    const fn = r.request().url().split("/rpc/")[1];
    if (fn === "lq_boss_weiter")
      phase =
        { warten: "frage", frage: "aufloesung", aufloesung: "ende" }[phase] ??
        phase;
    if (fn !== "lq_boss_beamer" && fn !== "lq_boss_weiter") return r.abort();
    const kind = bossStand({ phase, wahl: null });
    const offen = phase === "aufloesung" || phase === "ende";
    // the class got less than half right in the reveal: the boss hits it, one heart less
    const body = {
      ...kind,
      id: ID,
      herzen: offen ? 2 : 3,
      antworten: phase === "frage" ? 17 : 24,
      klasse: "5b",
      text: "Welcher Satz ist richtig?",
      aussage: "",
      verteilung: offen ? [10, 8, 4, 2] : null,
      truhen: phase === "ende" ? 22 : 0,
      erkannt: null,
    };
    return r.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify(body),
    });
  });
  await p.goto(URL);
  await p.evaluate(
    () =>
      new Promise((ok, nein) => {
        const req = indexedDB.open("arbeitsblatt-baukasten");
        req.onupgradeneeded = () => req.result.createObjectStore("daten");
        req.onsuccess = () => {
          const tx = req.result.transaction("daten", "readwrite");
          tx.objectStore("daten").put(
            {
              keys: ["a".repeat(64)],
              pins: {},
              versteckt: {},
              karten: {},
              updatedAt: Date.now(),
            },
            "geraet:lernquest",
          );
          tx.oncomplete = ok;
          tx.onerror = nein;
        };
        req.onerror = nein;
      }),
  );
  // a fresh load with the link of the projector (a hash change alone keeps the page)
  await p.goto("about:blank");
  await p.goto(URL + "#beamer=" + ID + "&klasse=ABCDEFGH");
  await p.waitForTimeout(2000);
  let n = 0;
  // a button to press, or a key ("Taste:Enter"); then what the stage must say
  for (const [name, knopf, erwartet] of [
    ["beamer-warten", "Los geht’s!"],
    ["beamer-frage", "Auflösen"],
    ["beamer-aufloesung", "Nächste Frage"],
    ["beamer-ende", "Taste:PageDown", "Gewonnen!"],
    ["beamer-rueckblick", "Taste:Enter", "Überlegt noch einmal"],
    ["beamer-rueckblick-loesung", "Fertig", "Im Kampf richtig: 42 %"],
    ["beamer-nach-rueckblick", null, "Gewonnen!"],
  ]) {
    try {
      await p.screenshot({
        path: join(
          ORDNER,
          `${geraet}-${String(++n).padStart(2, "0")}-${name}.png`,
        ),
      });
      for (const b of await seite(p, geraet)) befunde.push(`${name}: ${b}`);
      if (erwartet && !(await p.locator(".lq-beamer").innerText()).includes(erwartet))
        befunde.push(`${name}: „${erwartet}“ fehlt`);
      if (knopf?.startsWith("Taste:")) {
        await p.keyboard.press(knopf.slice(6));
        await p.waitForTimeout(600);
      } else if (knopf) {
        await p.getByRole("button", { name: knopf }).click();
        await p.waitForTimeout(1800);
      }
    } catch (e) {
      befunde.push(`${name}: ging nicht (${String(e).split("\n")[0]})`);
    }
  }
  await ctx.close();
  return befunde;
}


async function rundgang(browser, [geraet, w, h]) {
  const ctx = await browser.newContext({
    viewport: { width: w, height: h },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: w < 600,
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(4000);
  const befunde = [];
  p.on("pageerror", (e) => befunde.push("Fehler: " + e));
  p.on(
    "console",
    (m) =>
      m.type() === "error" &&
      !/Failed to load resource|ERR_/.test(m.text()) &&
      befunde.push("Konsole: " + m.text()),
  );
  // watch the page's width all the time, not only when a screenshot is taken
  await p.addInitScript(() =>
    setInterval(
      () =>
        (window.__breiteste = Math.max(
          window.__breiteste || 0,
          document.documentElement.scrollWidth,
        )),
      50,
    ),
  );
  let stand = {};
  // the boss fight: null = none running; its phase is moved on by the walkthrough
  let boss = null;
  await p.route("http://127.0.0.1:9/**", (r) => {
    if (r.request().method() === "OPTIONS")
      return r.fulfill({
        status: 204,
        headers: {
          "access-control-allow-origin": "*",
          "access-control-allow-headers": "*",
          "access-control-allow-methods": "*",
        },
      });
    const fn = r.request().url().split("/rpc/")[1];
    if (fn === "lq_boss_antworten" && boss)
      boss.wahl = JSON.parse(r.request().postData() || "{}").p_wahl ?? 0;
    const body =
      fn === "lq_boss_offen"
        ? boss && { id: "b1", titel: "Welcome to school", boss: 0 }
        : fn === "lq_boss_stand"
          ? bossStand(boss)
          : fn === "lq_boss_antworten"
            ? { angenommen: true }
            : fn === "lq_truhe_oeffnen"
              ? {
                  teil: "zauberhut",
                  seltenheit: 2,
                  doppelt: false,
                  muenzen: 0,
                  stand: { ...stand, truhen: 0 },
                }
              : fn === "lq_avatar_setzen"
                ? { ...stand, truhen: 0, avatar: JSON.parse(r.request().postData() || "{}").p_avatar }
                : KLASSE[fn];
    return body === undefined
      ? r.abort()
      : r.fulfill({
          status: 200,
          contentType: "application/json",
          headers: { "access-control-allow-origin": "*" },
          body: JSON.stringify(body),
        });
  });
  let n = 0;
  const schritt = async (name, tun, { ganz = false, warte = 900 } = {}) => {
    try {
      if (tun) await tun();
      await p.waitForTimeout(warte);
      await p.screenshot({
        path: join(
          ORDNER,
          `${geraet}-${String(++n).padStart(2, "0")}-${name}.png`,
        ),
        fullPage: ganz,
      });
      for (const b of await seite(p, geraet)) befunde.push(`${name}: ${b}`);
    } catch (e) {
      befunde.push(`${name}: ging nicht (${String(e).split("\n")[0]})`);
    }
  };
  const knopf = (t, exact = false) =>
    p.getByRole("button", { name: t, exact }).first();
  const tab = (t) => p.locator(".lq-leiste button", { hasText: t }).first();

  await p.goto(URL);
  await p.evaluate(DATEN);
  if (process.env.LQ_VARIANTEN)
    await p.evaluate(
      (w) => localStorage.setItem("lernquest:varianten", w),
      process.env.LQ_VARIANTEN,
    );
  await p.reload();
  await p.waitForTimeout(1500);
  stand = await p.evaluate(
    () => JSON.parse(localStorage.getItem("lernquest:daten")).stand,
  );
  // Class, hero and chest first: after a round played offline the app waits to send it and asks the server nothing else.
  await schritt("karte", null, { ganz: true });
  await schritt("klasse", () => tab("Klasse").click(), {
    ganz: true,
    warte: 2500,
  });
  // „Mein Haus“ as a dialog over the village (28.11.2026): tap the own house, look, close with Escape.
  await schritt("haus-fenster", () =>
    p.locator(".lq-mein-haus-knopf").first().click(),
  );
  await p.keyboard.press("Escape");
  await schritt("held", () => tab("Held").click(), { ganz: true, warte: 1200 });
  // the hero page in two tabs (Varianten-Labor „held-aufbau“) has chests and the shop under „Schätze“
  const schaetze = p.getByRole("tab", { name: /Schätze/ });
  if (await schaetze.count())
    await schritt("held-schaetze", () => schaetze.click(), { ganz: true });
  await schritt("laden", () => knopf("Laden").click(), {
    ganz: true,
    warte: 1200,
  });
  await schritt("ueben", () => tab("Üben").click(), { ganz: true });
  await schritt("woche", () => knopf("Woche", true).click(), { ganz: true });
  await schritt("menue", () => p.locator(".lq-avatar").first().click(), {
    warte: 600,
  });
  await p.keyboard.press("Escape");
  // A boss fight through all its phases (before the round: after a round played offline the app asks the server nothing).
  boss = { phase: "warten", wahl: null };
  await p.reload();
  await p.waitForTimeout(1500);
  await schritt("boss-karte", null, { ganz: true });
  await schritt(
    "boss-warten",
    () => p.locator(".lq-karten-knopf.ist-boss, .lq-boss-band").first().click(),
    { warte: 1800 },
  );
  await schritt("boss-frage", () => (boss.phase = "frage"), { warte: 1600 });
  await schritt("boss-gewaehlt", () => p.locator(".lq-pad").first().click(), {
    warte: 1500,
  });
  await schritt("boss-aufloesung", () => (boss.phase = "aufloesung"), {
    warte: 1600,
  });
  await schritt("boss-ende", () => (boss.phase = "ende"), { warte: 2600 });
  await knopf("Zur Karte").click();
  boss = null;
  await p.reload();
  await p.waitForTimeout(1200);
  await tab("Karte").click();
  await p.waitForTimeout(800);
  // The treasure chamber (24.12.2026): the hero runs in, it knocks, the light, the hat, the hero puts it on.
  await schritt("truhe", () => knopf("Öffnen").click(), { warte: 1700 });
  await schritt(
    "truhe-klopft",
    () => p.getByRole("button", { name: "Öffnen", exact: true }).last().click(),
    { warte: 1000 },
  );
  await schritt("truhe-licht", null, { warte: 800 });
  await schritt(
    "truhe-da",
    () => p.getByRole("button", { name: "Weiter", exact: true }).waitFor(),
    { warte: 900 },
  );
  await schritt("truhe-anlegen", () => knopf("Gleich anlegen").click(), {
    warte: 1500,
  });
  await schritt("nach-truhe", async () => {
    await p.locator(".lqt-seite").waitFor({ state: "detached" });
    await tab("Karte").click();
  }, { warte: 1200 });
  await schritt(
    "runde",
    () => p.locator(".lq-knoten.aktuell").first().click(),
    { warte: 1500 },
  );
  await p.evaluate(HELFER);
  await schritt("falsch", () => p.evaluate(() => T.solve(false)));
  await schritt("richtig", async () => {
    await knopf("Weiter", true).click();
    await p.waitForTimeout(600);
    await p.evaluate(() => T.solve(true));
  });
  await schritt(
    "ergebnis",
    async () => {
      for (
        let i = 0;
        i < 30 && !(await p.locator(".lq-ergebnis").count());
        i++
      ) {
        const weiter = p.getByRole("button", { name: "Weiter", exact: true });
        if (await weiter.count()) await weiter.first().click();
        else await p.evaluate(() => T.solve(true)).catch(() => {});
        await p.waitForTimeout(450);
      }
    },
    { warte: 3200 },
  );
  // The weekly goal clip (05.12.2026), when the round reached the goal and there are clips: seen, then „Weiter“.
  if (await p.locator(".lq-video-grund").count())
    await schritt("wochenvideo-weiter", () => p.locator(".lq-video-grund").getByRole("button", { name: "Weiter", exact: true }).click(), { warte: 800 });
  // The result leads on by itself („Weiter: …“); the map is a button there unless a chest waits too.
  if (await knopf("Zur Karte").count())
    await schritt("karte-danach", () => knopf("Zur Karte").click(), { warte: 1800 });
  await ctx.close();
  return befunde;
}

/** A child in the middle of the year (spieltest-welt.js): the long map in every subject, „Üben“, then „Leichter lesen“ from the
 *  menu and the same pages and a round once more, where the larger text must still fit. */
async function weltRundgang(browser, [geraet, w, h]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: w < 600 });
  const p = await ctx.newPage();
  p.setDefaultTimeout(3000);
  const befunde = [];
  p.on("pageerror", (e) => befunde.push("Fehler: " + e));
  p.on("console", (m) => m.type() === "error" && !/Failed to load resource|ERR_/.test(m.text()) && befunde.push("Konsole: " + m.text()));
  await p.route("http://127.0.0.1:9/**", (r) => r.abort());
  let n = 0;
  const schritt = async (name, tun, warte = 700) => {
    try {
      if (tun) await tun();
      await p.waitForTimeout(warte);
      await p.screenshot({ path: join(ORDNER, `${geraet}-welt-${String(++n).padStart(2, "0")}-${name}.png`) });
      for (const b of await seite(p, geraet)) befunde.push(`welt ${name}: ${b}`);
    } catch (e) {
      befunde.push(`welt ${name}: ging nicht (${String(e).split("\n")[0]})`);
    }
  };
  const knopf = (t, exact = false) => p.getByRole("button", { name: t, exact }).first();
  const tab = (t) => p.locator(".lq-leiste button", { hasText: t }).first();
  const rollen = (anteil) => p.locator(".lq-inhalt-karte").evaluate((e, a) => e.scrollTo(0, (e.scrollHeight - e.clientHeight) * a), anteil);
  await p.goto(URL);
  await p.evaluate(DATEN);
  await p.evaluate(WELT);
  await p.reload();
  await p.waitForTimeout(1500);
  await schritt("karte");
  await schritt("karte-oben", () => rollen(0));
  await schritt("karte-unten", () => rollen(1));
  for (const f of ["Geographie", "Mathematik"]) await schritt("karte-" + f.toLowerCase(), () => knopf(f, true).click());
  await schritt("ueben", () => tab("Üben").click());
  await schritt("menue", () => p.locator(".lq-avatar").first().click());
  await schritt("leicht-menue", () => p.getByRole("switch", { name: /Leichter lesen/ }).click());
  await p.keyboard.press("Escape");
  await schritt("leicht-ueben");
  await schritt("leicht-woche", () => knopf("Woche", true).click());
  await schritt("leicht-held", () => tab("Held").click(), 1000);
  await schritt("leicht-karte", () => tab("Karte").click());
  await knopf("Englisch", true).click();
  await p.evaluate(HELFER);
  await schritt("leicht-runde", () => p.locator(".lq-wegpunkt button:not([disabled])").first().click(), 1300);
  for (let i = 0; i < 24 && !(await p.locator(".lq-ergebnis").count()); i++) {
    await p.evaluate((r) => T.solve(r), i !== 1).catch(() => {});
    await p.waitForTimeout(200);
    if (await p.getByRole("button", { name: "Prüfen" }).count()) await knopf("Prüfen").click().catch(() => {});
    if (i < 6) await schritt(`leicht-aufgabe-${i + 1}`, null, 500);
    const weiter = p.locator(".lq-fuss").getByRole("button", { name: "Weiter", exact: true });
    if (await weiter.count()) await weiter.click().catch(() => {});
    await p.waitForTimeout(350);
  }
  await schritt("leicht-ergebnis", async () => {
    if (!(await p.locator(".lq-ergebnis").count())) throw new Error("kein Ende");
  }, 3000);
  await ctx.close();
  return befunde;
}

/** Dorf 2.0 (23./24.12.2026): what a server with supabase/migrations/20261214_lernquest_dorf_zwei.sql and
 *  20261215_lernquest_trophaeen_anbauten.sql answers (taken from a local run of the migrations). Without these fields the app stays as it was – the walkthrough above plays that. */
const DORF_ZWEI = {
  stand: {
    xp: 5000, muenzen: 2400, truhen: 3, pfad: 9, talente: { fleiss: 1 }, quests: [],
    inventar: ["wollmuetze", "stirnband", "entdeckerhut"],
    moebel: ["m-korb", "m-fass", "m-globus", "m-thron", "m-spiegel", "m-goldbaum", "m-vogelhaus", "m-schuppen", "m-ballon"],
    anbauten: true, geschmiedet: 2,
  },
  haus: (ich, platz) => ({
    ich, platz, haus: ich ? 2 : 4, name: ich ? "Mia K." : "Ben", rest: 4, gegruesst: false, heldenstufe: 13,
    innen: ich
      ? { wand: 0, boden: 0, dinge: [["m-bett", 0, 0], ["m-kiste", 2, 0], ["m-tisch", 2, 2], ["m-hocker", 3, 2]] }
      : { wand: 5, boden: 3, dinge: [["m-bett", 0, 0], ["m-thron", 3, 3], ["m-globus", 5, 1], ["m-spiegel", -1, 4], ["m-weltentor", 2, 6]] },
    aussen: ich ? [null, null] : ["m-goldbaum", null, "m-windmuehle", "m-taubenschlag"],
    abzeichen: ich ? { fleiss: 1 } : { fleiss: 3, sterne: 2, perfekt: 1, entdecker: 2, sammler: 2, aufsteiger: 2 },
    avatar: ich ? { kopf: "wollmuetze", frisur: "zoepfe" } : { haut: 3, kopf: "kappe", frisur: "locken", kleidung: "kapuzenpulli" },
    aussehen: null, quests: 1, sammlung: 15, waechter: 0,
    gruesse: ich ? [{ von: "Ben", art: "stern", tag: "2026-12-22" }] : [],
  }),
};
DORF_ZWEI.dorf = {
  ...KLASSE.lq_dorf,
  haeuser: {
    an: true, ich: 0, gruesse: 1,
    plaetze: [2, 4, 1, 3, null].map((stufe, i) => ({
      stufe, name: stufe === null ? null : ["Mia K.", "Ben", "Cem", "Dora"][i], aussehen: null,
      aussen: stufe === null ? null : i === 1 ? ["m-goldbaum", null, "m-windmuehle", "m-taubenschlag"] : [null, null],
    })),
  },
};

/** The new pages of Dorf 2.0, played like a child: hero path, room, visit, smithy, a story chapter. */
async function dorfZweiRundgang(browser, [geraet, w, h]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: w < 600 });
  const p = await ctx.newPage();
  p.setDefaultTimeout(3000);
  const befunde = [];
  p.on("pageerror", (e) => befunde.push("Fehler: " + e));
  p.on("console", (m) => m.type() === "error" && !/Failed to load resource|ERR_/.test(m.text()) && befunde.push("Konsole: " + m.text()));
  let stand = {};
  const kopf = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
  await p.route("http://127.0.0.1:9/**", (r) => {
    if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: kopf });
    const fn = r.request().url().split("/rpc/")[1];
    const a = JSON.parse(r.request().postData() || "{}");
    const neu = (x) => (stand = { ...stand, ...x });
    const body = {
      lq_klasse_ansicht: () => KLASSE.lq_klasse_ansicht,
      lq_dorf: () => DORF_ZWEI.dorf,
      lq_besuch: () => DORF_ZWEI.haus(a.p_platz === 0, a.p_platz),
      lq_gruessen: () => ({ ...DORF_ZWEI.haus(false, a.p_platz), gegruesst: true, rest: 3 }),
      lq_haus_einrichten: () => ({ dorf: DORF_ZWEI.dorf }),
      lq_pfad_holen: () => ({ muenzen: 80, truhen: 1, stand: neu({ pfad: 13, muenzen: stand.muenzen + 80, truhen: stand.truhen + 1 }) }),
      lq_talente_setzen: () => neu({ talente: a.p_talente }),
      lq_moebel_kaufen: () => neu({ moebel: [...stand.moebel, a.p_moebel] }),
      lq_schmieden: () => ({ teil: "kescher", moebel: null, seltenheit: 1, stand: neu({ inventar: [...stand.inventar.filter((t) => t !== a.p_a && t !== a.p_b), "kescher"] }) }),
      lq_truhe_oeffnen: () => ({ teil: null, moebel: "m-kerzen", seltenheit: 0, doppelt: false, muenzen: 0, stand: neu({ truhen: stand.truhen - 1, moebel: [...stand.moebel, "m-kerzen"] }) }),
    }[fn]?.();
    return body === undefined ? r.abort() : r.fulfill({ status: 200, contentType: "application/json", headers: kopf, body: JSON.stringify(body) });
  });
  let n = 0;
  const schritt = async (name, tun, warte = 900) => {
    try {
      if (tun) await tun();
      await p.waitForTimeout(warte);
      await p.screenshot({ path: join(ORDNER, `${geraet}-dorf2-${String(++n).padStart(2, "0")}-${name}.png`) });
      for (const b of await seite(p, geraet)) befunde.push(`dorf2 ${name}: ${b}`);
    } catch (e) {
      befunde.push(`dorf2 ${name}: ging nicht (${String(e).split("\n")[0]})`);
    }
  };
  const knopf = (t, exact = false) => p.getByRole("button", { name: t, exact }).first();
  const tab = (t) => p.locator(".lq-leiste button", { hasText: t }).first();
  await p.goto(URL);
  await p.evaluate(DATEN);
  stand = await p.evaluate((neu) => {
    const d = JSON.parse(localStorage.getItem("lernquest:daten"));
    // the story opens once enough exercises are known
    const tag = Math.floor(Date.now() / 86400000);
    const gelernt = ["s1", "s2"].flatMap((s) => d.pakete[s].uebungen.filter((u) => u.art !== "punkt").map((u, i) => [`${s}/${u.id}`, [1 + (i % 3), tag + (i % 4) - 1]]));
    d.stand = { ...d.stand, ...neu, leitner: Object.fromEntries(gelernt) };
    localStorage.setItem("lernquest:daten", JSON.stringify(d));
    return d.stand;
  }, DORF_ZWEI.stand);
  await p.reload();
  await p.waitForTimeout(1500);
  await schritt("karte");
  // since 23.12.2026 path and story are buttons on the map, and cards under „Üben“
  await schritt("pfad", () => p.locator(".lq-karten-knopf", { hasText: "Pfad" }).click());
  await schritt("pfad-geholt", () => knopf("Abholen").click());
  await schritt("dorf", () => tab("Klasse").click(), 2300);
  // the menus of the class lie over the village as sheets (24.12.2026)
  for (const [name, wahl] of [["aufgabe", ".lqd-ziel >> nth=0"], ["bauen", ".lqd-ziel >> nth=1"], ["klasse", ".lqd-orte button >> nth=-1"]]) {
    await schritt("dorf-" + name, () => p.locator(wahl).click(), 700);
    await p.keyboard.press("Escape");
    await p.waitForTimeout(450);
  }
  await schritt("dorf-gross", () => knopf("Vollbild").click(), 1500);
  await schritt("dorf-gross-zu", () => p.keyboard.press("Escape"), 900);
  await schritt("mein-haus", () => knopf("Mein Haus: ansehen").click());
  await schritt("zimmer", () => p.locator(".lq-dialog").getByRole("button", { name: "Hineingehen" }).click(), 1300);
  await schritt("zimmer-stellen", async () => {
    await p.locator(".lqd-ware", { hasText: "Korb" }).first().click();
    await p.waitForTimeout(300);
    await p.locator(".lqd-frei").nth(9).click();
  });
  await schritt("zimmer-medaille", () => p.locator("[data-abzeichen]").first().dispatchEvent("click"), 500);
  for (const f of ["Wand", "Farben", "Draußen", "Trophäen", "Anbauten"]) await schritt("zimmer-" + f.toLowerCase().replace("ß", "ss"), () => p.getByRole("tab", { name: f }).click(), 500);
  await schritt("zimmer-angebaut", async () => {
    await p.locator(".lqd-ware", { hasText: "Schuppen" }).first().click();
    await p.locator(".lqd-ware", { hasText: "ballon" }).first().click();
  });
  await schritt("besuch", async () => {
    await knopf("Zum Dorf").click();
    await p.waitForTimeout(1500);
    // houses are drawn in the picture: the free-standing part of one may lie under a tree
    await p.locator('[aria-label*="besuchen"],[aria-label^="Haus von"]').first().click({ force: true });
  }, 1300);
  await schritt("besuch-gruss", () => p.locator(".lqd-sticker-wahl button").first().click());
  await schritt("schmiede", async () => {
    await knopf("Zum Dorf").click();
    await p.waitForTimeout(1500);
    await p.locator('[aria-label*="chmiede"]').first().click({ force: true });
  }, 1300);
  await schritt("schmiede-fertig", async () => {
    await p.locator(".lqd-schmiede .lqd-ware").nth(0).click();
    await p.locator(".lqd-schmiede .lqd-ware").nth(1).click();
    await knopf("Schmieden").click();
  }, 4600);
  // the chest and the story last: a round played offline waits to be sent
  await p.reload();
  await p.waitForTimeout(1200);
  await tab("Karte").click();
  await schritt("geschichte", () => p.locator(".lq-karten-knopf", { hasText: "Kapitel" }).click(), 1300);
  await p.evaluate(HELFER);
  const gesehen = new Set();
  const da = await p.locator(".lqd-geschichte").count();
  for (let i = 0; da && i < 60 && !(await p.locator(".lqd-lohn").count()); i++) {
    if (await p.locator(".lq-uebung").count()) {
      if (!gesehen.has("runde")) await schritt("geschichte-runde", null, 100);
      gesehen.add("runde");
      await p.evaluate(() => T.solve(true)).catch(() => {});
      await p.waitForTimeout(200);
      const weiter = p.locator(".lq-fuss").getByRole("button", { name: "Weiter", exact: true });
      if (await weiter.count()) await weiter.click().catch(() => {});
    } else if (await p.locator(".lqd-wahl").count()) {
      if (!gesehen.has("wahl")) await schritt("geschichte-wahl", null, 100);
      gesehen.add("wahl");
      await p.locator(".lqd-wahl button").first().click().catch(() => {});
    } else await p.locator(".lqd-geschichte > .lq-knopf").click().catch(() => {});
    await p.waitForTimeout(400);
  }
  await schritt("geschichte-lohn", async () => {
    if (!(await p.locator(".lqd-lohn").count())) throw new Error("kein Ende");
  }, 1500);
  await ctx.close();
  return befunde;
}

/** Signing in (25.12.2026): class code, name, a wrong PIN, then the wait for the child's data and no connection. */
async function startRundgang(browser, [geraet, w, h]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: w < 600 });
  const p = await ctx.newPage();
  p.setDefaultTimeout(3000);
  const befunde = [];
  p.on("pageerror", (e) => befunde.push("Fehler: " + e));
  p.on("console", (m) => m.type() === "error" && !/Failed to load resource|ERR_/.test(m.text()) && befunde.push("Konsole: " + m.text()));
  // Invented names, as many as a class has.
  const kinder = ["Mia K.", "Ali S.", "Ben T.", "Emma", "Jonas", "Lina", "Noah", "Sofia", "Paul", "Zeynep", "Maximilian", "Hanna", "Elif", "Tom", "Anna-Lena", "Can", "Ida", "Luca", "Marie", "Oskar", "Nour", "Leon"].map((name, i) => ({ id: "k" + i, name }));
  const gefragt = [];
  let netz = true;
  // Never the real server: what is not listed here gets no answer.
  await p.route("**/rest/v1/rpc/**", async (r) => {
    const fn = r.request().url().split("/rpc/")[1];
    const koepfe = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
    if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: koepfe });
    gefragt.push([fn, r.request().postDataJSON()]);
    const antwort = { lq_klasse_oeffnen: { name: "5b", kinder }, lq_anmelden: r.request().postDataJSON()?.p_pin === "2468" ? "ok:" + "0".repeat(64) : "fehl3" }[fn];
    if (antwort === undefined) return netz ? undefined : r.abort();
    await r.fulfill({ status: 200, headers: koepfe, contentType: "application/json", body: JSON.stringify(antwort) });
  });
  let n = 0;
  const schritt = async (name, tun, warte = 1200) => {
    try {
      if (tun) await tun();
      await p.waitForTimeout(warte);
      await p.screenshot({ path: join(ORDNER, `${geraet}-start-${String(++n).padStart(2, "0")}-${name}.png`) });
      for (const b of await seite(p, geraet)) befunde.push(`start ${name}: ${b}`);
    } catch (e) {
      befunde.push(`start ${name}: ging nicht (${String(e).split("\n")[0]})`);
    }
  };
  const knopf = (name) => p.getByRole("button", { name, exact: true });
  await schritt("code", () => p.goto(URL));
  await schritt("namen", async () => {
    await p.locator("#lq-code").fill("k7qf-9mxa");
    await knopf("Weiter").click();
    await p.getByRole("heading", { name: "Wer bist du?" }).waitFor();
  });
  await schritt("pin", async () => {
    await knopf("Mia K.").click();
    for (const d of ["1", "2"]) await knopf(d).click();
    await knopf("Löschen").click();
    if (!(await p.getByRole("status", { name: "1 von 4 Ziffern" }).count())) throw new Error("Löschen nimmt nicht eine Ziffer weg");
  });
  await schritt("pin-falsch", async () => {
    for (const d of ["2", "3", "4"]) await knopf(d).click();
    await p.getByText("Falsche PIN. Noch 3 Versuche.").waitFor();
  });
  await schritt("zurueck", async () => {
    await knopf("Zurück").click();
    await p.getByRole("heading", { name: "Wer bist du?" }).waitFor();
    if (await p.locator(".lq-meldung").count()) throw new Error("die alte Meldung steht noch da");
  }, 600);
  await schritt("laedt", async () => {
    await knopf("Mia K.").click();
    await p.keyboard.type("2468");
    await p.getByText("Deine Welt wird geladen …").waitFor();
  }, 900);
  netz = false;
  await schritt("ohne-netz", async () => {
    await p.reload();
    await p.getByRole("heading", { name: "Keine Verbindung" }).waitFor();
  });
  const pins = gefragt.filter(([fn]) => fn === "lq_anmelden").map(([, a]) => a.p_pin).join(" ");
  if (pins !== "1234 2468") befunde.push(`start: falsche PIN-Anfragen (${pins})`);
  await ctx.close();
  return befunde;
}

mkdirSync(ORDNER, { recursive: true });
// Port 9 is blocked by Chrome; the walkthrough answers for it.
const browser = await chromium.launch({
  args: ["--explicitly-allowed-ports=9", "--disable-web-security"],
});
const BEAMER = [
  ["beamer", 1280, 720],
  ["beamer-4zu3", 1024, 768],
];
// TEIL=welt,dorf2 plays only these parts, GERAET=handy only this screen
const TEILE = [
  ["start", GERAETE, startRundgang, " Anmeldung"],
  ["kern", GERAETE, rundgang, ""],
  ["beamer", BEAMER, beamerRundgang, ""],
  ["dorf2", GERAETE, dorfZweiRundgang, " Dorf 2.0"],
  ["welt", GERAETE, weltRundgang, " Mitten im Jahr"],
];
const nur = (process.env.TEIL || "").split(",").filter(Boolean);
const nurGeraet = (process.env.GERAET || "").split(",").filter(Boolean);
const laeufe = TEILE.filter(([teil]) => !nur.length || nur.includes(teil)).flatMap(([, geraete, spiel, name]) =>
  geraete.filter(([g]) => !nurGeraet.length || nurGeraet.includes(g)).map((g) => ({ g, spiel, name })),
);
// Four at a time: with all of them at once a small computer is so slow that good pages run into the time limits.
const alle = [];
let dran = 0;
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let i = dran++; i < laeufe.length; i = dran++) alle[i] = await laeufe[i].spiel(browser, laeufe[i].g);
  }),
);
await browser.close();
let zahl = 0;
laeufe.forEach(({ g: [geraet, w, h], name }, i) => {
  console.log(`${geraet}${name} (${w}×${h}): ${alle[i].length ? "" : "ok"}`);
  for (const b of alle[i]) console.log("  " + b);
  zahl += alle[i].length;
});
console.log(`Bilder: ${ORDNER}`);
process.exit(zahl ? 1 : 0);
