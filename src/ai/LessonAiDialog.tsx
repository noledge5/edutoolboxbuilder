// "Mit KI bauen" in the worksheet: the whole lesson, one more sheet or a revision, with the lesson's place in the
// year plan; from here also the slides („Folien“ opens „Mit KI bauen: Folien“), "PDF einpflegen" and the vocabulary list. Building runs through the chat (since
// b6c8198): the request is copied for the Claude project and the answer pasted back; a key on this device serves only
// "Stunde prüfen" and pictures. The result is shown before it is applied, and too-full pages split after applying.
import { useMemo, useState } from 'react';
import { Check, ClipboardPaste, Sparkles, X } from 'lucide-react';
import { SegField } from '../editor/fields';
import { Icon } from '../icons';
import type { Competence, Lesson, Module, WordField } from '../library/types';
import { sheetNumbers } from '../model/ops';
import type { Doc } from '../model/types';
import { BlockContent } from '../sheet/BlockContent';
import { CompetenceNamesContext } from '../sheet/competences';
import { PAGE_H, PAGE_W, SheetPage, taskNumbers, taskStart } from '../sheet/SheetPage';
import { SheetModeContext, type SheetMode } from '../sheet/sheetMode';
import { ClassNotesLine } from './ClassNotesDialog';
import { examDefaults, isExam, isTeacherPage, lessonFromAnswer, lessonPrompt, type ExamOptions, type LessonDraft, type LessonMode, hasBlocks } from './lesson';
import { AiErrorNote, ChatPath, useAiJob } from './parts';
import { useDialog } from '../ui/useDialog';

/** What the editor knows about the lesson's place in the library. */
export interface LessonAi {
  module: Module;
  lesson: Lesson;
  /** The lesson in its year plan, for Claude (`lessonContext`). */
  context(wishes: string): string;
  /** Before Claude's lesson is applied: keep the lesson as it was, add new competences to the module. */
  onApplied(added: Competence[]): void;
  /** English words in the vocabulary lists of this subject and grade (for "Vokabelliste mit Claude"). */
  known(): string[];
  /** The class profile and the teacher's principles as Markdown for Claude ('' without). */
  notes(): string;
  /** Gives a lesson that has no name yet ("Neue Stunde") the title of what was brought in. */
  rename?(title: string): void;
  /** Words of "Vokabelliste mit Claude" into the module's word fields (by field name). */
  addWordFields?(fields: WordField[]): void;
}

interface LessonAiDialogProps {
  doc: Doc;
  ai: LessonAi;
  /** Opened from "Stunde prüfen" → "Beheben": the revision with the findings as wishes. */
  initial?: { mode: LessonMode; wishes: string };
  /** "PDF einpflegen": pick a PDF (the editor opens its dialog). */
  onPdf?(): void;
  /** "Vokabelliste" (English modules). */
  onVocab?(): void;
  /** „Folien“: opens the slides with „Mit KI bauen: Folien“ (the sheets must be there first). */
  onSlides?(): void;
  onApply(draft: LessonDraft): void;
  onClose(): void;
}

type What = LessonMode | 'slides' | 'pdf' | 'vocab';

const MODES: { v: What; l: string }[] = [
  { v: 'full', l: 'Ganze Stunde' },
  { v: 'sheet', l: 'Ein Arbeitsblatt dazu' },
  { v: 'revise', l: 'Überarbeiten' },
  { v: 'slides', l: 'Folien' },
  { v: 'pdf', l: 'PDF einpflegen' },
  { v: 'vocab', l: 'Vokabelliste' },
];

const MODE_TEXT: Record<LessonMode, string> = {
  full: 'Die KI plant zuerst den Lernweg und schreibt dann die Seite „Für die Lehrkraft“ (Ziel, Einstieg, Lernweg, Verlauf, Erwartungshorizont, Abruffragen) und ein bis drei Schülerseiten mit Material (M1, M2 …) vor den Aufgaben.',
  sheet: 'Die KI baut ein weiteres Arbeitsblatt zu dieser Stunde nach deinem Wunsch, passend zu Lernweg und Material. Die vorhandenen Seiten bleiben.',
  revise: 'Die KI bekommt die Stunde, wie sie jetzt ist, und ändert sie nach deinen Wünschen.',
};

const EXAM_TEXT =
  'Die KI stellt die Klassenarbeit aus dem Kompetenzraster zusammen: Schülerseiten als Test mit Punkten (vom Einfachen zum Schweren, AFB I bis III) und die Seite „Für die Lehrkraft“ mit Erwartungshorizont und Punkten je Aufgabe. Geprüft wird nur, was die Stunden davor erarbeitet haben.';

/** Settings of a Klassenarbeit: working time, what it covers, levels, grade scale. */
function ExamFields({ module: m, value: o, onChange }: { module: Module; value: ExamOptions; onChange(o: ExamOptions): void }) {
  const toggle = (id: string) =>
    onChange({ ...o, competences: m.competences.filter((c) => (c.id === id ? !o.competences.includes(id) : o.competences.includes(c.id))).map((c) => c.id) });
  return (
    <div className="ai-exam">
      <SegField<45 | 90> label="Bearbeitungszeit" value={o.minutes} options={[{ v: 45, l: '45 Minuten' }, { v: 90, l: '90 Minuten' }]} onPick={(minutes) => onChange({ ...o, minutes })} />
      <SegField<boolean> label="Niveaus" value={o.levels} options={[{ v: false, l: 'Eine Fassung' }, { v: true, l: 'G, M und E' }]} onPick={(levels) => onChange({ ...o, levels })} />
      <SegField<boolean> label="Notenschlüssel" value={o.gradeScale} options={[{ v: true, l: 'Am Ende' }, { v: false, l: 'Ohne' }]} onPick={(gradeScale) => onChange({ ...o, gradeScale })} />
      {m.competences.length > 0 && (
        <fieldset className="ai-exam-comps">
          <legend>Was geprüft wird</legend>
          {m.competences.map((c) => (
            <label key={c.id} className="check-row">
              <input type="checkbox" checked={o.competences.includes(c.id)} onChange={() => toggle(c.id)} />
              {c.area}
            </label>
          ))}
          {!o.competences.length && <p className="ai-hint is-warn">Nichts gewählt: Dann prüft die Arbeit das ganze Kompetenzraster.</p>}
        </fieldset>
      )}
    </div>
  );
}

const SHOWN: SheetMode = { solutions: 'shown', bw: false };
const THUMB = 0.3;


/** A page as on the sheet, scaled down (read-only). */
export function PagePreview({ doc, p, scale }: { doc: Doc; p: number; scale: number }) {
  const page = doc.pages[p];
  const nums = taskNumbers(page, taskStart(doc.pages, p));
  return (
    <div className="ai-page" style={{ width: PAGE_W * scale, height: PAGE_H * scale }}>
      <SheetPage doc={doc} page={page} index={p} number={sheetNumbers(doc)[p]} editing={false} style={{ transform: `scale(${scale})`, transformOrigin: '0 0' }}>
        {page.blocks.map((b, i) => (
          <div key={b.id} className="ed-block" style={{ gridColumn: `span ${b.span}` }}>
            <BlockContent block={b} taskNum={nums[i]} editing={false} />
          </div>
        ))}
      </SheetPage>
    </div>
  );
}

export function LessonAiDialog({ doc, ai, initial, onPdf, onVocab, onSlides, onApply, onClose }: LessonAiDialogProps) {
  const filled = doc.pages.filter(hasBlocks);
  const [mode, setMode] = useState<LessonMode>(initial?.mode ?? 'full');
  const [wishes, setWishes] = useState(initial?.wishes ?? '');
  const job = useAiJob();
  const [draft, setDraft] = useState<LessonDraft | null>(null);
  const [pasted, setPasted] = useState('');
  const [big, setBig] = useState<number | null>(null);
  // A Klassenarbeit (role „Leistungsnachweis“): „Ganze Stunde“ becomes „Klassenarbeit“ with its own settings.
  const exam = isExam(ai.lesson);
  const [examOpts, setExamOpts] = useState<ExamOptions>(() => examDefaults(ai.module, ai.lesson));
  const asExam = exam && mode === 'full';

  const modes = MODES.map((x) => (x.v === 'full' && exam ? { ...x, l: 'Klassenarbeit' } : x)).filter((x) => (x.v === 'sheet' || x.v === 'revise' ? filled.length > 0 : x.v === 'slides' ? !!onSlides && filled.length > 0 : x.v === 'pdf' ? !!onPdf : x.v === 'vocab' ? !!onVocab : true));
  const pick = (v: What) => {
    job.setError('');
    if (v === 'slides') onSlides?.();
    else if (v === 'pdf') onPdf?.();
    else if (v === 'vocab') onVocab?.();
    else setMode(v);
  };
  const context = useMemo(() => ai.context(wishes), [ai, wishes]);
  const lessonNow = useMemo(() => ({ ...ai.lesson, doc }), [ai.lesson, doc]);
  const prompt = (chat: boolean) => lessonPrompt(ai.module, lessonNow, context, mode, chat, asExam ? examOpts : undefined);

  const close = () => {
    onClose();
  };
  useDialog(() => (big !== null ? setBig(null) : close()));

  const read = (raw: unknown) => {
    setDraft(lessonFromAnswer(raw, ai.module, lessonNow, doc, mode));
    setBig(null);
  };

  const names = useMemo(() => new Map([...ai.module.competences, ...(draft?.added ?? [])].map((c) => [c.id, c.area])), [ai.module.competences, draft]);
  const madeAt = draft ? draft.doc.pages.map((p, i) => (draft.made.includes(p) ? i : -1)).filter((i) => i >= 0) : [];

  return (
    <>
    <div className="dialog-backdrop" onClick={() => !draft && close()}>
      <div className="dialog ai-dialog" role="dialog" aria-modal="true" aria-label="Mit KI bauen" onClick={(e) => e.stopPropagation()}>
        <div className="dialog-title">
          <Icon icon={Sparkles} /> Mit KI bauen
        </div>
        <p className="dialog-body ai-where">
          Stunde {ai.lesson.number}: <b>{ai.lesson.title}</b> · Modul {ai.module.number}: {ai.module.title}
        </p>

        {!draft && (
          <>
            <SegField<What> label="Was soll die KI bauen?" value={mode} options={modes} onPick={pick} />
            <p className="ai-hint">{asExam ? EXAM_TEXT : MODE_TEXT[mode]}</p>
            <ClassNotesLine subject={ai.module.subject} grade={ai.module.grade} />
            {(mode === 'full' || mode === 'revise') && filled.length > 0 && (
              <p className="ai-hint is-warn">Die jetzige Fassung wird ersetzt. Sie bleibt unter „Datei“ → „Frühere Fassungen“, und Rückgängig geht auch.</p>
            )}
            {asExam && <ExamFields module={ai.module} value={examOpts} onChange={setExamOpts} />}
            <div className="field">
              <label htmlFor="ai-wishes">{mode === 'revise' ? 'Was soll anders werden?' : mode === 'sheet' ? 'Was für ein Blatt?' : 'Wünsche (freiwillig)'}</label>
              <textarea
                id="ai-wishes"
                className="input"
                rows={3}
                value={wishes}
                placeholder={asExam ? 'z. B. Hilfsmittel Atlas, eine Aufgabe zum Klimadiagramm, eine Schreibaufgabe am Schluss' : mode === 'revise' ? 'z. B. Aufgabe 2 leichter, mehr Bilder, eine Partnerarbeit statt Einzelarbeit' : mode === 'sheet' ? 'z. B. Übungsblatt für Schnelle, Lesetext mit Fragen, Wiederholung für die Klassenarbeit' : 'z. B. Einstieg mit einem Bild, eine Partnerarbeit, Lehrbuch S. 34–35, viel Differenzierung'}
                onChange={(e) => setWishes(e.target.value)}
              />
            </div>
            <details className="ai-context">
              <summary>Was die KI über die Stunde erfährt</summary>
              <pre>{context}</pre>
            </details>
          </>
        )}

        <AiErrorNote job={job} />

        {draft && (
          <div className="ai-result">
            {big === null ? (
              <div className="ai-pages">
                {draft.doc.pages.map((p, i) => (
                  <button key={i} type="button" className={'ai-thumb' + (madeAt.includes(i) ? ' is-new' : '')} onClick={() => setBig(i)} title="Größer zeigen">
                    <CompetenceNamesContext.Provider value={names}>
                      <SheetModeContext.Provider value={SHOWN}>
                        <PagePreview doc={draft.doc} p={i} scale={THUMB} />
                      </SheetModeContext.Provider>
                    </CompetenceNamesContext.Provider>
                    <span>{madeAt.includes(i) ? 'Neu' : 'Bleibt'} · {isTeacherPage(p) ? 'Lehrkraft' : p.title}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="ai-big">
                <button type="button" className="btn btn-secondary ui-btn" onClick={() => setBig(null)}>
                  <Icon icon={X} /> Alle Seiten
                </button>
                <CompetenceNamesContext.Provider value={names}>
                  <SheetModeContext.Provider value={SHOWN}>
                    <PagePreview doc={draft.doc} p={big} scale={0.72} />
                  </SheetModeContext.Provider>
                </CompetenceNamesContext.Provider>
              </div>
            )}
            {draft.added.length > 0 && (
              <p className="ai-hint">
                <b>Neu im Kompetenzraster:</b> {draft.added.map((c) => c.area).join(' · ')}
              </p>
            )}
            {draft.notes.length > 0 && (
              <details className="ai-context">
                <summary>{draft.notes.length === 1 ? 'Ein Hinweis' : `${draft.notes.length} Hinweise`} beim Einlesen</summary>
                <ul>
                  {draft.notes.map((n, k) => (
                    <li key={k}>{n}</li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        )}

        {!draft && (
          <ChatPath request={() => prompt(true)} what={asExam ? 'Er enthält deine Vorgaben, das Kompetenzraster und was die Stunden davor erarbeitet haben.' : 'Er enthält die Stunde im Jahresplan und die Stunden davor und danach.'} pasted={pasted} onPaste={setPasted} onError={job.setError} />
        )}

        <div className="dialog-actions">
          {draft ? (
            <>
              <button type="button" className="btn btn-secondary ui-btn" onClick={() => setDraft(null)} style={{ marginRight: 'auto' }}>
                Zurück
              </button>
              <button type="button" className="btn btn-secondary ui-btn" onClick={close}>
                Verwerfen
              </button>
              <button type="button" className="btn btn-primary ui-btn" onClick={() => onApply(draft)}>
                <Icon icon={Check} />
                Übernehmen
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn-secondary ui-btn" onClick={close}>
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
    </>
  );
}
