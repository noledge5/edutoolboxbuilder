// Labor Unterricht: the hand resting on the glass must not press buttons either. While the pencil writes, and shortly
// after, a touch on the bar or a button does nothing (the Schiedsrichter does the same on the page).
import { HANDBALLEN_MS } from './schiedsrichter';

export const stiftStatus = { unten: false, hoch: -Infinity };

let sperreBis = 0;

export function wacheAnbringen() {
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType !== 'touch') return;
      if (stiftStatus.unten || performance.now() - stiftStatus.hoch < HANDBALLEN_MS) sperreBis = performance.now() + 700;
    },
    true,
  );
  document.addEventListener(
    'click',
    (e) => {
      if (performance.now() < sperreBis) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    true,
  );
}
