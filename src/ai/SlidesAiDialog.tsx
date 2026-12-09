// „Mit KI bauen: Folien“ (Folien-Agent, Schritt 1): new slides from the whole lesson, or the slides there are reworked,
// through the chat like the rest of „Mit KI bauen“. The answer shows as small slides before it replaces the old ones
// (Rückgängig in the slides brings those back while they are open).
import { useMemo, useState } from 'react';
import { Check, ClipboardPaste, Sparkles } from 'lucide-react';
import { SegField } from '../editor/fields';
import { Icon } from '../icons';
import { SLIDE_LAYOUTS, type Slide, type SlideDesign } from '../model/slides';
import type { Doc } from '../model/types';
import { SlideBox, type SlideContext } from '../slides/SlideView';
import { useDialog } from '../ui/useDialog';
import { ClassNotesLine } from './ClassNotesDialog';
import { AiErrorNote, ChatPath, useAiJob } from './parts';
import { buildSlidesPrompt, slidesFromAnswer, slidesPrompt, type SlidesAiContext, type SlidesAiMode } from './slides';

interface SlidesAiDialogProps {
  slides: Slide[];
  doc: Doc;
  context: SlidesAiContext;
  /** How the slides look (for the preview). */
  ctx: SlideContext;
  onApply(slides: Slide[], design?: SlideDesign): void;
  onClose(): void;
}

const IDEAS = ['Einstieg mit einem starken Bild', 'Mehr Bilder, weniger Text', 'Mit einer Schätzfrage am Anfang', 'Für eine unruhige Klasse: kurz und klar'];

const MODES: { v: SlidesAiMode; l: string }[] = [
  { v: 'build', l: 'Neu aus der Stunde' },
  { v: 'rework', l: 'Überarbeiten' },
];

export function SlidesAiDialog({ slides, doc, context, ctx, onApply, onClose }: SlidesAiDialogProps) {
  const job = useAiJob();
  const [mode, setMode] = useState<SlidesAiMode>('build');
  const [wish, setWish] = useState('');
  const [made, setMade] = useState<{ slides: Slide[]; notes: string[]; design?: SlideDesign } | null>(null);
  const [pasted, setPasted] = useState('');
  const pool = useMemo(() => (context.pool ?? []).map((x) => x.id), [context.pool]);
  const prompt = () => (mode === 'build' ? buildSlidesPrompt(doc, context, wish) : slidesPrompt(slides, doc, context, wish));
  const read = (raw: unknown) => setMade(slidesFromAnswer(raw, slides, doc, pool));
  useDialog(onClose);
  const look = made?.design ? { ...ctx, design: made.design } : ctx;
  const searchOnly = made?.slides.filter((s) => !s.image && (s.search || s.describe)).length ?? 0;

  return (
    <div className="dialog-backdrop" onClick={() => !made && onClose()}>
      <div className="dialog ai-dialog sl-ai-dialog" role="dialog" aria-modal="true" aria-label="Mit KI bauen: Folien" onClick={(e) => e.stopPropagation()}>
        <div className="dialog-title">
          <Icon icon={Sparkles} /> Mit KI bauen: Folien
        </div>
        <p className="dialog-body ai-where">
          {context.lessonTitle} · {context.subject} · Klasse {context.grade}
        </p>
        {!made && (
          <>
            {slides.length > 0 && <SegField<SlidesAiMode> label="Was soll die KI tun?" value={mode} options={MODES} onPick={(v) => (setMode(v), job.setError(''))} />}
            <p className="ai-hint">
              {mode === 'build'
                ? 'Die KI baut die Präsentation aus der ganzen Stunde: Sie folgt dem Stundenverlauf und dem Lernweg der Seite „Für die Lehrkraft“, zeigt das Material (M1, M2 …) groß, mit Aufträgen, Besprechung mit den Lösungen auf Klick und Merksatz. Im Chat fragt sie dich vorher kurz (höchstens drei Fragen); mit „bau einfach“ baut sie gleich.'
                : `Die KI überarbeitet die ${slides.length === 1 ? 'Folie' : `${slides.length} Folien`} nach deinem Wunsch: passende Folienarten, starke Bilder, Wortlaut für die Klasse. Ablauf, Aufgaben und Lösungen bleiben.`}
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
          </>
        )}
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
            {searchOnly > 0 && (
              <p className="ai-hint">
                {searchOnly === 1 ? 'Ein Bild setzt' : `${searchOnly} Bilder setzt`} du danach in der Folie ein: „Im Internet suchen“ oder „Mit KI erzeugen“ (Suchwörter und Beschreibung sind schon eingetragen).
              </p>
            )}
            {made.notes.length > 0 && (
              <details className="ai-context">
                <summary>{made.notes.length === 1 ? 'Ein Hinweis' : `${made.notes.length} Hinweise`} beim Einlesen</summary>
                <ul>
                  {made.notes.map((n, k) => (
                    <li key={k}>{n}</li>
                  ))}
                </ul>
              </details>
            )}
          </>
        )}
        {!made && (
          <ChatPath
            request={prompt}
            what={mode === 'build' ? 'Er enthält die ganze Stunde mit Stundenverlauf, Lernweg, Blättern und Material und ihren Platz im Jahresplan.' : 'Er enthält die Folien und das Arbeitsblatt.'}
            pasted={pasted}
            onPaste={setPasted}
            onError={job.setError}
          />
        )}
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
          ) : (
            <>
              <button type="button" className="btn btn-secondary ui-btn" onClick={onClose}>
                Abbrechen
              </button>
              <button type="button" className="btn btn-primary ui-btn" onClick={() => job.paste(pasted, read)} disabled={!pasted.trim()}>
                <Icon icon={ClipboardPaste} />
                Antwort einlesen
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
