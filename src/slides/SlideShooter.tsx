// The slides drawn out of sight at full size for the Folien-Agent's look (shots.ts): once fonts and pictures are there,
// what is cut off is measured and, if wanted, each slide becomes a picture for Claude.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { ClaudeImage, Looked } from '../ai/slidesAgent';
import { slideImages, type Slide } from '../model/slides';
import { preloadImages } from '../storage/images';
import { shotStyle, slideProblems, slideShot } from './shots';
import { SLIDE_W, SlideBox, type SlideContext } from './SlideView';

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Waits (at most eight seconds) until the fonts are there and the pictures drawn have loaded. */
async function settled(root: HTMLElement) {
  await document.fonts?.ready;
  for (let t = 0; t < 80; t++) {
    if ([...root.querySelectorAll('img')].every((i) => i.complete)) break;
    await pause(100);
  }
  await pause(60);
}

export function SlideShooter({ slides, ctx, pictures, onDone }: { slides: Slide[]; ctx: SlideContext; pictures: boolean; onDone(l: Looked): void }) {
  const ref = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  done.current = onDone;
  // The pictures are loaded first, so the slides draw them at once.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    void preloadImages(slideImages(slides)).finally(() => alive && setReady(true));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    void (async () => {
      const root = ref.current;
      if (!root) return;
      await settled(root);
      if (!alive) return;
      const frames = [...root.querySelectorAll<HTMLElement>('.sl-box-frame > .sl-slide')];
      const problems = frames.map(slideProblems);
      let images: ClaudeImage[] | null = null;
      if (pictures) {
        try {
          const css = await shotStyle(frames);
          images = [];
          for (const f of frames) {
            if (!alive) return;
            images.push(await slideShot(f, css));
          }
        } catch {
          // This browser does not give the pictures: Claude checks with the measurements alone.
          images = null;
        }
      }
      if (alive) done.current({ problems, images });
    })();
    return () => {
      alive = false;
    };
    // Drawn once: every look mounts a new shooter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);
  // As printed: everything that comes on a click is shown, covers are taken away, videos show as a still.
  return createPortal(
    <div ref={ref} className="sl-shots" aria-hidden="true" inert>
      {ready && slides.map((s, k) => <SlideBox key={s.id} slide={s} number={k + 1} ctx={ctx} width={SLIDE_W} print />)}
    </div>,
    document.body,
  );
}
