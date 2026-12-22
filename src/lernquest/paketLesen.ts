// Reading a Lernpaket on the child's device: checks it and leaves out what does not hold up. On its own, so the children's
// app does not load what builds a package (paket.ts needs the library and the block types of the Baukasten).
import { PAKET_FORMAT, UEBUNGS_ARTEN, type Lernkarte, type Paket } from './types';

/** A picture of the teacher's own (not an emoji) in a „Bild wählen“ exercise: its key in `Paket.bilder`. */
export const BILD_KEY = 'img:';

/** One help card, checked (null when it does not hold up): short title, rule text, up to six examples. */
export function readLernkarte(x: unknown): Lernkarte | null {
  if (!x || typeof x !== 'object') return null;
  const k = x as Record<string, unknown>;
  const t = (v: unknown, max: number) => (typeof v === 'string' && v.trim() && v.length <= max ? v.trim() : null);
  const titel = t(k.titel, 60);
  const text = t(k.text, 400);
  if (!titel || !text) return null;
  const beispiele = Array.isArray(k.beispiele) ? k.beispiele.map((b) => t(b, 160)).filter((b): b is string => !!b).slice(0, 6) : [];
  return { titel, text, ...(beispiele.length ? { beispiele } : {}) };
}

/** „Ich kann …“ of a lesson (06.12.2026): the areas of the module's competences linked to it, at most five. */
export const KANN_MAX = 5;

/** A Lernpaket from the server, or null when it is not one (an older or broken one is skipped, not shown). */
export function readPaket(x: unknown): Paket | null {
  if (!x || typeof x !== 'object') return null;
  const p = x as Partial<Paket>;
  if (p.format !== PAKET_FORMAT || typeof p.stunde !== 'string' || !Array.isArray(p.uebungen) || !p.modul) return null;
  // Kinds of a newer Baukasten are left out (this page could not show them); pictures only as data URLs.
  const bilder = p.bilder && typeof p.bilder === 'object' ? Object.fromEntries(Object.entries(p.bilder).filter(([, v]) => typeof v === 'string' && v.startsWith('data:image/'))) : {};
  const uebungen = p.uebungen.filter((u) => {
    if (!u || !UEBUNGS_ARTEN.includes(u.art)) return false;
    if (u.art === 'bild') return Array.isArray(u.bilder) && u.bilder.every((x) => typeof x === 'string' && (!x.startsWith(BILD_KEY) || x in bilder));
    if (u.art === 'punkt') return typeof u.bild === 'string' && u.bild in bilder && Array.isArray(u.punkte) && u.punkte.length > 0;
    return true;
  });
  const hilfe = Array.isArray(p.hilfe) ? p.hilfe.map(readLernkarte).filter((k): k is Lernkarte => !!k).slice(0, 6) : [];
  const kann = Array.isArray(p.kann) ? p.kann.filter((k): k is string => typeof k === 'string' && !!k.trim()).map((k) => k.trim().slice(0, 160)).slice(0, KANN_MAX) : [];
  return { ...(p as Paket), uebungen, bilder, hilfe, kann: kann.length ? kann : undefined };
}
