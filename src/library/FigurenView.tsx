// The Figurenrunde of a curriculum (CONTEXT.md) and the Figurenbogen of each of its Figuren (Wunsch 11.12.2026): like
// the children of an English textbook, they lead through the year and appear in texts, pictures and listenings. The
// Runde shows them as cards; a Figurenbogen holds who she is, how she looks (a realistic portrait and her views, made
// by the image model with the portrait as reference) and how she sounds (a voice the teacher makes in her speech
// program, with a sample). One view for both, so pictures being made go on while the teacher looks at another Figur.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AudioLines, Check, ChevronLeft, ChevronRight, ClipboardCopy, ImageUp, KeyRound, LoaderCircle, Maximize2, MoreHorizontal, Plus, Sparkles, Trash2, UsersRound, X } from 'lucide-react';
import { Icon } from '../icons';
import { Menu } from '../editor/TopBar';
import { AiSettingsDialog } from '../ai/AiSettingsDialog';
import { AiError } from '../ai/client';
import { makeFigurBild } from '../ai/figurBilder';
import { dollars } from '../ai/prices';
import { imageKeyOf } from '../ai/settings';
import { useAiSettings } from '../ai/useAi';
import { storeMaterialFile } from '../storage/files';
import { storeImageFile, useImageUrl } from '../storage/images';
import { AudioPlayer } from '../ui/AudioPlayer';
import { useDialog } from '../ui/useDialog';
import { FIGUR_ARTEN, FIGUR_MAX, figurenOf, figurName, initials, newFigur, nextOrder, picturesToMake, voiceText, type FigurBild } from './figuren';
import { hasProposal, proposalFor, RUNDE_ENGLISCH_5 } from './figurenrunde';
import type { Figur, Library } from './types';
import './module.css';
import './figuren.css';

interface FigurenViewProps {
  lib: Library;
  subject: string;
  grade: number;
  /** The Figurenbogen to show; none: the Figurenrunde. */
  figurId?: string;
  /** To the class board. */
  onBack(): void;
  /** Opens a Figurenbogen, or the Figurenrunde without an id. */
  onOpen(id?: string): void;
  /** Typing and choices: saved at once. */
  onPut(f: Figur): void;
  /** A picture or sample that arrived: set on the Figur as she is now (the teacher may have typed meanwhile). */
  onPatch(id: string, patch: Partial<Figur>): Figur | null;
  /** The Figur as she is now (after pictures set a moment ago). */
  onGet(id: string): Figur | undefined;
  onAdd(list: Figur[]): void;
  /** Deletes her; the app's notice can take it back. */
  onRemove(f: Figur): void;
  /** A notice with „Rückgängig“. */
  onUndoable(text: string, run: () => void): void;
}

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const count = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
const BILD_NAME: Record<FigurBild, string> = { portrait: 'Porträt', sheet: 'Ansichten' };
/** Pictures made at the same time by „Fehlende Bilder erzeugen“. */
const AT_ONCE = 3;

export function FigurenView(p: FigurenViewProps) {
  const list = figurenOf(p.lib, p.subject, p.grade);
  const settings = useAiSettings();
  const hasKey = !!imageKeyOf(settings);
  const [keyOpen, setKeyOpen] = useState(false);
  // Pictures being made (Figur → which), what went wrong, what this visit cost.
  const [making, setMaking] = useState<Record<string, FigurBild>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [spent, setSpent] = useState(0);
  const [batch, setBatch] = useState<{ done: number; total: number } | null>(null);
  // Views made before the portrait changed in this visit: they show her as she was.
  const [stale, setStale] = useState<ReadonlySet<string>>(() => new Set());
  const aborts = useRef(new Set<AbortController>());
  const batchCtrl = useRef<AbortController | null>(null);
  useEffect(() => {
    const all = aborts.current;
    return () => {
      for (const a of all) a.abort();
    };
  }, []);

  const without = <T,>(r: Record<string, T>, id: string) => {
    const { [id]: _, ...rest } = r;
    return rest;
  };

  /** Makes one picture of a Figur and sets it: the Figur as she is then; 'stop' when the teacher did not want to go over
   *  the month's limit (or there is no key, or it was cancelled), 'failed' when it did not work (the card says why). */
  const make = async (f: Figur, which: FigurBild, ctrl = new AbortController()): Promise<Figur | 'stop' | 'failed'> => {
    aborts.current.add(ctrl);
    setMaking((m) => ({ ...m, [f.id]: which }));
    setErrors((e) => without(e, f.id));
    try {
      const got = await makeFigurBild(f, which, ctrl.signal);
      if (!got || ctrl.signal.aborted) return 'stop';
      setSpent((s) => s + got.usd);
      if (which === 'portrait' && f.sheet) setStale((s) => new Set(s).add(f.id));
      if (which === 'sheet') setStale((s) => (s.has(f.id) ? new Set([...s].filter((x) => x !== f.id)) : s));
      return p.onPatch(f.id, { [which]: got.id }) ?? 'stop';
    } catch (e) {
      if (e instanceof AiError && e.kind === 'abort') return 'stop';
      setErrors((x) => ({ ...x, [f.id]: `${BILD_NAME[which]}: ${errorText(e)}` }));
      return 'failed';
    } finally {
      aborts.current.delete(ctrl);
      setMaking((m) => without(m, f.id));
    }
  };

  /** One picture from the Figurenbogen: a picture it replaces can come back with „Rückgängig“. */
  const makeOne = async (f: Figur, which: FigurBild) => {
    const before = f[which];
    const now = await make(f, which);
    if (typeof now === 'object' && before) p.onUndoable(`Neues ${which === 'portrait' ? 'Porträt' : 'Ansichtsbild'} für ${figurName(f)}.`, () => p.onPatch(f.id, { [which]: before }));
  };

  const todo = picturesToMake(list);
  const missing = todo.reduce((n, x) => n + x.todo.length, 0);
  const runAll = async () => {
    if (!missing || batch) return;
    if (!window.confirm(`${count(missing, 'Bild', 'Bilder')} erzeugen (${count(todo.length, 'Figur', 'Figuren')})? Erst die Porträts, dann mit jedem Porträt als Vorlage die Ansichten. Je Bild ein paar Cent; was es kostet, steht danach hier und unter „KI im Baukasten“.`)) return;
    const ctrl = new AbortController();
    batchCtrl.current = ctrl;
    aborts.current.add(ctrl);
    let done = 0;
    setBatch({ done, total: missing });
    const queue = [...todo];
    const worker = async () => {
      for (let x = queue.shift(); x && !ctrl.signal.aborted; x = queue.shift()) {
        let f = p.onGet(x.id);
        for (const [k, which] of x.todo.entries()) {
          const next = f && !ctrl.signal.aborted ? await make(f, which, ctrl) : 'stop';
          if (typeof next !== 'object') {
            // Not wanted (the month's limit) stops them all; without the portrait no views.
            if (next === 'stop') ctrl.abort();
            done += x.todo.length - k;
            break;
          }
          f = next;
          done++;
          setBatch({ done, total: missing });
        }
        setBatch({ done, total: missing });
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, worker));
    aborts.current.delete(ctrl);
    batchCtrl.current = null;
    setBatch(null);
  };

  const addNew = () => {
    const f = newFigur(p.subject, p.grade, nextOrder(list));
    p.onAdd([f]);
    p.onOpen(f.id);
  };
  const proposal = hasProposal(p.subject, p.grade);
  const known = new Set(list.map((f) => f.name.trim().toLowerCase()));
  const proposalLeft = proposal ? RUNDE_ENGLISCH_5.filter((v) => !known.has(v.name.toLowerCase())).length : 0;
  const takeProposal = () => {
    const fresh = proposalFor(p.subject, p.grade, nextOrder(list)).filter((f) => !known.has(f.name.toLowerCase()));
    if (fresh.length) p.onAdd(fresh);
  };

  const keyHint = settings !== undefined && !hasKey && (
    <div className="ai-hint is-warn fig-key">
      Porträts und Ansichten macht die Bild-KI. Dafür braucht der Baukasten einen OpenRouter-Schlüssel auf diesem Gerät.
      <button type="button" className="btn btn-secondary ui-btn is-small" onClick={() => setKeyOpen(true)}>
        <Icon icon={KeyRound} />
        Einrichten …
      </button>
    </div>
  );
  const shared = { making, errors, hasKey, onMake: makeOne };

  const open = p.figurId ? list.find((f) => f.id === p.figurId) : undefined;
  return (
    <div className="board mod fig">
      <main className="board-main mod-main">
        {open ? (
          <Bogen {...p} f={open} list={list} {...shared} stale={stale.has(open.id)} keyHint={keyHint} />
        ) : (
          <>
            <header className="board-band mod-band">
              <div className="mod-band-head">
                <span className="mod-icon" aria-hidden="true">
                  <Icon icon={UsersRound} size={28} />
                </span>
                <div className="board-band-text">
                  <Crumbs {...p} />
                  <h1 className="board-title mod-title">Figurenrunde</h1>
                  <p className="mod-desc">
                    Die Figuren, die wie im Lehrwerk durch das Jahr führen: in Texten, auf Bildern und in Hörtexten. Jede hat einen Figurenbogen: wer sie ist, wie sie aussieht und wie sie klingt.
                  </p>
                </div>
              </div>
              {list.length > 0 && (
                <div className="mod-band-foot">
                  <p className="board-meta">
                    <span>{count(list.length, 'Figur', 'Figuren')}</span>
                    <span>{list.filter((f) => f.portrait).length} mit Porträt</span>
                    <span>{list.filter((f) => f.sample).length} mit Hörprobe</span>
                    {spent > 0 && <span>KI-Bilder eben: etwa {dollars(spent)}</span>}
                  </p>
                  <div className="board-actions">
                    {missing > 0 && (
                      <button type="button" className="btn btn-secondary ui-btn" disabled={!hasKey || !!batch} onClick={() => void runAll()} title="Porträts, dann die Ansichten mit dem Porträt als Vorlage">
                        <Icon icon={Sparkles} />
                        <span className="btn-label">Fehlende Bilder erzeugen ({missing})</span>
                      </button>
                    )}
                    {proposalLeft > 0 && (
                      <Menu label="Mehr" icon={MoreHorizontal} className="lrow-more" items={[{ label: `Claudes Vorschlag ergänzen (${count(proposalLeft, 'Figur', 'Figuren')})`, icon: UsersRound, onClick: takeProposal }]} />
                    )}
                    <button type="button" className="btn btn-primary ui-btn" onClick={addNew}>
                      <Icon icon={Plus} />
                      Neue Figur
                    </button>
                  </div>
                </div>
              )}
            </header>

            {batch && (
              <div className="fig-batch" role="status">
                <span className="is-spinning">
                  <Icon icon={LoaderCircle} />
                </span>
                <span>
                  Bilder entstehen: {batch.done} von {batch.total}. Bleib auf den Seiten der Figurenrunde, bis alle da sind.
                </span>
                <button type="button" className="btn btn-secondary ui-btn is-small" onClick={() => batchCtrl.current?.abort()}>
                  Abbrechen
                </button>
              </div>
            )}
            {missing > 0 && list.length > 0 && keyHint}

            {list.length > 0 ? (
              <ul className="fig-grid" aria-label="Figuren">
                {list.map((f) => (
                  <li key={f.id}>
                    <button type="button" className="fig-card" onClick={() => p.onOpen(f.id)}>
                      <span className={'fig-card-pic is-' + f.art}>
                        <FigurPic f={f} id={f.portrait} />
                        {making[f.id] && (
                          <span className="fig-making">
                            <span className="is-spinning">
                              <Icon icon={LoaderCircle} size={16} />
                            </span>
                            {BILD_NAME[making[f.id]]} entsteht …
                          </span>
                        )}
                      </span>
                      <span className="fig-card-body">
                        <span className="fig-card-art">{FIGUR_ARTEN.find((a) => a.v === f.art)?.l}</span>
                        <span className="fig-card-name">{figurName(f)}</span>
                        {f.role && <span className="fig-card-role">{f.role}</span>}
                        <span className="fig-card-has">
                          <Has on={!!f.portrait}>Porträt</Has>
                          <Has on={!!f.sheet}>Ansichten</Has>
                          {f.art !== 'ort' && <Has on={!!f.sample}>Hörprobe</Has>}
                        </span>
                        {errors[f.id] && <span className="fig-card-err">{errors[f.id]}</span>}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mod-empty">
                <p>
                  Noch keine Figuren. Wie im Lehrwerk können feste Figuren die Kinder durch das Jahr führen: Sie kommen in Texten und Hörtexten vor und sehen auf jedem Bild gleich aus. Im gemeinsamen
                  Curriculum gelten sie für alle.
                </p>
                {proposal && (
                  <p>
                    Für Englisch 5 hat Claude eine Runde entworfen: fünf Kinder in ihrem ersten Jahr an der Seaview School in Brighton (Lena ist gerade aus Stuttgart hergezogen), ihr Klassenlehrer Mr
                    Evans, Mayas Beagle Biscuit und die Schule als Ort. Danach lässt sich alles ändern.
                  </p>
                )}
                <div className="mod-empty-actions">
                  {proposal && (
                    <button type="button" className="btn btn-primary ui-btn" onClick={takeProposal}>
                      <Icon icon={UsersRound} />
                      Figurenrunde für Englisch 5 übernehmen
                    </button>
                  )}
                  <button type="button" className={'btn ui-btn ' + (proposal ? 'btn-secondary' : 'btn-primary')} onClick={addNew}>
                    <Icon icon={Plus} />
                    Erste Figur anlegen
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </main>
      {keyOpen && <AiSettingsDialog onClose={() => setKeyOpen(false)} />}
    </div>
  );
}

function Crumbs(p: Pick<FigurenViewProps, 'subject' | 'grade' | 'onBack' | 'onOpen'> & { name?: string }) {
  return (
    <nav className="mod-crumbs" aria-label="Pfad">
      <span>{p.subject}</span>
      <Icon icon={ChevronRight} size={14} />
      <button type="button" onClick={p.onBack}>
        Klasse {p.grade}
      </button>
      <Icon icon={ChevronRight} size={14} />
      {p.name === undefined ? (
        <span aria-current="page">Figurenrunde</span>
      ) : (
        <>
          <button type="button" onClick={() => p.onOpen()}>
            Figurenrunde
          </button>
          <Icon icon={ChevronRight} size={14} />
          <span aria-current="page">{p.name}</span>
        </>
      )}
    </nav>
  );
}

function Has({ on, children }: { on: boolean; children: ReactNode }) {
  return (
    <span className={'fig-has' + (on ? ' is-on' : '')}>
      <Icon icon={on ? Check : X} size={14} />
      {children}
      <span className="fig-sr">{on ? ' da' : ' fehlt'}</span>
    </span>
  );
}

/** A stored picture of a Figur, or her initials while there is none. */
function FigurPic({ f, id, alt }: { f: Figur; id: string; alt?: string }) {
  const state = useImageUrl(id);
  if (state.status === 'ready') return <img src={state.url} alt={alt ?? `Porträt: ${figurName(f)}`} />;
  return (
    <span className="fig-initials" aria-hidden="true">
      {state.status === 'missing' ? '?' : initials(figurName(f))}
    </span>
  );
}

interface BogenProps extends FigurenViewProps {
  f: Figur;
  list: Figur[];
  making: Record<string, FigurBild>;
  errors: Record<string, string>;
  hasKey: boolean;
  stale: boolean;
  keyHint: ReactNode;
  onMake(f: Figur, which: FigurBild): Promise<void>;
}

function Bogen(p: BogenProps) {
  const { f, list } = p;
  const k = list.indexOf(f);
  const [big, setBig] = useState<FigurBild | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState('');
  const set = (patch: Partial<Figur>) => p.onPut({ ...f, ...patch, updatedAt: Date.now() });
  // A new Figur without a name: the name first (with a mouse or trackpad; on a touch screen no keyboard pops up).
  useEffect(() => {
    if (!f.name && window.matchMedia?.('(pointer: fine)').matches) document.getElementById(`fig-name-${f.id}`)?.focus();
    // Only when another Figur opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f.id]);
  const id = (key: string) => `fig-${key}-${f.id}`;
  const text = (key: 'name' | 'role' | 'about' | 'speech' | 'looks' | 'voice' | 'intro' | 'voiceName', label: string, hint: string, rows = 0, en = true) => (
    <div className="field fig-field">
      <label htmlFor={id(key)}>{label}</label>
      {rows ? (
        <textarea id={id(key)} className="input" rows={rows} lang={en ? 'en' : undefined} maxLength={FIGUR_MAX[key]} value={f[key]} onChange={(e) => set({ [key]: e.target.value })} />
      ) : (
        <input id={id(key)} className="input" lang={en ? 'en' : undefined} maxLength={FIGUR_MAX[key]} value={f[key]} onChange={(e) => set({ [key]: e.target.value })} />
      )}
      {hint && <p className="fig-hint">{hint}</p>}
    </div>
  );

  /** A picture from the device instead of the image model; the one it replaces can come back. */
  const upload = async (which: FigurBild, file: File | undefined) => {
    if (!file) return;
    try {
      const before = f[which];
      const stored = await storeImageFile(file);
      p.onPatch(f.id, { [which]: stored });
      if (before) p.onUndoable(`${BILD_NAME[which]} von ${figurName(f)} ersetzt.`, () => p.onPatch(f.id, { [which]: before }));
    } catch (e) {
      window.alert(errorText(e));
    }
  };
  const removePic = (which: FigurBild) => {
    const before = f[which];
    p.onPatch(f.id, { [which]: '' });
    p.onUndoable(`${BILD_NAME[which]} von ${figurName(f)} entfernt.`, () => p.onPatch(f.id, { [which]: before }));
  };
  const uploadSample = async (file: File | undefined) => {
    if (!file) return;
    setBusy('Die Hörprobe wird abgelegt …');
    try {
      const m = await storeMaterialFile(file);
      if (m.kind !== 'audio') throw new Error(`„${file.name}“ ist keine Audiodatei.`);
      const before = f.sample;
      p.onPatch(f.id, { sample: m.file });
      if (before) p.onUndoable(`Hörprobe von ${figurName(f)} ersetzt.`, () => p.onPatch(f.id, { sample: before }));
    } catch (e) {
      window.alert(errorText(e));
    } finally {
      setBusy('');
    }
  };
  const copyVoice = async () => {
    try {
      await navigator.clipboard.writeText(voiceText(f));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt('Zum Kopieren markieren:', voiceText(f));
    }
  };

  const pic = (which: FigurBild, title: string, hint: string) => {
    const busyHere = p.making[f.id] === which;
    const busyOther = !!p.making[f.id] && !busyHere;
    const needsPortrait = which === 'sheet' && !f.portrait;
    return (
      <section className={'fig-pic is-' + which + ' is-' + f.art} aria-label={title}>
        <h2 className="mod-h3">{title}</h2>
        <div className="fig-pic-frame">
          {f[which] ? (
            <button type="button" className="fig-pic-open" onClick={() => setBig(which)} title="Groß ansehen">
              <FigurPic f={f} id={f[which]} alt={`${title}: ${figurName(f)}`} />
              <span className="fig-pic-zoom" aria-hidden="true">
                <Icon icon={Maximize2} size={16} />
              </span>
            </button>
          ) : (
            <span className="fig-pic-empty">{which === 'portrait' ? <FigurPic f={f} id="" /> : 'Noch keine Ansichten'}</span>
          )}
          {busyHere && (
            <span className="fig-making">
              <span className="is-spinning">
                <Icon icon={LoaderCircle} size={16} />
              </span>
              {title} entsteht … (10 bis 30 Sekunden)
            </span>
          )}
        </div>
        {which === 'sheet' && p.stale && f.sheet && <p className="fig-hint is-warn">Das Porträt ist neu; die Ansichten zeigen sie noch wie vorher.</p>}
        <p className="fig-hint">{hint}</p>
        <div className="fig-pic-actions">
          <button
            type="button"
            className="btn btn-secondary ui-btn is-small"
            disabled={!p.hasKey || busyHere || busyOther || needsPortrait}
            title={needsPortrait ? 'Erst das Porträt: Die Ansichten entstehen mit ihm als Vorlage.' : undefined}
            onClick={() => void p.onMake(f, which)}
          >
            <Icon icon={Sparkles} />
            {f[which] ? 'Neu erzeugen' : 'Erzeugen'}
          </button>
          <label className="btn btn-secondary ui-btn is-small fig-upload">
            <Icon icon={ImageUp} />
            Hochladen …
            <input type="file" accept="image/*" hidden onChange={(e) => (void upload(which, e.target.files?.[0]), (e.target.value = ''))} />
          </label>
          {f[which] && (
            <button type="button" className="iconbtn is-danger" title={`${title} entfernen`} aria-label={`${title} entfernen`} onClick={() => removePic(which)}>
              <Icon icon={Trash2} size={16} />
            </button>
          )}
        </div>
      </section>
    );
  };

  return (
    <>
      <header className="board-band mod-band">
        <div className="mod-band-head">
          <span className={'fig-head-pic is-' + f.art} aria-hidden="true">
            <FigurPic f={f} id={f.portrait} alt="" />
          </span>
          <div className="board-band-text">
            <Crumbs {...p} name={figurName(f)} />
            <h1 className="board-title mod-title">{figurName(f)}</h1>
            {f.role && <p className="mod-desc">{f.role}</p>}
          </div>
        </div>
        <div className="mod-band-foot">
          <p className="board-meta">
            <span>
              Figur {k + 1} von {list.length}
            </span>
            {f.changedBy && <span>zuletzt geändert von {f.changedBy}</span>}
          </p>
          <div className="board-actions">
            <button type="button" className="btn btn-secondary ui-btn" disabled={k <= 0} onClick={() => p.onOpen(list[k - 1]?.id)} aria-label="Vorige Figur" title="Vorige Figur">
              <Icon icon={ChevronLeft} />
            </button>
            <button type="button" className="btn btn-secondary ui-btn" disabled={k >= list.length - 1} onClick={() => p.onOpen(list[k + 1]?.id)} aria-label="Nächste Figur" title="Nächste Figur">
              <Icon icon={ChevronRight} />
            </button>
            <Menu
              label="Mehr"
              icon={MoreHorizontal}
              className="lrow-more"
              items={[
                {
                  label: 'Figur löschen',
                  icon: Trash2,
                  onClick: () => {
                    p.onOpen();
                    p.onRemove(f);
                  },
                },
              ]}
            />
          </div>
        </div>
      </header>

      {p.errors[f.id] && (
        <p className="fig-err" role="alert">
          {p.errors[f.id]}
        </p>
      )}
      {p.keyHint}

      <div className="fig-sheet">
        <div className="fig-pics">
          {pic('portrait', f.art === 'ort' ? 'Bild' : 'Porträt', f.art === 'ort' ? 'Die Vorlage für jedes Bild des Ortes.' : 'Realistisch, von vorn. Geht als Vorlage mit jedem Bild von ihr an die Bild-KI.')}
          {pic('sheet', 'Ansichten', f.art === 'ort' ? 'Drei Blicke auf den Ort, mit dem Porträt als Vorlage.' : 'Ganz von vorn, schräg, seitlich, von hinten und drei Gesichter, mit dem Porträt als Vorlage.')}
        </div>

        <div className="fig-fields">
          <section className="fig-group" aria-labelledby={id('h-steck')}>
            <h2 id={id('h-steck')} className="mod-h2">
              Steckbrief
            </h2>
            <p className="fig-hint">Auf Englisch: Die Texte gehen so an die KI, wenn sie Texte, Hörtexte und Bilder mit der Figur schreibt.</p>
            <div className="seg-pills" role="radiogroup" aria-label="Art">
              {FIGUR_ARTEN.map((a) => (
                <button key={a.v} type="button" role="radio" aria-checked={f.art === a.v} className={'seg-pill' + (f.art === a.v ? ' is-on' : '')} onClick={() => set({ art: a.v })}>
                  {a.l}
                </button>
              ))}
            </div>
            <div className="fig-pair">
              {text('name', 'Name', 'So heißt sie in Texten, z. B. Lena Weber, Mr Evans.')}
              {text('role', 'In einer Zeile', 'Steht unter dem Namen, z. B. 11, new in Brighton.')}
            </div>
            {text('about', 'Wer sie ist', 'Familie, Zuhause, Hobbys, Charakter: was Texte über sie erzählen dürfen.', 7)}
            {f.art !== 'ort' && text('speech', 'Wie sie spricht', 'Ton und Lieblingswörter, für Texte und Hörtexte.', 3)}
          </section>

          <section className="fig-group" aria-labelledby={id('h-look')}>
            <h2 id={id('h-look')} className="mod-h2">
              Aussehen
            </h2>
            {text('looks', 'Für jedes Bild', 'Fest und genau, auf Englisch: Haut, Haare, Augen, Größe, Kleidung. Geht mit jedem Bild von ihr an die Bild-KI, zusammen mit dem Porträt.', 5)}
          </section>

          {f.art !== 'ort' && (
            <section className="fig-group" aria-labelledby={id('h-voice')}>
              <h2 id={id('h-voice')} className="mod-h2">
                Stimme
              </h2>
              <p className="fig-hint">Die Stimme legst du in deinem Sprachprogramm an. Kopiere dafür Beschreibung und Probetext, und lade die Hörprobe hier hoch, damit alle hören, wie sie klingt.</p>
              {text('voice', 'Beschreibung für das Sprachprogramm', 'Alter, Herkunft und Akzent, Tonlage, Tempo.', 3)}
              {text('intro', 'Probetext', 'Damit stellt sie sich vor; der Text der Hörprobe.', 3)}
              <div className="fig-voice-row">
                <button type="button" className="btn btn-secondary ui-btn" onClick={() => void copyVoice()}>
                  <Icon icon={copied ? Check : ClipboardCopy} />
                  {copied ? 'Kopiert' : 'Für das Sprachprogramm kopieren'}
                </button>
              </div>
              {text('voiceName', 'Stimme im Sprachprogramm', 'Name oder Kennung der Stimme, damit alle dieselbe nehmen.', 0, false)}
              <div className="fig-sample">
                <span className="mod-label">Hörprobe</span>
                {f.sample ? <AudioPlayer id={f.sample} title={`Hörprobe: ${figurName(f)}`} /> : <p className="fig-hint">Noch keine Hörprobe.</p>}
                <div className="fig-pic-actions">
                  <label className="btn btn-secondary ui-btn is-small fig-upload">
                    <Icon icon={AudioLines} />
                    {f.sample ? 'Andere hochladen …' : 'Hochladen …'}
                    <input type="file" accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg" hidden onChange={(e) => (void uploadSample(e.target.files?.[0]), (e.target.value = ''))} />
                  </label>
                  {f.sample && (
                    <button
                      type="button"
                      className="iconbtn is-danger"
                      title="Hörprobe entfernen"
                      aria-label="Hörprobe entfernen"
                      onClick={() => {
                        const before = f.sample;
                        p.onPatch(f.id, { sample: '' });
                        p.onUndoable(`Hörprobe von ${figurName(f)} entfernt.`, () => p.onPatch(f.id, { sample: before }));
                      }}
                    >
                      <Icon icon={Trash2} size={16} />
                    </button>
                  )}
                  {busy && <span className="fig-hint">{busy}</span>}
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
      {big && f[big] && <BigPicture f={f} id={f[big]} title={BILD_NAME[big]} onClose={() => setBig(null)} />}
    </>
  );
}

function BigPicture({ f, id, title, onClose }: { f: Figur; id: string; title: string; onClose(): void }) {
  useDialog(onClose);
  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div className="dialog fig-big" role="dialog" aria-modal="true" aria-label={`${title}: ${figurName(f)}`} onClick={(e) => e.stopPropagation()}>
        <div className="fig-big-head">
          <span className="dialog-title">
            {title}: {figurName(f)}
          </span>
          <button type="button" className="iconbtn" aria-label="Schließen" onClick={onClose}>
            <Icon icon={X} size={18} />
          </button>
        </div>
        <FigurPic f={f} id={id} alt={`${title}: ${figurName(f)}`} />
      </div>
    </div>
  );
}
