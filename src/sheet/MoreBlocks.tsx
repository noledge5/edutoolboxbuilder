// The newer task blocks (12.12.2026): Reihenfolge, Sortieren, Zeitstrahl, Steckbrief, Fehlertext, Kreuzworträtsel and
// Wortgitter, and the Diagramm as material. Each shows its solution on the solution sheet (pale while editing); what is
// laid out from a seed (order, word bank, grids) takes the block id, group B of a test another seed (`mix`).
import { useContext, useMemo, type CSSProperties, type ReactNode } from 'react';
import { Scissors } from 'lucide-react';
import { Icon } from '../icons';
import { axisLabels, chartRows, climateAxis, climateStats, columnsPerTable, formatNum, rainOfScale, rainOnScale, textWidth, ticksOf, unreadable, valueAxis, type AxisLabels, type ChartKind, type ChartRow } from '../model/chart';
import { blockWordSearch, BOTH, errorFixes, errorParts, NONE, printedSteps, searchSize, sortBank, sortCards, timelineEntries, timelineGaps, timelineView } from '../model/moreTasks';
import { warmupRows } from '../model/abruf';
import { exampleRows, isWholeGap } from '../model/beispiel';
import { crossword } from '../model/puzzles';
import { controlEntries, controlLine, controlWords } from '../model/selbstkontrolle';
import { lines, num, rows, segments, str } from '../model/text';
import type { Block, BlockType } from '../model/types';
import { Editable } from './inlineEdit';
import { answerClass, GapText, ImageBox, Marked } from './parts';
import { WriteLines } from './WriteLines';
import { SheetModeContext } from './sheetMode';
import { typo, useSheetLang, useSheetText, useWholeSheet } from './lang';

/** Task types drawn here (the Diagramm is material, see ChartBlock). */
export const MORE_TASKS = new Set<BlockType>(['order', 'sort', 'timeline', 'profile', 'errors', 'crossword', 'wordsearch', 'warmup', 'example']);

interface BodyProps {
  block: Block;
  target(key: string): string;
  editing: boolean;
  onImageFile?: (file: File) => void;
}

const seedOf = (b: Block) => b.id + str(b.props.mix);

const gapCount = (text: string) => segments(text).filter((s) => s.blank).length;

/** A note for the teacher on the page while editing, never printed. */
function EditNote({ editing, children }: { editing: boolean; children: ReactNode }) {
  if (!editing) return null;
  return (
    <div className="ws-edit-note" data-noprint="1">
      {children}
    </div>
  );
}

export function MoreTaskBody(props: BodyProps) {
  switch (props.block.type) {
    case 'order':
      return <OrderBody {...props} />;
    case 'sort':
      return <SortBody {...props} />;
    case 'timeline':
      return <TimelineBody {...props} />;
    case 'profile':
      return <ProfileBody {...props} />;
    case 'errors':
      return <ErrorsBody {...props} />;
    case 'crossword':
      return <CrosswordBody {...props} />;
    case 'wordsearch':
      return <WordSearchBody {...props} />;
    case 'warmup':
      return <WarmupBody {...props} />;
    case 'example':
      return <ExampleBody {...props} />;
    default:
      return null;
  }
}

/** Weißt du noch?: a question of an earlier lesson per row, where to look it up, and a line for the answer. */
function WarmupBody({ block, target }: BodyProps) {
  const lang = useSheetLang();
  return (
    <div className="ws-warm">
      {warmupRows(block.props.items).map((r, k) => (
        <div key={k} className="ws-warm-row">
          <div className="ws-warm-q">
            <Editable target={target(`items#${k}.0`)} value={r.q}>
              <Marked text={typo(r.q, lang)} />
            </Editable>
            {r.where && (
              <Editable as="span" className="ws-warm-where" target={target(`items#${k}.2`)} value={r.where}>
                {r.where}
              </Editable>
            )}
          </div>
          {/* No answer given: an open question, so there is room for a sentence. */}
          <WriteLines count={r.a && r.a.length <= 40 ? 1 : 2} answer={r.a} target={target(`items#${k}.1`)} slot={`q${k}`} oneLine />
        </div>
      ))}
    </div>
  );
}

/** Lösungsbeispiel: every step done in the example, beside it the same step for the pupils with its gaps. */
function ExampleBody({ block, target }: BodyProps) {
  const p = block.props;
  const lang = useSheetLang();
  const txt = useSheetText();
  const { solutions } = useContext(SheetModeContext);
  const head = (title: string, key: string) => (
    <div>
      <span className="ws-label">{title}</span>
      <Editable className="ws-ex-task" target={target(key)} value={str(p[key])} multiline>
        <Marked text={typo(str(p[key]), lang)} />
      </Editable>
    </div>
  );
  return (
    <div className="ws-table ws-ex">
      <div className="ws-table-head">
        <div />
        {head(txt.example, 'given')}
        {head(txt.yourTurn, 'own')}
      </div>
      {exampleRows(p).map((r, k) => (
        <div key={k} className="ws-table-row">
          <div className="ws-table-label ws-ex-step">
            <span className="ws-ex-num">{k + 1}</span>
            <Editable as="span" target={target(`steps#${k}.0`)} value={r.head}>
              <Marked text={typo(r.head, lang)} />
            </Editable>
          </div>
          <Editable className="ws-table-cell ws-ex-cell" target={target(`steps#${k}.1`)} value={r.done}>
            <Marked text={typo(r.done, lang)} />
          </Editable>
          <div className="ws-table-cell ws-ex-cell">
            {isWholeGap(r.yours) ? (
              <span className="ws-ex-line" data-slot={`e${k}-0`}>{r.yours.startsWith('[[') && solutions !== 'hidden' && <span className={'has-answer' + answerClass(solutions)}>{r.yours.slice(2, -2)}</span>}</span>
            ) : (
              <GapText text={r.yours} blankClass="ws-blank" slot={(i) => `e${k}-${i}`} />
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Selbstkontrolle: the solutions of the tasks on this sheet, upside down with their numbers or as mixed words. */
export function ControlBlock({ block, target, editing }: BodyProps) {
  const p = block.props;
  const doc = useWholeSheet();
  const txt = useSheetText();
  const lang = useSheetLang();
  const mix = str(p.mode) === 'mix';
  const entries = useMemo(() => (doc ? controlEntries(doc, block.id) : []), [doc, block.id]);
  const words = useMemo(() => (doc && mix ? controlWords(doc, block) : null), [doc, mix, block]);
  const filled = entries.filter((e) => e.answers.length);
  const without = mix ? (words?.missing ?? []) : entries.filter((e) => !e.answers.length).map((e) => e.num);
  const onTest = doc?.pages.some((pg) => pg.type === 'test' && pg.blocks.some((b) => b.id === block.id));
  const notes: string[] = [];
  if (onTest) notes.push('Auf einem Test verrät dieser Baustein die Lösungen.');
  if (!filled.length) notes.push('Auf diesem Blatt gibt es noch keine Aufgabe mit hinterlegter Lösung.');
  else if (without.length)
    notes.push(`${without.length > 1 ? 'Nicht dabei sind die Aufgaben' : 'Nicht dabei ist Aufgabe'} ${without.join(', ')}: ${mix ? 'keine einzelnen Wörter zum Mischen. „Auf dem Kopf“ nimmt mehr mit.' : 'ohne Lösung oder zu lang.'}`);
  return (
    <div className={'ws-control' + (mix ? ' is-mix' : '')}>
      <div className="ws-control-head">
        <Editable as="span" className="ws-control-title" target={target('title')} value={str(p.title)} />
        <span>
          {mix ? txt.controlMix : txt.controlTurn}
          {mix && words && words.left > 0 && ` ${txt.controlLeft(words.left)}`}
        </span>
      </div>
      {mix ? (
        <div className="ws-control-words">
          {words?.words.map((w) => (
            <span key={w} className="ws-word">
              {typo(w, lang)}
            </span>
          ))}
        </div>
      ) : (
        <div className="ws-control-turned">
          {filled.map((e, i) => (
            <span key={i} className="ws-control-entry">
              <b>{e.num || txt.merksatz}</b> {typo(controlLine(e.answers), lang)}
            </span>
          ))}
        </div>
      )}
      {notes.length > 0 && <EditNote editing={editing}>{notes.join(' ')}</EditNote>}
    </div>
  );
}

/** Reihenfolge: the steps shuffled, a box for the number (or cards to cut out); the solution writes the numbers. */
function OrderBody({ block, target }: BodyProps) {
  const p = block.props;
  const { solutions } = useContext(SheetModeContext);
  const lang = useSheetLang();
  const steps = printedSteps(p, seedOf(block));
  const cut = str(p.show) === 'schneiden';
  const code = str(p.code) === '1';
  return (
    <div className={'ws-order' + (cut ? ' is-cut' : '')}>
      {cut && (
        <span className="ws-order-scissors" aria-hidden="true">
          <Icon icon={Scissors} size={14} />
        </span>
      )}
      {steps.map((s, k) => {
        const shown = s.given || solutions !== 'hidden';
        return (
          <div key={k} className="ws-order-step">
            <span className={'ws-order-box' + (s.given ? ' is-given' : shown && s.pos ? ' has-answer' + answerClass(solutions) : '')} data-slot={s.given ? undefined : `o${k}`}>
              {shown ? s.pos : null}
            </span>
            {code ? (
              <code className="ws-order-text ws-order-code">{s.text}</code>
            ) : (
              <Editable as="span" className="ws-order-text" target={target(`items#${(s.pos ?? k + 1) - 1}`)} value={s.text}>
                <Marked text={typo(s.text, lang)} />
              </Editable>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Sortieren: the terms in a word bank and a column per group, a table to tick, or two circles (Venn). */
function SortBody(props: BodyProps) {
  const note = sortNote(props.block);
  return (
    <>
      <SortSheet {...props} />
      {note && <EditNote editing={props.editing}>{note}</EditNote>}
    </>
  );
}

/** What the teacher should know about a Sortieren while editing: no groups, Venn without two, terms of no group. */
function sortNote(block: BodyProps['block']): string {
  const p = block.props;
  const groups = lines(p.groups);
  const cards = sortCards(groups.slice(0, 4), p.items);
  const out: string[] = [];
  if (!groups.length) out.push('Noch keine Gruppen: eine je Zeile.');
  else if (str(p.mode) === 'venn' && groups.length !== 2) out.push('Zwei Kreise brauchen genau zwei Gruppen; bis dahin steht hier eine Tabelle.');
  if (groups.length > 4) out.push(`Höchstens vier Gruppen: „${groups.slice(4).join('“, „')}“ ${groups.length > 5 ? 'fehlen' : 'fehlt'} auf dem Blatt.`);
  if (!cards.length) out.push('Noch keine Begriffe: je Zeile „Begriff | Gruppe“.');
  const lost = groups.length ? cards.filter((c) => c.group === NONE).map((c) => c.text) : [];
  if (lost.length)
    out.push(`„${lost.join('“, „')}“ ${lost.length > 1 ? 'gehören' : 'gehört'} zu keiner Gruppe. Absicht? Sonst die Gruppe genau wie oben schreiben oder ihre Nummer.`);
  return out.join(' ');
}

function SortSheet({ block, target }: BodyProps) {
  const p = block.props;
  const { solutions } = useContext(SheetModeContext);
  const lang = useSheetLang();
  const groups = lines(p.groups).slice(0, 4);
  const cards = sortCards(groups, p.items);
  // The line of each card in the field (a line without a term has none), for editing right on the page.
  const cardLines = rows(p.items).flatMap(([text], k) => (text ? [k] : []));
  const mode = str(p.mode);
  const answers = solutions !== 'hidden';
  const ans = 'ws-answer-inline' + answerClass(solutions);
  const groupHead = (g: string, k: number) => (
    <Editable key={k} target={target(`groups#${k}`)} value={g}>
      <Marked text={typo(g, lang)} />
    </Editable>
  );
  if (mode === 'ankreuzen') {
    const template = { gridTemplateColumns: `minmax(0, 1.6fr) repeat(${Math.max(1, groups.length)}, minmax(0, 1fr))` };
    return (
      <div className="ws-table ws-sort-tick">
        <div className="ws-table-head" style={template}>
          <div />
          {groups.map(groupHead)}
        </div>
        {(str(p.mix) ? sortBank(cards, seedOf(block)) : cards).map((c) => (
          <div key={cards.indexOf(c)} className="ws-table-row" style={template} data-slot={`k${cards.indexOf(c)}`}>
            <Editable className="ws-table-label" target={target(`items#${cardLines[cards.indexOf(c)]}.0`)} value={c.text}>
              <Marked text={typo(c.text, lang)} />
            </Editable>
            {groups.map((_, k) => (
              <div key={k} className="ws-table-cell ws-sort-cell">
                <span className={'ws-check' + (answers && (c.group === k || c.group === BOTH) ? ' is-correct' + answerClass(solutions) : '')} />
              </div>
            ))}
          </div>
        ))}
      </div>
    );
  }
  const bank = sortBank(cards, seedOf(block));
  const Bank = (
    <div className="ws-wordbank ws-sort-bank">
      {bank.map((c) => {
        const i = cards.indexOf(c);
        return (
          <Editable key={i} as="span" className="ws-word" slot={`k${i}`} target={target(`items#${cardLines[i]}.0`)} value={c.text}>
            <Marked text={typo(c.text, lang)} />
          </Editable>
        );
      })}
    </div>
  );
  if (mode === 'venn' && groups.length === 2) {
    const zone = (g: number) =>
      answers &&
      cards
        .filter((c) => c.group === g)
        .map((c, k) => (
          <span key={k} className={ans}>
            {typo(c.text, lang)}
          </span>
        ));
    return (
      <div className="ws-sort">
        {Bank}
        <div className="ws-venn">
          <div className="ws-venn-title is-a">{groupHead(groups[0], 0)}</div>
          <div className="ws-venn-title is-b">{groupHead(groups[1], 1)}</div>
          <div className="ws-venn-ring is-a" />
          <div className="ws-venn-ring is-b" />
          <div className="ws-venn-zone is-a">{zone(0)}</div>
          <div className="ws-venn-zone is-both">{zone(BOTH)}</div>
          <div className="ws-venn-zone is-b">{zone(1)}</div>
        </div>
      </div>
    );
  }
  const cols = groups.length || 1;
  const per = groups.map((_, k) => cards.filter((c) => c.group === k || c.group === BOTH));
  const count = Math.max(3, ...per.map((c) => c.length + 1));
  const template = { gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` };
  return (
    <div className="ws-sort">
      {Bank}
      <div className="ws-table ws-sort-table">
        <div className="ws-table-head" style={template}>
          {groups.map(groupHead)}
        </div>
        {Array.from({ length: count }, (_, r) => (
          <div key={r} className="ws-table-row" style={template}>
            {groups.map((_, k) => (
              <div key={k} className="ws-table-cell">
                {answers && per[k][r] && <span className={'ws-answer' + answerClass(solutions)}>{typo(per[k][r].text, lang)}</span>}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Zeitstrahl: across, events above and below the line by turns; or down, times on the left. */
function TimelineBody({ block, target }: BodyProps) {
  const p = block.props;
  const lang = useSheetLang();
  const all = timelineEntries(p.items);
  const view = timelineView(all, str(p.mode), seedOf(block));
  const down = str(p.dir) === 'hoch' || view.entries.length > 8;
  const n = view.entries.length;
  // The gaps are counted entry by entry, its time first, however they are laid out.
  const firstGap = view.entries.map((_, k) => timelineGaps(view.entries.slice(0, k)).length);
  const bank = view.bank.length > 0 && (
    <div className="ws-wordbank">
      {view.bank.map((w, k) => (
        <span key={k} className="ws-word">
          <Marked text={typo(w, lang)} />
        </span>
      ))}
    </div>
  );
  const time = (t: string, k: number) => (
    <Editable as="span" className="ws-tl-time" target={target(`items#${k}.0`)} value={all[k]?.time ?? ''}>
      <GapText text={t} blankClass="ws-blank" slot={(i) => `l${firstGap[k] + i}`} />
    </Editable>
  );
  const event = (e: string, k: number) => (
    <Editable as="span" className="ws-tl-event" target={target(`items#${k}.1`)} value={all[k]?.event ?? ''}>
      <GapText text={e} blankClass="ws-blank ws-tl-blank" slot={(i) => `l${firstGap[k] + gapCount(view.entries[k].time) + i}`} />
    </Editable>
  );
  if (down)
    return (
      <div className="ws-tl-wrap">
        {bank}
        <div className="ws-tl is-down">
          {view.entries.map((e, k) => (
            <div key={k} className="ws-tl-row">
              {time(e.time, k)}
              <span className="ws-tl-dot" />
              {event(e.event, k)}
            </div>
          ))}
        </div>
      </div>
    );
  return (
    <div className="ws-tl-wrap">
      {bank}
      <div className="ws-tl is-across" style={{ gridTemplateColumns: `repeat(${n * 2}, minmax(0, 1fr))` }}>
        {view.entries.map((e, k) => {
          const span = { gridColumn: `${Math.max(1, 2 * k)} / ${Math.min(2 * n, 2 * k + 3) + 1}` };
          return (
            <div key={'e' + k} className={'ws-tl-cell ' + (k % 2 ? 'is-below' : 'is-above')} style={span}>
              {event(e.event, k)}
            </div>
          );
        })}
        <div className="ws-tl-axis" style={{ gridColumn: `1 / ${2 * n + 1}` }} />
        {view.entries.map((e, k) => (
          <div key={'t' + k} className="ws-tl-mark" style={{ gridColumn: `${2 * k + 1} / ${2 * k + 3}` }}>
            {time(e.time, k)}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Steckbrief: a heading, rows of features (given, a gap or a line to write on) and a picture or a frame to draw in. */
function ProfileBody({ block, target, editing, onImageFile }: BodyProps) {
  const p = block.props;
  const { solutions } = useContext(SheetModeContext);
  const lang = useSheetLang();
  const list = rows(p.rows);
  const firstGap = list.map((_, k) => list.slice(0, k).reduce((sum, [, ...rest]) => sum + gapCount(rest.join(' | ')), 0));
  const pic = str(p.pic);
  const height = Math.max(150, list.length * 36 + 40);
  return (
    <div className={'ws-profile' + (pic === 'ohne' ? '' : ' has-pic')}>
      <div className="ws-profile-main">
        {str(p.title).trim() && (
          <Editable className="ws-profile-title" target={target('title')} value={str(p.title)}>
            <Marked text={typo(str(p.title), lang)} />
          </Editable>
        )}
        <div className="ws-table ws-profile-table">
          {list.map(([label = '', ...rest], k) => {
            const value = rest.join(' | ');
            const only = /^\[\[([^\]\n]*)\]\]$/.exec(value.trim());
            return (
              <div key={k} className="ws-table-row">
                <Editable className="ws-table-label" target={target(`rows#${k}.0`)} value={label}>
                  <Marked text={typo(label, lang)} />
                </Editable>
                <Editable className="ws-table-cell ws-profile-value" target={target(`rows#${k}.1`)} slot={!value.trim() ? `r${k}` : only ? `p${firstGap[k]}` : undefined} value={value}>
                  {only ? solutions !== 'hidden' && <span className={'ws-answer' + answerClass(solutions)}>{typo(only[1], lang)}</span> : value && <GapText text={value} blankClass="ws-blank" slot={(i) => `p${firstGap[k] + i}`} />}
                </Editable>
              </div>
            );
          })}
        </div>
      </div>
      {pic === 'bild' && (
        <div className="ws-profile-pic">
          <ImageBox id={str(p.image)} height={height} fit="contain" editing={editing} onImageFile={onImageFile} />
          {str(p.source).trim() && <div className="ws-source">{str(p.source)}</div>}
        </div>
      )}
      {pic === 'feld' && <div className="ws-profile-pic ws-profile-draw" style={{ height }} />}
    </div>
  );
}

/** Fehlertext: the text as the class reads it; the solution strikes the mistakes and writes the corrections above
 *  them, or into the table below. */
function ErrorsBody({ block, target, editing }: BodyProps) {
  const p = block.props;
  const { solutions } = useContext(SheetModeContext);
  const lang = useSheetLang();
  const txt = useSheetText();
  const fixes = errorFixes(p.fixes);
  const { parts, missing } = errorParts(str(p.text), fixes);
  const inText = str(p.mode) === 'text';
  const answers = solutions !== 'hidden';
  return (
    <div className={'ws-errors' + (inText ? ' is-in-text' : '')}>
      <Editable className="ws-errors-text" target={target('text')} value={str(p.text)} multiline>
        {parts.map((part, k) =>
          part.fix && answers ? (
            <span key={k} className={'ws-err' + answerClass(solutions)}>
              {part.text}
              {inText && <span className="ws-err-fix">{typo(part.fix.right, lang)}</span>}
            </span>
          ) : (
            <Marked key={k} text={typo(part.text, lang)} />
          ),
        )}
      </Editable>
      {!inText && fixes.length > 0 && (
        <div className="ws-table ws-errors-table">
          <div className="ws-table-head">
            <div />
            <div>{txt.mistake}</div>
            <div>{txt.correction}</div>
          </div>
          {fixes.map((f, k) => (
            <div key={k} className="ws-table-row">
              <span className="ws-errors-num">{k + 1}</span>
              <div className="ws-table-cell">{answers && <span className={'ws-answer' + answerClass(solutions)}>{typo(f.wrong, lang)}</span>}</div>
              <div className="ws-table-cell">{answers && <span className={'ws-answer' + answerClass(solutions)}>{typo(f.right, lang)}</span>}</div>
            </div>
          ))}
        </div>
      )}
      {missing.length > 0 && (
        <EditNote editing={editing}>
          Nicht im Text gefunden: {missing.map((m) => `„${m}“`).join(', ')}. Das falsche Wort muss genau so im Text stehen, in der Reihenfolge der Liste.
        </EditNote>
      )}
    </div>
  );
}

/** Kreuzworträtsel: the grid laid out from the words, the clues across and down; the solution fills the letters. */
function CrosswordBody({ block, target, editing }: BodyProps) {
  const p = block.props;
  const { solutions } = useContext(SheetModeContext);
  const lang = useSheetLang();
  const txt = useSheetText();
  const words = rows(p.words).map(([answer = '', ...clue]) => ({ answer, clue: clue.join(' | ') }));
  const cw = useMemo(() => crossword(words, str(p.mix)), [p.words, p.mix]);
  const firsts = new Map(cw.entries.map((e) => [e.row * 1000 + e.col, e.num]));
  const answers = solutions !== 'hidden';
  const clueList = (down: boolean) => {
    const list = cw.entries.filter((e) => e.down === down);
    return (
      list.length > 0 && (
        <div className="ws-cw-clues">
          <span className="ws-label">{down ? txt.down : txt.across}</span>
          <ol>
            {list.map((e) => (
              <li key={e.index} data-slot={`c${e.index}`}>
                <span className="ws-cw-n">{e.num}</span>
                <Editable as="span" target={target(`words#${e.index}.1`)} value={e.clue}>
                  <Marked text={typo(e.clue || '…', lang)} />
                </Editable>
              </li>
            ))}
          </ol>
        </div>
      )
    );
  };
  return (
    <div className="ws-cw">
      {cw.rows > 0 && (
        <div className="ws-cw-grid" style={{ '--cols': cw.cols, gridTemplateColumns: `repeat(${cw.cols}, var(--cell))` } as CSSProperties}>
          {cw.cells.flatMap((line, r) =>
            line.map((ch, c) =>
              ch ? (
                <span key={`${r}.${c}`} className="ws-cw-cell" style={{ gridRow: r + 1, gridColumn: c + 1 }}>
                  {firsts.has(r * 1000 + c) && <span className="ws-cw-num">{firsts.get(r * 1000 + c)}</span>}
                  {answers && <span className={'ws-cw-letter' + answerClass(solutions)}>{ch}</span>}
                </span>
              ) : null,
            ),
          )}
        </div>
      )}
      <div className="ws-cw-list">
        {clueList(false)}
        {clueList(true)}
      </div>
      {(cw.missing.length > 0 || cw.twice.length > 0 || !cw.entries.length) && (
        <EditNote editing={editing}>
          {!words.length
            ? 'Noch keine Wörter: je Zeile ein Lösungswort und sein Hinweis.'
            : [
                cw.missing.length > 0 &&
                  `Ohne Platz im Rätsel: ${cw.missing.map((i) => `„${words[i]?.answer}“`).join(', ')}. Ein Wort braucht 2 bis 20 Buchstaben und einen Buchstaben, den ein anderes auch hat.`,
                cw.twice.length > 0 && `Doppelt, nur einmal im Rätsel: ${cw.twice.map((i) => `„${words[i]?.answer}“`).join(', ')}.`,
              ]
                .filter(Boolean)
                .join(' ')}
        </EditNote>
      )}
    </div>
  );
}

/** Wortgitter: the letters in a square, the words beside it (or not); the solution rings the words. */
function WordSearchBody({ block, target, editing }: BodyProps) {
  const p = block.props;
  const { solutions } = useContext(SheetModeContext);
  const lang = useSheetLang();
  const words = lines(p.words);
  const size = searchSize(p);
  const seed = seedOf(block);
  const ws = useMemo(() => blockWordSearch(p, seed), [p.words, p.size, p.dirs, seed]);
  const placed = new Set(ws.words.map((w) => w.index));
  const answers = solutions !== 'hidden';
  return (
    <div className="ws-ws">
      {words.length > 0 && (
        <div className="ws-ws-grid" style={{ '--n': size } as CSSProperties}>
          {ws.grid.flatMap((line, r) =>
            line.map((ch, c) => (
              <span key={`${r}.${c}`} className="ws-ws-cell">
                {ch}
              </span>
            )),
          )}
          {answers && (
            <svg className={'ws-ws-rings' + answerClass(solutions)} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
              {ws.words.map((w) => (
                <line key={w.index} x1={w.col + 0.5} y1={w.row + 0.5} x2={w.col + 0.5 + w.dc * (w.word.length - 1)} y2={w.row + 0.5 + w.dr * (w.word.length - 1)} />
              ))}
            </svg>
          )}
        </div>
      )}
      {str(p.list) !== 'ohne' && words.length > 0 && (
        <div className="ws-ws-words">
          {/* Only the words in the grid, each once; while editing the others stay, struck through. */}
          {words.map((w, k) =>
            placed.has(k) || editing ? (
              <Editable key={k} as="span" className={'ws-word' + (placed.has(k) ? '' : ' is-out')} target={target(`words#${k}`)} value={w}>
                {typo(w, lang)}
              </Editable>
            ) : null,
          )}
        </div>
      )}
      {(ws.missing.length > 0 || ws.twice.length > 0 || !words.length) && (
        <EditNote editing={editing}>
          {!words.length
            ? 'Noch keine Wörter: eines je Zeile.'
            : [
                ws.missing.length > 0 && `Passt nicht ins Gitter: ${ws.missing.map((i) => `„${words[i]}“`).join(', ')}. Größer stellen oder kürzere Wörter nehmen (2 bis ${size} Buchstaben).`,
                ws.twice.length > 0 && `Doppelt, nur einmal im Gitter: ${ws.twice.map((i) => `„${words[i]}“`).join(', ')}.`,
              ]
                .filter(Boolean)
                .join(' ')}
        </EditNote>
      )}
    </div>
  );
}

/** Width of a material block in px (12 columns, 16 px gaps, 673 px of content). */
const blockWidth = (span: number) => Math.round((689 * Math.min(12, Math.max(1, span))) / 12 - 16);

/** Diagramm: a Klimadiagramm after Walter and Lieth, bars or a line; to draw, empty axes and the values as a table. */
export function ChartBlock({ block, target, editing = false }: { block: Block; target(key: string): string; editing?: boolean }) {
  const p = block.props;
  const { solutions } = useContext(SheetModeContext);
  const lang = useSheetLang();
  const kind = str(p.kind);
  const data = chartRows(p.values).slice(0, 24);
  const bad = unreadable(p.values);
  const draw = str(p.mode) === 'zeichnen';
  const shown = !draw || solutions !== 'hidden';
  const ghost = draw ? answerClass(solutions) : '';
  const w = blockWidth(block.span);
  const h = Math.min(420, Math.max(140, num(p.height, 230)));
  const klima = kind === 'klima';
  const stats = klima ? climateStats(data) : null;
  const unit = klima ? '' : str(p.unit).trim();
  return (
    <div className={'ws-chart' + (klima ? ' is-klima' : '')}>
      <div className="ws-chart-head">
        {stats && <span className="ws-chart-stat">{stats.mean != null && shown ? `${formatNum(stats.mean, lang, 1, true)} °C` : ''}</span>}
        <Editable as="span" className="ws-chart-title" target={target('title')} value={str(p.title)}>
          <Marked text={typo(str(p.title), lang)} />
        </Editable>
        {stats && <span className="ws-chart-stat is-right">{stats.sum != null && shown ? `${formatNum(stats.sum, lang, 0)} mm` : ''}</span>}
      </div>
      <ChartSvg data={data} kind={klima ? 'klima' : kind === 'linie' ? 'linie' : 'saeulen'} w={w} h={h} shown={shown} ghost={ghost} unit={unit} lang={lang} label={str(p.title)} />
      {draw && <ValueTable data={data} klima={klima} unit={unit} lang={lang} w={w} />}
      {str(p.source).trim() && <div className="ws-source">{str(p.source)}</div>}
      {!data.length && <EditNote editing={editing}>{klima ? 'Noch keine Werte: je Monat eine Zeile „Monat | °C | mm“.' : 'Noch keine Werte: je Zeile „Beschriftung | Wert“.'}</EditNote>}
      {chartRows(p.values).length > 24 && <EditNote editing={editing}>Höchstens 24 Werte; die weiteren fehlen im Diagramm.</EditNote>}
      {bad.length > 0 && (
        <EditNote editing={editing}>
          Ohne lesbare Zahl: „{bad.slice(0, 3).join('“, „')}“{bad.length > 3 ? ' …' : ''}. Zahlen bitte wie 2,1 oder −3.
        </EditNote>
      )}
    </div>
  );
}

/** The diagram itself, for the sheet and for slides: drawn at the size of the sheet, the viewBox scales it. */
export function ChartSvg({ data, kind, w, h, shown = true, ghost = '', unit = '', lang, label }: { data: ChartRow[]; kind: ChartKind; w: number; h: number; shown?: boolean; ghost?: string; unit?: string; lang: 'de' | 'en'; label: string }) {
  return (
    <svg className="ws-chart-svg" viewBox={`0 0 ${w} ${h}`} width="100%" role="img" aria-label={label.trim() || (lang === 'en' ? 'Chart' : 'Diagramm')}>
      {kind === 'klima' ? <Klima data={data} w={w} h={h} shown={shown} ghost={ghost} lang={lang} /> : <Values data={data} w={w} h={h} shown={shown} ghost={ghost} line={kind === 'linie'} unit={unit} lang={lang} />}
    </svg>
  );
}

/** A slide has no kind of its own: three columns (Monat | °C | mm) make a Klimadiagramm, two make bars. */
export const chartKindOf = (data: ChartRow[]): ChartKind => (data.some((r) => r.values.length >= 2) ? 'klima' : 'saeulen');

interface PlotProps {
  data: ChartRow[];
  w: number;
  h: number;
  shown: boolean;
  ghost: string;
  lang: 'de' | 'en';
}

/** Font sizes of the labels under the x axis (the smaller one from 9 labels on). */
const LABEL_SIZE = 10.5;
const LABEL_SMALL = 9;

/**
 * The labels under the x axis and the left margin they need: slanted labels hang down to the left of their place, so
 * the first one may need more room than the axis numbers.
 */
function xLayout(data: ChartRow[], left: number, right: number, w: number, size: number): { L: number; labels: AxisLabels } {
  const names = data.map((r) => r.label);
  const n = Math.max(1, data.length);
  const lay = (L: number) => axisLabels(names, (w - L - right) / n, size);
  let labels = lay(left);
  let L = left;
  if (labels.angle && names.length) {
    const slot = (w - L - right) / n;
    const first = textWidth(labels.lines[0][0], size) * Math.SQRT1_2;
    L = Math.min(w / 3, Math.max(left, first - slot / 2 + 4));
    labels = lay(L);
  }
  return { L, labels: { ...labels, height: Math.min(labels.height, 110) } };
}

/** The labels under the x axis: level on one or two lines, or slanted (see axisLabels). */
function XLabels({ layout, cx, top, size }: { layout: AxisLabels; cx: (i: number) => number; top: number; size: number }) {
  return (
    <>
      {layout.lines.map((lines, i) => {
        if (i % layout.every) return null;
        const x = cx(i);
        if (layout.angle) {
          const y = top + size * 0.9 + 2;
          return (
            <text key={i} className="ws-chart-label" style={{ fontSize: size }} x={x} y={y} textAnchor="end" transform={`rotate(-45 ${x} ${y})`}>
              {lines[0]}
            </text>
          );
        }
        return (
          <text key={i} className="ws-chart-label" style={{ fontSize: size }} x={x} y={top + size + 3.5} textAnchor="middle">
            {lines.map((l, k) => (
              <tspan key={k} x={x} dy={k ? size * 1.15 : 0}>
                {l}
              </tspan>
            ))}
          </text>
        );
      })}
    </>
  );
}

function Klima({ data, w, h, shown, ghost, lang }: PlotProps) {
  const { lo, hi, tempHi, compress } = climateAxis(data);
  const n = Math.max(1, data.length);
  const size = LABEL_SIZE;
  const R = 40;
  const T = 24;
  const { L, labels } = xLayout(data, 34, R, w, size);
  const B = labels.height;
  const pw = w - L - R;
  const ph = h - T - B;
  const y = (u: number) => T + ((hi - u) / (hi - lo)) * ph;
  const cx = (i: number) => L + ((i + 0.5) * pw) / n;
  const bw = Math.min(18, (pw / n) * 0.62);
  const temps = data.map((r, i) => (r.values[0] != null ? `${cx(i)},${y(r.values[0])}` : null)).filter(Boolean);
  return (
    <>
      {ticksOf(lo, hi, 10).map((u) => (
        <g key={u}>
          <line className={'ws-chart-grid' + (u === 0 ? ' is-zero' : '')} x1={L} x2={w - R} y1={y(u)} y2={y(u)} />
          {u <= tempHi && (
            <text className="ws-chart-tick is-temp" x={L - 5} y={y(u) + 3.5} textAnchor="end">
              {formatNum(u, lang, 0)}
            </text>
          )}
          {u >= 0 && (
            <text className="ws-chart-tick is-rain" x={w - R + 5} y={y(u) + 3.5}>
              {formatNum(rainOfScale(u, compress), lang, 0)}
            </text>
          )}
        </g>
      ))}
      <text className="ws-chart-unit is-temp" x={L - 5} y={9} textAnchor="end">
        °C
      </text>
      <text className="ws-chart-unit is-rain" x={w - R + 5} y={9}>
        mm
      </text>
      <line className="ws-chart-axis is-temp" x1={L} x2={L} y1={T} y2={h - B} />
      <line className="ws-chart-axis is-rain" x1={w - R} x2={w - R} y1={T} y2={h - B} />
      <XLabels layout={labels} cx={cx} top={h - B} size={size} />
      {shown && (
        <g className={'ws-chart-data' + ghost}>
          {data.map((r, i) =>
            r.values[1] != null && r.values[1] > 0 ? <rect key={i} className="ws-chart-bar is-rain" x={cx(i) - bw / 2} y={y(rainOnScale(r.values[1], compress))} width={bw} height={y(0) - y(rainOnScale(r.values[1], compress))} /> : null,
          )}
          <polyline className="ws-chart-line is-temp" points={temps.join(' ')} />
          {data.map((r, i) => (r.values[0] != null ? <circle key={i} className="ws-chart-dot is-temp" cx={cx(i)} cy={y(r.values[0])} r={2.4} /> : null))}
        </g>
      )}
    </>
  );
}

function Values({ data, w, h, shown, ghost, line, unit, lang }: PlotProps & { line: boolean; unit: string }) {
  const { lo, hi, step } = valueAxis(data.map((r) => r.values[0] ?? null));
  // Without values the axis has no numbers: an empty frame to draw in.
  const ticks = data.length ? ticksOf(lo, hi, step) : [];
  const n = Math.max(1, data.length);
  const size = n > 8 ? LABEL_SMALL : LABEL_SIZE;
  const R = 8;
  const T = unit ? 18 : 8;
  const { L, labels } = xLayout(data, Math.max(30, Math.max(...ticks.map((t) => formatNum(t, lang, 2).length)) * 6.5 + 10), R, w, size);
  const B = labels.height;
  const pw = w - L - R;
  const ph = h - T - B;
  const y = (v: number) => T + ((hi - v) / (hi - lo)) * ph;
  const cx = (i: number) => L + ((i + 0.5) * pw) / n;
  const bw = Math.min(42, (pw / n) * 0.62);
  const pts = data.map((r, i) => (r.values[0] != null ? `${cx(i)},${y(r.values[0])}` : null)).filter(Boolean);
  return (
    <>
      {ticks.map((t) => (
        <g key={t}>
          <line className={'ws-chart-grid' + (t === 0 ? ' is-zero' : '')} x1={L} x2={w - R} y1={y(t)} y2={y(t)} />
          <text className="ws-chart-tick" x={L - 5} y={y(t) + 3.5} textAnchor="end">
            {formatNum(t, lang, 2)}
          </text>
        </g>
      ))}
      {unit && (
        <text className="ws-chart-unit" x={L - 5} y={10} textAnchor="start">
          {unit}
        </text>
      )}
      <line className="ws-chart-axis" x1={L} x2={L} y1={T} y2={h - B} />
      {!data.length && <line className="ws-chart-axis" x1={L} x2={w - R} y1={h - B} y2={h - B} />}
      <XLabels layout={labels} cx={cx} top={h - B} size={size} />
      {shown && (
        <g className={'ws-chart-data' + ghost}>
          {line ? (
            <>
              <polyline className="ws-chart-line" points={pts.join(' ')} />
              {data.map((r, i) => (r.values[0] != null ? <circle key={i} className="ws-chart-dot" cx={cx(i)} cy={y(r.values[0])} r={2.8} /> : null))}
            </>
          ) : (
            data.map((r, i) => {
              const v = r.values[0];
              if (v == null) return null;
              return <rect key={i} className="ws-chart-bar" x={cx(i) - bw / 2} y={Math.min(y(v), y(0))} width={bw} height={Math.abs(y(0) - y(v))} />;
            })
          )}
        </g>
      )}
    </>
  );
}

/** Size of the table's text on the largest sheet font (Klasse 5–6), bold as in its head, for splitting it before it
 *  gets too wide. */
const TABLE_SIZE = 10.5 * (16 / 14) * 1.1;

/** The values to draw from, as a table under the empty axes; a wide one in several rows of tables. */
function ValueTable({ data, klima, unit, lang, w }: { data: ChartRow[]; klima: boolean; unit: string; lang: 'de' | 'en'; w: number }) {
  const heads = klima ? ['°C', 'mm'] : [unit || (lang === 'en' ? 'Value' : 'Wert')];
  const value = (r: ChartRow, k: number) => (r.values[k] != null ? formatNum(r.values[k]!, lang, 2) : '');
  const headWidth = Math.max(...heads.map((s) => textWidth(s, TABLE_SIZE))) + 16;
  const per = columnsPerTable(
    data.flatMap((r) => [r.label, ...heads.map((_, k) => value(r, k))]),
    w - headWidth,
    TABLE_SIZE,
  );
  const parts = Math.max(1, Math.ceil(data.length / per));
  const size = Math.ceil(data.length / parts);
  const chunks = Array.from({ length: parts }, (_, c) => data.slice(c * size, (c + 1) * size));
  return (
    <>
      {chunks.map((part, c) => {
        // Every table has the columns of the first, so the rows line up.
        const template = { gridTemplateColumns: `minmax(${Math.round(headWidth)}px, auto) repeat(${Math.max(1, size)}, minmax(0, 1fr))` };
        const line = (label: string, k: number) => (
          <div key={k} className="ws-chart-row" style={template}>
            <span className="ws-chart-row-head">{label}</span>
            {part.map((r, i) => (
              <span key={i}>{value(r, k)}</span>
            ))}
          </div>
        );
        return (
          <div key={c} className="ws-chart-table">
            <div className="ws-chart-row is-head" style={template}>
              <span />
              {part.map((r, i) => (
                <span key={i}>{r.label}</span>
              ))}
            </div>
            {heads.map((h, k) => line(h, k))}
          </div>
        );
      })}
    </>
  );
}
