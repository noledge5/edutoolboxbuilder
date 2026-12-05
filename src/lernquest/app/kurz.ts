// Varianten-Labor (05.12.2026): long explanations as today or short ones (kids do not read three sentences before a
// button). One switch for all texts, read where a text has a short version.
import { useVariante } from '../labor/useVariante';

export const useKurz = () => useVariante('texte', 'lang') === 'kurz';
