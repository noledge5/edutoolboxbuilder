// Every subject has its own colour in the app (buttons, chosen chips, the current place), so Englisch and
// Geographie are told apart at a glance. The printed page keeps its own design. The teacher can change the colour in
// the settings.
import type { CSSProperties } from 'react';
import type { Settings } from './types';

export const SUBJECT_COLORS = [
  { key: 'accent', label: 'Orange' },
  { key: 'accent-2', label: 'Grün' },
  { key: 'accent-3', label: 'Blau' },
  { key: 'accent-4', label: 'Lila' },
  { key: 'accent-5', label: 'Ocker' },
  { key: 'accent-6', label: 'Türkis' },
  { key: 'accent-7', label: 'Rosa' },
] as const;

export type SubjectColor = (typeof SUBJECT_COLORS)[number]['key'];

const isColor = (x: unknown): x is SubjectColor => SUBJECT_COLORS.some((c) => c.key === x);

/** Colours for common subjects at a Realschule in Baden-Württemberg. */
const KNOWN: [RegExp, SubjectColor][] = [
  [/englisch|english|französisch|franz|spanisch|latein/i, 'accent-3'],
  [/geo|erdkunde/i, 'accent-2'],
  [/bio|nwa|naturwissen|naturphänomene/i, 'accent-6'],
  [/mathe|informatik|imp/i, 'accent-4'],
  [/deutsch/i, 'accent-7'],
  [/geschichte|gemeinschaft|wbs|wirtschaft|ethik|religion/i, 'accent-5'],
  [/physik|chemie|technik|aes|kunst|musik|sport/i, 'accent'],
];

/** The subject's colour: chosen in the settings, else a fitting default, else one from its name. */
export function subjectColor(settings: Settings, subject: string): SubjectColor {
  const chosen = settings.subjectColors[subject];
  if (isColor(chosen)) return chosen;
  const known = KNOWN.find(([re]) => re.test(subject));
  if (known) return known[1];
  let h = 0;
  for (const ch of subject) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return SUBJECT_COLORS[h % SUBJECT_COLORS.length].key;
}

/** CSS variables that give everything inside the subject's colour (the printed page resets them). */
export function subjectVars(color: SubjectColor): CSSProperties {
  if (color === 'accent') return {};
  const ramp = `--color-${color}`;
  const vars: Record<string, string> = { '--color-accent': color === 'accent-2' ? `var(${ramp})` : `var(${ramp}-600)` };
  for (const step of [100, 200, 300, 400, 500, 600, 700, 800, 900]) vars[`--color-accent-${step}`] = `var(${ramp}-${step})`;
  return vars as CSSProperties;
}

/** The hue of each subject colour in the chrome (Papier, 11.12.2026): about 45° or more apart, so subjects are told
 *  apart at a glance. Lightness and chroma come from src/ui/tokens.css (--sa-*), different in light and dark. */
export const SUBJECT_HUE: Record<SubjectColor, number> = {
  accent: 50,
  'accent-2': 140,
  'accent-3': 250,
  'accent-4': 305,
  'accent-5': 85,
  'accent-6': 195,
  'accent-7': 355,
};

const ink = (hue: number, l: string, c: string) => `oklch(var(--sa-${l}-l) var(--sa-${c}-c) ${hue})`;

/** A subject's own ink in the chrome (Papier, 11.12.2026): inside the element everything that signals (the primary
 *  button, a chosen chip, the current place, focus, progress) takes the subject's colour, and --subject-mark is its
 *  swatch. Set on the subject scope, the sidebar's subject and the recent-lesson cards; read by src/ui/tokens.css. */
export function subjectTint(color: SubjectColor): CSSProperties {
  const h = SUBJECT_HUE[color];
  return {
    '--subject-mark': ink(h, 'mark', 'mark'),
    '--subject-tint': ink(h, 'tint', 'tint'),
    '--subject-tint-2': ink(h, 'wash', 'wash'),
    '--ui-accent': `oklch(var(--sa-l) var(--sa-c) ${h})`,
    '--ui-accent-deep': `oklch(var(--sa-deep-l) var(--sa-c) ${h})`,
    '--ui-accent-soft': ink(h, 'soft', 'soft'),
    '--ui-accent-wash': ink(h, 'wash', 'wash'),
    '--ui-focus': 'var(--ui-accent)',
    // The shared names, re-pointed on <body>, are re-pointed here again so they follow the subject.
    '--color-accent': 'var(--ui-accent)',
    '--color-accent-ink': 'var(--ui-accent-deep)',
    '--color-accent-100': 'var(--ui-accent-wash)',
    '--color-accent-200': 'var(--ui-accent-soft)',
    '--color-accent-300': 'var(--ui-accent-soft)',
    '--color-accent-400': 'var(--ui-accent)',
    '--color-accent-500': 'var(--ui-accent)',
    '--color-accent-600': 'var(--ui-accent)',
    '--color-accent-700': 'var(--ui-accent-deep)',
    '--color-accent-800': 'var(--ui-accent-deep)',
    '--color-accent-900': 'var(--ui-accent-deep)',
  } as CSSProperties;
}

/** The colour itself, for a swatch or a dot next to the subject's name. */
export const swatch = (color: SubjectColor) => ink(SUBJECT_HUE[color], 'mark', 'mark');

/** The subjects' chosen colours as read from storage or a backup. */
export function readSubjectColors(raw: unknown): Record<string, SubjectColor> {
  const out: Record<string, SubjectColor> = {};
  if (typeof raw === 'object' && raw !== null) for (const [k, v] of Object.entries(raw)) if (isColor(v)) out[k] = v;
  return out;
}
