// Reads a choice of the Varianten-Labor in a component: useVariante('antworten-gleiten', 'gleiten'). Outside the lab
// build and development it always gives the standard (the first option in varianten.ts), so the app behaves as today.
import { useSyncExternalStore } from 'react';

const LABOR = import.meta.env.DEV || import.meta.env.VITE_LABOR === '1';

const abo = (melden: () => void) => {
  if (!LABOR || typeof window === 'undefined') return () => {};
  window.addEventListener('lq-varianten', melden);
  return () => window.removeEventListener('lq-varianten', melden);
};

export function useVariante(regler: string, standard: string): string {
  const v = useSyncExternalStore(
    abo,
    () => (LABOR && typeof document !== 'undefined' ? document.documentElement.getAttribute(`data-v-${regler}`) : null),
    () => null,
  );
  return v ?? standard;
}
