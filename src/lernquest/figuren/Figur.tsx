// Draws a figure (typen.ts) in a pose, with items and an animation. bewegung.ts computes where each part is at a
// time; this file turns that into SVG transforms. The clock is requestAnimationFrame (works in every browser and
// frame); with the app's switch „Bewegung reduzieren“ it shows the still pose. The workshop passes its own time instead.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import { ANIMATIONEN } from './animationen';
import { blinzelt, RUHE, UEBERGANG, mischeStellungen, stellung, transform } from './bewegung';
import type { Lage, Stellung } from './bewegung';
import { TierAugenZu } from './leben';
import { P, SELTEN_FARBE } from './stil';
import type { Animation, Figur, Item, Pose, Punkt, Teil } from './typen';

/** Motion off: only the app's own switch „Bewegung reduzieren“ (class `lq-ruhig` on the page). The system setting does
 *  not stop the figures (decision of the teacher, 13.11.2026: they move on every device). */
export const ruhig = () => typeof document !== 'undefined' && document.documentElement.classList.contains('lq-ruhig');

/** Whether a picture is on the screen (true until the browser says otherwise). For a drawing inside a drawing the outer one
 *  counts: browsers do not agree about parts of an SVG. */
function useSichtbar(el: RefObject<SVGSVGElement | null>, an: boolean): RefObject<boolean> {
  const sichtbar = useRef(true);
  useEffect(() => {
    let ziel: SVGElement | null = el.current;
    while (ziel?.ownerSVGElement) ziel = ziel.ownerSVGElement;
    if (!an || !ziel || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((e) => (sichtbar.current = e[e.length - 1].isIntersecting), { rootMargin: '40px' });
    io.observe(ziel);
    return () => {
      sichtbar.current = true;
      io.disconnect();
    };
  }, [el, an]);
  return sichtbar;
}

/** A figure that only breathes or waves needs no 60 pictures a second: 30 look the same and cost half. */
const RUHE_TAKT_MS = 30;

/** Seconds since `aktiv` became true (or `neustart` changed), counted with requestAnimationFrame. `pause`: true while
 *  nobody sees it, then nothing is drawn (the time goes on); `ruheAb`: from this second on it runs at half the rate. */
export function useZeit(aktiv: boolean, tempo = 1, neustart?: unknown, pause?: () => boolean, ruheAb = Infinity): number {
  // The time belongs to one `neustart`: on the render where `neustart` changes, the clock reads 0 at once, not the
  // old move's time for one frame (a new move sampled at, say, 12 s showed its end pose for a frame).
  const [stand, setStand] = useState<{ zeit: number; fuer: unknown }>({ zeit: 0, fuer: neustart });
  const pauseRef = useRef(pause);
  pauseRef.current = pause;
  useEffect(() => {
    setStand({ zeit: 0, fuer: neustart });
    if (!aktiv || typeof requestAnimationFrame === 'undefined') return;
    let start: number | null = null;
    let letzte = -Infinity;
    let id = requestAnimationFrame(function schritt(ts) {
      start ??= ts;
      const zeit = ((ts - start) / 1000) * tempo;
      if (!pauseRef.current?.() && (zeit < ruheAb || ts - letzte >= RUHE_TAKT_MS)) {
        letzte = ts;
        setStand({ zeit, fuer: neustart });
      }
      id = requestAnimationFrame(schritt);
    });
    return () => cancelAnimationFrame(id);
  }, [aktiv, tempo, neustart, ruheAb]);
  return stand.fuer === neustart ? stand.zeit : 0;
}

/** Blends into a new pose or move over `UEBERGANG` instead of jumping: remembers the last frame drawn, and when the
 *  pose or the move changes, starts from it. Off when the caller drives the time (workshop) or motion is reduced. */
function useUebergang(st: Stellung, schluessel: string, an: boolean): { st: Stellung; laeuft: boolean } {
  const letzte = useRef<Stellung | null>(null);
  const alt = useRef(schluessel);
  const blende = useRef<{ von: Stellung; start: number } | null>(null);
  const jetzt = typeof performance === 'undefined' ? 0 : performance.now();
  if (alt.current !== schluessel) {
    alt.current = schluessel;
    blende.current = an && letzte.current ? { von: letzte.current, start: jetzt } : null;
  }
  let aus = st;
  const b = blende.current;
  if (b) {
    const k = (jetzt - b.start) / 1000 / UEBERGANG;
    if (k >= 1) blende.current = null;
    else aus = mischeStellungen(b.von, st, k);
  }
  letzte.current = aus;
  return { st: aus, laeuft: !!blende.current };
}

export interface Hilfen {
  drehpunkte?: boolean;
  anker?: boolean;
  rahmen?: boolean;
}

interface Kontext {
  st: Stellung;
  items: Item[];
  hilfen: Hilfen;
  figur: Figur;
}

function Punktmarke({ p, farbe, gross = false }: { p: Punkt; farbe: string; gross?: boolean }) {
  return <circle cx={p[0]} cy={p[1]} r={gross ? 5 : 3.5} fill={farbe} stroke={P.weiss} strokeWidth={1.5} />;
}

/** Things held in a hand (sword, trident, wand) are drawn over the whole figure, so a long blade or shaft never
 *  disappears behind the big head; they still follow the arm. Everything else sits with its part. */
export const ganzVorne = (i: Item) => !i.hinten && i.platz.startsWith('hand');

/** The transform of an item on its anchor: the part may move or scale particular items (`ankerLage`, `ankerSkala`); the
 *  move and the swing (`lage`) turn it around the anchor, like a wrist or a loose hat. */
function lageVon(teil: Teil, platz: string, anker: Punkt, i: Item, lage?: Lage): string {
  const l = teil.ankerLage?.(i);
  const [x, y] = l?.p ?? anker;
  const s = l?.s ?? teil.ankerSkala?.[platz];
  const w = lage && transform(lage, NULL);
  return `translate(${x} ${y})${w ? ` ${w}` : ''}${s && s !== 1 ? ` scale(${Math.round(s * 1000) / 1000})` : ''}${i.imGriff ? ` ${i.imGriff}` : ''}`;
}
const NULL: Punkt = [0, 0];

/** Where a part stands in this frame: with its group, like the part it follows, and swinging by itself. */
function teilTransform(teil: Teil, k: Kontext): string | undefined {
  const g = teil.gruppe ? k.figur.gruppen?.[teil.gruppe] : undefined;
  const reihe = [
    g && transform(k.st.teile[teil.gruppe!] ?? RUHE, g),
    transform(k.st.teile[teil.wie ?? teil.id] ?? RUHE, teil.drehpunkt),
    teil.wie && k.st.teile[teil.id] && transform(k.st.teile[teil.id], teil.lose?.um ?? teil.drehpunkt),
  ].filter(Boolean);
  return reihe.length ? reihe.join(' ') : undefined;
}

/** A part with its children. `oben`: the second pass, only the transforms and the items held in front. */
function TeilG({ teil, k, oben = false }: { teil: Teil; k: Kontext; oben?: boolean }): ReactNode {
  const stand = { gesicht: k.st.gesicht, augenZu: k.st.augenZu, zeit: k.st.zeit, blick: k.st.blick };
  const wo = teilTransform(teil, k);
  const amAnker = (hinten: boolean) =>
    Object.entries(teil.anker ?? {}).flatMap(([platz, [ax, ay]]) =>
      k.items
        .filter((i) => i.platz === platz && !!i.hinten === hinten && ganzVorne(i) === oben && !k.figur.nebenan?.includes(platz))
        .map((i) => (
          <g key={i.id} transform={lageVon(teil, platz, [ax, ay], i, k.st.teile[platz])} data-item={i.id}>
            {i.zeichnung(k.st.zeit)}
          </g>
        )),
    );
  if (oben)
    return (
      <g transform={wo}>
        {teil.kinder?.map((c) => (
          <TeilG key={c.id} teil={c} k={k} oben />
        ))}
        {amAnker(false)}
        {teil.griff && k.items.some((i) => ganzVorne(i) && !i.offen && teil.anker?.[i.platz]) && teil.griff()}
      </g>
    );
  return (
    <g data-teil={teil.id} transform={wo}>
      {amAnker(true)}
      {teil.zeichnung(stand)}
      {teil.kinder?.map((c) => (
        <TeilG key={c.id} teil={c} k={k} />
      ))}
      {amAnker(false)}
      {k.hilfen.drehpunkte && <Punktmarke p={teil.drehpunkt} farbe={P.blau} />}
      {k.hilfen.anker && Object.values(teil.anker ?? {}).map((a, i) => <Punktmarke key={i} p={a} farbe={P.rot} gross />)}
    </g>
  );
}

/** What stands beside the figure on its own feet (`Figur.nebenan`: the companion), in front of it, each on its own shadow:
 *  it hops after the figure instead of being glued to it, breathes and blinks in its own time (24.12.2026). */
function Nebenan({ k, lebendig }: { k: Kontext; lebendig: boolean }): ReactNode {
  return (k.figur.nebenan ?? []).flatMap((platz) => {
    const traeger = k.figur.teile.find((t) => t.anker?.[platz]);
    if (!traeger) return [];
    const [x, y] = traeger.anker![platz];
    const lage = k.st.teile[platz];
    const s = traeger.ankerSkala?.[platz] ?? 1;
    const hoch = Math.max(0, -(lage?.schieben[1] ?? 0));
    const auf = Math.max(0.6, 1 - hoch / 60);
    return k.items
      .filter((i) => i.platz === platz)
      .map((i) => (
        <g key={i.id}>
          <ellipse cx={x + (lage?.schieben[0] ?? 0)} cy={y} rx={Math.min(30, i.rahmen[2] * 0.4) * s * auf} ry={4.5 * auf} fill={P.schatten} opacity={0.16 * auf} />
          <g transform={lageVon(traeger, platz, [x, y], i, lage)} data-item={i.id}>
            <TierAugenZu.Provider value={lebendig && blinzelt(k.st.zeit + 1.9)}>{i.zeichnung(k.st.zeit)}</TierAugenZu.Provider>
          </g>
        </g>
      ));
  });
}

export interface FigurBildProps {
  figur: Figur;
  /** Pose id of the figure, or a pose object (the workshop's editor). */
  pose?: string | Pose;
  /** Animation id, or an animation object (edited live in the workshop). */
  animation?: string | Animation;
  /** Animation id that follows a move that runs a fixed number of times (e.g. `jubeln`, then `atmen` for ever). */
  danach?: string;
  /** Seconds; given = controlled by the caller (workshop), else the figure runs its own clock. */
  zeit?: number;
  /** Blinks by itself (default on). */
  lebendig?: boolean;
  /** Where it looks (−1 … 1 to the right and down); missing = as the move says, or around by itself. */
  blick?: Punkt;
  items?: Item[];
  /** Width in px; the height follows the figure. */
  breite?: number;
  hilfen?: Hilfen;
  /** Looks to the other side. */
  spiegeln?: boolean;
  titel?: string;
  className?: string;
}

export function FigurBild({ figur, pose, animation, danach, zeit, lebendig = true, blick, items = [], breite = 160, hilfen = {}, spiegeln = false, titel, className }: FigurBildProps) {
  const po: Pose = typeof pose === 'object' ? pose : (figur.posen[pose ?? ''] ?? Object.values(figur.posen)[0]);
  const anim = typeof animation === 'object' ? animation : animation ? ANIMATIONEN[animation] : undefined;
  const nach = danach ? ANIMATIONEN[danach] : undefined;
  const still = ruhig();
  const schluessel = `${po.name}|${anim?.id ?? ''}|${blick ?? ''}`;
  // Keeps the clock running while a blend is under way, even for a figure that otherwise stands still.
  const [blendet, setBlendet] = useState(false);
  const eigeneUhr = zeit === undefined && !still && (lebendig || !!anim || !!nach || blendet);
  // A move with an end hands over to `danach` (its clock starts where the first one ended).
  const ende = anim ? (anim.wiederholen === 'immer' ? Infinity : anim.dauer * anim.wiederholen) : 0;
  const bild = useRef<SVGSVGElement>(null);
  const sichtbar = useSichtbar(bild, eigeneUhr);
  // The first moves and blends run at the full rate, breathing and waving after them at half.
  const uhr = useZeit(eigeneUhr, 1, anim?.id, () => !sichtbar.current, Math.max(UEBERGANG, ende === Infinity ? 0 : ende) + 0.1);
  const jetzt = zeit ?? uhr;
  const [aktiv, t] = nach && jetzt >= ende ? [nach, jetzt - ende] : [anim, jetzt];
  const lebt = lebendig && (zeit !== undefined || eigeneUhr);
  const roh = stellung(po, { animation: aktiv, zeit: t, lebendig: lebt, figur, vorher: aktiv === nach ? anim : undefined, blick });
  const { st, laeuft } = useUebergang(roh, schluessel, zeit === undefined && !still);
  useEffect(() => {
    if (laeuft !== blendet) setBlendet(laeuft);
  }, [laeuft, blendet]);
  const k: Kontext = { st, items, hilfen, figur };
  const vorne = new Set(st.vorne);
  const hinten = new Set(st.hinten);
  const teile = [...figur.teile.filter((t) => hinten.has(t.id)), ...figur.teile.filter((t) => !vorne.has(t.id) && !hinten.has(t.id)), ...figur.teile.filter((t) => vorne.has(t.id))];
  const [gw, gh] = figur.groesse;
  const [bx, by] = figur.boden;
  // The shadow shrinks when the figure is lifted.
  const hoch = Math.max(0, -st.ganz.schieben[1]);
  const schatten = Math.max(0.55, 1 - hoch / 60);
  return (
    <svg
      ref={bild}
      className={className}
      width={breite}
      height={(breite * gh) / gw}
      viewBox={`0 0 ${gw} ${gh}`}
      overflow="visible"
      role={titel ? 'img' : undefined}
      aria-label={titel}
      aria-hidden={titel ? undefined : true}
      data-figur={figur.id}
    >
      <g transform={spiegeln ? `translate(${gw} 0) scale(-1 1)` : undefined}>
        {hilfen.rahmen && <rect x={0.5} y={0.5} width={gw - 1} height={gh - 1} fill="none" stroke={P.blau} strokeDasharray="4 4" />}
        <ellipse cx={bx + st.ganz.schieben[0]} cy={by} rx={gw * 0.29 * schatten} ry={gw * 0.04 * schatten} fill={P.schatten} opacity={0.18 * schatten} />
        <g transform={transform(st.ganz, figur.boden)}>
          {teile.map((t) => (
            <TeilG key={t.id} teil={t} k={k} />
          ))}
          {items.some(ganzVorne) && teile.map((t) => <TeilG key={`oben-${t.id}`} teil={t} k={k} oben />)}
          {st.extras.map((e) => (
            <g key={e}>{figur.extras?.[e]?.({ gesicht: st.gesicht, augenZu: st.augenZu, zeit: st.zeit })}</g>
          ))}
        </g>
        {figur.nebenan && <Nebenan k={k} lebendig={lebt} />}
        {hilfen.drehpunkte && <Punktmarke p={figur.boden} farbe={P.gruen} gross />}
      </g>
    </svg>
  );
}

/** An item alone, as an icon in a square with its rarity colour as frame. Moving items run their own clock. */
export function ItemBild({ item, groesse = 64, rahmen = true, zeit }: { item: Item; groesse?: number; rahmen?: boolean; zeit?: number }) {
  const uhr = useZeit(zeit === undefined && !ruhig() && !!item.bewegt);
  const [x, y, w, h] = item.rahmen;
  const s = Math.max(w, h) * 1.15;
  const cx = x + w / 2;
  const cy = y + h / 2;
  return (
    <svg width={groesse} height={groesse} viewBox={`${cx - s / 2} ${cy - s / 2} ${s} ${s}`} aria-hidden data-item={item.id}>
      {rahmen && <rect x={cx - s / 2 + 1.5} y={cy - s / 2 + 1.5} width={s - 3} height={s - 3} rx={s * 0.16} fill={P.weiss} stroke={SELTEN_FARBE[item.seltenheit - 1]} strokeWidth={3} />}
      {item.zeichnung(zeit ?? uhr)}
    </svg>
  );
}
