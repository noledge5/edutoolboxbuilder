// Movement that answers the child's finger (22.12.2026): springs instead of fixed curves. The physics is the spring of
// Motion (github.com/motiondivision/motion, MIT); the browser plays it as a Web Animation, so it runs smoothly while the
// page works. Nothing stays on the element afterwards (fill „backwards“), so the press styles in lernquest.css keep
// working. „Bewegung reduzieren“ (`ruhig`) stops all of it; the system setting does not (decision of the teacher, 13.11.2026).
import { spring } from 'motion';
import { useLayoutEffect, useRef } from 'react';
import { ruhig } from '../figuren/Figur';

export interface FederArt {
  steif: number;
  daempfung: number;
}
/** Quick and lively, for small things that land (tiles, stars). */
export const LEBENDIG: FederArt = { steif: 420, daempfung: 24 };
/** Calm, nearly without overshoot, for large areas (cards, sheets). */
export const RUHIG: FederArt = { steif: 320, daempfung: 30 };

const SCHRITTE = 28;
const fertige = new Map<string, { duration: number; easing: string }>();

/** A spring as length and curve of a Web Animation. `tempo`: the speed at the start, in ways per second (a finger that
 *  lets go while moving). */
export function feder({ steif, daempfung }: FederArt, tempo = 0): { duration: number; easing: string } {
  const key = `${steif}|${daempfung}|${tempo.toFixed(1)}`;
  const schon = fertige.get(key);
  if (schon) return schon;
  const g = spring({ keyframes: [0, 1], stiffness: steif, damping: daempfung, mass: 1, velocity: tempo, restDelta: 0.004, restSpeed: 0.02 });
  let duration = 0;
  while (duration < 1600 && !g.next(duration).done) duration += 10;
  const werte = Array.from({ length: SCHRITTE + 1 }, (_, i) => (i === SCHRITTE ? 1 : Math.round(g.next((i * duration) / SCHRITTE).value * 1000) / 1000));
  // Browsers before 2023 do not know linear(); they get a curve that also overshoots a little.
  const kann = typeof CSS === 'undefined' || !CSS.supports || CSS.supports('animation-timing-function', 'linear(0, 1)');
  const out = { duration, easing: kann ? `linear(${werte.join(', ')})` : 'cubic-bezier(0.34, 1.3, 0.64, 1)' };
  if (fertige.size < 60) fertige.set(key, out);
  return out;
}

/** Plays `bilder` on an element as a spring; nothing where motion is off or the browser cannot. */
export function spiele(el: Element | null | undefined, bilder: Keyframe[], art: FederArt = LEBENDIG, mehr: KeyframeAnimationOptions = {}, tempo = 0): Animation | null {
  if (!el || ruhig() || typeof el.animate !== 'function') return null;
  return el.animate(bilder, { ...feder(art, tempo), fill: 'backwards', ...mehr });
}

/** Lets elements come in one after the other (answers of a new exercise). */
export function auftritt(els: Iterable<Element>, abstand = 45, ab = 60) {
  let i = 0;
  for (const el of els) spiele(el, [{ opacity: 0, transform: 'translateY(22px) scale(0.94)' }, { opacity: 1, transform: 'none' }], RUHIG, { delay: ab + Math.min(i++, 8) * abstand });
}

/** The exercise just finished leaves to the left as a picture of itself, while the new one is already there. */
export function abgang(el: HTMLElement | null) {
  const eltern = el?.offsetParent;
  if (!el || !(eltern instanceof HTMLElement) || ruhig() || typeof el.animate !== 'function') return;
  const bild = el.cloneNode(true) as HTMLElement;
  bild.classList.add('lq-abgang');
  bild.inert = true;
  bild.setAttribute('aria-hidden', 'true');
  bild.style.top = `${el.offsetTop}px`;
  bild.style.left = `${el.offsetLeft}px`;
  bild.style.width = `${el.offsetWidth}px`;
  eltern.append(bild);
  const weg = () => bild.remove();
  bild.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(-64px)' }], { duration: 170, easing: 'ease-in', fill: 'forwards' }).finished.then(weg, weg);
}

/** Which way each piece has to fly: where it lay before, seen from where it lies now (centres). Pieces that are new or did
 *  not move are left out. Pure, for the test. */
export function wege(vorher: ReadonlyMap<string, Lage>, jetzt: ReadonlyMap<string, Lage>): Map<string, { dx: number; dy: number }> {
  const out = new Map<string, { dx: number; dy: number }>();
  for (const [id, b] of jetzt) {
    const a = vorher.get(id);
    if (!a) continue;
    const dx = Math.round(a.x - b.x);
    const dy = Math.round(a.y - b.y);
    if (dx || dy) out.set(id, { dx, dy });
  }
  return out;
}
export interface Lage {
  x: number;
  y: number;
}

/** Where the middle of a piece lies in the field (which is `position: relative`), at rest: by the layout, so neither a
 *  flight nor the entrance still running counts. */
function liegt(t: HTMLElement, feld: HTMLElement): Lage {
  let x = t.offsetWidth / 2;
  let y = t.offsetHeight / 2;
  for (let e: HTMLElement | null = t; e && e !== feld; e = e.offsetParent as HTMLElement | null) {
    x += e.offsetLeft;
    y += e.offsetTop;
  }
  return { x, y };
}

/** Pieces fly to their new place instead of vanishing here and appearing there: everything with `data-flug="<id>"` inside
 *  the element is looked at after each change; the same id at another place flies there on a spring (tile → gap → tile). */
export function useFlug<T extends HTMLElement>() {
  const feld = useRef<T>(null);
  const lagen = useRef<Map<string, Lage>>(new Map());
  const fluege = useRef<Map<string, Animation>>(new Map());
  useLayoutEffect(() => {
    const el = feld.current;
    if (!el) return;
    const teile = [...el.querySelectorAll<HTMLElement>('[data-flug]')];
    for (const f of fluege.current.values()) f.cancel();
    fluege.current.clear();
    const jetzt = new Map<string, Lage>();
    for (const t of teile) {
      jetzt.set(t.dataset.flug!, liegt(t, el));
    }
    const weg = wege(lagen.current, jetzt);
    for (const t of teile) {
      const id = t.dataset.flug!;
      const w = weg.get(id);
      if (!w) continue;
      const a = spiele(t, [{ transform: `translate(${w.dx}px, ${w.dy}px)`, zIndex: 5 }, { transform: 'none', zIndex: 5 }], LEBENDIG);
      if (a) fluege.current.set(id, a);
    }
    lagen.current = jetzt;
  });
  return feld;
}

/** A picture flies in an arc from where it lies to another place, e.g. a part from its tile to the hero. The one that lies
 *  there stays; `ziel.breite` is how wide it arrives. */
export function flieg(bild: Element | null | undefined, ziel: { x: number; y: number; breite: number }, ms = 300) {
  const von = bild?.getBoundingClientRect();
  if (!bild || !von?.width || ruhig() || typeof bild.animate !== 'function') return;
  const kopie = document.createElement('span');
  kopie.className = 'lq-flug';
  kopie.setAttribute('aria-hidden', 'true');
  kopie.append(bild.cloneNode(true));
  Object.assign(kopie.style, { left: `${von.left}px`, top: `${von.top}px`, width: `${von.width}px`, height: `${von.height}px` });
  document.body.append(kopie);
  const dx = ziel.x - (von.left + von.width / 2);
  const dy = ziel.y - (von.top + von.height / 2);
  const s = ziel.breite / von.width;
  const weg = () => kopie.remove();
  kopie
    .animate(
      [
        { transform: 'none', opacity: 1, easing: 'cubic-bezier(0.3, 0, 0.7, 0.9)' },
        { transform: `translate(${dx * 0.45}px, ${dy * 0.55 - 34}px) scale(${Math.max(1.12, (1 + s) / 2)}) rotate(${dx < 0 ? -10 : 10}deg)`, opacity: 1, offset: 0.5, easing: 'cubic-bezier(0.3, 0.1, 0.7, 1)' },
        { transform: `translate(${dx}px, ${dy}px) scale(${s})`, opacity: 0.6 },
      ],
      { duration: ms, fill: 'forwards' },
    )
    .finished.then(weg, weg);
}

/** Coins fly one after the other from the bar on top to where they are paid. */
export function zahlen(von: Element | null | undefined, ziel: { x: number; y: number; breite: number }, n = 6) {
  for (let i = 0; i < n; i++) window.setTimeout(() => flieg(von, { ...ziel, x: ziel.x + ((i % 3) - 1) * 9 }, 420), i * 70);
}

/** A short buzz under the finger, where the device can (Android; iPhones have no such thing for web pages). Off together
 *  with the sounds, so a silent phone in class stays silent. */
export function brumm(muster: number | number[], an: boolean) {
  if (!an || ruhig() || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate(muster);
  } catch {
    // some browsers refuse before the first tap
  }
}
