// The KI-Schlüssel in a gemeinsames Curriculum (plan step B4, ADR 0002): a teacher shares a key with her colleagues,
// with a limit per teacher and month, and can lock it again. It travels encrypted in the curriculum's room, but is kept
// on the device only (like the own key): never in the library, a backup, the sync of the own devices or a Stundenpaket.
// The limit is counted on each device that uses it; it cannot be enforced against someone who copies the key, so the
// recommendation stays: a key only for this, with a spending limit at the provider.
import { useSyncExternalStore } from 'react';
import { get, set } from 'idb-keyval';
import { kv } from '../storage/db';
import { AI_MODELS, IMAGE_MODEL, monthOf, type AiSettings, type Provider, type Spent } from './settings';

/** The entry of the room (`k`): `key` '' = locked. */
export interface SharedKey {
  provider: Provider;
  key: string;
  /** Dollars per teacher and month (at least 1). */
  limit: number;
  /** The name of the teacher who shared it, and her device (it does not use the shared copy itself). */
  by: string;
  from: string;
  updatedAt: number;
}

/** A shared key on this device, with what this device spent with it this month. */
export interface SharedKeyHere {
  subject: string;
  grade: number;
  shared: SharedKey;
  month: string;
  spent: number;
  log: Spent[];
}

/** The key of the entry in the room (no module, lesson or other kind of the library). */
export const ROOM_KEY_ENTRY = 'k';
const KEY = 'geraet:ki-gemeinsam';
const LOG = 30;

export const providerOf = (key: string): Provider => (key.trim().startsWith('sk-or-') ? 'openrouter' : 'anthropic');

export function readSharedKey(raw: unknown): SharedKey | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const updatedAt = Number(r.updatedAt);
  if (typeof r.key !== 'string' || !Number.isFinite(updatedAt) || updatedAt <= 0) return null;
  const key = r.key.trim();
  return {
    provider: r.provider === 'openrouter' ? 'openrouter' : 'anthropic',
    key,
    limit: Math.max(1, Number(r.limit) || 10),
    by: typeof r.by === 'string' ? r.by.trim().slice(0, 40) : '',
    from: typeof r.from === 'string' ? r.from : '',
    updatedAt,
  };
}

function readList(raw: unknown, now: number): SharedKeyHere[] {
  if (!Array.isArray(raw)) return [];
  const month = monthOf(now);
  return raw.flatMap((x): SharedKeyHere[] => {
    if (!x || typeof x !== 'object') return [];
    const r = x as Record<string, unknown>;
    const shared = readSharedKey(r.shared);
    const grade = Number(r.grade);
    if (!shared || typeof r.subject !== 'string' || !Number.isInteger(grade)) return [];
    const same = r.month === month;
    return [{ subject: r.subject, grade, shared, month, spent: same ? Number(r.spent) || 0 : 0, log: same && Array.isArray(r.log) ? (r.log as Spent[]).slice(0, LOG) : [] }];
  });
}

const same = (x: { subject: string; grade: number }, subject: string, grade: number) => x.subject === subject && x.grade === grade;

/** The list after an entry came from the room: the newer one wins (a lock too, so an older key never comes back). */
export function takeShared(list: SharedKeyHere[], subject: string, grade: number, raw: unknown, now = Date.now()): SharedKeyHere[] {
  const there = readSharedKey(raw);
  const here = list.find((x) => same(x, subject, grade));
  if (!there || (here && here.shared.updatedAt >= there.updatedAt)) return list;
  const month = monthOf(now);
  const next = { subject, grade, shared: there, month, spent: here && here.month === month ? here.spent : 0, log: here?.month === month ? here.log : [] };
  return [...list.filter((x) => x !== here), next];
}

/** The key a device without its own uses: of a curriculum it is in, not locked, not shared from this device. */
export function usableShared(list: SharedKeyHere[], member: (subject: string, grade: number) => boolean, device: string): SharedKeyHere | null {
  const usable = list.filter((x) => x.shared.key && x.shared.from !== device && member(x.subject, x.grade));
  // One below its limit first (keys of two curricula).
  return usable.find((x) => x.spent < x.shared.limit) ?? usable[0] ?? null;
}

/** Whether two settings are the same key (the own one, or the same curriculum's shared one): what a request cost is
 *  counted with the key it ran with, even if another one is in use by the time it ends. */
export const sameKey = (a: AiSettings | null | undefined, b: AiSettings) =>
  !!a && (a.shared ? !!b.shared && a.shared.subject === b.shared.subject && a.shared.grade === b.shared.grade : !b.shared);

/** The shared key as the settings requests run with; its limit is a hard one (`shared` set). */
export function asSettings(x: SharedKeyHere): AiSettings {
  return {
    provider: x.shared.provider,
    key: x.shared.key,
    models: AI_MODELS[x.shared.provider],
    limit: x.shared.limit,
    imageKey: '',
    imageModel: IMAGE_MODEL,
    month: x.month,
    spent: x.spent,
    log: x.log,
    shared: { subject: x.subject, grade: x.grade, by: x.shared.by },
  };
}

// The store on this device.
let list: SharedKeyHere[] = [];
let loaded: Promise<void> | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((f) => f());

export function loadShared(): Promise<SharedKeyHere[]> {
  loaded ??= get(KEY, kv())
    .then((raw) => {
      list = readList(raw, Date.now());
      notify();
    })
    .catch(() => {});
  return loaded.then(() => list);
}

async function save(next: SharedKeyHere[]) {
  list = next;
  notify();
  await set(KEY, list, kv());
}

export const sharedKeys = () => list;
export const sharedKeyOf = (subject: string, grade: number) => list.find((x) => same(x, subject, grade));
export const onSharedChange = (f: () => void) => (listeners.add(f), () => void listeners.delete(f));

/** What came from the room of a curriculum. */
export async function receiveShared(subject: string, grade: number, raw: unknown) {
  await loadShared();
  const next = takeShared(list, subject, grade, raw);
  if (next !== list) await save(next);
}

/** Shares a key in a curriculum (or changes its limit), from this device. */
export async function shareKey(subject: string, grade: number, key: string, limit: number, by: string, from: string, now = Date.now()) {
  await loadShared();
  // Always after what is there (a lock from a device whose clock runs ahead must not win over sharing again).
  const before = sharedKeyOf(subject, grade)?.shared.updatedAt ?? 0;
  const shared: SharedKey = { provider: providerOf(key), key: key.trim(), limit: Math.max(1, Math.round(limit)), by, from, updatedAt: Math.max(now, before + 1) };
  await save([...list.filter((x) => !same(x, subject, grade)), { subject, grade, shared, month: monthOf(now), spent: 0, log: [] }]);
}

/** Locks the shared key: the colleagues' devices drop it at their next sync. */
export async function lockKey(subject: string, grade: number, now = Date.now()) {
  await loadShared();
  const here = sharedKeyOf(subject, grade);
  if (!here) return;
  await save(list.map((x) => (x === here ? { ...x, shared: { ...x.shared, key: '', updatedAt: Math.max(now, x.shared.updatedAt + 1) } } : x)));
}

/** Leaving a curriculum: its key goes from this device. */
export async function forgetShared(subject: string, grade: number) {
  await loadShared();
  if (sharedKeyOf(subject, grade)) await save(list.filter((x) => !same(x, subject, grade)));
}

/** Counts what a request with the shared key cost on this device. */
export async function spentShared(subject: string, grade: number, s: AiSettings) {
  await loadShared();
  await save(list.map((x) => (same(x, subject, grade) ? { ...x, month: s.month, spent: s.spent, log: s.log.slice(0, LOG) } : x)));
}

export function useSharedKeys(): SharedKeyHere[] {
  return useSyncExternalStore(
    (f) => {
      const off = onSharedChange(f);
      void loadShared();
      return off;
    },
    () => list,
  );
}
