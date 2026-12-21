// Labor Unterricht, stage 6: the pictures of one page (bilder.ts), below the text boxes and below the ink. With the
// tool "Bild" a tap (finger, pencil or mouse) takes a picture: a frame comes round it, dragging moves it, a corner scales
// it (the aspect stays), the circle above turns it (snapping level and upright), two fingers pinch and turn it. A small
// bar above it turns it by 90°, duplicates it and deletes it (two taps). What a drag does is kept when the pointer
// lifts, from a ref (the last rendered state may lag a move behind). With the other tools the pictures only show.
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type SyntheticEvent } from 'react';
import { Copy, RotateCw, Trash2 } from 'lucide-react';
import { Icon } from '../../icons';
import { bildEinfangen, drehungEinrasten, drehungNormal, MIN_KANTE, skaliert, umriss, type Bild } from './bilder';
import { HANDBALLEN_GROESSE } from './schiedsrichter';
import { ladeBild } from './speicher';

/**
 * The pictures' object URLs, one per file, made on first need (from memory or the device's storage) and revoked a
 * few seconds after nothing shows the picture any more.
 */
export class BildQuelle {
  private blobs = new Map<string, Blob>();
  private eintraege = new Map<string, { n: number; url: string | null; laden: Promise<string> | null; weg: number | null }>();

  /** Bytes just made: used without reading them back. */
  merke(datei: string, blob: Blob) {
    this.blobs.set(datei, blob);
  }

  /** The URL if there is one already (for the first render). */
  sofort(datei: string): string | null {
    return this.eintraege.get(datei)?.url ?? null;
  }

  halten(datei: string) {
    let e = this.eintraege.get(datei);
    if (!e) {
      e = { n: 0, url: null, laden: null, weg: null };
      this.eintraege.set(datei, e);
    }
    e.n++;
    if (e.weg !== null) {
      clearTimeout(e.weg);
      e.weg = null;
    }
  }

  url(datei: string): Promise<string> {
    const e = this.eintraege.get(datei);
    if (!e) return Promise.reject(new Error('nicht gehalten'));
    if (e.url) return Promise.resolve(e.url);
    if (!e.laden) {
      const laden = (async () => {
        const b = this.blobs.get(datei) ?? (await ladeBild(datei));
        if (!b) throw new Error('fehlt');
        this.blobs.set(datei, b);
        // let go meanwhile: no URL that nobody revokes
        if (this.eintraege.get(datei) !== e) throw new Error('losgelassen');
        e.url = URL.createObjectURL(b);
        return e.url;
      })();
      e.laden = laden;
      laden.catch(() => {
        if (e.laden === laden) e.laden = null;
      });
    }
    return e.laden;
  }

  loslassen(datei: string) {
    const e = this.eintraege.get(datei);
    if (!e) return;
    e.n = Math.max(0, e.n - 1);
    if (e.n || e.weg !== null) return;
    e.weg = window.setTimeout(() => {
      if (this.eintraege.get(datei) !== e || e.n) return;
      if (e.url) URL.revokeObjectURL(e.url);
      this.eintraege.delete(datei);
    }, 4000);
  }

  private kleine = new Map<string, { laden: Promise<string>; url: string | null }>();

  /**
   * A small copy (at most KLEIN px on the longer side) for the page thumbnails: made once per file and kept, so the
   * strip never decodes a full picture.
   */
  klein(datei: string): Promise<string> {
    const da = this.kleine.get(datei);
    if (da) return da.laden;
    const k: { laden: Promise<string>; url: string | null } = { laden: Promise.resolve(''), url: null };
    k.laden = (async () => {
      const b = this.blobs.get(datei) ?? (await ladeBild(datei));
      if (!b) throw new Error('fehlt');
      const klein = await verkleinert(b, KLEIN);
      // taken away meanwhile: no URL that nobody revokes
      if (this.kleine.get(datei) !== k) throw new Error('weg');
      k.url = URL.createObjectURL(klein);
      return k.url;
    })();
    k.laden.catch(() => {
      if (this.kleine.get(datei) === k) this.kleine.delete(datei);
    });
    this.kleine.set(datei, k);
    return k.laden;
  }

  /** The bytes are gone (a photo page taken away). */
  entferne(datei: string) {
    const k = this.kleine.get(datei);
    if (k?.url) URL.revokeObjectURL(k.url);
    this.kleine.delete(datei);
    const e = this.eintraege.get(datei);
    if (e?.url) URL.revokeObjectURL(e.url);
    if (e?.weg != null) clearTimeout(e.weg);
    this.eintraege.delete(datei);
    this.blobs.delete(datei);
  }

  alleEntfernen() {
    for (const d of new Set([...this.eintraege.keys(), ...this.kleine.keys()])) this.entferne(d);
    this.blobs.clear();
  }
}

/** Long side of the thumbnails' copies (CSS pixels of a thumbnail are about 200 wide, twice that on a Retina screen is not needed for a picture in it). */
const KLEIN = 320;

/** A picture made small (longer side at most `max`): PNG when it came as PNG (transparency), else JPEG. */
async function verkleinert(b: Blob, max: number): Promise<Blob> {
  let bild: CanvasImageSource;
  let w: number;
  let h: number;
  let los = () => {};
  if (typeof createImageBitmap === 'function') {
    const bm = await createImageBitmap(b, { imageOrientation: 'from-image' });
    [bild, w, h, los] = [bm, bm.width, bm.height, () => bm.close()];
  } else {
    const url = URL.createObjectURL(b);
    const img = new Image();
    img.src = url;
    try {
      await img.decode();
    } finally {
      URL.revokeObjectURL(url);
    }
    [bild, w, h] = [img, img.naturalWidth, img.naturalHeight];
  }
  try {
    const f = Math.min(1, max / Math.max(w, h, 1));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * f));
    c.height = Math.max(1, Math.round(h * f));
    const ctx = c.getContext('2d');
    if (!ctx) throw new Error('kein Canvas');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bild, 0, 0, c.width, c.height);
    const png = b.type === 'image/png';
    const out = await new Promise<Blob | null>((ok) => c.toBlob(ok, png ? 'image/png' : 'image/jpeg', 0.8));
    c.width = 0;
    c.height = 0;
    if (!out) throw new Error('kein Bild');
    return out;
  } finally {
    los();
  }
}

/** The small copy of a picture for a thumbnail; null until it is made (or when its bytes are missing). */
export function useKleinesBild(quelle: BildQuelle, datei: string | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!datei) return;
    let aus = false;
    quelle.klein(datei).then(
      (u) => !aus && setUrl(u),
      () => !aus && setUrl(null),
    );
    return () => {
      aus = true;
    };
  }, [quelle, datei]);
  return url;
}

/** The URL of a picture while the component shows it; null until it is there (or when its bytes are missing). */
export function useBildUrl(quelle: BildQuelle, datei: string | undefined): string | null {
  const [url, setUrl] = useState<string | null>(() => (datei ? quelle.sofort(datei) : null));
  useEffect(() => {
    if (!datei) return;
    let aus = false;
    quelle.halten(datei);
    quelle.url(datei).then(
      (u) => !aus && setUrl(u),
      () => !aus && setUrl(null),
    );
    return () => {
      aus = true;
      quelle.loslassen(datei);
    };
  }, [quelle, datei]);
  return url;
}

/**
 * Whether a press goes to the pictures (tool "Bild") rather than to the page: on the frame of the picture taken, a
 * finger, the pencil and the mouse move it; on any other picture only the mouse (a finger scrolls and zooms there as
 * anywhere, and takes it with a tap; so does the pencil). Never the hand: a contact as large as a palm.
 */
export function nimmtBild(e: PointerEvent): boolean {
  if (e.pointerType === 'touch' && Math.max(e.width || 0, e.height || 0) > HANDBALLEN_GROESSE) return false;
  const ziel = e.target as Element | null;
  if (!ziel?.closest) return false;
  if (ziel.closest('.ul-bild-auswahl [data-bild-griff]')) return true;
  return e.pointerType === 'mouse' && !!ziel.closest('.ul-bild[data-bild-griff]');
}

interface Props {
  seite: string;
  bilder: Bild[] | undefined;
  /** The tool "Bild": the pictures can be taken. */
  greifbar: boolean;
  gewaehlt: string | null;
  /** Page units to CSS pixels in the page as laid out. */
  massstab: number;
  /** The page's size in page units: pictures stay at least partly on it. */
  b: number;
  h: number;
  quelle: BildQuelle;
  onWahl(seite: string, id: string | null): void;
  onAendern(seite: string, id: string, teil: Partial<Omit<Bild, 'id' | 'datei'>>): void;
  onWeg(seite: string, id: string): void;
  onDoppel(seite: string, id: string): void;
}

type Art = 'schieben' | 'ecke' | 'drehen';

interface Zug {
  art: Art;
  id: string;
  /** The picture when the move (or its last phase) began. */
  start: Bild;
  /** CSS pixels on the screen per page unit, and the page's top left corner on the screen. */
  s: number;
  ox: number;
  oy: number;
  ecke: [number, number];
  /** Where each pointer came down and is now (screen). */
  zeiger: Map<number, { x0: number; y0: number; x: number; y: number; typ: string }>;
  bewegt: boolean;
  /** Two fingers: distance, angle and middle (page units) when the second came down. */
  zwei: { d0: number; w0: number; m0: { x: number; y: number } } | null;
}

const ECKEN: [number, number][] = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
];

/** Keeps a press on the bar from reaching the page. */
const halten = (e: SyntheticEvent) => e.preventDefault();
const r1 = (n: number) => Math.round(n * 10) / 10;

function BildBox({ bild, live, p, onRunter, griffe }: { bild: Bild; live: Bild | null; p: Props; onRunter(e: ReactPointerEvent<HTMLDivElement>, art: Art, b: Bild): void; griffe: GriffHandler }) {
  const url = useBildUrl(p.quelle, bild.datei);
  const b = live ?? bild;
  const m = p.massstab;
  return (
    <div
      className={'ul-bild' + (p.greifbar ? ' is-greifbar' : '') + (p.gewaehlt === bild.id ? ' is-gewaehlt' : '') + (url ? '' : ' is-laedt')}
      data-bild={bild.id}
      data-bild-griff={p.greifbar ? '' : undefined}
      style={{ left: b.x * m, top: b.y * m, width: b.b * m, height: b.h * m, transform: b.drehung ? `rotate(${b.drehung}deg)` : undefined }}
      onPointerDown={p.greifbar ? (e) => onRunter(e, 'schieben', bild) : undefined}
      {...(p.greifbar ? griffe : {})}
    >
      {url && <img src={url} alt="" draggable={false} decoding="async" />}
    </div>
  );
}

interface GriffHandler {
  onPointerMove(e: ReactPointerEvent<HTMLElement>): void;
  onPointerUp(e: ReactPointerEvent<HTMLElement>): void;
  onPointerCancel(e: ReactPointerEvent<HTMLElement>): void;
  onLostPointerCapture(e: ReactPointerEvent<HTMLElement>): void;
}

export function BildEbene(p: Props) {
  const zug = useRef<Zug | null>(null);
  /** Where the picture being moved is now; kept when the last pointer lifts. */
  const jetzt = useRef<Bild | null>(null);
  const [live, setLive] = useState<Bild | null>(null);
  const [loeschen, setLoeschen] = useState(false);
  /** Where the bar is: above the picture, below it, or (a picture larger than the view) inside it at the top of the view. */
  const [lage, setLage] = useState<{ art: 'oben' | 'unten' | 'innen'; y: number; dx: number }>({ art: 'oben', y: 0, dx: 0 });
  const umrissRef = useRef<HTMLDivElement>(null);
  const aktuell = useRef(p);
  aktuell.current = p;

  const gewaehlt = p.gewaehlt ? (p.bilder?.find((b) => b.id === p.gewaehlt) ?? null) : null;

  // another picture, or none: the question to delete goes
  useEffect(() => setLoeschen(false), [p.gewaehlt]);
  useEffect(() => {
    if (!loeschen) return;
    const t = setTimeout(() => setLoeschen(false), 3000);
    return () => clearTimeout(t);
  }, [loeschen]);

  // the bar stays in view: above the picture (clear of the bar of tools), else below it, else inside it near the top of
  // the view; across, over the picture's middle as far as the view allows
  useLayoutEffect(() => {
    const r = umrissRef.current?.getBoundingClientRect();
    const v = umrissRef.current?.closest('.ul-flaeche')?.getBoundingClientRect();
    if (!r || !v) return;
    const art = r.top - v.top >= 190 ? 'oben' : v.bottom - r.bottom >= 90 ? 'unten' : 'innen';
    const y = art === 'innen' ? Math.min(Math.max(0, v.top + 100 - r.top), Math.max(0, r.height - 60)) : 0;
    const mitte = r.left + r.width / 2;
    const dx = Math.min(Math.max(mitte, v.left + 190), v.right - 190) - mitte;
    setLage((alt) => (alt.art === art && Math.abs(alt.y - y) < 1 && Math.abs(alt.dx - dx) < 1 ? alt : { art, y, dx }));
  });

  /** The move ends: what it did is kept (or, `behalten` false, the picture goes back to where it was). */
  const fertig = (behalten: boolean) => {
    const z = zug.current;
    const j = jetzt.current;
    zug.current = null;
    jetzt.current = null;
    setLive(null);
    if (behalten && z && j) aktuell.current.onAendern(aktuell.current.seite, z.id, { x: r1(j.x), y: r1(j.y), b: r1(j.b), h: r1(j.h), drehung: j.drehung });
  };
  const fertigRef = useRef(fertig);
  fertigRef.current = fertig;

  // another tool, or another picture taken (or none) in the middle of a move: what was done is kept, the move ends
  useEffect(() => {
    const z = zug.current;
    if (z && (!p.greifbar || p.gewaehlt !== z.id)) fertigRef.current(true);
  }, [p.greifbar, p.gewaehlt]);

  // a pointer that lifts where the layer does not hear it (outside the window's elements, a lost capture) still ends
  // the move; the pencil coming down while a finger moves a picture: that finger was the hand, the picture goes back
  useEffect(() => {
    const hoch = (e: PointerEvent) => {
      if (zug.current?.zeiger.has(e.pointerId)) endeRef.current(e.pointerId);
    };
    const stift = (e: PointerEvent) => {
      const z = zug.current;
      if (e.pointerType === 'pen' && z && [...z.zeiger.values()].every((q) => q.typ === 'touch')) fertigRef.current(false);
    };
    window.addEventListener('pointerup', hoch);
    window.addEventListener('pointercancel', hoch);
    window.addEventListener('pointerdown', stift, true);
    return () => {
      window.removeEventListener('pointerup', hoch);
      window.removeEventListener('pointercancel', hoch);
      window.removeEventListener('pointerdown', stift, true);
    };
  }, []);

  // the layer goes (page out of view, another tool) in the middle of a move: what was done is kept
  useEffect(
    () => () => {
      const z = zug.current;
      const j = jetzt.current;
      zug.current = null;
      jetzt.current = null;
      if (z && j) aktuell.current.onAendern(aktuell.current.seite, z.id, { x: r1(j.x), y: r1(j.y), b: r1(j.b), h: r1(j.h), drehung: j.drehung });
    },
    [],
  );

  const aufSeite = (z: Zug, x: number, y: number) => ({ x: (x - z.ox) / z.s, y: (y - z.oy) / z.s });

  const runter = (e: ReactPointerEvent<HTMLElement>, art: Art, b: Bild, ecke: [number, number] = [1, 1]) => {
    // a finger on a picture not taken, or the hand: the page has it (scrolls, zooms, takes it with a tap)
    if (!nimmtBild(e.nativeEvent)) return;
    e.preventDefault();
    e.stopPropagation();
    const z0 = zug.current;
    // a second finger on the picture being moved: pinch and turn
    if (z0) {
      if (z0.id === b.id && z0.art === 'schieben' && e.pointerType === 'touch' && z0.zeiger.size === 1 && [...z0.zeiger.values()][0].typ === 'touch') {
        z0.zeiger.set(e.pointerId, { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, typ: e.pointerType });
        const [a, c] = [...z0.zeiger.values()].map((q) => aufSeite(z0, q.x, q.y));
        z0.start = jetzt.current ?? z0.start;
        z0.zwei = { d0: Math.max(1, Math.hypot(c.x - a.x, c.y - a.y)), w0: Math.atan2(c.y - a.y, c.x - a.x), m0: { x: (a.x + c.x) / 2, y: (a.y + c.y) / 2 } };
        z0.bewegt = true;
        fangen(e);
      }
      return;
    }
    const seite = e.currentTarget.closest('.ul-seite');
    const r = seite?.getBoundingClientRect();
    const s = r && r.width ? r.width / p.b : p.massstab;
    zug.current = { art, id: b.id, start: b, s: s || 1, ox: r?.left ?? 0, oy: r?.top ?? 0, ecke, zeiger: new Map([[e.pointerId, { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, typ: e.pointerType }]]), bewegt: art !== 'schieben', zwei: null };
    jetzt.current = null;
    setLoeschen(false);
    if (p.gewaehlt !== b.id) p.onWahl(p.seite, b.id);
    fangen(e);
  };

  const fangen = (e: ReactPointerEvent<HTMLElement>) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // synthetic pointers: their moves still come to this element
    }
  };

  const weiter = (e: ReactPointerEvent<HTMLElement>) => {
    const z = zug.current;
    const q = z?.zeiger.get(e.pointerId);
    if (!z || !q) return;
    e.preventDefault();
    e.stopPropagation();
    q.x = e.clientX;
    q.y = e.clientY;
    const st = z.start;
    const { b: B, h: H } = aktuell.current;
    let neu: Bild;
    if (z.zwei && z.zeiger.size === 2) {
      const [a, c] = [...z.zeiger.values()].map((v) => aufSeite(z, v.x, v.y));
      const g = z.zwei;
      const m = { x: (a.x + c.x) / 2, y: (a.y + c.y) / 2 };
      let k = Math.hypot(c.x - a.x, c.y - a.y) / g.d0;
      k = Math.min(Math.max(k, MIN_KANTE / Math.min(st.b, st.h)), (3 * B) / Math.max(st.b, st.h));
      const dw = Math.atan2(c.y - a.y, c.x - a.x) - g.w0;
      const drehung = drehungEinrasten(st.drehung + (dw * 180) / Math.PI);
      // the middle turns and scales about the fingers' middle and goes with it
      const w = ((drehung - st.drehung) * Math.PI) / 180;
      const vx = st.x + st.b / 2 - g.m0.x;
      const vy = st.y + st.h / 2 - g.m0.y;
      const cx = m.x + k * (vx * Math.cos(w) - vy * Math.sin(w));
      const cy = m.y + k * (vx * Math.sin(w) + vy * Math.cos(w));
      neu = { ...st, b: st.b * k, h: st.h * k, x: cx - (st.b * k) / 2, y: cy - (st.h * k) / 2, drehung };
    } else if (z.art === 'schieben') {
      const dx = q.x - q.x0;
      const dy = q.y - q.y0;
      if (!z.bewegt && Math.hypot(dx, dy) < 3) return;
      z.bewegt = true;
      neu = { ...st, x: st.x + dx / z.s, y: st.y + dy / z.s };
    } else if (z.art === 'ecke') {
      neu = { ...st, ...skaliert(st, z.ecke[0], z.ecke[1], aufSeite(z, q.x, q.y), 3 * B) };
    } else {
      const pt = aufSeite(z, q.x, q.y);
      const w = (Math.atan2(pt.y - (st.y + st.h / 2), pt.x - (st.x + st.b / 2)) * 180) / Math.PI + 90;
      neu = { ...st, drehung: drehungEinrasten(w) };
    }
    jetzt.current = bildEinfangen(neu, B, H);
    setLive(jetzt.current);
  };

  const ende = (e: ReactPointerEvent<HTMLElement>) => {
    if (!zug.current?.zeiger.has(e.pointerId)) return;
    e.stopPropagation();
    endeZeiger(e.pointerId);
  };

  const endeZeiger = (id: number) => {
    const z = zug.current;
    if (!z || !z.zeiger.delete(id)) return;
    if (z.zeiger.size) {
      // one finger of two lifts: the other goes on moving from here
      const [rest] = z.zeiger.values();
      rest.x0 = rest.x;
      rest.y0 = rest.y;
      z.start = jetzt.current ?? z.start;
      z.zwei = null;
      z.art = 'schieben';
      return;
    }
    fertig(true);
  };
  const endeRef = useRef(endeZeiger);
  endeRef.current = endeZeiger;

  const griffe: GriffHandler = { onPointerMove: weiter, onPointerUp: ende, onPointerCancel: ende, onLostPointerCapture: ende };

  if (!p.bilder?.length) return null;
  const m = p.massstab;
  const sel = gewaehlt && p.greifbar ? (live && live.id === gewaehlt.id ? live : gewaehlt) : null;
  const u = sel ? umriss(sel) : null;
  return (
    <>
      <div className="ul-bilder">
        {p.bilder.map((b) => (
          <BildBox key={b.id} bild={b} live={live && live.id === b.id ? live : null} p={p} onRunter={runter} griffe={griffe} />
        ))}
      </div>
      {sel && u && (
        <div className={'ul-bild-auswahl' + (live ? ' is-zieht' : '')}>
          <div
            className="ul-bild-rahmen"
            data-bild-griff=""
            style={{ left: sel.x * m, top: sel.y * m, width: sel.b * m, height: sel.h * m, transform: sel.drehung ? `rotate(${sel.drehung}deg)` : undefined }}
            onPointerDown={(e) => runter(e, 'schieben', sel)}
            {...griffe}
          >
            {ECKEN.map(([sx, sy]) => (
              <div key={`${sx}${sy}`} className="ul-bild-ecke" data-ecke={`${sy < 0 ? 'o' : 'u'}${sx < 0 ? 'l' : 'r'}`} data-bild-griff="" style={{ left: sx < 0 ? 0 : '100%', top: sy < 0 ? 0 : '100%' }} onPointerDown={(e) => runter(e, 'ecke', sel, [sx, sy])} {...griffe} />
            ))}
            <div className="ul-bild-stiel" aria-hidden="true" />
            <div className="ul-bild-dreh" data-bild-griff="" title="Drehen: ziehen" onPointerDown={(e) => runter(e, 'drehen', sel)} {...griffe}>
              <Icon icon={RotateCw} size={14} />
            </div>
          </div>
          <div ref={umrissRef} className="ul-bild-umriss" style={{ left: u.x * m, top: u.y * m, width: u.b * m, height: u.h * m }}>
            {!live && (
              <div className={`ul-bild-leiste is-${lage.art}`} role="toolbar" aria-label="Bild bearbeiten" style={{ translate: `calc(-50% + ${Math.round(lage.dx)}px) 0`, ...(lage.art === 'innen' ? { top: Math.round(lage.y) } : {}) }}>
                <button
                  type="button"
                  className="ul-bild-knopf is-drehen"
                  aria-label="Um 90° drehen"
                  onPointerDown={halten}
                  onMouseDown={halten}
                  onClick={() => {
                    const n = bildEinfangen({ ...sel, drehung: drehungNormal(Math.round(sel.drehung / 90) * 90 + 90) }, p.b, p.h);
                    p.onAendern(p.seite, sel.id, { x: n.x, y: n.y, drehung: n.drehung });
                  }}
                >
                  <Icon icon={RotateCw} size={18} />
                  <span>Drehen</span>
                </button>
                <button type="button" className="ul-bild-knopf is-doppel" aria-label="Duplizieren" onPointerDown={halten} onMouseDown={halten} onClick={() => p.onDoppel(p.seite, sel.id)}>
                  <Icon icon={Copy} size={18} />
                  <span>Duplizieren</span>
                </button>
                <button
                  type="button"
                  className={'ul-bild-knopf is-weg' + (loeschen ? ' is-sicher' : '')}
                  aria-label={loeschen ? 'Wirklich löschen?' : 'Bild löschen'}
                  onPointerDown={halten}
                  onMouseDown={halten}
                  onClick={() => {
                    if (!loeschen) return setLoeschen(true);
                    p.onWeg(p.seite, sel.id);
                  }}
                >
                  <Icon icon={Trash2} size={18} />
                  <span>{loeschen ? 'Löschen?' : 'Löschen'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
