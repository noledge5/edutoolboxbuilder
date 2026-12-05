// Clips for the weekly goal (05.12.2026): short portrait videos the user makes (MiniMax), in src/lernquest/clips/.
// Every file there goes into the build by itself; the name sets the order (01-…, 02-…). The n-th week with the goal
// reached shows clip n, after the last one it starts again – like episodes. No clips: no video, nothing else changes.
const GEBAUT: string[] = Object.entries(import.meta.glob<string>('../clips/*.{mp4,m4v,webm,mov}', { query: '?url', import: 'default', eager: true }))
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([, url]) => url);

let labor: string[] = [];
/** Lab only: the stand-in clip, or a file chosen on the device; they come before the built ones. */
export function setzeLaborClips(urls: string[]) {
  labor = urls;
}
export const wochenClips = (): string[] => [...labor, ...GEBAUT];

/** The clip for the n-th week with the goal reached (1 = the first), or null without clips. */
export function clipFuerWoche(n: number, clips: string[] = wochenClips()): string | null {
  if (!clips.length || n < 1) return null;
  return clips[(n - 1) % clips.length];
}
