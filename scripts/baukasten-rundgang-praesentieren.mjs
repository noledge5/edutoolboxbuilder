// Präsentieren in the Baukasten walkthrough (S0 in docs/plan-unterricht.md): how presenting works today, written down
// before anyone changes it. A lesson with three slides and their notes is presented on the Mac with the mouse and on
// the iPad (both ways round) with a pencil and a finger: turning slides with keys, buttons, a tap and a swipe; writing
// (the pencil always, the mouse with the pen switched on, the finger only when „Finger schreibt“ is on); Rückgängig; a
// blank board written on; the Mitschrift saved while writing (S2), ending with „Mitschrift behalten?“, the lesson left
// as it was; the Mitschrift again after reloading, with the pencil's pressure kept; presenting broken off by a reload
// and „Weiter, wo du warst?“; on the Mac the Referentenansicht in a second window, turning slides from both windows. No errors in
// the console on the way. Runs in Chromium and WebKit.
// The pencil: Chromium gets real pen input through the DevTools protocol (pointerType "pen" with pressure); Playwright
// has no pen for WebKit, so there the page gets the same pointer events made in the page (and the click a browser may
// send after them). The finger: real touches in Chromium (a drag, a swipe, a tap); in WebKit a real tap and a drag as
// pointer events of type "touch" (Playwright cannot swipe in WebKit).
import { join } from "node:path";

/** The lesson made for this part (a copy of a demo lesson, with slides). */
const STUNDE = "rundgang-folien";
/** Slides without clicks, so "Weiter" turns slide by slide. */
const FOLIEN = [
  { layout: "title", title: "Präsentieren im Rundgang", text: "Folie eins", notes: "Notiz eins: Begrüßung und Leitfrage" },
  { layout: "big", title: "Folie zwei", text: "Was bedeutet diese Zahl?", notes: "Notiz zwei: Schätzungen sammeln" },
  { layout: "statement", title: "Folie drei", text: "Ein Satz zum Festhalten.", notes: "Notiz drei: Merksatz ins Heft" },
];
/** Pressure of the pencil along a stroke, rising (kept with two decimals). */
const DRUCK = Array.from({ length: 13 }, (_, k) => Math.round((0.25 + k * 0.04) * 100) / 100);

/** Points of a slightly wavy line from a to b, in screen pixels. */
const linie = (a, b, n = 12) => Array.from({ length: n + 1 }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n + Math.sin(k) * 6]);

/**
 * A gesture of the pencil ("pen") or a finger ("touch") through screen points. Chromium (cdp): real input. WebKit:
 * pointer events made in the page on the element under the first point (a pencil also gets the click a browser may
 * send when it lifts; it must not turn the slide).
 * For S4: a real Apple Pencil also sends touch events (touchType "stylus"), which Presenter.tsx keeps from turning the
 * slide in onTouchEnd. The pencil here sends none (the DevTools protocol has no stylus touches, WebKit cannot make touch
 * events in the page), so that guard is not checked; the pencil's swipe needs a check when the gestures are reworked.
 */
async function geste(page, cdp, art, punkte, druck = 0.5) {
  const p = (k) => (Array.isArray(druck) ? druck[k] : druck);
  if (cdp && art === "pen") {
    const stift = (type, [x, y], force, buttons) => cdp.send("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons, clickCount: 1, force, pointerType: "pen" });
    // Sent at once, in order: a pause of 550 ms on a slow machine would make the stroke a straight line (Pen.tsx).
    await Promise.all([stift("mousePressed", punkte[0], p(0), 1), ...punkte.slice(1).map((pt, k) => stift("mouseMoved", pt, p(k + 1), 1)), stift("mouseReleased", punkte.at(-1), 0, 0)]);
    return;
  }
  if (cdp) {
    // A move every 16 ms, and the finger rests 150 ms before it lifts (times given with the events, nobody waits):
    // lifted while moving, Chromium lets the page glide on and swallows the next tap to stop it (seen on Linux).
    const t0 = Date.now() / 1000;
    const finger = (type, pt, t) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pt ? [{ x: pt[0], y: pt[1], id: 1 }] : [], timestamp: t0 + t });
    await finger("touchStart", punkte[0], 0);
    for (let k = 1; k < punkte.length; k++) await finger("touchMove", punkte[k], k * 0.016);
    await finger("touchMove", punkte.at(-1), punkte.length * 0.016 + 0.15);
    await finger("touchEnd", null, punkte.length * 0.016 + 0.16);
    return;
  }
  await page.evaluate(
    ([art, punkte, druck]) => {
      const ziel = document.elementFromPoint(punkte[0][0], punkte[0][1]);
      const p = (k) => (Array.isArray(druck) ? druck[k] : druck);
      const zeiger = (type, [x, y], pressure, buttons) =>
        ziel.dispatchEvent(
          new PointerEvent(type, { pointerId: art === "pen" ? 2 : 3, pointerType: art, isPrimary: true, clientX: x, clientY: y, screenX: x, screenY: y, pressure, buttons, button: type === "pointermove" ? -1 : 0, bubbles: true, cancelable: true, composed: true, view: window }),
        );
      zeiger("pointerdown", punkte[0], p(0), 1);
      for (let k = 1; k < punkte.length; k++) zeiger("pointermove", punkte[k], p(k), 1);
      zeiger("pointerup", punkte.at(-1), 0, 0);
      if (art === "pen") ziel.dispatchEvent(new MouseEvent("click", { clientX: punkte.at(-1)[0], clientY: punkte.at(-1)[1], bubbles: true, cancelable: true, view: window }));
    },
    [art, punkte, druck],
  );
}

/** Closes a browser context; one that hangs (seen with WebKit and windows in full screen) is left after 15 s. */
export async function schliessen(ctx) {
  let t;
  await Promise.race([ctx.close().catch(() => {}), new Promise((r) => (t = setTimeout(r, 15000)))]);
  clearTimeout(t);
}

/** Polls until fn gives something truthy (at most ms); its last value. */
async function bisDa(fn, ms = 5000) {
  const ende = Date.now() + ms;
  for (;;) {
    const v = await fn();
    if (v || Date.now() > ende) return v;
    await new Promise((r) => setTimeout(r, 100));
  }
}

/**
 * Präsentieren on one device in one engine. Findings go into funde („<gerät> präsentieren: …“), real bugs that are
 * known and left for later into bekannt (each with a TODO here; once one that shows every time is gone, that is a
 * finding too, so the TODO gets cleared up). None at the moment (the three from 14.12.2026 were fixed 17.12.2026).
 */
export async function praesentieren({ browser, engine, vorsatz, geraet, w, h, url, ordner, vorlage, funde, bekannt, pruefen, beobachten }) {
  const ipad = geraet !== "mac";
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: ipad });
  const page = await ctx.newPage();
  const fehler = [];
  beobachten(page, fehler);
  const fund = (x) => funde.push(`${geraet} präsentieren: ${x}`);
  let n = 0;
  /** Two frames: React has drawn what the last input changed (at most 1 s, should a window not draw). */
  const ruhig = (p = page) =>
    p.evaluate(
      () =>
        new Promise((fertig) => {
          requestAnimationFrame(() => requestAnimationFrame(fertig));
          setTimeout(fertig, 1000);
        }),
    );
  /** Waits until a button shows this state (aria-pressed "true" or "false"); whether it does. */
  const gedrueckt = (loc, soll) => bisDa(async () => (await loc.getAttribute("aria-pressed")) === soll);
  const schau = async (name, p = page) => {
    // Transitions and fades end first (not the ones that run on and on).
    await p.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getComputedTiming().iterations === Infinity), null, { timeout: 3000 }).catch(() => {});
    const f = await p.evaluate(pruefen);
    f.push(...fehler.splice(0));
    await p.screenshot({ path: join(ordner, `${vorsatz}${geraet}-praesentieren-${String(++n).padStart(2, "0")}-${name}.png`) });
    for (const x of f) funde.push(`${geraet} präsentieren ${name}: ${x}`);
    console.log(`${f.length ? "✗" : "✓"} ${vorsatz}${geraet} präsentieren ${name}${f.length ? " – " + f.join("; ") : ""}`);
  };
  /** A button pressed the way the device does it: tapped on the iPad, clicked on the Mac. */
  const drueck = (loc) => (ipad ? loc.tap() : loc.click());
  const cdp = engine === "chromium" ? await ctx.newCDPSession(page) : null;
  const zaehler = () => page.locator(".sl-count").textContent();
  /** Waits until the bar at the bottom shows this page ("2 / 3", "Tafel"). */
  const zeigt = (text) => page.waitForFunction((t) => document.querySelector(".sl-count")?.textContent === t, text, { timeout: 5000 }).then(() => true, () => false);
  const striche = () => page.locator(".sl-present-frame > .sl-ink-page path").count();
  const strichZahl = (k) => page.waitForFunction((k) => document.querySelectorAll(".sl-present-frame > .sl-ink-page path").length === k, k, { timeout: 5000 }).then(() => true, () => false);
  /** A point on the slide shown, as a share of its width and height. */
  const punkt = async (fx, fy) => {
    const b = await page.locator(".sl-present-frame").boundingBox();
    return [b.x + b.width * fx, b.y + b.height * fy];
  };
  const stiftBar = page.getByRole("toolbar", { name: "Stift" });
  /** A stroke where the device writes: the pencil on the iPad, the mouse (pen on) on the Mac. */
  const schreib = async (fy) => {
    const punkte = linie(await punkt(0.25, fy), await punkt(0.6, fy + 0.04));
    if (ipad) return geste(page, cdp, "pen", punkte, DRUCK);
    await page.mouse.move(...punkte[0]);
    await page.mouse.down();
    for (const p of punkte.slice(1)) await page.mouse.move(...p);
    await page.mouse.up();
  };
  /**
   * Esc for the page. In full screen Safari keeps an Esc for itself (it only leaves full screen, the page never sees
   * it); then it is pressed once more, as the teacher would.
   */
  const esc = async () => {
    const vorher = await page.evaluate(() => (window.__rundgangEsc ??= (addEventListener("keydown", (e) => e.key === "Escape" && window.__rundgangEsc++, true), 0)));
    const voll = await page.evaluate(() => !!document.fullscreenElement);
    await page.keyboard.press("Escape");
    await page.waitForFunction(([n, voll]) => window.__rundgangEsc > n || (voll && !document.fullscreenElement), [vorher, voll], { timeout: 5000 }).catch(() => {
      throw new Error("Esc kommt auf der Seite nicht an");
    });
    if (await page.evaluate((n) => window.__rundgangEsc === n, vorher)) await page.keyboard.press("Escape");
  };
  /** The lesson's Mitschriften in the store, the first first. */
  const gesichert = () =>
    page.evaluate(async (id) => {
      const s = await import("/src/storage/library.ts");
      return ((await s.loadLibrary()).mitschriften ?? []).filter((m) => m.lessonId === id).sort((a, b) => a.startedAt - b.startedAt);
    }, STUNDE);
  /** The lesson as stored: a Mitschrift never changes it. */
  const stundeStand = () =>
    page.evaluate(async (id) => {
      const s = await import("/src/storage/library.ts");
      return JSON.stringify((await s.loadLibrary()).lessons.find((x) => x.id === id) ?? null);
    }, STUNDE);

  try {
    // A lesson with three slides, opened anew (the app reads it at the start).
    await page.goto(url + "#/");
    await page.waitForSelector(".board-main", { timeout: 20000 });
    const folien = await page.evaluate(
      async ([vorlage, id, folien]) => {
        const s = await import("/src/storage/library.ts");
        const m = await import("/src/model/slides.ts");
        const l = (await s.loadLibrary()).lessons.find((x) => x.id === vorlage);
        const slides = folien.map(({ layout, ...rest }) => ({ ...m.createSlide(layout), ...rest }));
        // Its title differs from the slides' titles: slides 2 and 3 show it in their header line.
        await s.saveLesson({ ...l, id, number: 98, title: "Stunde im Rundgang", slides, boards: [], updatedAt: Date.now() });
        return slides.map((x) => ({ id: x.id, klicks: m.stepCount(x) }));
      },
      [vorlage, STUNDE, FOLIEN],
    );
    if (folien.some((f) => f.klicks)) fund("die Folien des Rundgangs haben Klickschritte, Weiter blättert dann nicht Folie um Folie");
    await page.goto("about:blank");
    await page.goto(url + `#/folien/${STUNDE}`);
    await page.waitForSelector(".sl-app .sl-present-btn", { timeout: 20000 });
    await schau("editor");
    const stundeVorher = await stundeStand();

    // Start, and turn slides with keys and with the buttons of the bar
    await drueck(page.locator(".sl-present-btn"));
    await page.waitForSelector(".sl-present", { timeout: 10000 });
    if (!(await zeigt("1 / 3"))) fund(`„Präsentieren“ beginnt nicht mit Folie 1 von 3 (${await zaehler()})`);
    if (!(await page.locator(".sl-present-frame").textContent()).includes(FOLIEN[0].title)) fund("Folie 1 ist nicht zu sehen");
    await schau("folie-1");
    for (const [taste, soll] of [["ArrowRight", "2 / 3"], [" ", "3 / 3"], ["ArrowLeft", "2 / 3"], ["Home", "1 / 3"], ["End", "3 / 3"], ["PageUp", "2 / 3"]]) {
      await page.keyboard.press(taste);
      if (!(await zeigt(soll))) fund(`die Taste „${taste === " " ? "Leertaste" : taste}“ führt nicht zu ${soll} (${await zaehler()})`);
    }
    const knopf = (name) => page.locator(".sl-controls").getByRole("button", { name, exact: true });
    for (const [name, soll] of [["Weiter", "3 / 3"], ["Zurück", "2 / 3"], ["Zurück", "1 / 3"]]) {
      await drueck(knopf(name));
      if (!(await zeigt(soll))) fund(`„${name}“ in der Leiste führt nicht zu ${soll} (${await zaehler()})`);
    }
    if (!(await knopf("Zurück").isDisabled())) fund("„Zurück“ ist auf Folie 1 nicht ausgegraut");

    if (!ipad) {
      // The mouse: a click on the slide goes on, in the left third back; with the pen off it never writes.
      await page.mouse.click(...(await punkt(0.8, 0.5)));
      if (!(await zeigt("2 / 3"))) fund("ein Klick rechts auf die Folie blättert nicht weiter");
      await page.mouse.click(...(await punkt(0.1, 0.5)));
      if (!(await zeigt("1 / 3"))) fund("ein Klick ins linke Drittel blättert nicht zurück");
      await page.mouse.move(...(await punkt(0.1, 0.4)));
      await page.mouse.down();
      await page.mouse.move(...(await punkt(0.2, 0.5)), { steps: 6 });
      await page.mouse.up();
      await ruhig();
      if (await striche()) fund("die Maus schreibt, obwohl der Stift aus ist");
      // The pen: P switches it on; the mouse writes, the slide stays; ⌘Z and „Rückgängig“ take a stroke back.
      await page.keyboard.press("p");
      await stiftBar.waitFor({ state: "visible", timeout: 5000 }).catch(() => fund("P zeigt die Stiftleiste nicht"));
      await schreib(0.4);
      if (!(await strichZahl(1))) fund("die Maus schreibt mit dem Stift nicht");
      if (!(await zeigt("1 / 3"))) fund(`der Strich mit der Maus blättert weiter (${await zaehler()})`);
      await schau("stift-maus");
      await page.keyboard.press("ControlOrMeta+z");
      if (!(await strichZahl(0))) fund("⌘Z nimmt den Strich nicht zurück");
      await schreib(0.45);
      await strichZahl(1);
    } else {
      // The finger with the pen off: it never writes. It turns slides: a tap right goes on, in the left third back;
      // a swipe (Chromium) too. A drag down does nothing.
      await geste(page, cdp, "touch", linie(await punkt(0.5, 0.3), await punkt(0.52, 0.7)));
      await ruhig();
      if (await striche()) fund("ein Finger schreibt, obwohl der Stift aus ist");
      if (cdp && !(await zeigt("1 / 3"))) fund(`ein Finger, der nach unten zieht, blättert (${await zaehler()})`);
      await page.touchscreen.tap(...(await punkt(0.8, 0.5)));
      if (!(await zeigt("2 / 3"))) fund("ein Tippen rechts auf die Folie blättert nicht weiter");
      await page.touchscreen.tap(...(await punkt(0.1, 0.5)));
      if (!(await zeigt("1 / 3"))) fund("ein Tippen ins linke Drittel blättert nicht zurück");
      if (cdp) {
        await geste(page, cdp, "touch", linie(await punkt(0.7, 0.5), await punkt(0.3, 0.52)));
        if (!(await zeigt("2 / 3"))) fund("Wischen nach links blättert nicht weiter");
        await geste(page, cdp, "touch", linie(await punkt(0.3, 0.5), await punkt(0.7, 0.52)));
        if (!(await zeigt("1 / 3"))) fund("Wischen nach rechts blättert nicht zurück");
      }
      // The pencil writes at once (without the pen switched on) and opens the pen bar; from then on the finger turns
      // slides instead of writing (until „Finger schreibt“ is switched on).
      await schreib(0.4);
      if (!(await strichZahl(1))) fund("der Pencil schreibt nicht");
      if (!(await zeigt("1 / 3"))) fund(`der Strich mit dem Pencil blättert weiter (${await zaehler()})`);
      await stiftBar.waitFor({ state: "visible", timeout: 5000 }).catch(() => fund("der Pencil öffnet die Stiftleiste nicht"));
      const finger = stiftBar.getByRole("button", { name: "Finger schreibt" });
      if (!(await gedrueckt(finger, "false"))) fund("nach dem ersten Pencil-Strich schreibt der Finger noch");
      await schau("pencil");
      await geste(page, cdp, "touch", linie(await punkt(0.5, 0.25), await punkt(0.52, 0.7)));
      await ruhig();
      if ((await striche()) !== 1) fund("der Finger schreibt neben dem Pencil");
      // „Finger schreibt“ on: now the finger writes; „Rückgängig“ takes it back.
      await drueck(finger);
      if (!(await gedrueckt(finger, "true"))) fund("„Finger schreibt“ lässt sich nicht einschalten");
      await geste(page, cdp, "touch", linie(await punkt(0.3, 0.7), await punkt(0.6, 0.72)));
      if (!(await strichZahl(2))) fund("mit „Finger schreibt“ schreibt der Finger nicht");
      await drueck(stiftBar.getByRole("button", { name: "Rückgängig" }));
      if (!(await strichZahl(1))) fund("„Rückgängig“ nimmt den Strich des Fingers nicht zurück");
      await drueck(finger);
      if (!(await gedrueckt(finger, "false"))) fund("„Finger schreibt“ lässt sich nicht wieder ausschalten");
    }
    // „Rückgängig“ in the bar takes the last stroke back; a new one stays for the Mitschrift.
    await drueck(stiftBar.getByRole("button", { name: "Rückgängig" }));
    if (!(await strichZahl(0))) fund("„Rückgängig“ nimmt den Strich nicht zurück");
    await schreib(0.5);
    if (!(await strichZahl(1))) fund("nach Rückgängig schreibt der Stift nicht mehr");

    // A blank board (squared) after this slide, written on
    await drueck(stiftBar.getByRole("button", { name: "Leere Tafel" }));
    await drueck(page.locator(".sl-pen-pop").getByRole("button", { name: "Kariert" }));
    if (!(await zeigt("Tafel"))) fund(`„Leere Tafel“ → „Kariert“ zeigt keine Tafel (${await zaehler()})`);
    if (!(await page.locator(".sl-present-frame > .sl-board.is-grid").isVisible())) fund("die leere Tafel ist nicht kariert");
    if (await striche()) fund("auf der neuen Tafel steht schon etwas");
    await schreib(0.45);
    if (!(await strichZahl(1))) fund("auf der leeren Tafel schreibt der Stift nicht");
    await schau("leere-tafel");
    await page.keyboard.press("ArrowLeft");
    if (!(await zeigt("1 / 3")) || !(await strichZahl(1))) fund("zurück auf Folie 1 ist der Strich nicht mehr da");
    await page.keyboard.press("ArrowRight");
    if (!(await zeigt("Tafel"))) fund("nach Folie 1 kommt nicht die leere Tafel");
    // Saved while presenting goes on, before it ends
    const laufend = await bisDa(async () => {
      const [m] = await gesichert();
      return m && !m.endedAt && m.pages.filter((p) => p.strokes.length).length === 2 ? m : null;
    });
    if (!laufend) fund("die Mitschrift wird beim Schreiben nicht laufend gesichert");

    // Ending asks „Mitschrift behalten?“ (on the Mac Esc puts the pen away first, the next Esc ends)
    if (ipad) await drueck(page.locator(".sl-controls").getByRole("button", { name: "Präsentation beenden" }));
    else {
      await esc();
      await stiftBar.waitFor({ state: "hidden", timeout: 5000 }).catch(() => fund("Esc legt den Stift nicht weg"));
      await esc();
    }
    const sichern = page.getByRole("dialog", { name: "Mitschrift behalten" });
    await sichern.waitFor({ state: "visible", timeout: 5000 });
    const name = sichern.getByRole("textbox", { name: "Name der Mitschrift" });
    if (!/^Mitschrift \d/.test(await name.inputValue())) fund(`der Name der Mitschrift ist nicht vorbelegt („${await name.inputValue()}“)`);
    await name.fill(`Rundgang ${geraet}`);
    await schau("mitschrift-behalten");
    await drueck(sichern.getByRole("button", { name: "Behalten", exact: true }));
    await page.waitForSelector(".sl-app .sl-present-btn", { timeout: 10000 });
    const boards = await bisDa(async () => {
      const l = await gesichert();
      return l.length && l[0].endedAt ? l : null;
    });
    if (!boards) throw new Error("die Mitschrift kommt nicht beendet im Speicher an");
    if ((await stundeStand()) !== stundeVorher) fund("„Behalten“ hat die Stunde geändert (die Mitschrift gehört nicht in die Stunde)");

    // Reloaded and opened again: the Mitschrift is there with its strokes (and the pencil's pressure)
    await page.reload();
    await page.waitForSelector(".sl-app .sl-present-btn", { timeout: 20000 });
    const [board] = await gesichert();
    await drueck(page.locator(".topbar").getByRole("button", { name: "Folien", exact: true }));
    await drueck(page.getByRole("menuitem", { name: /^Mitschriften · 1 …$/ }));
    const liste = page.getByRole("dialog", { name: "Mitschriften" });
    await liste.waitFor({ state: "visible", timeout: 5000 });
    const eintrag = liste.locator(".sl-boards-item");
    if ((await eintrag.count()) !== 1) fund(`nach dem Neuladen stehen ${await eintrag.count()} statt 1 Mitschrift da`);
    if ((await eintrag.first().getByRole("textbox").inputValue()) !== `Rundgang ${geraet}`) fund("die Mitschrift hat nach dem Neuladen nicht ihren Namen");
    if (!(await eintrag.first().textContent()).includes("1 Folie · 1 Tafel")) fund(`die Mitschrift nennt nicht „1 Folie · 1 Tafel“ (${(await eintrag.first().locator(".sl-boards-info > span").first().textContent())?.trim()})`);
    const vorschau = await eintrag.first().locator(".sl-boards-thumb > svg.sl-ink path").count();
    if (vorschau !== 1) fund(`die Vorschau der Mitschrift zeigt ${vorschau} statt 1 Strich`);
    await schau("mitschriften");
    const seite = board?.pages.find((p) => p.slideId === folien[0].id);
    const tafel = board?.pages.find((p) => !p.slideId);
    if (seite?.strokes.length !== 1) fund(`gesichert sind ${seite?.strokes.length ?? 0} statt 1 Strich auf Folie 1`);
    if (tafel?.strokes.length !== 1 || tafel.paper !== "grid" || tafel.after !== folien[0].id) fund(`die leere Tafel ist nicht richtig gesichert (${JSON.stringify(tafel && { ...tafel, strokes: tafel.strokes.length })})`);
    const strich = seite?.strokes[0];
    if (strich) {
      const druck = strich.points.filter((_, k) => k % 3 === 2);
      const [min, max] = [Math.min(...druck), Math.max(...druck)];
      if (ipad && (!strich.pressure || Math.abs(min - DRUCK[0]) > 0.011 || Math.abs(max - DRUCK.at(-1)) > 0.011)) fund(`der Druck des Pencils ist nicht gesichert (pressure ${strich.pressure}, ${min} … ${max})`);
      if (!ipad && (strich.pressure || min !== 0.5 || max !== 0.5)) fund(`ein Strich mit der Maus hat Druck (${min} … ${max})`);
    }

    // „Zeigen“ presents with it: the stroke on slide 1, the board after it; ending asks nothing (nothing new written)
    await drueck(eintrag.first().getByRole("button", { name: "Zeigen" }));
    await page.waitForSelector(".sl-present", { timeout: 10000 });
    if (!(await zeigt("1 / 3")) || !(await strichZahl(1))) fund("„Zeigen“ zeigt Folie 1 nicht mit ihrem Strich");
    await page.keyboard.press("ArrowRight");
    if (!(await zeigt("Tafel")) || !(await strichZahl(1)) || !(await page.locator(".sl-present-frame > .sl-board.is-grid").isVisible())) fund("„Zeigen“ bringt die karierte Tafel mit ihrem Strich nicht zurück");
    await schau("mitschrift-gezeigt");
    if (ipad) await drueck(page.locator(".sl-controls").getByRole("button", { name: "Präsentation beenden" }));
    else await esc();
    await page.waitForSelector(".sl-app .sl-present-btn", { timeout: 10000 }).catch(() => fund("nach „Zeigen“ endet die Präsentation nicht ohne Rückfrage"));

    // Presenting breaks off (the page is reloaded while presenting): what was written is there, „Weiter, wo du warst?“
    await drueck(page.locator(".sl-present-btn"));
    await page.waitForSelector(".sl-present", { timeout: 10000 });
    if (!ipad) await page.keyboard.press("p");
    await schreib(0.5);
    if (!(await strichZahl(1))) fund("beim zweiten Präsentieren schreibt der Stift nicht");
    const zweite = await bisDa(async () => (await gesichert()).find((m) => !m.endedAt && m.pages.some((p) => p.strokes.length)) ?? null);
    if (!zweite) fund("die zweite Mitschrift wird nicht laufend gesichert");
    await page.reload();
    await page.waitForSelector(".sl-app .sl-present-btn", { timeout: 20000 });
    await drueck(page.locator(".sl-present-btn"));
    const frage = page.getByRole("dialog", { name: "Weiter, wo du warst?" });
    if (!(await frage.waitFor({ state: "visible", timeout: 5000 }).then(() => true, () => false))) fund("nach dem Neuladen fragt „Präsentieren“ nicht „Weiter, wo du warst?“");
    else {
      await schau("weiter-wo-du-warst");
      await drueck(frage.getByRole("button", { name: "Weitermachen" }));
      await page.waitForSelector(".sl-present", { timeout: 10000 });
      if (!(await zeigt("1 / 3")) || !(await strichZahl(1))) fund("„Weitermachen“ bringt Folie 1 mit ihrem Strich nicht zurück");
      if (ipad) await drueck(page.locator(".sl-controls").getByRole("button", { name: "Präsentation beenden" }));
      else await esc();
      await page.waitForSelector(".sl-app .sl-present-btn", { timeout: 10000 }).catch(() => fund("nach „Weitermachen“ endet die Präsentation nicht ohne Rückfrage"));
      const beide = await bisDa(async () => {
        const l = await gesichert();
        return l.length === 2 && l.every((m) => m.endedAt) ? l : null;
      });
      if (!beide) fund(`nach dem Beenden sind nicht zwei beendete Mitschriften gesichert (${JSON.stringify((await gesichert()).map((m) => ({ name: m.name, endedAt: m.endedAt })))})`);
    }
    if ((await stundeStand()) !== stundeVorher) fund("die Mitschriften haben die Stunde geändert");

    if (ipad) {
      // The Referentenansicht needs a second window on a second screen, so a touch screen without hover (as the iPad
      // is) does not offer it. Only where the browser plays such a screen, and back at the slides (otherwise an earlier
      // step went wrong and has been reported).
      const ohneHover = await page.evaluate(() => matchMedia("(hover: none)").matches);
      const beiDenFolien = await page.locator(".sl-app .sl-present-btn").isVisible();
      if (!ohneHover) console.log(`  ${vorsatz}${geraet} präsentieren: hier gilt (hover: none) nicht, der Knopf „Referentenansicht“ bleibt ungeprüft`);
      else if (beiDenFolien && (await page.locator(".sl-speaker-btn").isVisible())) fund("der Knopf „Referentenansicht“ ist am iPad zu sehen");
    } else {
      // Referentenansicht with one screen: the new window shows the slides for the projector, this one the speaker
      // view (current slide, notes, what comes next). Both turn together, from either window.
      const [beamer] = await Promise.all([page.waitForEvent("popup", { timeout: 10000 }), page.locator(".sl-speaker-btn").click()]);
      beobachten(beamer, fehler);
      const sprecher = page.getByRole("dialog", { name: "Referentenansicht" });
      await sprecher.waitFor({ state: "visible", timeout: 10000 });
      await beamer.waitForFunction(() => document.getElementById("baukasten-root")?.style.visibility === "" && !!document.querySelector(".sl-present-frame"), null, { timeout: 10000 });
      const beide = async (k) => {
        const ok = await page
          .waitForFunction(([zahl, notiz]) => document.querySelector(".sl-speaker-count")?.textContent.startsWith(zahl) && document.querySelector(".sl-speaker-notes")?.textContent === notiz, [`Folie ${k + 1} / 3`, FOLIEN[k].notes], { timeout: 5000 })
          .then(() => true, () => false);
        if (!ok) fund(`die Referentenansicht zeigt nicht Folie ${k + 1} mit ihren Notizen (${(await page.locator(".sl-speaker-count").textContent())?.trim()})`);
        const dort = await beamer.waitForFunction((t) => document.querySelector(".sl-present-frame")?.textContent.includes(t), FOLIEN[k].title, { timeout: 5000 }).then(() => true, () => false);
        if (!dort) fund(`das Beamer-Fenster zeigt nicht Folie ${k + 1}`);
      };
      await beide(0);
      // The window stays open (in the dev server React's StrictMode runs the cleanup of Presenter.tsx once at the start).
      await page.waitForTimeout(300);
      if (beamer.isClosed() || !(await sprecher.isVisible())) fund("das Beamer-Fenster schließt gleich nach dem Öffnen");
      if (!(await sprecher.getByText("Als Nächstes: Folie 2").isVisible())) fund("die Referentenansicht zeigt nicht, was als Nächstes kommt");
      if (!(await beamer.locator(".sl-popup-hint").isVisible())) fund("das Beamer-Fenster zeigt den Hinweis zum Hinüberziehen nicht");
      await schau("referentenansicht");
      await schau("referentenansicht-beamer", beamer);
      await sprecher.locator(".sl-speaker-nav").getByRole("button", { name: "Weiter" }).click();
      await beide(1);
      await beamer.keyboard.press("ArrowRight");
      await beide(2);
      await page.keyboard.press("ArrowLeft");
      await beide(1);
      // A click on the hint puts the projector window in full screen. Only in Chromium: Playwright's WebKit does not
      // reliably close a window in full screen (the walkthrough saw the wrong window close, or none; Safari itself
      // not checked).
      if (engine === "chromium") {
        await beamer.locator(".sl-popup-hint").click();
        await beamer.locator(".sl-popup-hint").waitFor({ state: "hidden", timeout: 5000 }).catch(() => fund("ein Klick auf den Hinweis im Beamer-Fenster blendet ihn nicht aus"));
        if (await page.locator(".sl-speaker-wait").isVisible()) fund("die Referentenansicht wartet weiter auf das Beamer-Fenster");
      }
      await schau("referentenansicht-weiter");
      const zu = beamer.waitForEvent("close", { timeout: 5000 }).catch(() => {});
      await sprecher.getByRole("button", { name: "Beenden" }).click();
      await zu;
      if (!beamer.isClosed()) fund("„Beenden“ schließt das Beamer-Fenster nicht");
      await page.waitForSelector(".sl-app .sl-present-btn", { timeout: 10000 }).catch(() => fund("„Beenden“ in der Referentenansicht führt nicht zurück zu den Folien"));
    }
    await ruhig();
    for (const x of fehler.splice(0)) fund(x);
  } catch (e) {
    fund(e.message.split("\n")[0]);
    // Errors in the console are often the reason.
    for (const x of fehler.splice(0)) fund(x);
    await page.screenshot({ path: join(ordner, `${vorsatz}${geraet}-praesentieren-fehler.png`) }).catch(() => {});
  }
  await schliessen(ctx);
}
