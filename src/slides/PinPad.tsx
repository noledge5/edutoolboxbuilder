// „Punkte setzen“ for a slide „Bild beschriften“: choose a word, then tap its spot on the picture. The spot is stored
// in per cent of the picture ("Begriff | x | y"), as the sheet's image labels are.
import { useState, type PointerEvent } from 'react';
import { labelPin, slideItems, ITEM_LIMIT, type Slide } from '../model/slides';
import { useImageUrl } from '../storage/images';

export function PinPad({ slide, onItems }: { slide: Slide; onItems(items: string): void }) {
  const img = useImageUrl(slide.image);
  const items = slideItems(slide.items).slice(0, ITEM_LIMIT.labels);
  const [pick, setPick] = useState(0);
  const at = Math.min(pick, Math.max(0, items.length - 1));
  const place = (e: PointerEvent<HTMLDivElement>) => {
    if (!items.length) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.round(Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100)));
    const y = Math.round(Math.min(100, Math.max(0, ((e.clientY - r.top) / r.height) * 100)));
    const lines = slide.items.split('\n');
    const line = lines.map((l, k) => (l.trim() ? k : -1)).filter((k) => k >= 0)[at];
    if (line === undefined) return;
    lines[line] = `${items[at][0]} | ${x} | ${y}`;
    onItems(lines.join('\n'));
    // On to the next word that has no spot yet.
    const next = items.findIndex((it, k) => k > at && !labelPin(it));
    if (next >= 0) setPick(next);
  };
  return (
    <div className="field pinpad">
      <label id="pinpad-label">Punkte setzen</label>
      <div className="seg-pills" role="radiogroup" aria-labelledby="pinpad-label" style={{ ['--seg-cols' as string]: 2 }}>
        {items.map(([term], k) => (
          <button key={k} type="button" role="radio" aria-checked={k === at} className={'seg-pill pinpad-word' + (k === at ? ' is-on' : '')} onClick={() => setPick(k)}>
            <span className="pinpad-num">{k + 1}</span>
            <span className="pinpad-term">{term || 'ohne Begriff'}</span>
          </button>
        ))}
      </div>
      <div className={'pinpad-pic' + (img.status === 'ready' ? ' has-image' : '')} onPointerDown={place} role="presentation">
        {img.status === 'ready' ? <img src={img.url} alt="" draggable={false} /> : <span className="pinpad-empty">Ohne Bild setzt du die Punkte auf die leere Fläche.</span>}
        {items.map((it, k) => {
          const pin = labelPin(it);
          return pin ? (
            <span key={k} className={'pinpad-pin' + (k === at ? ' is-on' : '')} style={{ left: `${pin.x}%`, top: `${pin.y}%` }}>
              {k + 1}
            </span>
          ) : null;
        })}
      </div>
      <p className="panel-note">Begriff wählen, dann die Stelle im Bild antippen. Danach ist der nächste Begriff ohne Punkt dran.</p>
    </div>
  );
}
