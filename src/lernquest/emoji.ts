// Pictures instead of the device's own emojis (23.12.2026): an apple looks different on an iPad, a Samsung and a Chromebook, and
// a very old device shows an empty box. The build puts one flat picture per emoji beside the app (Fluent Emoji by Microsoft,
// MIT; vite.config.ts), which fits the drawn figures; each is loaded when an exercise needs it. What has no picture (the
// country flags) stays the device's emoji, see app/Emoji.tsx.

/** One emoji as people see it: with skin tone, joined ones („Koch“) and those that need the picture selector (🌧️). Plain signs like
 *  ✓ or © are text. */
const EMOJI = /(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F)\p{Emoji_Modifier}?(?:\u200D\p{Extended_Pictographic}\uFE0F?\p{Emoji_Modifier}?)*/gu;

/** The text in pieces, each emoji by itself. */
export function emojiTeile(text: string): { text: string; emoji: boolean }[] {
  const out: { text: string; emoji: boolean }[] = [];
  let ab = 0;
  for (const m of text.matchAll(EMOJI)) {
    if (/^\p{Regional_Indicator}/u.test(m[0])) continue;
    if (m.index > ab) out.push({ text: text.slice(ab, m.index), emoji: false });
    out.push({ text: m[0], emoji: true });
    ab = m.index + m[0].length;
  }
  if (ab < text.length) out.push({ text: text.slice(ab), emoji: false });
  return out;
}

/** The name of its picture: the code points without picture selector and skin tone, „1f436“. */
export const emojiName = (emoji: string): string =>
  [...emoji]
    .map((z) => z.codePointAt(0)!)
    .filter((c) => c !== 0xfe0f && !(c >= 0x1f3fb && c <= 0x1f3ff))
    .map((c) => c.toString(16))
    .join('-');

/** Seen from the app's pages (…/lernquest/). */
export const emojiPfad = (emoji: string): string => `../assets/emoji/${emojiName(emoji)}.svg`;

/** Loads the pictures of these exercises ahead, so none pops in late and a round once begun also ends offline. */
export function emojisVorladen(inhalt: unknown) {
  if (typeof Image === 'undefined') return;
  const pfade = new Set(emojiTeile(JSON.stringify(inhalt)).filter((t) => t.emoji).map((t) => emojiPfad(t.text)));
  for (const p of pfade) new Image().src = p;
}
