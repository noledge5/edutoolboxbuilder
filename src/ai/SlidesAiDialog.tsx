// „Mit KI bauen: Folien“: new slides from the whole lesson, or the slides there are reworked. With the key on this
// device the Folien-Agent does it right here (slidesAgent.ts: asks first, builds, sets in pictures, looks at its slides
// and improves them); without a key, or by choice, through the chat like the rest of „Mit KI bauen“. The result shows
// as small slides before it replaces the old ones (Rückgängig in the slides brings those back while they are open).
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ClipboardCopy, ClipboardPaste, KeyRound, Sparkles } from 'lucide-react';
import { SegField } from '../editor/fields';
import { Icon } from '../icons';
import { DocFormatError } from '../model/normalize';
import { SLIDE_LAYOUTS, type Slide, type SlideDesign } from '../model/slides';
import type { Doc } from '../model/types';
import { SlideShooter } from '../slides/SlideShooter';
import { SlideBox, type SlideContext } from '../slides/SlideView';
import { useDialog } from '../ui/useDialog';
import { AiSettingsDialog } from './AiSettingsDialog';
import { ClassNotesLine } from './ClassNotesDialog';
import { AiError } from './client';
import { extractJson } from './json';
import { AiBusy, AiErrorNote, ChatPath, REPAIR_SYSTEM, useAiJob } from './parts';
import { dollars } from './prices';
import { imageKeyOf } from './settings';
import { fillSlidePictures, type PictureWay } from './slidePictures';
import { buildSlidesPrompt, questionsPrompt, slidesFromAnswer, slidesPrompt, type PlanAnswer, type SlidesAiContext, type SlidesAiMode } from './slides';
import { questionsFromAnswer, runSlidesAgent, slidesSystem, type AgentDeps, type AgentStage, type Looked, type PlanQuestion } from './slidesAgent';
import { runAi, useAiSettings } from './useAi';

interface SlidesAiDialogProps {
  slides: Slide[];
  doc: Doc;
  context: SlidesAiContext;
  /** How the slides look (for the preview and the agent's look). */
  ctx: SlideContext;
  onApply(slides: Slide[], design?: SlideDesign): void;
  onClose(): void;
}

const IDEAS = ['Einstieg mit einem starken Bild', 'Mehr Bilder, weniger Text', 'Mit einer Schätzfrage am Anfang', 'Für eine unruhige Klasse: kurz und klar'];

const MODES: { v: SlidesAiMode; l: string }[] = [
  { v: 'build', l: 'Neu aus der Stunde' },
  { v: 'rework', l: 'Überarbeiten' },
];

const WAYS: { v: PictureWay; l: string }[] = [
  { v: 'search', l: 'Frei im Internet suchen' },
  { v: 'make', l: 'Suchen, sonst mit KI erzeugen' },
  { v: 'teacher', l: 'Setze ich selbst ein' },
];

const STEPS: { label: string; stages: AgentStage[] }[] = [
  { label: 'Folien bauen', stages: ['build'] },
  { label: 'Bilder einsetzen', stages: ['images'] },
  { label: 'Folien ansehen', stages: ['look'] },
  { label: 'Prüfen und nachbessern', stages: ['check', 'fix'] },
];

interface Made {
  slides: Slide[];
  notes: string[];
  design?: SlideDesign;
  /** From the agent: what Claude changed after looking, what is still cut off, what it cost, whether it looked. */
  findings?: string[];
  problems?: string[];
  usd?: number;
  checked?: boolean;
  unchecked?: string;
}

type Phase = 'form' | 'asking' | 'questions' | 'working';

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));
const clockOf = (ms: number) => Math.max(0, Math.round(ms / 1000));

export function SlidesAiDialog({ slides, doc, context, ctx, onApply, onClose }: SlidesAiDialogProps) {
  const settings = useAiSettings();
  const job = useAiJob();
  const [mode, setMode] = useState<SlidesAiMode>('build');
  const [wish, setWish] = useState('');
  const [askFirst, setAskFirst] = useState(true);
  const [way, setWay] = useState<PictureWay>('search');
  const [chatOpen, setChatOpen] = useState(false);
  const [keyOpen, setKeyOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>('form');
  const [questions, setQuestions] = useState<PlanQuestion[]>([]);
  const [answers, setAnswers] = useState<string[]>([]);
  const [stage, setStage] = useState<AgentStage | null>(null);
  const [pics, setPics] = useState<{ done: number; total: number } | null>(null);
  const [live, setLive] = useState<{ chars: number; thought: number; since: number; last: number } | null>(null);
  const [now, setNow] = useState(Date.now());
  const [shoot, setShoot] = useState<{ n: number; slides: Slide[]; pictures: boolean; design?: SlideDesign; done(l: Looked): void } | null>(null);
  const [made, setMade] = useState<Made | null>(null);
  const [pasted, setPasted] = useState('');
  const abort = useRef<AbortController | null>(null);
  const spent = useRef(0);
  const pool = useMemo(() => (context.pool ?? []).map((x) => x.id), [context.pool]);
  const chat = !settings || chatOpen;
  const working = phase === 'asking' || phase === 'working';
  const prompt = () => (mode === 'build' ? buildSlidesPrompt(doc, context, wish) : slidesPrompt(slides, doc, context, wish));
  const read = (raw: unknown) => setMade(slidesFromAnswer(raw, slides, doc, pool));
  const look = made?.design ? { ...ctx, design: made.design } : ctx;
  const searchOnly = made?.slides.filter((s) => !s.image && (s.search || s.describe)).length ?? 0;
  const ways = WAYS.filter((w) => w.v !== 'make' || imageKeyOf(settings));

  useEffect(() => {
    if (!working) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [working]);
  useEffect(() => () => abort.current?.abort(), []);

  const signal = () => abort.current?.signal;

  /** A paid request: counted for „Kosten etwa“ also when it ends without a usable answer. */
  const paid = async (r: Parameters<typeof runAi>[0]) => {
    try {
      const a = await runAi(r);
      if (!a) throw new AiError('abort', 'Abgebrochen.');
      spent.current += a.usd;
      return a;
    } catch (e) {
      if (e instanceof AiError && e.spent) spent.current += e.spent.usd;
      throw e;
    }
  };

  /** One request with the key; an answer that does not read as JSON is repaired once. */
  const ask: AgentDeps['ask'] = async (r) => {
    const start = Date.now();
    setNow(start);
    setLive({ chars: 0, thought: 0, since: start, last: start });
    try {
      const a = await paid({ job: 'big', system: slidesSystem(), what: r.what, user: r.user, images: r.images, maxTokens: r.maxTokens, effort: r.effort, signal: signal(), onProgress: ({ chars, thought }) => setLive((b) => b && { ...b, chars, thought, last: Date.now() }) });
      let usd = a.usd;
      let found = extractJson(a.text);
      if (!found.ok && !found.truncated) {
        const fix = await paid({ job: 'small', what: 'Antwort reparieren', system: REPAIR_SYSTEM, user: `Fehler beim Lesen: ${found.error}\n\nDie Antwort:\n\n${a.text}`, maxTokens: Math.min(64000, Math.ceil(a.text.length / 2.5) + 2000), effort: 'low', signal: signal() });
        usd += fix.usd;
        found = extractJson(fix.text);
      }
      if (!found.ok) throw new DocFormatError(found.error);
      return { json: found.value, usd };
    } finally {
      setLive(null);
    }
  };

  const lookAt: AgentDeps['look'] = (list, pictures, design) =>
    new Promise<Looked>((resolve, reject) => {
      const s = signal();
      if (s?.aborted) return reject(new AiError('abort', 'Abgebrochen.'));
      const stop = () => {
        setShoot(null);
        reject(new AiError('abort', 'Abgebrochen.'));
      };
      s?.addEventListener('abort', stop, { once: true });
      setShoot((x) => ({
        n: (x?.n ?? 0) + 1,
        slides: list,
        pictures,
        design,
        done: (l) => {
          s?.removeEventListener('abort', stop);
          setShoot(null);
          resolve(l);
        },
      }));
    });

  const build = async (given: PlanAnswer[]) => {
    abort.current = new AbortController();
    setPhase('working');
    setStage('build');
    try {
      const r = await runSlidesAgent(
        { mode, doc, context, wish, answers: given, old: slides, pool, refill: way !== 'teacher' },
        {
          ask,
          fillImages: async (list) => {
            const f = await fillSlidePictures(list, way, context.grade, { signal: signal(), progress: (done, total) => setPics({ done, total }) });
            spent.current += f.usd;
            return f;
          },
          look: lookAt,
          stage: setStage,
        },
      );
      // Everything this dialog paid for, the question round and failed requests included.
      setMade({ ...r, usd: spent.current });
      setPhase('form');
    } catch (e) {
      job.setError(message(e));
      setPhase(given.length ? 'questions' : 'form');
    } finally {
      setStage(null);
      setPics(null);
    }
  };

  const start = async () => {
    job.setError('');
    if (mode !== 'build' || !askFirst) return build([]);
    abort.current = new AbortController();
    setPhase('asking');
    try {
      const r = await ask({ what: 'Folien: Rückfragen', user: questionsPrompt(doc, context, wish), maxTokens: 8000, effort: 'low' });
      const qs = questionsFromAnswer(r.json);
      if (!qs.length) return build([]);
      setQuestions(qs);
      setAnswers(qs.map((q) => q.suggestion));
      setPhase('questions');
    } catch (e) {
      job.setError(message(e));
      setPhase('form');
    }
  };

  const close = () => {
    if (working && !window.confirm('Claude arbeitet noch. Abbrechen und schließen?')) return;
    abort.current?.abort();
    onClose();
  };
  useDialog(() => !keyOpen && close());

  const stepNow = STEPS.findIndex((s) => stage && s.stages.includes(stage));
  const steps = STEPS.filter((s) => way !== 'teacher' || !s.stages.includes('images'));

  return (
    <>
      <div className="dialog-backdrop" onClick={() => !made && !working && phase !== 'questions' && close()}>
        <div className="dialog ai-dialog sl-ai-dialog" role="dialog" aria-modal="true" aria-label="Mit KI bauen: Folien" onClick={(e) => e.stopPropagation()}>
          <div className="dialog-title">
            <Icon icon={Sparkles} /> Mit KI bauen: Folien
          </div>
          <p className="dialog-body ai-where">
            {context.lessonTitle} · {context.subject} · Klasse {context.grade}
          </p>
          {phase === 'form' && !made && (
            <>
              {slides.length > 0 && <SegField<SlidesAiMode> label="Was soll die KI tun?" value={mode} options={MODES} onPick={(v) => (setMode(v), job.setError(''))} />}
              <p className="ai-hint">
                {mode === 'build'
                  ? `Die KI baut die Präsentation aus der ganzen Stunde: Sie folgt dem Stundenverlauf und dem Lernweg der Seite „Für die Lehrkraft“, zeigt das Material (M1, M2 …) groß, mit Aufträgen, Besprechung mit den Lösungen auf Klick und Merksatz. ${chat ? 'Im Chat fragt sie dich vorher kurz (höchstens drei Fragen); mit „bau einfach“ baut sie gleich.' : 'Mit deinem Schlüssel baut sie hier, setzt die Bilder ein, sieht sich die Folien als Bild an und bessert nach (meist zwei bis vier Minuten).'}`
                  : `Die KI überarbeitet die ${slides.length === 1 ? 'Folie' : `${slides.length} Folien`} nach deinem Wunsch: passende Folienarten, starke Bilder, Wortlaut für die Klasse. Ablauf, Aufgaben und Lösungen bleiben.${chat ? '' : ' Danach sieht sie sich die Folien als Bild an und bessert nach.'}`}
              </p>
              {mode === 'build' && slides.length > 0 && (
                <p className="ai-hint is-warn">Die {slides.length === 1 ? 'Folie' : `${slides.length} Folien`} der Stunde werden ersetzt; Rückgängig holt sie zurück, solange die Folien offen sind.</p>
              )}
              {mode === 'build' && !doc.pages.some((pg) => pg.blocks.length) && (
                <p className="ai-hint is-warn">Die Stunde hat noch kein Blatt. Die KI plant die Folien dann aus der Planung im Jahresplan; besser wird es mit dem fertigen Blatt.</p>
              )}
              <div className="field">
                <label htmlFor="ai-slides">Wunsch (freiwillig)</label>
                <textarea id="ai-slides" className="input" rows={2} value={wish} placeholder="z. B. Einstieg mit einem starken Bild" onChange={(e) => setWish(e.target.value)} />
              </div>
              <div className="ai-ideas">
                {IDEAS.map((t) => (
                  <button key={t} type="button" className="seg-pill" onClick={() => setWish(t)}>
                    {t}
                  </button>
                ))}
              </div>
              <ClassNotesLine subject={context.subject} grade={context.grade} />
              {!chat && (
                <div className="sl-ai-options">
                  {mode === 'build' && (
                    <label className="check-row">
                      <input type="checkbox" checked={askFirst} onChange={(e) => setAskFirst(e.target.checked)} />
                      <span>Vorher kurz nachfragen (höchstens drei Fragen, jede mit Vorschlag)</span>
                    </label>
                  )}
                  <SegField<PictureWay> label="Fehlende Bilder" value={ways.some((w) => w.v === way) ? way : 'search'} options={ways} onPick={setWay} />
                </div>
              )}
            </>
          )}
          {phase === 'questions' && (
            <>
              <p className="ai-hint">Claude möchte vorher noch etwas wissen. Der Vorschlag steht schon da: Lass ihn so oder schreib deine Antwort.</p>
              <ol className="sl-ai-questions">
                {questions.map((q, k) => (
                  <li key={k}>
                    <label htmlFor={`sl-q-${k}`}>{q.question}</label>
                    <textarea id={`sl-q-${k}`} className="input" rows={2} value={answers[k] ?? ''} onChange={(e) => setAnswers((a) => a.map((x, j) => (j === k ? e.target.value : x)))} />
                  </li>
                ))}
              </ol>
            </>
          )}
          {phase === 'working' && (
            <ol className="sl-ai-steps">
              {steps.map((s) => {
                const k = STEPS.indexOf(s);
                return (
                  <li key={s.label} className={k < stepNow ? 'is-done' : k === stepNow ? 'is-now' : ''}>
                    {k < stepNow && <Icon icon={Check} />}
                    {s.label}
                    {k === stepNow && s.stages.includes('images') && pics?.total ? ` (${pics.done} von ${pics.total})` : ''}
                  </li>
                );
              })}
            </ol>
          )}
          {working &&
            (live ? (
              <AiBusy
                busy={{ chars: live.chars, thought: live.thought, seconds: clockOf(now - live.since), quiet: clockOf(now - live.last) }}
                hint={phase === 'asking' ? 'Claude liest die Stunde und überlegt, was es noch wissen muss.' : stage === 'check' ? 'Claude sieht sich die Folien als Bild an.' : 'Das dauert meist ein bis zwei Minuten.'}
                onStop={() => abort.current?.abort()}
              />
            ) : (
              <div className="ai-busy" role="status">
                <span className="ai-spinner" />
                <span>{stage === 'images' || stage === 'fix' ? 'Bilder einsetzen …' : 'Folien zeichnen …'}</span>
                <button type="button" className="btn btn-secondary ui-btn" onClick={() => abort.current?.abort()}>
                  Abbrechen
                </button>
              </div>
            ))}
          <AiErrorNote job={job} />
          {made && (
            <>
              <p className="ai-hint">
                {made.slides.length === 1 ? 'Eine Folie' : `${made.slides.length} Folien`}
                {made.design ? ` im Design „${made.design}“` : ''}. Nach dem Übernehmen änderst du sie wie gewohnt.
              </p>
              <ol className="sl-ai-grid">
                {made.slides.map((s, k) => (
                  <li key={s.id}>
                    <SlideBox slide={s} number={k + 1} ctx={look} width={208} />
                    <span>
                      {k + 1}. {SLIDE_LAYOUTS[s.layout].label}
                      {!s.image && (s.search || s.describe) ? ' · Bild fehlt' : ''}
                    </span>
                  </li>
                ))}
              </ol>
              {made.findings?.length ? (
                <details className="ai-context" open>
                  <summary>Claude hat die Folien angesehen und nachgebessert</summary>
                  <ul>
                    {made.findings.map((f, k) => (
                      <li key={k}>{f}</li>
                    ))}
                  </ul>
                </details>
              ) : made.checked ? (
                <p className="ai-hint">Claude hat die Folien angesehen und nichts gefunden, was im Raum nicht funktioniert.</p>
              ) : made.unchecked ? (
                <p className="ai-hint is-warn">Claude hat die Folien noch nicht angesehen ({made.unchecked.replace(/\.$/, '')}). Sieh sie dir vor der Stunde selbst an.</p>
              ) : null}
              {made.problems?.length ? (
                <ul className="ai-hint is-warn sl-ai-problems">
                  {made.problems.map((p, k) => (
                    <li key={k}>{p}</li>
                  ))}
                </ul>
              ) : null}
              {searchOnly > 0 && (
                <p className="ai-hint">
                  {searchOnly === 1 ? 'Ein Bild setzt' : `${searchOnly} Bilder setzt`} du danach in der Folie ein: „Im Internet suchen“ oder „Mit KI erzeugen“ (Suchwörter und Beschreibung sind schon eingetragen).
                </p>
              )}
              {made.notes.length > 0 && (
                <details className="ai-context">
                  <summary>{made.notes.length === 1 ? 'Ein Hinweis' : `${made.notes.length} Hinweise`}</summary>
                  <ul>
                    {made.notes.map((n, k) => (
                      <li key={k}>{n}</li>
                    ))}
                  </ul>
                </details>
              )}
              {made.usd !== undefined && (
                <p className="ai-cost">
                  Kosten etwa {dollars(made.usd)}
                  {settings ? ` · diesen Monat ${dollars(settings.spent)}` : ''}
                </p>
              )}
            </>
          )}
          {phase === 'form' && !made && chat && (
            <ChatPath
              request={prompt}
              what={mode === 'build' ? 'Er enthält die ganze Stunde mit Stundenverlauf, Lernweg, Blättern und Material und ihren Platz im Jahresplan.' : 'Er enthält die Folien und das Arbeitsblatt.'}
              pasted={pasted}
              onPaste={setPasted}
              onError={job.setError}
            />
          )}
          {shoot && <SlideShooter key={shoot.n} slides={shoot.slides} ctx={shoot.design ? { ...ctx, design: shoot.design } : ctx} pictures={shoot.pictures} onDone={shoot.done} />}
          <div className="dialog-actions">
            {made ? (
              <>
                <button type="button" className="btn btn-secondary ui-btn" onClick={() => setMade(null)} style={{ marginRight: 'auto' }}>
                  Zurück
                </button>
                <button type="button" className="btn btn-secondary ui-btn" onClick={onClose}>
                  Verwerfen
                </button>
                <button type="button" className="btn btn-primary ui-btn" onClick={() => onApply(made.slides, made.design)}>
                  <Icon icon={Check} />
                  Übernehmen
                </button>
              </>
            ) : phase === 'questions' ? (
              <>
                <button type="button" className="btn btn-secondary ui-btn" onClick={() => (setPhase('form'), job.setError(''))} style={{ marginRight: 'auto' }}>
                  Zurück
                </button>
                <button type="button" className="btn btn-primary ui-btn" onClick={() => void build(questions.map((q, k) => ({ question: q.question, answer: answers[k] ?? '' })))}>
                  <Icon icon={Sparkles} />
                  Folien bauen
                </button>
              </>
            ) : working ? null : (
              <>
                {settings ? (
                  <button type="button" className="btn btn-secondary ui-btn" onClick={() => (setChatOpen(!chatOpen), job.setError(''))} style={{ marginRight: 'auto' }}>
                    <Icon icon={chatOpen ? Sparkles : ClipboardCopy} />
                    {chatOpen ? 'Hier bauen lassen' : 'Über den Chat'}
                  </button>
                ) : settings === null ? (
                  <button type="button" className="btn btn-secondary ui-btn" onClick={() => setKeyOpen(true)} style={{ marginRight: 'auto' }}>
                    <Icon icon={KeyRound} />
                    Schlüssel einrichten …
                  </button>
                ) : null}
                <button type="button" className="btn btn-secondary ui-btn" onClick={close}>
                  Abbrechen
                </button>
                {chat ? (
                  <button type="button" className="btn btn-primary ui-btn" onClick={() => job.paste(pasted, read)} disabled={!pasted.trim()}>
                    <Icon icon={ClipboardPaste} />
                    Antwort einlesen
                  </button>
                ) : (
                  <button type="button" className="btn btn-primary ui-btn" onClick={() => void start()}>
                    <Icon icon={Sparkles} />
                    Folien bauen
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
      {keyOpen && <AiSettingsDialog onClose={() => setKeyOpen(false)} />}
    </>
  );
}
