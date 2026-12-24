// A value that the page shows a moment later: the life of a boss drops when the blow is seen, not when the answer is known.
import { useEffect, useState } from 'react';
import { ruhig } from '../figuren/Figur';

export function useSpaet<T>(wert: T, ms: number): T {
  const [gezeigt, setGezeigt] = useState(wert);
  useEffect(() => {
    if (!ms || ruhig()) return setGezeigt(wert);
    const t = window.setTimeout(() => setGezeigt(wert), ms);
    return () => window.clearTimeout(t);
    // The delay is the one that holds when the value changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wert]);
  return gezeigt;
}
