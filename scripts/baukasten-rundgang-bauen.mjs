// Building a sheet in the walkthrough of the Baukasten (scripts/baukasten-rundgang.mjs), on every device and engine:
// from an empty page with a structure of the subject, writing with Tab and Enter, „+“ and the key "/", pulling lines
// and width, gaps by tapping with their word bank, and the pages as small pictures. In a context of its own, so the
// steps before and after find the sample library as it was.
import { join } from "node:path";
import { schliessen } from "./baukasten-rundgang-praesentieren.mjs";

/**
 * Pulls `griff` (its middle) over the ways [dx, dy] and lets go so fast that nothing is drawn between the moves and the
 * letting go, as on a busy device: what counts is where the hand was last, not what was drawn last. `an`: the part that
 * hears the moves, where it is not the one pulled.
 */
export async function ruck(page, griff, wege, an = griff) {
  const r = await page.locator(griff).boundingBox();
  const [x, y] = [r.x + r.width / 2, r.y + r.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.locator(an).evaluate(
    (el, punkte) => {
      const zeig = (art, [clientX, clientY]) => el.dispatchEvent(new PointerEvent(art, { bubbles: true, cancelable: true, pointerId: 1, pointerType: "mouse", buttons: 1, clientX, clientY }));
      for (const p of punkte) zeig("pointermove", p);
      zeig("pointerup", punkte.at(-1));
    },
    wege.map(([dx, dy]) => [x + dx, y + dy]),
  );
  await page.mouse.up();
  await page.waitForTimeout(300);
}

export async function bauen({ browser, vorsatz, geraet, w, h, url, ordner, funde, pruefen, beobachten }) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  const fehler = [];
  beobachten(page, fehler);
  let n = 0;
  const schau = async (name) => {
    await page.waitForTimeout(300);
    const f = [...(await page.evaluate(pruefen)), ...fehler.splice(0)];
    await page.screenshot({ path: join(ordner, `${vorsatz}${geraet}-bauen-${++n}-${name}.png`) });
    for (const x of f) funde.push(`${geraet} bauen ${name}: ${x}`);
    console.log(`${f.length ? "✗" : "✓"} ${vorsatz}${geraet} bauen ${name}${f.length ? " – " + f.join("; ") : ""}`);
  };
  /** A finding unless it is as it should be. */
  const soll = (ok, was) => ok || funde.push(`${geraet} bauen: ${was}`);
  const bausteine = () => page.locator(".canvas [data-block-id]").count();
  const feld = () =>
    page.evaluate(() => {
      const e = document.activeElement;
      return e?.matches("[data-inline-input]") ? { text: e.value, alles: e.selectionStart === 0 && e.selectionEnd === e.value.length } : null;
    });
  const zug = async (griff, dx, dy) => {
    const r = await page.locator(griff).boundingBox();
    const [x, y] = [r.x + r.width / 2, r.y + r.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx / 2, y + dy / 2, { steps: 3 });
    await page.mouse.move(x + dx, y + dy, { steps: 3 });
    await page.mouse.up();
    await page.waitForTimeout(250);
  };
  try {
    page.setDefaultTimeout(8000);
    await page.goto(url + "#/modul/demo-geo9-m2");
    await page.getByRole("button", { name: "Ausarbeiten" }).first().click({ timeout: 20000 });
    await page.waitForSelector(".po-scaffolds button");
    await page.waitForTimeout(1200);
    await schau("leeres-blatt");

    // A structure for the subject: on one page, the first text open; one press takes it back
    await page.locator(".po-scaffolds button", { hasText: "Text und Fachwörter" }).click();
    await page.waitForTimeout(400);
    const geruest = await bausteine();
    soll(geruest >= 4 && (await page.locator(".page-frame").count()) === 1, "Das Gerüst steht nicht auf einer Seite");
    soll((await feld())?.alles, "Nach dem Gerüst ist der erste Text nicht zum Schreiben offen");
    await page.keyboard.type("Vulkane entstehen oft dort, wo zwei Platten sich treffen.");
    await page.keyboard.press("Tab");
    soll((await feld())?.alles, "Tab öffnet nicht den nächsten Text");
    await page.keyboard.press("Shift+Tab");
    soll((await feld())?.text.startsWith("Vulkane entstehen"), "⇧Tab geht nicht zum Text davor zurück");
    await page.keyboard.press("Escape");
    soll((await page.locator(".ed-block.is-selected").count()) === 1, "Nach Esc ist der Baustein nicht mehr ausgewählt");
    await schau("geruest");

    // The key "/": a block at the end of what is chosen, found by its name
    await page.keyboard.press("/");
    await page.waitForSelector(".ins");
    await page.keyboard.type("ankreuz");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(300);
    soll((await bausteine()) === geruest + 1, "„/“ fügt keinen Baustein ein");
    soll((await feld())?.alles, "Nach „/“ ist der neue Baustein nicht zum Schreiben offen");

    // Enter: the next line of a list; one left as it is goes away again
    await page.keyboard.press("Tab");
    await page.keyboard.type("Erste Antwort");
    const wahl = page.locator(".ed-block.is-selected .ws-option, .ed-block.is-selected [data-edit*='options#'], .ed-block.is-selected [data-inline-input]");
    const vorher = await wahl.count();
    await page.keyboard.press("Enter");
    soll((await feld())?.text === "…", "Enter macht keine neue Zeile");
    await page.keyboard.type("Zweite Antwort");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(200);
    soll((await feld()) === null, "Enter in einer leeren Zeile beendet das Schreiben nicht");
    soll((await wahl.count()) > vorher - 1 && (await page.locator(".ed-block.is-selected").innerText()).includes("Zweite Antwort"), "Die neue Zeile fehlt auf dem Blatt");
    soll(!(await page.locator(".ed-block.is-selected").innerText()).includes("…"), "Die leere Zeile bleibt auf dem Blatt stehen");
    // The right answer: a click on its circle
    await page.locator(".ed-block.is-selected [data-tick]").nth(1).click();
    soll((await page.locator(".ed-block.is-selected .ws-check.is-correct").count()) === 1, "Ein Klick auf den Kreis setzt nicht die richtige Antwort");
    await schau("zeilen");

    // „+“ between two blocks; ⌘Z without writing takes the new block out again
    const mitte = await page.locator(".canvas [data-block-id]").nth(2).boundingBox();
    await page.locator(".canvas").evaluate((el, y) => el.scrollBy(0, y), mitte.y - h / 2);
    await page.waitForTimeout(200);
    const ziel = await page.locator(".canvas [data-block-id]").nth(2).boundingBox();
    await page.mouse.move(ziel.x + 90, ziel.y + 20);
    await page.mouse.move(ziel.x + 90, ziel.y - 6, { steps: 3 });
    await page.locator(".po-gap:not(.is-quiet) button").click();
    await page.waitForSelector(".ins");
    await schau("einfuegen");
    await page.locator(".ins-item", { hasText: "Merksatz" }).first().click();
    await page.waitForTimeout(300);
    soll((await page.locator(".canvas [data-block-id]").nth(2).locator(".ws-merksatz").count()) === 1 || (await page.locator(".ed-block.is-selected").count()) === 1, "„+“ fügt nicht an der Stelle ein");
    await page.keyboard.press("ControlOrMeta+z");
    await page.waitForTimeout(300);
    soll((await bausteine()) === geruest + 1, "⌘Z gleich nach dem Einfügen nimmt den Baustein nicht heraus");

    // Pulling: lines at the lower edge, width at the right one, each one step to undo
    const offen = page.locator(".canvas [data-block-id]:has(.ws-prompt):has(> * .ws-lines)").last();
    const id = await offen.getAttribute("data-block-id");
    const block = page.locator(`.canvas [data-block-id="${id}"]`);
    await block.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(200);
    await block.click({ position: { x: 8, y: 8 } });
    await page.waitForTimeout(300);
    const hoehe = async () => (await block.boundingBox()).height;
    const vorZug = await hoehe();
    await zug(".po-handle.is-grow", 0, 60);
    soll((await hoehe()) > vorZug + 20, "Der Griff unten macht nicht mehr Zeilen");
    // On a tablet the panel lies over the right edge: there the width is set in the panel.
    const griff = await page.locator(".po-handle.is-width").boundingBox();
    const frei = await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest(".po-handle"), [griff.x + griff.width / 2, griff.y + griff.height / 2]);
    if (frei) {
      const breite = (await block.boundingBox()).width;
      await zug(".po-handle.is-width", -breite / 2, 0);
      soll(await block.evaluate((el) => /6/.test(el.style.gridColumn)), "Der Griff rechts macht den Baustein nicht halb so breit");
      await schau("gezogen");
      await page.keyboard.press("ControlOrMeta+z");
      await page.waitForTimeout(250);
      soll(await block.evaluate((el) => /12/.test(el.style.gridColumn)), "Rückgängig stellt die Breite nicht wieder her");
      await ruck(page, ".po-handle.is-width", [[-breite / 3, 0], [-breite / 2, 0]]);
      soll(await block.evaluate((el) => /6/.test(el.style.gridColumn)), "Schnell losgelassen verliert der Griff rechts den letzten Ruck");
      await page.keyboard.press("ControlOrMeta+z");
      await page.waitForTimeout(250);
      await ruck(page, ".po-handle.is-width", [[-breite / 2, 0], [0, 0]]);
      soll(await block.evaluate((el) => /12/.test(el.style.gridColumn)), "Schnell hin und zurück gezogen bleibt der Baustein schmal");
    }
    const vorRuck = await hoehe();
    await ruck(page, ".po-handle.is-grow", [[0, 30], [0, 60]]);
    soll((await hoehe()) > vorRuck + 20, "Schnell losgelassen verliert der Griff unten den letzten Ruck");

    // Gaps by tapping, and their words as a word bank above
    await page.keyboard.press("/");
    await page.waitForSelector(".ins");
    await page.keyboard.type("lück");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(300);
    await page.keyboard.type("Magma steigt auf und wird zu Lava.");
    await page.keyboard.press("Escape");
    // On a tablet the panel closes while writing and comes back with a tap on the block.
    if (!(await page.locator(".gap-words").isVisible())) await page.locator(".ed-block.is-selected .ws-prompt, .ed-block.is-selected .ws-num").first().click();
    for (const wort of ["Magma", "Lava"]) await page.locator(".gap-words").getByRole("button", { name: wort, exact: true }).click();
    await page.getByRole("button", { name: "Wortspeicher aus 2 Lücken" }).click();
    await page.waitForTimeout(400);
    soll((await page.locator(".canvas .ws-words, .canvas .ws-wordbank").allInnerTexts()).join(" ").includes("Magma") || (await page.locator(".canvas").innerText()).includes("Wortspeicher"), "Der Wortspeicher aus den Lücken fehlt");
    await schau("luecken");

    // A word list: Enter after the last word starts the next row
    await page.keyboard.press("/");
    await page.waitForSelector(".ins");
    await page.keyboard.type("vokabelliste");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(400);
    const zeilen = () => page.locator(".canvas .ws-vocab-row:not(.is-head)").count();
    const woerter = await zeilen();
    for (let k = 1; k < woerter; k++) await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await page.keyboard.type("volcano");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await page.keyboard.type("Vulkan");
    await page.keyboard.press("Escape");
    soll((await zeilen()) === woerter + 1 && /volcano[\s\S]*Vulkan/.test(await page.locator(".canvas .ws-vocab-row").last().innerText()), "Enter macht in der Vokabelliste keine neue Zeile");
    await schau("vokabeln");

    // Made out of it: a match below the list, with its solution
    const vorDaraus = await bausteine();
    await page.locator(".canvas [data-block-id]", { has: page.locator(".ws-vocab") }).first().click({ position: { x: 4, y: 4 } });
    await page.locator(".ed-toolbar [aria-label='Daraus machen']").click();
    await page.waitForSelector(".ins");
    await schau("daraus-menue");
    await page.locator(".ins-item", { hasText: "Zuordnen" }).first().click();
    await page.waitForTimeout(500);
    soll((await bausteine()) === vorDaraus + 1 && (await page.locator(".canvas .ed-block.is-selected .ws-match").count()) === 1, "Aus der Vokabelliste wird kein Zuordnen");
    await schau("daraus-gemacht");

    // Pasted from Word: heading, text with a bold word, a table with its values, then the climate diagram out of it
    await page.keyboard.press("Escape");
    const monate = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
    const tabelle = monate.map((m, k) => `<tr><td><p>${m}</p></td><td><p>${10 + k},5</p></td><td><p>${90 - 5 * k}</p></td></tr>`).join("");
    const html = `<h1>Klima in Catania</h1><p>Im Sommer ist es dort <b>heiß</b> und trocken.</p><table><tr><td><b>Monat</b></td><td><b>Temperatur (°C)</b></td><td><b>Niederschlag (mm)</b></td></tr>${tabelle}</table>`;
    const vorEinfuegen = await bausteine();
    const einfuegen = (daten) =>
      page.evaluate((daten) => {
        const d = new DataTransfer();
        for (const [art, text] of Object.entries(daten)) d.setData(art, text);
        const e = new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true });
        // WebKit gives an event made by a script no data.
        if (!e.clipboardData?.types.length) Object.defineProperty(e, "clipboardData", { value: d });
        (document.activeElement ?? document.body).dispatchEvent(e);
      }, daten);
    await einfuegen({ "text/html": html, "text/plain": "Klima in Catania" });
    await page.waitForTimeout(600);
    soll((await bausteine()) === vorEinfuegen + 3, `Aus Word kommen ${(await bausteine()) - vorEinfuegen} statt 3 Bausteine an`);
    soll((await page.locator(".canvas strong", { hasText: "heiß" }).count()) > 0, "Die Fettung aus Word fehlt");
    const werte = page.locator(".canvas [data-block-id]", { has: page.locator(".ws-table-cell.is-given") }).last();
    soll((await werte.locator(".ws-table-cell.is-given").count()) === 24, "Die Werte der Tabelle fehlen auf dem Blatt");
    await werte.scrollIntoViewIfNeeded();
    await werte.click({ position: { x: 4, y: 4 } });
    await schau("aus-word");
    await page.locator(".ed-toolbar [aria-label='Daraus machen']").click();
    await page.locator(".ins-item", { hasText: "Klimadiagramm" }).click();
    await page.waitForTimeout(500);
    soll((await page.locator(".canvas .ed-block.is-selected svg").count()) > 0, "Aus der Tabelle wird kein Klimadiagramm");
    await schau("klimadiagramm");

    // Words chosen while writing: bold with ⌘B, a mark from the bar
    await page.keyboard.press("Escape");
    const text = page.locator(".canvas .ws-text", { hasText: "Im Sommer" }).first();
    await text.scrollIntoViewIfNeeded();
    await text.click();
    if (!(await feld())) await text.click();
    soll(await feld(), "Der eingefügte Text geht nicht zum Schreiben auf");
    const waehle = (wort) =>
      page.evaluate((wort) => {
        const e = document.activeElement;
        const at = e.value.indexOf(wort);
        e.setSelectionRange(at, at + wort.length);
      }, wort);
    await waehle("Sommer");
    await page.keyboard.press("ControlOrMeta+b");
    await waehle("trocken");
    await page.waitForSelector(".mark-bar");
    await schau("auszeichnen");
    await page.locator(".mark-bar button", { hasText: "Farbe" }).click();
    soll((await feld())?.text === "Im **Sommer** ist es dort **heiß** und {{trocken}}.", `Auszeichnen macht: ${(await feld())?.text}`);
    await page.keyboard.press("Escape");
    soll((await page.locator(".mark-bar").count()) === 0, "Die Leiste bleibt nach dem Schreiben stehen");

    // The pages as small pictures: copy one
    await page.keyboard.press("Escape");
    await page.locator(".desk-pages").click();
    await page.waitForSelector(".strip-page");
    await page.locator(".strip-page").first().click();
    const seiten = () => page.locator(".page-frame").count();
    const vorSeiten = await seiten();
    await page.locator(".strip").getByRole("button", { name: "Seite duplizieren" }).click();
    await page.waitForTimeout(500);
    soll((await seiten()) === vorSeiten + 1, "Die Seite wird nicht dupliziert");
    const neu = await page.locator(".strip-page").evaluateAll((alle) => alle.findIndex((el) => el.classList.contains("is-on")));
    soll(neu > 0, "Die neue Seite ist nicht ausgewählt");
    const oben = await page.locator(".page-frame").nth(neu).evaluate((el) => el.getBoundingClientRect().top - el.closest(".canvas").getBoundingClientRect().top);
    soll(Math.abs(oben) < 80, `Die neue Seite steht nicht im Bild (${Math.round(oben)} px)`);
    await page.keyboard.press("Escape");
    await schau("seiten");
    // Pulling the first sheet behind the last one, let go at once
    const ordnung = () => page.locator(".page-frame").evaluateAll((alle) => alle.map((el) => el.querySelector("[data-block-id]")?.dataset.blockId ?? ""));
    await page.locator(".strip-page").first().click();
    await page.waitForTimeout(300);
    const reihe = await ordnung();
    const [erste, letztes] = [await page.locator(".strip-page").first().boundingBox(), await page.locator(".strip-sheet").last().boundingBox()];
    const weit = letztes.x + letztes.width + 10 - (erste.x + erste.width / 2);
    await ruck(page, ".strip-page >> nth=0", [[weit / 2, 0], [weit, 0]]);
    const nachher = await ordnung();
    soll(nachher[0] !== reihe[0] && nachher.indexOf(reihe[0]) > 0 && nachher.length === reihe.length, "Schnell losgelassen bleibt das Blatt in der Seitenleiste liegen");
    await schau("seiten-gezogen");
  } finally {
    await schliessen(ctx);
  }
}
