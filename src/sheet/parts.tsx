// Pieces shared by the block renderers: gaps with answers, highlighted text, colour variants, image boxes, QR codes.
import { Fragment, useContext, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { encode } from 'uqr';
import { Icon } from '../icons';
import { VARIANTS } from '../model/themes';
import { richParts, segments, type Segment } from '../model/text';
import type { Variant } from '../model/types';
import { useImageUrl } from '../storage/images';
import { variantClass, type Look } from '../model/look';
import { typo, useSheetLang } from './lang';
import { SheetModeContext, type SolutionView } from './sheetMode';

/**
 * Colour variant of a box (Hinweis, Merksatz, Grammatik …): inline colours in "Organisch"; in a subject design a class,
 * so the subject's palette applies (inline values would override it).
 */
export const variantProps = (look: Look | undefined, v: Variant): { className: string; style?: CSSProperties } =>
  look ? { className: ' ' + variantClass(v) } : { className: '', style: variantVars(v) };

export const variantVars = (v: Variant): CSSProperties => {
  const c = VARIANTS[v] ?? VARIANTS['accent-2'];
  return {
    '--v-bg': c.bg,
    '--v-circle': c.circle,
    '--v-circle-fg': c.circleFg,
    '--v-title': c.title,
    '--v-solid': c.solid,
    '--v-solid-fg': c.solidFg,
  } as CSSProperties;
};

/** Class for an answer: clear on the solution sheet, faint while editing. */
export const answerClass = (view: SolutionView) => (view === 'ghost' ? ' is-ghost' : '');

/** Height of a writing line (`.ws-lines > div` in sheet.css); the answer's line-height is the same. */
const LINE_H = 28;

/**
 * Lines to write on (offene Frage, Sprachmittlung). On the solution sheet the answer runs over them; when it needs more
 * lines than the students get, the solution sheet gets more lines, so the whole answer shows. While editing, those extra
 * lines are dashed (they are not on the student sheet), and the page layout counts them, so the solution sheet fits too.
 */
export function WriteLines({ count, answer }: { count: number; answer: string }) {
  const { solutions } = useContext(SheetModeContext);
  const shown = solutions !== 'hidden' && answer.trim() ? answer : '';
  const ref = useRef<HTMLDivElement>(null);
  const [needed, setNeeded] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setNeeded(Math.ceil((el.offsetHeight - 2) / LINE_H));
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [shown]);
  const total = shown ? Math.max(count, needed) : count;
  return (
    <div className="ws-lines">
      {Array.from({ length: total }, (_, k) => (
        <div key={k} className={k >= count && solutions === 'ghost' ? 'is-extra' : undefined} title={k >= count && solutions === 'ghost' ? 'Nur auf dem Lösungsblatt: Die Lösung braucht mehr Linien.' : undefined} />
      ))}
      {shown && (
        <div ref={ref} className={'ws-lines-answer' + answerClass(solutions)}>
          {shown}
        </div>
      )}
    </div>
  );
}

/** A gap to write in; wide enough for its answer, which shows on the solution sheet. */
export function Blank({ seg, cls, view }: { seg: Segment; cls: string; view: SolutionView }) {
  const answer = seg.solution;
  const show = !!answer && view !== 'hidden';
  const style = answer ? ({ '--w': `${answer.length * 0.6 + 1.4}em` } as CSSProperties) : undefined;
  return (
    <span className={cls + (show ? ' has-answer' + answerClass(view) : '')} style={style}>
      {show ? answer : null}
    </span>
  );
}

export function GapText({ text, blankClass }: { text: string; blankClass: string }) {
  const { solutions } = useContext(SheetModeContext);
  const lang = useSheetLang();
  return <>{segments(text).map((s, k) => (s.blank ? <Blank key={k} seg={s} cls={blankClass} view={solutions} /> : <Marked key={k} text={typo(s.text, lang)} />))}</>;
}

/** Text with **bold** and {{…}} highlighted parts, e.g. "he play{{s}}" for the -s of the simple present. */
export function Marked({ text }: { text: string }) {
  if (!text.includes('{{') && !text.includes('**')) return <>{text}</>;
  return (
    <>
      {richParts(text).map((part, k) => {
        const inner = part.mark ? <mark className="ws-mark">{part.text}</mark> : part.text;
        return part.bold ? <strong key={k}>{inner}</strong> : <Fragment key={k}>{inner}</Fragment>;
      })}
    </>
  );
}

/** Dark modules of a QR code as one SVG path. */
export function qrPath(data: boolean[][]): string {
  let d = '';
  data.forEach((row, y) => row.forEach((on, x) => on && (d += `M${x} ${y}h1v1h-1z`)));
  return d;
}

/** A QR code drawn as SVG; `frame` adds a white quiet zone (for dark backgrounds). */
export function QrSvg({ qr, label, className, frame }: { qr: { size: number; d: string }; label: string; className?: string; frame?: boolean }) {
  const m = frame ? 2 : 0;
  return (
    <svg className={className} viewBox={`${-m} ${-m} ${qr.size + 2 * m} ${qr.size + 2 * m}`} shapeRendering="crispEdges" role="img" aria-label={label}>
      {frame && <rect x={-m} y={-m} width={qr.size + 2 * m} height={qr.size + 2 * m} fill="white" />}
      <path d={qr.d} fill={frame ? 'black' : 'currentColor'} />
    </svg>
  );
}

/** A QR code for a link, or null when there is none (or it is too long). */
export function qrCode(link: string): { size: number; d: string } | null | 'error' {
  if (!link || link === 'https://') return null;
  try {
    const r = encode(link, { ecc: 'M', border: 0 });
    return { size: r.size, d: qrPath(r.data) };
  } catch {
    return 'error';
  }
}

export interface ImageBoxProps {
  id: string;
  height: number;
  fit: 'cover' | 'contain';
  editing: boolean;
  onImageFile?: (file: File) => void;
}

export function ImageBox({ id, height, fit, editing, onImageFile }: ImageBoxProps) {
  const img = useImageUrl(id);
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const canEdit = editing && !!onImageFile;
  const fileOf = (dt: DataTransfer | null) => Array.from(dt?.files ?? []).find((f) => f.type.startsWith('image/'));

  return (
    <div
      className={'ws-image' + (over ? ' is-dragover' : '') + (img.status === 'ready' ? ' has-image' : '')}
      style={{ height }}
      onDragOver={
        canEdit
          ? (e) => {
              if (!e.dataTransfer.types.includes('Files')) return;
              e.preventDefault();
              setOver(true);
            }
          : undefined
      }
      onDragLeave={canEdit ? () => setOver(false) : undefined}
      onDrop={
        canEdit
          ? (e) => {
              e.preventDefault();
              setOver(false);
              const f = fileOf(e.dataTransfer);
              if (f) onImageFile!(f);
            }
          : undefined
      }
    >
      {img.status === 'ready' && <img src={img.url} alt="" style={{ objectFit: fit }} draggable={false} />}
      {canEdit && img.status !== 'ready' && img.status !== 'loading' && (
        <div className="ws-image-empty" data-noprint="1">
          <Icon icon={ImageIcon} size={20} />
          <span>{img.status === 'missing' ? 'Bild fehlt auf diesem Gerät' : 'Abbildung hierher ziehen'}</span>
          <button
            type="button"
            className="ws-image-pick"
            onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              input.current?.click();
            }}
          >
            Bild wählen
          </button>
          <input
            ref={input}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) onImageFile!(f);
            }}
          />
        </div>
      )}
    </div>
  );
}
