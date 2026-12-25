// Part of the Baukasten walkthrough (scripts/baukasten-rundgang.mjs): the page a child opens on the phone (a/#<id>).
// A made-up handout, nothing leaves the machine: its file is played here and the results go nowhere.
import { webcrypto } from "node:crypto";
import { join } from "node:path";

const ID = "rundgang-handy";
/** Narrow, as many phones of the children are. */
const HANDY = { width: 360, height: 740 };

export async function schueler({ browser, vorsatz, url, ordner, funde, pruefen, beobachten }) {
  const ctx = await browser.newContext({ viewport: HANDY });
  const page = await ctx.newPage();
  const fehler = [];
  beobachten(page, fehler);
  const fund = (text) => funde.push(`schülerseite: ${text}`);
  const schau = async (name) => {
    await page.waitForTimeout(250);
    await page.screenshot({ path: join(ordner, `${vorsatz}handy-${name}.png`), fullPage: true });
    for (const x of await page.evaluate(pruefen)) fund(`${name}: ${x}`);
    for (const x of fehler.splice(0)) fund(`${name}: ${x}`);
  };
  try {
    const paar = await webcrypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveKey"]);
    const b = (id, type, props) => ({ id, type, span: 12, props: { prompt: "Aufgabe", competence: "", level: "", points: "", mat: "", ...props } });
    const auftrag = {
      format: "baukasten-auftrag",
      v: 1,
      id: ID,
      title: "Treibhauseffekt",
      mode: "uebung",
      lang: "de",
      help: true,
      icon: "globe",
      code: "K9 · M1 · S1",
      key: await webcrypto.subtle.exportKey("jwk", paar.publicKey),
      pages: [
        {
          title: "Donaudampfschifffahrtsgesellschaft und Klima",
          kicker: "Klasse 9",
          type: "uebung",
          blocks: [
            // a long address must break, or the page can be pushed sideways
            b("s-text", "text", { text: "Quelle: https://www.beispiel-klimadaten.de/unterricht/klasse9/treibhauseffekt-und-kohlenstoffkreislauf-2026.html" }),
            b("s-gap", "gap", { text: "Die Erde wird durch [[Treibhausgase]] wärmer, vor allem durch [[Kohlenstoffdioxid]]." }),
            b("s-mc", "mc", { options: "*Kohlenstoffdioxid\nSauerstoff" }),
          ],
        },
      ],
      images: {},
      picks: {},
      createdAt: 1,
    };
    // Everything that is not the page itself: the handout as a file, the rest does not exist.
    await page.route((u) => !u.href.startsWith(url), (route) =>
      route.request().url().includes(ID) ? route.fulfill({ status: 200, headers: { "access-control-allow-origin": "*" }, contentType: "application/json", body: JSON.stringify(auftrag) }) : route.abort(),
    );
    await page.goto(`${url}a/#${ID}`);
    await page.waitForSelector(".st-name input", { timeout: 20000 });
    await schau("start");
    await page.locator(".st-name input").fill("Mia");
    await page.locator(".st-start .is-main").click();
    await page.waitForSelector(".st-input", { timeout: 10000 });
    await page.locator(".st-input").nth(0).fill("Treibhausgase");
    await page.locator(".st-input").nth(1).fill("Sauerstoff");
    await page.locator(".st-choice", { hasText: "Sauerstoff" }).click();
    for (const knopf of await page.getByRole("button", { name: "Prüfen" }).all()) await knopf.click();
    // Right and wrong are told by a sign as well as by the colour
    const zeichen = await page.locator(".st-verdict").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")).join(", "));
    if (zeichen !== "richtig, noch nicht richtig") fund(`nach dem Prüfen stehen die Zeichen „${zeichen}“ statt „richtig, noch nicht richtig“`);
    if (!(await page.locator(".st-choice.is-wrong .lucide-x").count())) fund("eine falsche Auswahl trägt kein Kreuz");
    // A button on one line reads as a button; on two it looks broken
    const umbruch = await page.locator(".st-btn").evaluateAll((els) => els.filter((e) => e.offsetHeight > 56).map((e) => e.textContent.trim()));
    if (umbruch.length) fund(`Knöpfe brechen um: ${umbruch.join(", ")}`);
    await schau("geprueft");
  } catch (e) {
    fund(`abgebrochen – ${e.message.split("\n")[0]}`);
    await page.screenshot({ path: join(ordner, `${vorsatz}handy-abbruch.png`) }).catch(() => {});
  } finally {
    await page.unrouteAll({ behavior: "ignoreErrors" }).catch(() => {});
    await ctx.close();
  }
}
