// The app's own symbols (tab bar, status row): flat and filled like the figures, in the palette of stil.ts, light top
// left and one shade bottom right, no outline (docs/design/prinzipien.md). They replace the generic line icons next to
// drawn art (Oberfläche neu, 27.11.2026). Each is drawn on 32 × 32; `groesse` sets the size in px.
import type { Abzeichen } from '../rules';
import { P, flaeche } from './stil';

type Props = { groesse?: number; className?: string };
const Rahmen = ({ groesse = 28, className, children }: Props & { children: React.ReactNode }) => (
  <svg width={groesse} height={groesse} viewBox="0 0 32 32" aria-hidden focusable="false" className={className}>
    {children}
  </svg>
);

const r1 = (n: number) => Math.round(n * 100) / 100;
/** A star with rounded tips around (cx, cy). */
export function sternPfad(cx: number, cy: number, aussen: number, innen: number, spitzen = 5): string {
  const pkt = Array.from({ length: spitzen * 2 }, (_, i) => {
    const r = i % 2 ? innen : aussen;
    const w = (Math.PI * i) / spitzen - Math.PI / 2;
    return `${r1(cx + r * Math.cos(w))} ${r1(cy + r * Math.sin(w))}`;
  });
  return `M${pkt.join(' L')} Z`;
}

/** An arc around (cx, cy) from angle `von` to `bis` (degrees, clockwise, 0 = right) with an arrow head at its end. */
function pfeilBogen(cx: number, cy: number, r: number, von: number, bis: number, kopf = 4.2) {
  const rad = (g: number) => (g * Math.PI) / 180;
  const pt = (g: number, rr = r) => [cx + rr * Math.cos(rad(g)), cy + rr * Math.sin(rad(g))];
  const ende = bis - 14;
  const [x0, y0] = pt(von);
  const [x1, y1] = pt(ende);
  const bogen = `M${r1(x0)} ${r1(y0)} A${r} ${r} 0 0 1 ${r1(x1)} ${r1(y1)}`;
  // The head: its base across the arc at `ende`, its tip along the arc.
  const [ax, ay] = pt(ende, r + kopf);
  const [bx, by] = pt(ende, r - kopf);
  const [tx, ty] = pt(bis);
  return { bogen, kopf: `M${r1(ax)} ${r1(ay)} L${r1(tx)} ${r1(ty)} L${r1(bx)} ${r1(by)} Z` };
}

export const SymbolKarte = (p: Props) => (
  <Rahmen {...p}>
    <path d="M4 8.5 L11.5 6 L11.5 26 L4 28.5 Z" {...flaeche(P.sandHell, 2)} />
    <path d="M11.5 6 L20.5 8.5 L20.5 28.5 L11.5 26 Z" {...flaeche(P.sandTief, 2)} />
    <path d="M20.5 8.5 L28 6 L28 26 L20.5 28.5 Z" {...flaeche(P.sand, 2)} />
    <path d="M5 13.5 Q8 11 10.5 12.5 L10.5 19 Q7.5 20.5 5 19 Z" fill={P.wiese} />
    <path d="M21.5 19.5 Q24.5 17.5 27 19 L27 24 Q24 26 21.5 24.5 Z" fill={P.wieseTief} />
    <path d="M7.5 23.5 C11 21.5 13.5 17.5 16.5 18 S21.5 14.5 23.5 12" fill="none" stroke={P.rot} strokeWidth={2} strokeLinecap="round" strokeDasharray="0.1 3.4" />
    <circle cx="24" cy="11" r="3" fill={P.rot} />
    <circle cx="23" cy="10" r="1" fill={P.rosaHell} />
  </Rahmen>
);

export const SymbolAufgaben = (p: Props) => (
  <Rahmen {...p}>
    <rect x="7" y="6.5" width="20" height="23" rx="3.5" fill={P.holzTief} />
    <rect x="5.5" y="5" width="20" height="23" rx="3.5" fill={P.holz} />
    <rect x="8.5" y="9" width="14" height="16.5" rx="2" fill={P.steinHell} />
    <rect x="11" y="3" width="9" height="5" rx="2" fill={P.metallTief} />
    <rect x="11" y="2.5" width="9" height="4" rx="2" fill={P.metall} />
    <circle cx="12.3" cy="14" r="2.4" fill={P.gruen} />
    <path d="M11.1 14 L12 15 L13.6 13.1" fill="none" stroke={P.weiss} strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" />
    <rect x="15.6" y="13" width="5" height="2" rx="1" fill={P.steinTief} />
    <circle cx="12.3" cy="20.4" r="2.4" fill={P.steinTief} />
    <rect x="15.6" y="19.4" width="5" height="2" rx="1" fill={P.steinTief} />
  </Rahmen>
);

const oben = pfeilBogen(16, 16, 9.5, 195, 335);
const unten = pfeilBogen(16, 16, 9.5, 15, 155);
export const SymbolWiederholen = (p: Props) => (
  <Rahmen {...p}>
    <path d={oben.bogen} fill="none" stroke={P.blau} strokeWidth={4.2} strokeLinecap="round" />
    <path d={oben.kopf} {...flaeche(P.blau, 1.6)} />
    <path d={unten.bogen} fill="none" stroke={P.blauTief} strokeWidth={4.2} strokeLinecap="round" />
    <path d={unten.kopf} {...flaeche(P.blauTief, 1.6)} />
  </Rahmen>
);

const SCHILD = 'M16 3.5 L26 7 V15 C26 21.5 21.8 26.3 16 29 C10.2 26.3 6 21.5 6 15 V7 Z';
export const SymbolHeld = (p: Props) => (
  <Rahmen {...p}>
    <path d={SCHILD} {...flaeche(P.blau, 2)} />
    <path d="M16 3.5 L26 7 V15 C26 21.5 21.8 26.3 16 29 Z" {...flaeche(P.blauTief, 2)} />
    <path d="M8.6 9 L13.8 7.1" stroke={P.blauHell} strokeWidth={2} strokeLinecap="round" />
    <path d={sternPfad(16, 16.5, 6.6, 3)} {...flaeche(P.gold, 1.4)} />
    <path d={sternPfad(16, 16.5, 6.6, 3)} fill="none" />
    <circle cx="14.6" cy="15" r="1" fill={P.goldHell} />
  </Rahmen>
);

export const SymbolKlasse = (p: Props) => (
  <Rahmen {...p}>
    <path d="M3.5 28 V24.5 A4.6 4.6 0 0 1 12.7 24.5 V28 Z" {...flaeche(P.lila, 1.5)} />
    <circle cx="8.1" cy="15.6" r="3.7" fill={P.haut1} />
    <path d="M19.3 28 V24.5 A4.6 4.6 0 0 1 28.5 24.5 V28 Z" {...flaeche(P.orange, 1.5)} />
    <circle cx="23.9" cy="15.6" r="3.7" fill={P.haut3} />
    <path d="M10.3 29.5 V25 A5.7 5.7 0 0 1 21.7 25 V29.5 Z" {...flaeche(P.gruen, 1.5)} />
    <path d="M16 19.3 A5.7 5.7 0 0 1 21.7 25 V29.5 H16 Z" fill={P.gruenTief} />
    <circle cx="16" cy="15.2" r="4.6" fill={P.haut0} />
    <path d="M11.4 15 A4.6 4.6 0 0 1 20.6 15 Q16 12.6 11.4 15 Z" fill={P.haar0} />
  </Rahmen>
);

export const SymbolMuenze = (p: Props) => (
  <Rahmen {...p}>
    <circle cx="16" cy="17.2" r="12" fill={P.goldTief} />
    <circle cx="16" cy="15.6" r="12" fill={P.gold} />
    <circle cx="16" cy="15.6" r="7.4" fill="none" stroke={P.goldTief} strokeWidth={2.2} opacity={0.55} />
    <path d="M8.6 12.4 A8.4 8.4 0 0 1 13.2 7.9" fill="none" stroke={P.goldHell} strokeWidth={2.2} strokeLinecap="round" />
  </Rahmen>
);

/** The badge of the hero level; the app writes the number over it. */
export const SymbolStufe = (p: Props) => (
  <Rahmen {...p}>
    <path d="M16 2.8 L27.4 9.4 V22.6 L16 29.2 L4.6 22.6 V9.4 Z" {...flaeche(P.lila, 2.6)} />
    <path d="M16 2.8 L27.4 9.4 V22.6 L16 29.2 Z" {...flaeche(P.lilaTief, 2.6)} opacity={0.55} />
    <path d="M7.4 10.6 L13.4 7.1" stroke={P.lilaHell} strokeWidth={2} strokeLinecap="round" />
  </Rahmen>
);

export const SymbolTruhe = (p: Props) => (
  <Rahmen {...p}>
    <rect x="4.5" y="14" width="23" height="14" rx="3" fill={P.holz} />
    <path d="M17 14 H24.5 A3 3 0 0 1 27.5 17 V25 A3 3 0 0 1 24.5 28 H17 Z" fill={P.holzTief} />
    <path d="M4.5 14.5 V11.5 A6 5.5 0 0 1 10.5 6 H21.5 A6 5.5 0 0 1 27.5 11.5 V14.5 Z" {...flaeche(P.holzHell, 1.5)} />
    <rect x="8.4" y="6.2" width="3.4" height="21.8" rx="1.2" fill={P.gold} />
    <rect x="20.2" y="6.2" width="3.4" height="21.8" rx="1.2" fill={P.gold} />
    <rect x="13.3" y="12" width="5.4" height="6.4" rx="1.6" fill={P.goldTief} />
    <circle cx="16" cy="14.6" r="1.1" fill={P.lederTief} />
  </Rahmen>
);

export const SymbolStern = (p: Props) => (
  <Rahmen {...p}>
    <path d={sternPfad(16.8, 17.4, 13, 6.2)} {...flaeche(P.goldTief, 2)} />
    <path d={sternPfad(16, 16.4, 13, 6.2)} {...flaeche(P.gold, 2)} />
    <circle cx="13.2" cy="12.6" r="1.6" fill={P.goldHell} />
  </Rahmen>
);

/** The end of a round's path: a red pennant on its pole, on a small mound (23.12.2026). */
export const SymbolZiel = (p: Props) => (
  <Rahmen {...p}>
    <ellipse cx="13" cy="28" rx="8.5" ry="2.8" fill={P.goldTief} />
    <ellipse cx="13" cy="27" rx="8.5" ry="2.8" fill={P.gold} />
    <path d="M14 4.4 L28.4 9 L14 14.8 Z" {...flaeche(P.rot, 1.6)} />
    <path d="M14 9.6 L28.4 9 L14 14.8 Z" {...flaeche(P.rotTief, 1.6)} />
    <path d="M13 3.6 V26.4" stroke={P.lederTief} strokeWidth={2.8} strokeLinecap="round" />
    <circle cx="13" cy="3.4" r="2.2" fill={P.gold} />
  </Rahmen>
);

/** A castle (27.11.2026): a region of the map conquered – two towers with blue roofs, a wall with a gate, a pennant. */
export const SymbolBurg = (p: Props) => (
  <Rahmen {...p}>
    <path d="M7 15 H25 V28.6 H7 Z" {...flaeche(P.stein, 2)} />
    <path d="M10 12.4 H13.2 V16 H10 Z M18.8 12.4 H22 V16 H18.8 Z" {...flaeche(P.stein, 1.6)} />
    <path d="M4.2 11.4 H11.8 V28.6 H4.2 Z M20.2 11.4 H27.8 V28.6 H20.2 Z" {...flaeche(P.stein, 2)} />
    <path d="M24 11.4 H27.8 V28.6 H24 Z" fill={P.steinTief} opacity={0.6} />
    <path d="M3.2 12 L8 4.4 L12.8 12 Z M19.2 12 L24 4.4 L28.8 12 Z" {...flaeche(P.blau, 2)} />
    <path d="M24 4.4 L28.8 12 H24 Z" fill={P.blauTief} opacity={0.55} />
    <path d="M13 28.6 V23.4 Q16 19.6 19 23.4 V28.6 Z" {...flaeche(P.holzTief, 1.6)} />
    <path d="M8 4.4 V1.6" stroke={P.holzTief} strokeWidth={2} strokeLinecap="round" />
    <path d="M8.6 1.4 L13 2.8 L8.6 4.4 Z" {...flaeche(P.gold, 1.2)} />
    <path d="M6 14.6 V24" stroke={P.steinHell} strokeWidth={2} strokeLinecap="round" />
  </Rahmen>
);

/** A flame (27.11.2026): the combo of right answers in a row, beside the hearts. Orange outside, yellow inside, a light
 *  tongue top left; drawn like the other symbols (palette, no outline). */
export const SymbolFlamme = (p: Props) => (
  <Rahmen {...p}>
    <path d="M16.8 30 C9.8 30 6.4 25 7.4 19.4 C8.2 15 11.6 12.4 12.6 7.6 C15.6 10 16 13 15.6 15.8 C17.6 13.6 19.2 9.8 18.6 4 C24.4 8.2 26.6 14.4 26 20 C25.4 25.6 22 30 16.8 30 Z" {...flaeche(P.orangeTief, 2)} />
    <path d="M16 29 C9.4 29 6.2 24.4 7.2 19.2 C8 15 11.2 12.6 12.2 8.2 C15 10.6 15.4 13.4 15 16 C17 13.8 18.6 10.2 18 4.8 C23.4 8.8 25.4 14.6 24.8 19.8 C24.2 25 21 29 16 29 Z" {...flaeche(P.orange, 2)} />
    <path d="M16 28 C12.4 28 10.6 25.4 11.2 22.4 C11.8 19.6 14 18.4 14.8 15.4 C16.8 17.2 17.4 19.2 17.2 21 C18.4 20 19.2 18.4 19.2 16.8 C21.6 19 22.2 21.8 21.6 24 C21 26.4 18.8 28 16 28 Z" {...flaeche(P.gelb, 2)} />
    <path d="M10.6 18.6 Q11.6 15.6 13.4 13.8" fill="none" stroke={P.orangeHell} strokeWidth={2.2} strokeLinecap="round" />
  </Rahmen>
);

export const SymbolOffline = (p: Props) => (
  <Rahmen {...p}>
    <path d="M8.5 24 A5 5 0 0 1 8.2 14.1 A7.5 7.5 0 0 1 22.6 12.6 A5.8 5.8 0 0 1 23.5 24 Z" {...flaeche(P.wolke, 2)} />
    <path d="M9 24 H23.5 A5.8 5.8 0 0 0 28.6 19.6 Q21 22.5 9 21.2 Z" fill={P.wolkeTief} />
    <path d="M6 5.5 L26 27" stroke={P.grauTief} strokeWidth={3} strokeLinecap="round" />
  </Rahmen>
);

/** A gear with flat-topped teeth around (cx, cy). */
function zahnradPfad(cx: number, cy: number, aussen: number, innen: number, zaehne = 8): string {
  const s = Math.PI / zaehne;
  const pkt: string[] = [];
  for (let i = 0; i < zaehne; i++) {
    const w = (2 * Math.PI * i) / zaehne - Math.PI / 2;
    for (const [r, d] of [[innen, -0.62], [aussen, -0.36], [aussen, 0.36], [innen, 0.62]] as const) pkt.push(`${r1(cx + r * Math.cos(w + d * s))} ${r1(cy + r * Math.sin(w + d * s))}`);
  }
  return `M${pkt.join(' L')} Z`;
}

/** Menu and settings (05.12.2026, Varianten-Labor „menue-knopf“): a metal gear, light top left, a dark hub. */
export const SymbolZahnrad = (p: Props) => (
  <Rahmen {...p}>
    <path d={zahnradPfad(16, 16, 14, 10.5)} {...flaeche(P.metallTief)} />
    <circle cx={16} cy={16} r={8.5} fill={P.metall} />
    <path d="M10.5 13.2 A6.2 6.2 0 0 1 14.6 9.9" fill="none" stroke={P.metallHell} strokeWidth={2.4} strokeLinecap="round" />
    <circle cx={16} cy={16} r={3.6} fill={P.grauTief} />
  </Rahmen>
);

/** The own house in the class village (23.12.2026): a gable wall, a red roof with its shaded side, a door. */
export const SymbolHaus = (p: Props) => (
  <Rahmen {...p}>
    <path d="M22 6.4 H26 V13 H22 Z" {...flaeche(P.steinTief, 1.4)} />
    <path d="M6.4 14.6 H25.6 V28 H6.4 Z" {...flaeche(P.sandHell, 2)} />
    <path d="M18.6 14.6 H25.6 V28 H18.6 Z" fill={P.sandTief} opacity={0.45} />
    <path d="M3 16.2 L16 4 L29 16.2 Z" {...flaeche(P.rot, 2.6)} />
    <path d="M16 4 L29 16.2 H19.4 Z" fill={P.rotTief} opacity={0.55} />
    <path d="M12.6 28.6 V22.4 Q15.8 18.8 19 22.4 V28.6 Z" {...flaeche(P.holzTief, 1.4)} />
    <path d="M7 14 L14.6 6.8" stroke={P.orangeHell} strokeWidth={2} strokeLinecap="round" />
  </Rahmen>
);

/** The story (23.12.2026): an open book, its ribbon hanging out. */
export const SymbolBuch = (p: Props) => (
  <Rahmen {...p}>
    <path d="M3 9.4 Q9.6 6.2 16 9.6 Q22.4 6.2 29 9.4 V26.6 Q22.4 23.6 16 27 Q9.6 23.6 3 26.6 Z" {...flaeche(P.lilaTief, 2.4)} />
    <path d="M4.6 7.6 Q10.4 4.8 16 8 V24.6 Q10.4 21.6 4.6 24.2 Z" {...flaeche(P.wolke, 1.6)} />
    <path d="M27.4 7.6 Q21.6 4.8 16 8 V24.6 Q21.6 21.6 27.4 24.2 Z" {...flaeche(P.sandHell, 1.6)} />
    <path d="M7.6 11.2 Q10.4 10.2 13 11.4 M7.6 15.6 Q10.4 14.6 13 15.8 M19 11.4 Q21.6 10.2 24.4 11.2" fill="none" stroke={P.lila} strokeWidth={2} strokeLinecap="round" />
    <path d="M20.6 23 V29.4 L22.4 27.8 L24.2 29.4 V22.8 Z" {...flaeche(P.rot, 1)} />
  </Rahmen>
);

/** The smithy (24.12.2026): an anvil with a hammer over it. */
export const SymbolAmboss = (p: Props) => (
  <Rahmen {...p}>
    <path d="M3 13.6 H27 V17.4 Q21.6 18 20.4 22 V24.4 H24 V28.6 H8.6 V24.4 H12.2 V22.4 Q11.4 18.6 3 13.6 Z" {...flaeche(P.metallTief, 2)} />
    <path d="M4.4 13.6 H27 V15.8 H7.4 Z" fill={P.metallHell} />
    <path d="M16 11 L24.6 3.4" stroke={P.holz} strokeWidth={3.2} strokeLinecap="round" />
    <path d="M10.4 8.4 L16.2 3 L20 7 L14.2 12.4 Z" {...flaeche(P.metall, 1.6)} />
  </Rahmen>
);

/** What the class builds (24.12.2026): three courses of bricks, a trowel on top. */
export const SymbolBauen = (p: Props) => (
  <Rahmen {...p}>
    <path d="M4 14 H20 V28 H4 Z" {...flaeche(P.rotTief, 2)} />
    <path d="M4 14 H11 V17.6 H4 Z M13.4 14 H20 V17.6 H13.4 Z M4 19.6 H7.4 V23 H4 Z M9.8 19.6 H16.4 V23 H9.8 Z M18.8 19.6 H28 V23 H18.8 Z M4 25 H13 V28.4 H4 Z M15.4 25 H24 V28.4 H15.4 Z M26.4 25 H29 V28.4 H26.4 Z" {...flaeche(P.rot, 0.8)} />
    <path d="M4 14 H11 V15.4 H4 Z M13.4 14 H20 V15.4 H13.4 Z" fill={P.orangeHell} opacity={0.7} />
    <path d="M22.4 9.4 L27.6 4" stroke={P.holz} strokeWidth={3.4} strokeLinecap="round" />
    <path d="M9 9.6 L22.6 6.4 L20.6 12.6 Z" {...flaeche(P.metall, 1.8)} />
    <path d="M9 9.6 L22.6 6.4 L21.8 8.8 Z" fill={P.metallHell} />
  </Rahmen>
);

/** Each badge's symbol (rules.ts); a perfect round is a shield: no hit taken. */
export const ABZEICHEN_SYMBOL: Record<Abzeichen['id'], (p: { groesse?: number }) => React.ReactElement> = {
  fleiss: SymbolAufgaben,
  gedaechtnis: SymbolWiederholen,
  sterne: SymbolStern,
  perfekt: SymbolHeld,
  entdecker: SymbolKarte,
  regionen: SymbolBurg,
  sammler: SymbolTruhe,
  aufsteiger: SymbolStufe,
};
