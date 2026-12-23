// Confetti for a moment of joy (Stufe E, Teil 6): a star, a perfect round, a milestone, a rare find in a chest.
// Thrown by konfetti.ts once when it appears; with „Bewegung reduzieren“ nothing shows. Decorative only.
import { useEffect } from 'react';
import { kanonen } from './konfetti';

export function Jubel({ stark = false }: { stark?: boolean }) {
  useEffect(() => kanonen(stark), [stark]);
  return null;
}
