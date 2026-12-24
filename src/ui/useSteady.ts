import { useMemo, useRef } from 'react';

/**
 * The same functions for as long as a component stands, each doing what its newest version does. Parts drawn with React's
 * `memo` can hold on to them: nothing is drawn again for a new closure, and none ever works on an old state.
 * Entries that are undefined stay away; the object only changes when one comes or goes.
 */
export function useSteady<T extends object>(now: T): T {
  const live = useRef(now as Record<string, unknown>);
  live.current = now as Record<string, unknown>;
  const names = Object.keys(now)
    .filter((k) => typeof (now as Record<string, unknown>)[k] === 'function')
    .join();
  return useMemo(() => Object.fromEntries(names.split(',').filter(Boolean).map((k) => [k, (...args: unknown[]) => (live.current[k] as ((...a: unknown[]) => unknown) | undefined)?.(...args)])) as T, [names]);
}
