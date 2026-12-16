// Reads a switch of the Unterricht lab in a component: useVariante('anordnung'). Follows changes at once.
import { useSyncExternalStore } from 'react';
import { EREIGNIS, REGLER } from './varianten';

const abo = (melden: () => void) => {
  window.addEventListener(EREIGNIS, melden);
  return () => window.removeEventListener(EREIGNIS, melden);
};

export function useVariante(regler: string): string {
  const standard = REGLER.find((r) => r.id === regler)?.optionen[0].id ?? '';
  const v = useSyncExternalStore(
    abo,
    () => document.documentElement.getAttribute(`data-v-${regler}`),
    () => null,
  );
  return v ?? standard;
}
