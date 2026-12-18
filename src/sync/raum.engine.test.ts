// The room of a gemeinsames Curriculum through the real sync engine against a nachgestellter server (a Map per room,
// like the Supabase functions `abgleich_*`): what the server holds is only the curriculum, encrypted.
import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';
import { newLesson, newModule, seedLibrary } from '../library/model';
import type { Library, Mitschrift } from '../library/types';
import { putImageAs } from '../storage/db';
import { AutoSync, type SyncHost } from './engine';
import { lockKey, sharedKeyOf, shareKey, usableShared, sharedKeys, forgetShared } from '../ai/shared';
import { thisDevice } from '../library/mitschrift';
import { decryptJson, deriveKeys, newCode, serverName } from './keys';
import type { MergeResult } from './merge';

interface Room {
  token: string;
  stand: number;
  entries: Map<string, { daten: string; stand: number }>;
  images: Map<string, string>;
}
const rooms = new Map<string, Room>();

vi.mock('../share/server', () => ({
  rpc: async (name: string, a: Record<string, unknown>) => {
    const id = String(a.p_raum);
    if (!rooms.has(id)) rooms.set(id, { token: String(a.p_token), stand: 0, entries: new Map(), images: new Map() });
    const r = rooms.get(id)!;
    if (r.token !== a.p_token) throw new Error('falscher Schlüssel');
    switch (name) {
      case 'abgleich_holen':
        return [...r.entries.entries()]
          .filter(([, e]) => e.stand > Number(a.p_seit))
          .sort((x, y) => x[1].stand - y[1].stand)
          .slice(0, 100)
          .map(([schluessel, e]) => ({ schluessel, daten: e.daten, stand: e.stand }));
      case 'abgleich_senden':
        for (const e of a.p_eintraege as { k: string; d: string }[]) r.entries.set(e.k, { daten: e.d, stand: ++r.stand });
        return (a.p_eintraege as unknown[]).length;
      case 'abgleich_bilder_vorhanden':
        return (a.p_bilder as string[]).filter((n) => r.images.has(n));
      case 'abgleich_bild_senden':
        r.images.set(String(a.p_bild), String(a.p_daten));
        return null;
      case 'abgleich_bild_holen':
        return r.images.get(String(a.p_bild)) ?? null;
    }
    throw new Error('unbekannt: ' + name);
  },
}));

function device(start: Library): { host: SyncHost; lib: () => Library; results: MergeResult[] } {
  let lib = start;
  const results: MergeResult[] = [];
  return {
    host: {
      getLib: () => lib,
      apply: async (r) => {
        lib = r.library;
        results.push(r);
      },
      onStatus: () => {},
    },
    lib: () => lib,
    results,
  };
}

describe('Abgleich je Raum (Engine)', () => {
  it('the room holds only the curriculum; the colleague gets it, Tafelbild and Mitschrift stay with the teacher', async () => {
    const l = seedLibrary();
    const m = { ...newModule(l, 'Englisch', 5), id: 'en-m1', updatedAt: 100, material: [{ id: 'p1', kind: 'bild' as const, name: 'Bild', file: 'img-en', url: '', type: 'image/png', size: 3, seconds: 0, at: 100 }] };
    const lesson = { ...newLesson(l, m), id: 'en-l1', moduleId: 'en-m1', title: 'Greetings', boards: [{ id: 'tafel-1' } as never], updatedAt: 100 };
    const bio = { ...newModule(l, 'Biologie', 7), id: 'bio-m1', title: 'Zelle', updatedAt: 100 };
    const ms = { id: 'ms-1', lessonId: 'en-l1', name: '5a', v: 1, startedAt: 1, endedAt: 2, at: '', device: 'mac', snapshot: { slides: [], slideDesign: lesson.slideDesign, mine: false }, pages: [{ id: 'p', kind: 'tafel', slideId: '', after: '', paper: 'blank', w: 1920, h: 1080, strokes: [], texts: [], images: [{ id: 'i', file: 'img-privat', x: 0, y: 0, w: 1, h: 1 }] }], updatedAt: 100 } as unknown as Mitschrift;
    const teacherLib: Library = { ...l, modules: [m, bio], lessons: [lesson], mitschriften: [ms], deleted: {} };
    await putImageAs('img-en', new Blob(['png'], { type: 'image/png' }));
    await putImageAs('img-privat', new Blob(['geheim'], { type: 'image/png' }));

    const code = await newCode('gemeinsam');
    const scope = { subject: 'Englisch', grade: 5 };
    const t = device(teacherLib);
    const teacher = new AutoSync(t.host, scope);
    await teacher.start(code);

    const k = await deriveKeys(code, 'gemeinsam');
    const room = rooms.get(k.room)!;
    expect(room).toBeDefined();
    const keys = await Promise.all([...room.entries.values()].map(async (e) => (await decryptJson<{ k: string; v: { boards?: unknown[] } }>(k, e.daten))));
    expect(keys.map((e) => e.k).sort()).toEqual(['l:en-l1', 'm:en-m1']);
    expect(keys.find((e) => e.k === 'l:en-l1')!.v.boards).toEqual([]);
    expect([...room.images.keys()]).toEqual([await serverName(k, 'i:img-en')]);
    // The own room (pairing code) is another one and was not touched.
    expect(rooms.size).toBe(1);

    const c = device({ ...seedLibrary(), settings: { ...seedLibrary().settings, name: 'Anna' } });
    const colleague = new AutoSync(c.host, scope);
    await colleague.start(code);
    expect(c.lib().lessons.find((x) => x.id === 'en-l1')?.title).toBe('Greetings');
    expect(c.lib().lessons.find((x) => x.id === 'en-l1')?.boards).toEqual([]);
    expect(c.lib().modules.some((x) => x.id === 'bio-m1')).toBe(false);
    expect(c.lib().mitschriften ?? []).toEqual([]);
    expect(c.results.every((r) => r.room === 'Englisch 5')).toBe(true);

    // Anna changes the lesson; the teacher gets it and keeps her Tafelbild.
    const changed = c.lib().lessons.map((x) => (x.id === 'en-l1' ? { ...x, title: 'Greetings (Anna)', changedBy: 'Anna', updatedAt: 500 } : x));
    await c.host.apply({ ...c.results[0], library: { ...c.lib(), lessons: changed } });
    await colleague.run();
    await teacher.run();
    const back = t.lib().lessons.find((x) => x.id === 'en-l1')!;
    expect(back.title).toBe('Greetings (Anna)');
    expect(back.changedBy).toBe('Anna');
    expect(back.boards).toEqual([{ id: 'tafel-1' }]);

    // A new device state for the same room starts from the state kept on the device.
    const again = new AutoSync(t.host, scope);
    expect(await again.load()).toBe(true);
    expect(again.code).toBe(code);
    const own = new AutoSync(t.host);
    expect(await own.load()).toBe(false);
  });

  it('a shared KI-Schlüssel travels in the room, encrypted, and a lock reaches the colleagues', async () => {
    const scope = { subject: 'Englisch', grade: 6 };
    const code = await newCode('gemeinsam');
    const l = seedLibrary();
    const m = { ...newModule(l, 'Englisch', 6), id: 'e6', updatedAt: 100 };
    const t = device({ ...l, modules: [m] });
    const teacher = new AutoSync(t.host, scope);
    // Sent only from the device that shared it.
    await shareKey('Englisch', 6, 'sk-ant-geheim-123', 8, 'Frau Kuhl', 'anderes-geraet', 1000);
    await teacher.start(code);
    expect(rooms.get((await deriveKeys(code, 'gemeinsam')).room)!.entries.size).toBe(1);
    await forgetShared('Englisch', 6);
    await shareKey('Englisch', 6, 'sk-ant-geheim-123', 8, 'Frau Kuhl', thisDevice(), 1000);
    await teacher.run();
    const k = await deriveKeys(code, 'gemeinsam');
    const room = rooms.get(k.room)!;
    const all = await Promise.all([...room.entries.values()].map((e) => decryptJson<{ k: string; v: { key?: string; limit?: number } }>(k, e.daten)));
    const entry = all.find((e) => e.k === 'k')!;
    expect(entry.v).toMatchObject({ key: 'sk-ant-geheim-123', limit: 8 });
    for (const e of room.entries.values()) expect(e.daten).not.toContain('sk-ant');

    // The colleague (here: the same test store, so it is the teacher's entry; the device decides who uses it).
    await forgetShared('Englisch', 6);
    const c = device(seedLibrary());
    const colleague = new AutoSync(c.host, scope);
    await colleague.start(code);
    expect(sharedKeyOf('Englisch', 6)?.shared.key).toBe('sk-ant-geheim-123');
    expect(usableShared(sharedKeys(), () => true, 'ipad-der-kollegin')?.shared.limit).toBe(8);
    expect(usableShared(sharedKeys(), () => true, thisDevice())).toBeNull();
    expect(usableShared(sharedKeys(), () => false, 'ipad-der-kollegin')).toBeNull();

    // Locked (by whoever has it): the next sync takes the key away on the other side.
    await lockKey('Englisch', 6, 2000);
    await colleague.run();
    const locked = [...room.entries.values()];
    const k2 = (await Promise.all(locked.map((e) => decryptJson<{ k: string; v: { key: string } }>(k, e.daten)))).find((e) => e.k === 'k')!;
    expect(k2.v.key).toBe('');
    // Sharing again after the lock comes after it, also when the lock's clock ran ahead.
    await shareKey('Englisch', 6, 'sk-ant-neu-456', 8, 'Frau Kuhl', thisDevice(), 1500);
    expect(sharedKeyOf('Englisch', 6)!.shared.updatedAt).toBeGreaterThan(2000);
    await teacher.run();
    const again = (await Promise.all([...room.entries.values()].map((e) => decryptJson<{ k: string; v: { key: string } }>(k, e.daten)))).find((e) => e.k === 'k')!;
    expect(again.v.key).toBe('sk-ant-neu-456');
  });
});
