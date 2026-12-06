// One request to Claude: directly with the Anthropic SDK (in the browser, with the teacher's own key) or through
// OpenRouter. The long instructions go first and are cached, so the second request of a session costs much less for
// them. The answer streams in; `onProgress` tells how far it got, a watchdog ends a stream that has gone quiet. What it
// cost is counted on this device, also when it ends without a usable answer.
import { costOf, type Usage } from './prices';
import { extractJson } from './json';
import { AI_MODELS, type AiJob, type AiSettings, type Provider } from './settings';

export interface AiRequest {
  job: AiJob;
  /** For the cost log, in German: "Stunde ausarbeiten". */
  what: string;
  /** Instructions that stay the same between requests (cached). */
  system: string;
  user: string;
  /** Pictures that go with the user text (e.g. the pages of a PDF), JPEG or PNG as base64 without the data: prefix. */
  images?: { type: 'image/jpeg' | 'image/png'; data: string }[];
  maxTokens: number;
  effort: 'low' | 'medium' | 'high';
  signal?: AbortSignal;
  /** Characters so far: of the answer, and of Claude's thinking (a summary, shown as a sign of life). */
  onProgress?(p: { chars: number; thought: number }): void;
}

export interface AiAnswer {
  text: string;
  /** The model that answered (after a fallback, the one that took over). */
  model: string;
  usd: number;
  usage: Usage;
}

export type AiErrorKind = 'key' | 'credit' | 'rate' | 'network' | 'refusal' | 'cut' | 'stall' | 'abort' | 'json' | 'other';

/** What a request that ended without a usable answer still cost. `atLeast`: only the part the provider had reported. */
export interface Spent {
  usd: number;
  model: string;
  atLeast?: boolean;
}

export class AiError extends Error {
  constructor(
    readonly kind: AiErrorKind,
    message: string,
    readonly spent?: Spent,
  ) {
    super(message);
  }
}

const MESSAGES: Record<AiErrorKind, string> = {
  key: 'Der KI-Schlüssel wird nicht angenommen. Prüfe ihn in den Einstellungen („KI im Baukasten“).',
  credit: 'Das Guthaben beim Anbieter ist aufgebraucht. Lade es dort auf.',
  rate: 'Gerade zu viele Anfragen. Versuch es in einer Minute noch einmal.',
  network: 'Keine Verbindung zum Anbieter. Ist das Gerät online?',
  refusal: 'Claude hat die Anfrage abgelehnt. Formuliere die Wünsche anders und versuch es noch einmal.',
  cut: 'Die Antwort war zu lang und wurde abgeschnitten. Versuch es mit weniger auf einmal (z. B. erst das Gerüst).',
  stall: 'Von Claude kam drei Minuten lang nichts mehr, die Verbindung hängt wohl. Versuch es noch einmal.',
  abort: 'Abgebrochen.',
  json: 'Die Antwort ließ sich nicht lesen.',
  other: 'Die Anfrage hat nicht geklappt.',
};
const fail = (kind: AiErrorKind, detail = '', spent?: Spent) => new AiError(kind, detail ? `${MESSAGES[kind]} (${detail})` : MESSAGES[kind], spent);

/** A stream that sends nothing for this long is taken as hung (Claude's thinking summary arrives well within it). */
export const STALL_MS = 3 * 60 * 1000;

/**
 * Aborts a request when nothing arrives for `ms`: the SDK's timeout ends when the answer starts, so a stream that hangs
 * halfway would otherwise wait forever. `alive()` on every piece that arrives; `done()` at the end.
 */
export function watchdog(user?: AbortSignal, ms = STALL_MS) {
  const ctrl = new AbortController();
  let last = Date.now();
  let stalled = false;
  const onAbort = () => ctrl.abort();
  if (user?.aborted) ctrl.abort();
  else user?.addEventListener('abort', onAbort, { once: true });
  const timer = setInterval(() => {
    if (Date.now() - last < ms) return;
    stalled = true;
    clearInterval(timer);
    ctrl.abort();
  }, Math.min(5000, ms / 4));
  return {
    signal: ctrl.signal,
    alive: () => void (last = Date.now()),
    stalled: () => stalled,
    done: () => {
      clearInterval(timer);
      user?.removeEventListener('abort', onAbort);
    },
  };
}

type ApiUsage = { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number | null; cache_creation_input_tokens?: number | null };
const usageOf = (u: ApiUsage): Usage => ({ input: u.input_tokens, output: u.output_tokens, cacheRead: u.cache_read_input_tokens ?? 0, cacheWrite: u.cache_creation_input_tokens ?? 0 });

export const modelFor = (s: AiSettings, job: AiJob) => s.models[job] || AI_MODELS[s.provider][job];

export async function askClaude(s: AiSettings, r: AiRequest): Promise<AiAnswer> {
  return s.provider === 'openrouter' ? askOpenRouter(s, r) : askAnthropic(s, r);
}

async function askAnthropic(s: AiSettings, r: AiRequest): Promise<AiAnswer> {
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  const client = new Anthropic({ apiKey: s.key, dangerouslyAllowBrowser: true, maxRetries: 2 });
  const model = modelFor(s, r.job);
  const dog = watchdog(r.signal);
  // The message so far, for the cost of a stream that ends halfway.
  let snapshot: () => { model: string; usage: ApiUsage } | undefined = () => undefined;
  let chars = 0;
  let thought = 0;
  try {
    const stream = client.beta.messages.stream(
      {
        model,
        max_tokens: r.maxTokens,
        // When a safety check declines, the API answers with the model Anthropic suggests for it.
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system: [{ type: 'text', text: r.system, cache_control: { type: 'ephemeral' } }],
        messages: [
          {
            role: 'user',
            content: r.images?.length
              ? [...r.images.map((i) => ({ type: 'image' as const, source: { type: 'base64' as const, media_type: i.type, data: i.data } })), { type: 'text' as const, text: r.user }]
              : r.user,
          },
        ],
        // The summary of the thinking streams in: the teacher sees that Claude is working, the watchdog that the line is
        // alive. Thinking is billed the same with or without it.
        thinking: { type: 'adaptive', display: 'summarized' },
        output_config: { effort: r.effort },
      },
      { signal: dog.signal },
    );
    snapshot = () => stream.currentMessage;
    stream.on('streamEvent', dog.alive);
    stream.on('text', (delta) => {
      chars += delta.length;
      r.onProgress?.({ chars, thought });
    });
    stream.on('thinking', (delta) => {
      thought += delta.length;
      r.onProgress?.({ chars, thought });
    });
    const msg = await stream.finalMessage();
    const usage = usageOf(msg.usage);
    const usd = costOf(msg.model, usage);
    if (msg.stop_reason === 'refusal') throw fail('refusal', msg.stop_details?.explanation ?? '', { usd, model: msg.model });
    if (msg.stop_reason === 'max_tokens') throw fail('cut', '', { usd, model: msg.model });
    const text = msg.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
    return { text, model: msg.model, usage, usd };
  } catch (e) {
    if (e instanceof AiError) throw e;
    // Ended halfway: the input side as the API reported it, the output estimated from what arrived (at least).
    const snap = snapshot();
    const spent = snap ? { usd: costOf(snap.model, { ...usageOf(snap.usage), output: Math.max(snap.usage.output_tokens, Math.round((chars + thought) / 4)) }), model: snap.model, atLeast: true } : undefined;
    if (dog.stalled()) throw fail('stall', '', spent);
    if (e instanceof Anthropic.APIUserAbortError) throw fail('abort', '', spent);
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) throw fail('key');
    if (e instanceof Anthropic.RateLimitError) throw fail('rate');
    if (e instanceof Anthropic.APIConnectionError) throw fail('network');
    if (e instanceof Anthropic.APIError) throw fail(/credit|billing/i.test(e.message) ? 'credit' : 'other', `${e.status ?? ''} ${e.message}`.trim(), spent);
    throw fail('other', e instanceof Error ? e.message : '', spent);
  } finally {
    dog.done();
  }
}

const OPENROUTER = 'https://openrouter.ai/api/v1';

/** Tokens and cost OpenRouter reports in the last chunk. */
interface OpenRouterUsage {
  prompt_tokens?: number;
  completion_tokens?: number;
  cost?: number;
  prompt_tokens_details?: { cached_tokens?: number };
}

async function askOpenRouter(s: AiSettings, r: AiRequest): Promise<AiAnswer> {
  const model = modelFor(s, r.job);
  const dog = watchdog(r.signal);
  try {
    return await streamOpenRouter(s, r, model, dog);
  } finally {
    dog.done();
  }
}

async function streamOpenRouter(s: AiSettings, r: AiRequest, model: string, dog: ReturnType<typeof watchdog>): Promise<AiAnswer> {
  let res: Response;
  try {
    res = await fetch(`${OPENROUTER}/chat/completions`, {
      method: 'POST',
      signal: dog.signal,
      headers: { Authorization: `Bearer ${s.key}`, 'Content-Type': 'application/json', 'X-Title': 'Arbeitsblatt-Baukasten' },
      body: JSON.stringify({
        model,
        max_tokens: r.maxTokens,
        stream: true,
        usage: { include: true },
        reasoning: { effort: r.effort },
        messages: [
          { role: 'system', content: [{ type: 'text', text: r.system, cache_control: { type: 'ephemeral' } }] },
          {
            role: 'user',
            content: r.images?.length ? [...r.images.map((i) => ({ type: 'image_url', image_url: { url: `data:${i.type};base64,${i.data}` } })), { type: 'text', text: r.user }] : r.user,
          },
        ],
      }),
    });
  } catch (e) {
    if (dog.stalled()) throw fail('stall');
    throw e instanceof DOMException && e.name === 'AbortError' ? fail('abort') : fail('network');
  }
  if (!res.ok || !res.body) {
    const detail = await res.text().catch(() => '');
    throw fail(res.status === 401 || res.status === 403 ? 'key' : res.status === 402 ? 'credit' : res.status === 429 ? 'rate' : 'other', `${res.status} ${detail.slice(0, 160)}`.trim());
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  let text = '';
  let thought = 0;
  let finish = '';
  let served = model;
  const got: { usage: OpenRouterUsage | null } = { usage: null };
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      // Every piece counts as alive, also OpenRouter's keep-alive comments while the model thinks.
      dog.alive();
      buf += dec.decode(value, { stream: true });
      let nl: number;
      while ((nl = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (data === '[DONE]') continue;
        let chunk: { model?: string; error?: { message?: string }; choices?: { delta?: { content?: string; reasoning?: string | null }; finish_reason?: string | null }[]; usage?: OpenRouterUsage };
        try {
          chunk = JSON.parse(data);
        } catch {
          continue;
        }
        if (chunk.error) throw fail('other', chunk.error.message ?? '');
        if (chunk.model) served = chunk.model;
        const c = chunk.choices?.[0];
        if (c?.delta?.content) {
          text += c.delta.content;
          r.onProgress?.({ chars: text.length, thought });
        }
        if (c?.delta?.reasoning) {
          thought += c.delta.reasoning.length;
          r.onProgress?.({ chars: text.length, thought });
        }
        if (c?.finish_reason) finish = c.finish_reason;
        if (chunk.usage) got.usage = chunk.usage;
      }
    }
  } catch (e) {
    if (e instanceof AiError) throw e;
    if (dog.stalled()) throw fail('stall');
    throw e instanceof DOMException && e.name === 'AbortError' ? fail('abort') : fail('network');
  }
  const usage = got.usage;
  const cached = usage?.prompt_tokens_details?.cached_tokens ?? 0;
  const u: Usage = { input: Math.max(0, (usage?.prompt_tokens ?? 0) - cached), output: usage?.completion_tokens ?? 0, cacheRead: cached, cacheWrite: 0 };
  const usd = typeof usage?.cost === 'number' ? usage.cost : costOf(served, u);
  if (finish === 'length') throw fail('cut', '', usage ? { usd, model: served } : undefined);
  if (finish === 'content_filter') throw fail('refusal', '', usage ? { usd, model: served } : undefined);
  return { text, model: served, usage: u, usd };
}

/** Checks a key without a paid request: the model list (Anthropic) or the key's info (OpenRouter). */
export async function checkKey(provider: Provider, key: string): Promise<string> {
  if (provider === 'openrouter') {
    const res = await fetch(`${OPENROUTER}/key`, { headers: { Authorization: `Bearer ${key}` } }).catch(() => null);
    if (!res) throw fail('network');
    if (!res.ok) throw fail(res.status === 401 || res.status === 403 ? 'key' : 'other', String(res.status));
    const info = (await res.json().catch(() => ({}))) as { data?: { limit_remaining?: number | null } };
    const left = info.data?.limit_remaining;
    return typeof left === 'number' ? `Schlüssel gilt. Restguthaben laut OpenRouter: ${left.toFixed(2).replace('.', ',')} $.` : 'Schlüssel gilt.';
  }
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  const client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true, maxRetries: 1 });
  try {
    await client.models.retrieve('claude-opus-5-5');
    return 'Schlüssel gilt, Claude Opus 5.5 ist verfügbar.';
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) throw fail('key');
    if (e instanceof Anthropic.APIConnectionError) throw fail('network');
    throw fail('other', e instanceof Error ? e.message : '');
  }
}

/** The JSON object in an answer (Claude may put text, a code fence or a second block around it); see json.ts. */
export function jsonOf(text: string): unknown {
  const r = extractJson(text);
  if (!r.ok) throw new AiError('json', r.error);
  return r.value;
}
