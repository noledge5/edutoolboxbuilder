// The KI settings of this device for the whole app, and a request with its cost counted and the monthly limit asked.
// Without a key of its own, a device uses the key a colleague shared in a gemeinsames Curriculum it is in (`shared.ts`,
// with a hard limit); the own key always comes first.
import { useEffect, useState } from 'react';
import { AiError, askClaude, type AiAnswer, type AiRequest } from './client';
import { dollars } from './prices';
import { goOverLimit, loadAiSettings, saveAiSettings, withSpent, type AiSettings } from './settings';
import { asSettings, loadShared, onSharedChange, sameKey, sharedKeys, spentShared, usableShared } from './shared';
import { gemeinsamList, loadGemeinsam, onGemeinsamChange, sharedOf } from '../sync/gemeinsam';
import { thisDevice } from '../library/mitschrift';

/** undefined: not loaded yet; null: no key on this device. */
let own: AiSettings | null | undefined;
let current: AiSettings | null | undefined;
const listeners = new Set<(s: AiSettings | null) => void>();
const ownListeners = new Set<(s: AiSettings | null) => void>();
let loading: Promise<AiSettings | null> | null = null;

/** The own key, else a shared one of a curriculum this device is in. */
function effective(): AiSettings | null {
  if (own) return own;
  const s = usableShared(sharedKeys(), (subject, grade) => !!sharedOf(gemeinsamList(), subject, grade), thisDevice());
  return s ? asSettings(s) : null;
}

function update() {
  if (own === undefined) return;
  current = effective();
  for (const l of listeners) l(current);
}

let watching = false;
function watch() {
  if (watching) return;
  watching = true;
  onSharedChange(update);
  onGemeinsamChange(update);
}

export function getAiSettings(): Promise<AiSettings | null> {
  if (current !== undefined) return Promise.resolve(current);
  watch();
  loading ??= Promise.all([loadAiSettings().catch(() => null), loadShared().catch(() => []), loadGemeinsam()]).then(([s]) => {
    own = s;
    current = effective();
    return current;
  });
  return loading;
}

/** Stores the settings after a change or a request: those of the own key, or what was spent with a shared one. */
export async function setAiSettings(s: AiSettings | null) {
  if (s?.shared) {
    await spentShared(s.shared.subject, s.shared.grade, s);
    return;
  }
  own = s;
  await saveAiSettings(s);
  for (const l of ownListeners) l(s);
  update();
}

function useStore(set: Set<(s: AiSettings | null) => void>, read: () => AiSettings | null | undefined): AiSettings | null | undefined {
  const [s, setS] = useState(read);
  useEffect(() => {
    let alive = true;
    getAiSettings().then(() => alive && setS(read()));
    set.add(setS);
    return () => {
      alive = false;
      set.delete(setS);
    };
  }, []);
  return s;
}

/** The settings requests run with (own key, else a shared one). */
export const useAiSettings = () => useStore(listeners, () => current);

/** Only the key of this device (for „KI im Baukasten“: a shared key is never shown or saved as the own one). */
export const useOwnAiSettings = () => useStore(ownListeners, () => own);

/**
 * A request with this device's key: asks first when this month's limit is reached (a shared key: stops there), counts
 * the cost afterwards. null: no key, or the teacher did not want to go over the limit.
 */
export async function runAi(r: AiRequest): Promise<AiAnswer | null> {
  const s = await getAiSettings();
  if (!s) return null;
  if (s.limit > 0 && s.spent >= s.limit && !goOverLimit(s)) return null;
  let answer: AiAnswer;
  try {
    answer = await askClaude(s, r);
  } catch (e) {
    // No usable answer, but the provider bills what ran: count it and say so.
    if (!(e instanceof AiError) || !e.spent || e.spent.usd <= 0) throw e;
    const got = await getAiSettings();
    const now = sameKey(got, s) ? got! : s;
    await setAiSettings(withSpent(now, `${r.what} (ohne Ergebnis)`, e.spent.model, e.spent.usd));
    throw new AiError(e.kind, `${e.message} ${e.spent.atLeast ? 'Bis dahin hat die Anfrage mindestens etwa' : 'Die Anfrage hat trotzdem etwa'} ${dollars(e.spent.usd)} gekostet.`, e.spent);
  }
  const got = await getAiSettings();
    const now = sameKey(got, s) ? got! : s;
  await setAiSettings(withSpent(now, r.what, answer.model, answer.usd));
  return answer;
}

