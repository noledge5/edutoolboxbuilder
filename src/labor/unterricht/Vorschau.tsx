// Labor Unterricht: little pictures in the pen's and the tape's choices, drawn with the same code as the page, so
// what the teacher sets is seen at once: the line calming down with more smoothing, the width, the tape's pattern.
import { useEffect, useRef } from 'react';
import { glaetten, glaettungPx, Stabilisierer, type StabilArt } from './glaetten';
import { farbWert, streamlineVon, type BandMuster } from './tinte';
import { formVon, zeichneBand } from './zeichnen';

/** Page units to screen pixels in the pictures: about "Breite einpassen" on an iPad in landscape. */
export const VORSCHAU_Z = 1.4;

/** A canvas sharp on every screen, drawn again whenever `zeichne`'s inputs change. */
function Leinwand({ breite, hoehe, zeichne, klasse, deps }: { breite: number; hoehe: number; zeichne(ctx: CanvasRenderingContext2D): void; klasse: string; deps: unknown[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    c.width = Math.round(breite * dpr);
    c.height = Math.round(hoehe * dpr);
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const malen = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, breite, hoehe);
      zeichne(ctx);
    };
    malen();
    // the sheet's font may still be loading: drawn again once it is there
    let aus = false;
    void document.fonts?.ready.then(() => {
      if (!aus) malen();
    });
    return () => {
      aus = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [breite, hoehe, ...deps]);
  return <canvas ref={ref} className={klasse} style={{ width: breite, height: hoehe }} aria-hidden="true" />;
}

/** The same every time: a small seeded random. */
function zufall(samen: number) {
  let z = samen;
  return () => {
    z = (z * 16807) % 2147483647;
    return (z - 1) / 2147483646;
  };
}

/**
 * A line as a hand writes it, in screen pixels with a time each: loops like a cursive "l" for the pen, a gentle wave
 * for the marker, both with the small shake of a real hand (what smoothing and stabilisation take out).
 */
function handLinie(breite: number, hoehe: number, marker: boolean, dicke = 3): { x: number; y: number; t: number; d: number }[] {
  // thick lines get flatter loops (and from about 14 px none), so they stay a line and inside the picture
  const schleife = Math.min(15, Math.max(0, 15 * (1 - (dicke - 4) / 10)));
  const hub = Math.max(8, 15 - dicke * 0.4);
  const r = zufall(11);
  const out: { x: number; y: number; t: number; d: number }[] = [];
  const mitte = hoehe / 2;
  let zx = 0;
  let zy = 0;
  const n = 260;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    // the shake: random steps, a little smoothed, like a hand
    zx = zx * 0.6 + (r() - 0.5) * 1.6;
    zy = zy * 0.6 + (r() - 0.5) * 1.6;
    let x: number;
    let y: number;
    if (marker) {
      x = 16 + u * (breite - 32);
      y = mitte + Math.sin(u * Math.PI * 1.4) * 4;
    } else {
      // a stretched cycloid: it runs on to the right and turns a small loop at every turn
      const T = Math.PI * 2 * 4.5;
      const t = u * T;
      x = 26 + ((breite - 52) / T) * t - schleife * Math.sin(t);
      y = mitte + 4 - hub * Math.cos(t) * (0.85 + 0.15 * Math.sin(u * 7));
    }
    out.push({ x: x + zx, y: y + zy, t: i * 4, d: 0.35 + 0.3 * Math.sin(u * Math.PI) + (r() - 0.5) * 0.15 });
  }
  return out;
}

/** The pen's or marker's line as it would be drawn now. */
export function StrichVorschau(p: { art: 'stift' | 'marker'; farbe: string; breite: number; glaettung: number; stabil: number; stabilArt: StabilArt; breitePx: number }) {
  const hoehe = 64;
  return (
    <Leinwand
      klasse="ul-vorschau"
      breite={p.breitePx}
      hoehe={hoehe}
      deps={[p.art, p.farbe, p.breite, p.glaettung, p.stabil, p.stabilArt]}
      zeichne={(ctx) => {
        const marker = p.art === 'marker';
        if (marker) {
          // a line of text under the marker: it must stay readable
          ctx.fillStyle = '#3a3734';
          ctx.font = '600 15px Figtree, system-ui, sans-serif';
          ctx.textBaseline = 'middle';
          ctx.fillText('Das Wichtigste markieren', 18, hoehe / 2 + 1);
        }
        const hand = handLinie(p.breitePx, hoehe, marker, p.breite * VORSCHAU_Z);
        const st = new Stabilisierer(p.stabilArt, p.stabil, hand[0].x, hand[0].y, 0);
        const roh: number[] = [hand[0].x, hand[0].y, hand[0].d];
        for (const h of hand.slice(1)) {
          const s = st.weiter(h.x, h.y, h.t);
          if (s) roh.push(s.x, s.y, h.d);
        }
        const ende = hand[hand.length - 1];
        for (const s of st.einholen(ende.x, ende.y)) roh.push(s.x, s.y, ende.d);
        const punkte = glaetten(roh, glaettungPx(p.glaettung));
        ctx.globalCompositeOperation = marker ? 'multiply' : 'source-over';
        ctx.fillStyle = farbWert(p.art, p.farbe);
        ctx.fill(formVon({ art: p.art, breite: p.breite * VORSCHAU_Z, punkte, druck: true, glatt: streamlineVon(p.glaettung) }));
      }}
    />
  );
}

/** A tape over a few lines of a sheet: a strip over an answer, or an area over two lines. */
export function BandVorschau(p: { farbe: string; breite: number; muster: BandMuster; flaeche: boolean; breitePx: number }) {
  const hoehe = 72;
  return (
    <Leinwand
      klasse="ul-vorschau"
      breite={p.breitePx}
      hoehe={hoehe}
      deps={[p.farbe, p.breite, p.muster, p.flaeche]}
      zeichne={(ctx) => {
        ctx.fillStyle = '#3a3734';
        ctx.font = '500 14px Figtree, system-ui, sans-serif';
        ctx.textBaseline = 'middle';
        ctx.fillText('Lösung: 42 °C, weil die Folie', 16, 22);
        ctx.fillText('die Wärme zurückhält.', 16, 46);
        const z = 1;
        if (p.flaeche) {
          zeichneBand(ctx, { farbe: p.farbe, breite: 40, punkte: [92, 8, 1, p.breitePx - 18, 60, 1], muster: p.muster, flaeche: true }, z, undefined, window.devicePixelRatio || 1, null);
        } else {
          // as wide as it will be on the page, as far as the picture lets it
          const w = Math.min(hoehe - 10, p.breite * VORSCHAU_Z);
          zeichneBand(ctx, { farbe: p.farbe, breite: w, punkte: [80, 22, 1, p.breitePx - 22, 22, 1], muster: p.muster }, z, undefined, window.devicePixelRatio || 1, null);
        }
      }}
    />
  );
}

/** A short piece of tape with a pattern, for the pattern's button. */
export function MusterBild({ farbe, muster }: { farbe: string; muster: BandMuster }) {
  return (
    <Leinwand
      klasse="ul-musterbild"
      breite={46}
      hoehe={26}
      deps={[farbe, muster]}
      zeichne={(ctx) => zeichneBand(ctx, { farbe, breite: 18, punkte: [5, 13, 1, 41, 13, 1], muster }, 1, undefined, window.devicePixelRatio || 1, null)}
    />
  );
}
