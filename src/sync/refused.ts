// Files the sync server did not take (a large audio file or PDF): they stay on this device only, and the
// Materialpool says so. Until the app starts anew.
import { useSyncExternalStore } from 'react';

const refused = new Set<string>();
const listeners = new Set<() => void>();
let version = 0;

export function markRefused(id: string) {
  if (refused.has(id)) return;
  refused.add(id);
  version++;
  for (const f of listeners) f();
}

export const isRefused = (id: string) => refused.has(id);

/** Whether the server refused this file in this session. */
export function useRefused(id: string): boolean {
  useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => void listeners.delete(f);
    },
    () => version,
  );
  return refused.has(id);
}
