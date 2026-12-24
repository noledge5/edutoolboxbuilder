import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { useSteady } from './useSteady';

it('hands out the same functions, each working on the newest state', () => {
  const seen: { read(): number; gone?(): void }[] = [];
  function Probe() {
    const [n, setN] = useState(0);
    seen.push(useSteady<{ read(): number; gone?(): void }>({ read: () => n, gone: undefined }));
    // A second drawing with a new state (setting it while drawing is the way without a browser).
    if (n === 0) setN(1);
    return null;
  }
  renderToStaticMarkup(<Probe />);
  expect(seen).toHaveLength(2);
  expect(seen[1]).toBe(seen[0]);
  expect(seen[0].read()).toBe(1);
  // A button for something that is not there must not appear.
  expect('gone' in seen[0]).toBe(false);
});
