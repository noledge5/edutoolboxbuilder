// Hell, Dunkel oder wie das System (11.12.2026): one setting per device, kept in localStorage (not synced: the Mac
// may be dark while the iPad in class is light). public/modus.js applies it before the first paint (the CSP allows no
// inline script); this module keeps it current and follows the system while it is set to "system".

export type Modus = 'hell' | 'dunkel' | 'system';

export const MODUS_KEY = 'baukasten-modus';

export const MODI: { key: Modus; label: string }[] = [
  { key: 'hell', label: 'Hell' },
  { key: 'dunkel', label: 'Dunkel' },
  { key: 'system', label: 'Wie das System' },
];

/** How the white sheet looks in the dark (12.12.2026): dimmed (the default), warm, or bright as printed. */
export type Blatt = 'gedimmt' | 'warm' | 'hell';

export const BLATT_KEY = 'baukasten-blatt-dunkel';

export const BLAETTER: { key: Blatt; label: string }[] = [
  { key: 'gedimmt', label: 'Gedimmt' },
  { key: 'warm', label: 'Warm' },
  { key: 'hell', label: 'Hell' },
];

export function readBlatt(raw: unknown): Blatt {
  return raw === 'warm' || raw === 'hell' ? raw : 'gedimmt';
}

export function readModus(raw: unknown): Modus {
  return raw === 'hell' || raw === 'dunkel' ? raw : 'system';
}

/** Whether the screen is dark for a setting and the system's preference. */
export function isDark(modus: Modus, systemDark: boolean): boolean {
  return modus === 'dunkel' || (modus === 'system' && systemDark);
}

function stored(): Modus {
  try {
    return readModus(localStorage.getItem(MODUS_KEY));
  } catch {
    return 'system';
  }
}

const query = () => (typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null);

function storedBlatt(): Blatt {
  try {
    return readBlatt(localStorage.getItem(BLATT_KEY));
  } catch {
    return 'gedimmt';
  }
}

export function currentBlatt(): Blatt {
  return storedBlatt();
}

/** Sets how the sheet looks in the dark; only the screen changes, never the print. */
export function setBlatt(blatt: Blatt) {
  try {
    if (blatt === 'gedimmt') localStorage.removeItem(BLATT_KEY);
    else localStorage.setItem(BLATT_KEY, blatt);
  } catch {
    // private mode: the choice lasts until the page is closed
  }
  document.documentElement.dataset.paper = blatt;
}

function apply(modus: Modus) {
  const dark = isDark(modus, query()?.matches ?? false);
  document.documentElement.dataset.mode = dark ? 'dark' : 'light';
  document.documentElement.dataset.paper = storedBlatt();
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#1c1d19' : '#fbfaf6');
}

export function currentModus(): Modus {
  return stored();
}

export function setModus(modus: Modus) {
  try {
    if (modus === 'system') localStorage.removeItem(MODUS_KEY);
    else localStorage.setItem(MODUS_KEY, modus);
  } catch {
    // private mode: the choice lasts until the page is closed
  }
  apply(modus);
}

/** Applies the stored setting and follows the system's light and dark while the setting is "system". */
export function watchModus() {
  apply(stored());
  query()?.addEventListener('change', () => {
    if (stored() === 'system') apply('system');
  });
}
