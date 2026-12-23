// How a typed answer is compared. On its own (not in grade.ts), so Lernquest does not load the block types of the Baukasten.

/** A typed answer as compared: no case, no outer spaces or end punctuation, one kind of apostrophe and quote. */
export const normalize = (s: string) =>
  s
    .normalize('NFC')
    .replace(/[’‘´`]/g, "'")
    .replace(/[„“”]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.!?;:,]+$/, '')
    .trim()
    .toLowerCase();
