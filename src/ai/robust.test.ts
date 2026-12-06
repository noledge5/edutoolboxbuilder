// The KI requests when things go wrong: a stream that hangs, an answer cut off (and what it still cost), an answer that
// does not read as JSON, and the prices behind the cost.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AiError, askClaude, STALL_MS, watchdog } from './client';
import { extractJson } from './json';
import { repairRequest } from './parts';
import { costOf, priceOf } from './prices';
import { readAiSettings } from './settings';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('watchdog', () => {
  it('ends a request that has gone quiet, but not one that keeps sending', () => {
    vi.useFakeTimers();
    const quiet = watchdog(undefined, 60_000);
    const busy = watchdog(undefined, 60_000);
    for (let s = 0; s < 120; s += 10) {
      busy.alive();
      vi.advanceTimersByTime(10_000);
    }
    expect(quiet.signal.aborted).toBe(true);
    expect(quiet.stalled()).toBe(true);
    expect(busy.signal.aborted).toBe(false);
    busy.done();
  });
  it('passes on Abbrechen and is no stall then', () => {
    const user = new AbortController();
    const dog = watchdog(user.signal);
    user.abort();
    expect(dog.signal.aborted).toBe(true);
    expect(dog.stalled()).toBe(false);
    dog.done();
  });
});

const settings = readAiSettings({ provider: 'openrouter', key: 'sk-or-test' })!;
const request = { job: 'big' as const, what: 'Test', system: 'S', user: 'U', maxTokens: 100, effort: 'low' as const };
const enc = new TextEncoder();
const sse = (o: unknown) => enc.encode(`data: ${JSON.stringify(o)}\n\n`);

/** A fetch whose answer sends `chunks` and then, if `hang`, nothing more (until the request is aborted). */
function fakeFetch(chunks: Uint8Array[], hang: boolean) {
  return vi.fn(async (_url: string, init: RequestInit) => {
    const body = new ReadableStream<Uint8Array>({
      start(c) {
        for (const x of chunks) c.enqueue(x);
        if (!hang) c.close();
        init.signal?.addEventListener('abort', () => c.error(new DOMException('Aborted', 'AbortError')));
      },
    });
    return new Response(body, { status: 200 });
  });
}

describe('a request that goes wrong', () => {
  it('stops waiting when the stream hangs and says so', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', fakeFetch([sse({ choices: [{ delta: { content: '{"a":' } }] })], true));
    const progress: number[] = [];
    const asked = askClaude(settings, { ...request, onProgress: (p) => progress.push(p.chars) }).catch((e) => e);
    await vi.advanceTimersByTimeAsync(STALL_MS + 10_000);
    const e = await asked;
    expect(e).toBeInstanceOf(AiError);
    expect(e.kind).toBe('stall');
    expect(progress).toEqual([5]);
  });
  it('still counts what a cut answer cost', async () => {
    vi.stubGlobal('fetch', fakeFetch([sse({ model: 'anthropic/claude-opus-5.5', choices: [{ delta: { content: '{"a": [1, 2' }, finish_reason: 'length' }], usage: { prompt_tokens: 1000, completion_tokens: 100, cost: 0.42 } })], false));
    const e = await askClaude(settings, request).catch((x) => x);
    expect(e).toBeInstanceOf(AiError);
    expect(e.kind).toBe('cut');
    expect(e.spent).toEqual({ usd: 0.42, model: 'anthropic/claude-opus-5.5' });
  });
});

describe('an answer that does not read', () => {
  it('tells a cut answer from a broken one', () => {
    const cut = extractJson('Hier: {"pages": [{"title": "A"');
    expect(cut.ok).toBe(false);
    expect(!cut.ok && cut.truncated).toBe(true);
    const broken = extractJson('{"title": "A" "kicker": "B"}');
    expect(broken.ok).toBe(false);
    expect(!broken.ok && broken.truncated).toBeFalsy();
  });
  it('writes a repair request for the chat', () => {
    const r = repairRequest({ error: 'Das JSON ist fehlerhaft (Zeile 3, Spalte 7).', truncated: false });
    expect(r).toContain('Zeile 3, Spalte 7');
    expect(r).toContain('genau einen vollständigen JSON-Block');
    expect(repairRequest({ error: '', truncated: true })).toContain('bricht mitten im JSON ab');
  });
});

describe('prices (platform.claude.com, 06.12.2026)', () => {
  it('reads the cache at 0.05 × on Opus 5.5 and Sonnet 5.5', () => {
    expect(priceOf('claude-sonnet-5-5').cacheRead).toBe(0.1);
    expect(priceOf('anthropic/claude-opus-5.5').cacheRead).toBe(0.2);
    expect(costOf('claude-sonnet-5-5', { input: 0, output: 0, cacheRead: 1_000_000, cacheWrite: 0 })).toBeCloseTo(0.1, 6);
  });
  it('knows Haiku 5.5 and Fable 5.2', () => {
    expect(priceOf('claude-haiku-5-5')).toEqual({ input: 0.1, output: 0.5, cacheRead: 0.01 });
    expect(priceOf('claude-fable-5-2').output).toBe(40);
  });
});
