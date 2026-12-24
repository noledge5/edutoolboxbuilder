// The checks of one screen of Lernquest, run in the page by Playwright (`await page.evaluate(pruefen)`): sideways scroll,
// text sticking out or cut off, buttons smaller than 40 px, answers under the footer. Used by the walkthrough
// (lernquest-rundgang.mjs) and the check of the exercise formats (aufgaben-pruefen.mjs). The page must count its widest
// width in `window.__breiteste` (both scripts add that with addInitScript).

/** Checks of one screen, run in the page. */
export function pruefen() {
  const vw = innerWidth;
  const sichtbar = (el) => {
    const s = getComputedStyle(el);
    return (
      s.display !== "none" && s.visibility !== "hidden" && +s.opacity > 0.05
    );
  };
  const scrollt = (el) => {
    for (let a = el.parentElement; a; a = a.parentElement)
      if (/auto|scroll/.test(getComputedStyle(a).overflowX)) return true;
    return false;
  };
  const name = (el) =>
    (typeof el.className === "string" && el.className
      ? "." + el.className.split(" ")[0]
      : el.tagName.toLowerCase()) +
    " „" +
    (el.innerText || el.getAttribute("aria-label") || "").trim().slice(0, 30) +
    "“";
  const out = [];
  // the widest the page got since the last screen (animations can push it out for a moment only)
  if (
    Math.max(window.__breiteste || 0, document.documentElement.scrollWidth) >
    vw + 1
  )
    out.push("Seite scrollt seitwärts");
  window.__breiteste = 0;
  for (const el of document.querySelectorAll("body *")) {
    if (el.closest("svg") || !sichtbar(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    const text = (el.innerText || "").trim();
    // a stage (Buehne.tsx) is wider than its frame on purpose; inside it only elements with a text of their own count
    if (el.closest(".lqb-buehne") && ![...el.childNodes].some((k) => k.nodeType === 3 && k.textContent.trim())) continue;
    // empty decoration (sparkles, confetti) may fly out
    if ((r.right > vw + 2 || r.left < -2) && text && !scrollt(el))
      out.push("ragt raus: " + name(el));
    const s = getComputedStyle(el);
    if (
      !el.children.length &&
      text &&
      !el.matches(".lq-unsichtbar") &&
      el.scrollWidth > el.clientWidth + 2 &&
      (s.overflowX === "hidden" || s.textOverflow === "ellipsis")
    )
      out.push("abgeschnitten: " + name(el));
    if (
      el.matches("button, a[href], [role=button], input, select") &&
      !el.disabled &&
      (r.width < 40 || r.height < 40)
    )
      out.push(
        "klein: " +
          name(el) +
          " " +
          Math.round(r.width) +
          "×" +
          Math.round(r.height),
      );
  }
  const fuss = document.querySelector(".lq-fuss");
  if (fuss) {
    const oben = fuss.getBoundingClientRect().top;
    for (const el of document.querySelectorAll(
      ".lq-uebung button, .lq-bild, .lq-option, .lq-kachel",
    )) {
      if (!sichtbar(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.height && r.bottom > oben + 2)
        out.push(
          "verdeckt: " + name(el) + " " + Math.round(r.bottom - oben) + " px",
        );
    }
  }
  return [...new Set(out)];
}
