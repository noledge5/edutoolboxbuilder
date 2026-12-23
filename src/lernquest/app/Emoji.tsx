import { useState } from 'react';
import { emojiPfad, emojiTeile } from '../emoji';

/** An emoji as the app's own flat picture (emoji.ts); the device's emoji where there is none. */
export function Emoji({ zeichen, className = 'lq-emoji-text', stumm = false }: { zeichen: string; className?: string; stumm?: boolean }) {
  const [fehlt, setFehlt] = useState(false);
  if (fehlt) return <span className={className}>{zeichen}</span>;
  return <img className={className} src={emojiPfad(zeichen)} data-emoji={zeichen} alt={stumm ? '' : zeichen} draggable={false} onError={() => setFehlt(true)} />;
}

/** Text with its emojis as pictures. */
export function MitEmojis({ text }: { text: string }) {
  const teile = emojiTeile(text);
  if (!teile.some((t) => t.emoji)) return text;
  return teile.map((t, i) => (t.emoji ? <Emoji key={i} zeichen={t.text} /> : <span key={i}>{t.text}</span>));
}
