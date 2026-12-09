// What the dialogs with Claude share: a request with progress and Abbrechen, the way through the chat (copy the
// request, paste the answer back), and a way out when an answer does not read as JSON (a repair request for the chat,
// or a small repair request with the key).
import { useEffect, useRef, useState } from 'react';
import { Check, ClipboardCopy, Wrench } from 'lucide-react';
import { Icon } from '../icons';
import { type AiAnswer, type AiRequest } from './client';
import { extractJson } from './json';
import { runAi, useAiSettings } from './useAi';

/** An answer that came but did not read as JSON. */
export interface Broken {
  text: string;
  error: string;
  /** It ends inside the JSON: nothing to repair, only to ask again. */
  truncated: boolean;
  /** Pasted from the chat (so the repair request goes back to the chat). */
  pasted: boolean;
}

/** The message to send in the same chat when its answer did not read. */
export function repairRequest(b: Pick<Broken, 'error' | 'truncated'>): string {
  if (b.truncated)
    return [
      'Der Arbeitsblatt-Baukasten konnte deine letzte Antwort nicht lesen: Sie bricht mitten im JSON ab, wahrscheinlich war sie zu lang für eine Nachricht.',
      'Gib sie bitte noch einmal vollständig aus, diesmal knapper: kein Text vor oder nach dem JSON, das JSON ohne Einrückung, Texte so kurz, wie es geht, ohne Inhalt wegzulassen. Passt es dann immer noch nicht in eine Nachricht, sag es mir in einem Satz, statt abzubrechen.',
    ].join('\n\n');
  return [
    `Der Arbeitsblatt-Baukasten konnte deine letzte Antwort nicht lesen: ${b.error}`,
    'Schick bitte dieselbe Antwort noch einmal als genau einen vollständigen JSON-Block (```json … ```), ohne Text davor oder danach, und ändere nichts am Inhalt.',
    'Achte auf: gerade Anführungszeichen ("), Anführungszeichen und Zeilenumbrüche in Texten maskiert (\\" und \\n), kein Komma vor } oder ], keine Kommentare.',
  ].join('\n\n');
}

export const REPAIR_SYSTEM = [
  'Du reparierst eine Antwort, die ein JSON-Objekt enthalten soll, sich aber nicht als JSON lesen ließ.',
  'Gib genau dieses JSON-Objekt als gültiges JSON zurück: dieselben Schlüssel, dieselben Werte, dieselbe Reihenfolge. Füge nichts hinzu, lass nichts weg, formuliere nichts um. Repariere nur die Schreibweise: Anführungszeichen, maskierte Zeichen in Texten, Kommas, Klammern.',
  'Steht mehr als ein JSON-Objekt in der Antwort, nimm das große, das die eigentliche Antwort ist. Antworte nur mit dem JSON, ohne Codeblock und ohne Text davor oder danach.',
].join('\n\n');

export interface Busy {
  /** Characters of the answer, characters of Claude's thinking summary. */
  chars: number;
  thought: number;
  /** Seconds since the start, and since the last sign of life. */
  seconds: number;
  quiet: number;
}

export interface AiJob {
  /** Claude is at work. */
  busy: Busy | null;
  error: string;
  setError(e: string): void;
  /** The last answer from the API (for its cost); null after a pasted answer. */
  answer: AiAnswer | null;
  /** Asks Claude and hands the JSON of the answer to `use` (which may throw a German error). */
  run(r: Omit<AiRequest, 'signal' | 'onProgress'>, use: (json: unknown) => void): Promise<void>;
  /** The same for an answer pasted from the chat. */
  paste(text: string, use: (json: unknown) => void): void;
  /** The answer that did not read as JSON (null when the last error was something else). */
  broken: Broken | null;
  /** True while Claude repairs that answer. */
  repairing: boolean;
  /** A small request (Sonnet, low effort) that gives the broken answer back as valid JSON, then reads it as before. */
  repair(): Promise<void>;
  stop(): void;
}

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function useAiJob(): AiJob {
  const [busy, setBusy] = useState<{ chars: number; thought: number; since: number; last: number } | null>(null);
  const [now, setNow] = useState(Date.now());
  const [error, setError] = useState('');
  const [answer, setAnswer] = useState<AiAnswer | null>(null);
  const [broken, setBroken] = useState<Broken | null>(null);
  const [repairing, setRepairing] = useState(false);
  const brokenUse = useRef<((json: unknown) => void) | null>(null);
  const abort = useRef<AbortController | null>(null);

  /** Reads the JSON and hands it on; an answer that does not read is kept for a repair. */
  const read = (text: string, use: (json: unknown) => void, pasted: boolean) => {
    const r = extractJson(text);
    if (!r.ok) {
      brokenUse.current = use;
      setBroken({ text, error: r.error, truncated: !!r.truncated, pasted });
      setError(r.error);
      return;
    }
    use(r.value);
  };

  const run: AiJob['run'] = async (r, use) => {
    setError('');
    setAnswer(null);
    setBroken(null);
    const ctrl = new AbortController();
    abort.current = ctrl;
    const start = Date.now();
    setBusy({ chars: 0, thought: 0, since: start, last: start });
    setNow(start);
    try {
      const a = await runAi({ ...r, signal: ctrl.signal, onProgress: ({ chars, thought }) => setBusy((b) => b && { ...b, chars, thought, last: Date.now() }) });
      if (!a) return;
      setAnswer(a);
      read(a.text, use, false);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(null);
      abort.current = null;
    }
  };

  useEffect(() => {
    if (!busy) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [busy]);
  useEffect(() => () => abort.current?.abort(), []);

  const secs = (ms: number) => Math.max(0, Math.round(ms / 1000));
  return {
    busy: busy && { chars: busy.chars, thought: busy.thought, seconds: secs(now - busy.since), quiet: secs(now - busy.last) },
    error,
    setError,
    answer,
    run,
    paste(text, use) {
      setError('');
      setAnswer(null);
      setBroken(null);
      try {
        read(text, use, true);
      } catch (e) {
        setError(message(e));
      }
    },
    broken,
    repairing,
    async repair() {
      const b = broken;
      const use = brokenUse.current;
      if (!b || !use || b.truncated) return;
      setRepairing(true);
      try {
        // About as long as the broken answer (JSON in German runs near 3 characters a token), with room to spare.
        const maxTokens = Math.min(64000, Math.ceil(b.text.length / 2.5) + 2000);
        await run({ job: 'small', what: 'Antwort reparieren', system: REPAIR_SYSTEM, user: `Fehler beim Lesen: ${b.error}\n\nDie Antwort:\n\n${b.text}`, maxTokens, effort: 'low' }, use);
      } finally {
        setRepairing(false);
      }
    },
    stop: () => abort.current?.abort(),
  };
}

/**
 * The error of a request or a pasted answer. When the answer did not read as JSON: a repair request to copy for the
 * chat, or (with a key on this device) a repair by Claude here. `showBusy`: show the progress of the repair (off where
 * the dialog shows its own).
 */
export function AiErrorNote({ job, showBusy = true }: { job: AiJob; showBusy?: boolean }) {
  const settings = useAiSettings();
  const [copied, setCopied] = useState(false);
  if (job.repairing && job.busy) return showBusy ? <AiBusy busy={job.busy} hint="Claude bringt das JSON in Ordnung, der Inhalt bleibt, wie er war." onStop={job.stop} /> : null;
  if (!job.error) return null;
  const b = job.broken;
  const copy = async () => {
    if (!b) return;
    try {
      await navigator.clipboard.writeText(repairRequest(b));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      job.setError('Kopieren ging nicht. Erlaube dem Baukasten den Zugriff auf die Zwischenablage.');
    }
  };
  const canRepair = !!b && !b.truncated && !!settings;
  return (
    <div className="json-err-box">
      <p className="json-err">{job.error}</p>
      {b && (b.pasted || canRepair) && (
        <div className="json-err-actions">
          {b.pasted && (
            <button type="button" className="btn btn-secondary ui-btn" onClick={copy}>
              <Icon icon={copied ? Check : ClipboardCopy} />
              {copied ? 'Kopiert' : 'Reparatur-Auftrag kopieren'}
            </button>
          )}
          {canRepair && (
            <button type="button" className="btn btn-secondary ui-btn" onClick={() => void job.repair()} disabled={!!job.busy}>
              <Icon icon={Wrench} />
              Mit KI reparieren
            </button>
          )}
          <small>
            {b.pasted ? 'Den Auftrag im selben Chat senden und die neue Antwort oben einfügen.' : ''}
            {canRepair ? `${b.pasted ? ' ' : ''}„Mit KI reparieren“ schickt die Antwort mit deinem Schlüssel an Claude Sonnet, der nur die Schreibweise richtet.` : ''}
          </small>
        </div>
      )}
    </div>
  );
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** Claude at work: spinner, characters, minutes, Abbrechen; a note when nothing has come for a while. */
export function AiBusy({ busy, hint, onStop }: { busy: Busy; hint: string; onStop(): void }) {
  const doing = busy.chars
    ? `schreibt … ${busy.chars.toLocaleString('de-DE')} Zeichen`
    : busy.thought
      ? `denkt nach … ${busy.thought.toLocaleString('de-DE')} Zeichen Überlegungen`
      : 'liest den Auftrag …';
  return (
    <div className="ai-busy" role="status">
      <span className="ai-spinner" />
      <span>
        Claude {doing}, {clock(busy.seconds)} Min.
        <br />
        <small>{busy.quiet >= 60 ? `Seit ${clock(busy.quiet)} Min. kommt nichts Neues. Nach 3 Minuten ohne Lebenszeichen bricht der Baukasten ab.` : hint}</small>
      </span>
      <button type="button" className="btn btn-secondary ui-btn" onClick={onStop}>
        Abbrechen
      </button>
    </div>
  );
}

/** The way without a key: copy the request for a chat project (Claude, ChatGPT), paste the answer here. */
export function ChatPath({ request, what, pasted, onPaste, onError }: { request(): string; what: string; pasted: string; onPaste(t: string): void; onError(e: string): void }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(request());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      onError('Kopieren ging nicht. Erlaube dem Baukasten den Zugriff auf die Zwischenablage.');
    }
  };
  return (
    <div className="ai-chat">
      <ol className="share-steps">
        <li>
          <button type="button" className="btn btn-secondary ui-btn" onClick={copy}>
            <Icon icon={copied ? Check : ClipboardCopy} />
            {copied ? 'Kopiert' : 'Auftrag kopieren'}
          </button>{' '}
          {what}
        </li>
        <li>In deinem Projekt „Arbeitsblätter“ bei Claude oder ChatGPT (mit der Anleitung als Projektwissen) einfügen und senden.</li>
        <li>Die Antwort (den JSON-Block) kopieren und hier einfügen:</li>
      </ol>
      <textarea className="input" rows={4} value={pasted} placeholder='{ "format": "arbeitsblatt-baukasten-paket", … }' onChange={(e) => onPaste(e.target.value)} aria-label="Antwort aus dem Chat" />
    </div>
  );
}
