// A task as students do it on a device: the frame of the sheet (number, stars, instruction, help) with inputs instead
// of blanks. Practice shows right and wrong after "Prüfen"; the solution can be shown after a check.
import { useState, type ReactNode } from 'react';
import { Check, X } from 'lucide-react';
import { Icon } from '../icons';
import { warmupRows } from '../model/abruf';
import { exampleRows } from '../model/beispiel';
import { jumble, statements } from '../model/language';
import { crosswordClues, printedSteps, sortCards, timelineEntries, timelineView } from '../model/moreTasks';
import { tableCells } from '../model/tabelle';
import { lines, num, richParts, rows, segments, str } from '../model/text';
import type { Block } from '../model/types';
import { Marked } from '../sheet/parts';
import { typo } from '../sheet/lang';
import { TaskRail } from '../sheet/TaskRail';
import { useImageUrl } from '../storage/images';
import { SORT_BOTH, taskSlots, type Answers, type Slot, type WordBank } from '../share/grade';
import type { StudentText } from './text';

export interface TaskProps {
  block: Block;
  num: number;
  answers: Answers;
  onAnswer(key: string, value: string): void;
  /** After a check: slot key → right (true), wrong (false), not graded (null). */
  marks: Record<string, boolean | null> | null;
  /** Show the expected answers next to the wrong ones. */
  reveal: boolean;
  locked: boolean;
  lang: 'de' | 'en';
  help: boolean;
  /** Words to choose from for the typed slots, when the handout has them. */
  bank?: WordBank;
  t: StudentText;
}

type Ctx = Omit<TaskProps, 'block' | 'num' | 'help' | 't' | 'bank'> & { slots: Map<string, Slot>; t: StudentText; bank?: WordBank };

/** Text for places that cannot show bold or marks (choices in a list). */
const plain = (s: string) => richParts(s).map((p) => p.text).join('');

const state = (c: Ctx, key: string) => {
  const m = c.marks?.[key];
  return m === true ? ' is-right' : m === false ? ' is-wrong' : '';
};

/** Right or wrong after a check as a sign, not only as a colour: not everyone tells red from green. */
function Verdict({ c, k }: { c: Ctx; k: string }) {
  const m = c.marks?.[k];
  if (typeof m !== 'boolean') return null;
  return (
    <span className={'st-verdict' + (m ? ' is-right' : ' is-wrong')} role="img" aria-label={m ? c.t.markRight : c.t.markWrong}>
      <Icon icon={m ? Check : X} size={16} />
    </span>
  );
}

/** The sign after a check and, after "Lösung zeigen", the expected answer next to a wrong slot. */
function Expected({ c, k }: { c: Ctx; k: string }) {
  return (
    <>
      <Verdict c={c} k={k} />
      <Solution c={c} k={k} />
    </>
  );
}

function Solution({ c, k }: { c: Ctx; k: string }) {
  const slot = c.slots.get(k);
  if (!c.reveal || !slot?.expected || c.marks?.[k] !== false) return null;
  const text =
    slot.kind === 'choice' || slot.kind === 'multi'
      ? slot.expected
          .split('|')
          .map((v) => slot.options?.find((o) => o.v === v)?.l ?? v)
          .join(', ')
      : slot.expected;
  return <span className="st-expected">{text}</span>;
}

function TextInput({ c, k, wide = false, area = false }: { c: Ctx; k: string; wide?: boolean; area?: boolean }) {
  if (!area && c.bank?.slots.includes(k)) return <WordPick c={c} k={k} wide={wide} />;
  const props = {
    className: 'st-input' + (wide ? ' is-wide' : '') + state(c, k),
    value: c.answers[k] ?? '',
    disabled: c.locked,
    spellCheck: false,
    autoCapitalize: 'off',
    autoCorrect: 'off',
    lang: c.lang,
    'aria-label': c.slots.get(k)?.label,
    onChange: (e: { target: { value: string } }) => c.onAnswer(k, e.target.value),
  } as const;
  return (
    <>
      {area ? (
        <textarea {...props} rows={4} placeholder={c.t.write} />
      ) : (
        // A gap grows with what is typed (in a test there is no solution to measure it by).
        <input {...props} style={wide ? undefined : { width: `${Math.min(28, Math.max(7, (c.slots.get(k)?.expected.length ?? 0) + 2, (c.answers[k] ?? '').length + 2))}ch` }} />
      )}
      <Expected c={c} k={k} />
    </>
  );
}

/** A gap to fill by choosing from the words of the task, so a typo or another word does not count as wrong. */
function WordPick({ c, k, wide }: { c: Ctx; k: string; wide: boolean }) {
  const given = c.answers[k] ?? '';
  const words = c.bank!.words;
  return (
    <>
      <select
        className={'st-select st-pick' + (wide ? ' is-wide' : '') + state(c, k)}
        value={given}
        disabled={c.locked}
        aria-label={c.slots.get(k)?.label}
        onChange={(e) => c.onAnswer(k, e.target.value)}
      >
        <option value="">{c.t.choose}</option>
        {/* Something typed before the handout had choices stays visible. */}
        {given && !words.includes(given) && <option value={given}>{given}</option>}
        {words.map((w) => (
          <option key={w} value={w}>
            {plain(typo(w, c.lang))}
          </option>
        ))}
      </select>
      <Expected c={c} k={k} />
    </>
  );
}

function Choices({ c, k, multi = false, labels }: { c: Ctx; k: string; multi?: boolean; labels?: Record<string, string> }) {
  const slot = c.slots.get(k)!;
  const chosen = (c.answers[k] ?? '').split('|').filter(Boolean);
  const pick = (v: string) => {
    if (c.locked) return;
    const next = multi ? (chosen.includes(v) ? chosen.filter((x) => x !== v) : [...chosen, v]) : [v];
    c.onAnswer(k, next.join('|'));
  };
  const want = slot.expected.split('|');
  return (
    <div className="st-choices" role={multi ? 'group' : 'radiogroup'} aria-label={slot.label}>
      {slot.options!.map((o) => {
        const on = chosen.includes(o.v);
        // After a check: the chosen ones right or wrong; with the solution, also the missed right ones.
        const mark = c.marks && c.marks[k] !== null ? (on ? (want.includes(o.v) ? ' is-right' : ' is-wrong') : c.reveal && want.includes(o.v) ? ' is-missed' : '') : '';
        return (
          <button key={o.v} type="button" role={multi ? 'checkbox' : 'radio'} aria-checked={on} className={'st-choice' + (on ? ' is-on' : '') + mark} onClick={() => pick(o.v)} disabled={c.locked}>
            <span className={'st-box' + (multi ? '' : ' is-round')}>{on && <Icon icon={mark === ' is-wrong' ? X : Check} size={14} />}</span>
            <span><Marked text={typo(labels?.[o.v] ?? o.l, c.lang)} /></span>
          </button>
        );
      })}
    </div>
  );
}

/** Words to put in order: tap the parts; tapping a placed part takes it back. */
function OrderParts({ c, k }: { c: Ctx; k: string }) {
  const slot = c.slots.get(k)!;
  const parts = slot.options!;
  const [picked, setPicked] = useState<string[]>(() => {
    // Rebuild the taps from a stored sentence (after reloading the page).
    const given = c.answers[k] ?? '';
    if (!given) return [];
    const left = [...parts];
    const out: string[] = [];
    for (const w of given.split(' ')) {
      const i = left.findIndex((p) => p.l === w);
      if (i >= 0) out.push(left.splice(i, 1)[0].v);
    }
    return out;
  });
  const set = (next: string[]) => {
    setPicked(next);
    c.onAnswer(k, next.map((v) => parts.find((p) => p.v === v)!.l).join(' '));
  };
  return (
    <div className="st-order">
      <div className={'st-order-line' + state(c, k)}>
        {picked.length === 0 && <span className="st-order-hint">{c.t.order}</span>}
        {picked.map((v) => (
          <button key={v} type="button" className="st-part is-placed" disabled={c.locked} onClick={() => set(picked.filter((x) => x !== v))}>
            {parts.find((p) => p.v === v)!.l}
          </button>
        ))}
      </div>
      <div className="st-order-pool">
        {parts
          .filter((p) => !picked.includes(p.v))
          .map((p) => (
            <button key={p.v} type="button" className="st-part" disabled={c.locked} onClick={() => set([...picked, p.v])}>
              {p.l}
            </button>
          ))}
        {picked.length > 0 && !c.locked && (
          <button type="button" className="st-part-reset" onClick={() => set([])}>
            {c.t.reset}
          </button>
        )}
      </div>
      <Expected c={c} k={k} />
    </div>
  );
}

/** A number to choose (Reihenfolge): the options of the slot in a list. */
function NumberPick({ c, k }: { c: Ctx; k: string }) {
  const slot = c.slots.get(k)!;
  return (
    <>
      <select className={'st-select st-num' + state(c, k)} value={c.answers[k] ?? ''} disabled={c.locked} aria-label={`${c.t.stepNumber}: ${slot.label}`} onChange={(e) => c.onAnswer(k, e.target.value)}>
        <option value="">–</option>
        {slot.options!.map((o) => (
          <option key={o.v} value={o.v}>
            {o.l}
          </option>
        ))}
      </select>
      <Expected c={c} k={k} />
    </>
  );
}

/** A line of text with its gaps as inputs; `prefix` keys the gaps (g0, g1 … over the whole text). */
function GapLine({ c, text, start, prefix }: { c: Ctx; text: string; start: number; prefix: string }) {
  let i = start;
  return <>{segments(text).map((s, k) => (s.blank ? <TextInput key={k} c={c} k={`${prefix}${i++}`} /> : <Marked key={k} text={typo(s.text, c.lang)} />))}</>;
}

function Picture({ id, emoji }: { id: string; emoji: string }) {
  const img = useImageUrl(id);
  if (img.status === 'ready') return <img className="st-pic" src={img.url} alt="" />;
  return <span className="st-pic is-emoji">{emoji}</span>;
}

function Body({ block, c }: { block: Block; c: Ctx }): ReactNode {
  const p = block.props;
  switch (block.type) {
    case 'gap': {
      let n = 0;
      return (
        <div className="st-gap">
          {str(p.text)
            .split('\n')
            .map((line, k) => {
              const start = n;
              n += segments(line).filter((s) => s.blank).length;
              return (
                <p key={k}>
                  <GapLine c={c} text={line} start={start} prefix="g" />
                </p>
              );
            })}
        </div>
      );
    }
    case 'mc':
      return <Choices c={c} k="a" multi={c.slots.get('a')?.kind === 'multi'} />;
    case 'truefalse':
      return (
        <div className="st-rows">
          {statements(str(p.items)).map((s, i) => (
            <div key={i} className="st-row">
              <div className="st-row-text"><Marked text={typo(s.text, c.lang)} /></div>
              <Choices c={c} k={`s${i}`} />
            </div>
          ))}
        </div>
      );
    case 'match': {
      const left = lines(p.left);
      return (
        <div className="st-match">
          <ol className="st-match-left">
            {left.map((l, i) => (
              <li key={i}>
                <b>{i + 1}</b> <Marked text={typo(l, c.lang)} />
              </li>
            ))}
          </ol>
          <div className="st-rows">
            {lines(p.right).map((r, j) => {
              const k = `m${j}`;
              return (
                <label key={j} className="st-row">
                  <span className="st-row-text"><Marked text={typo(r, c.lang)} /></span>
                  <select className={'st-select' + state(c, k)} value={c.answers[k] ?? ''} disabled={c.locked} onChange={(e) => c.onAnswer(k, e.target.value)}>
                    <option value="">{c.t.choose}</option>
                    {left.map((l, i) => (
                      <option key={i} value={String(i + 1)}>
                        {i + 1} · {plain(l)}
                      </option>
                    ))}
                  </select>
                  <Expected c={c} k={k} />
                </label>
              );
            })}
          </div>
        </div>
      );
    }
    case 'table': {
      const cols = lines(p.cols);
      const cells = tableCells(p);
      return (
        <div className="st-table-wrap">
          <table className="st-table">
            {cols.length > 0 && (
              <thead>
                <tr>
                  {cols.map((col, k) => (
                    <th key={k}>{col}</th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody>
              {lines(p.rows).map((r, k) => (
                <tr key={k}>
                  <th>{r}</th>
                  {cols.slice(1).map((_, j) => (
                    <td key={j} className={cells[k][j].open ? undefined : 'is-given'}>
                      {/* Words around a gap stay beside its field. */}
                      {cells[k][j].given && <Marked text={typo(cells[k][j].given.replace(/\[\[[^\]\n]*\]\]|_{3,}/g, '').trim(), c.lang)} />}
                      {cells[k][j].open && <TextInput c={c} k={`t${k}-${j}`} wide />}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    case 'warmup':
      return (
        <div className="st-rows">
          {warmupRows(p.items).map((r, i) => (
            <div key={i} className="st-row">
              <div className="st-row-text">
                <Marked text={typo(r.q, c.lang)} />
                {r.where && <small className="st-where"> {r.where}</small>}
              </div>
              <TextInput c={c} k={`q${i}`} wide area={c.slots.get(`q${i}`)?.kind === 'free'} />
            </div>
          ))}
        </div>
      );
    case 'example':
      return (
        <div className="st-ex">
          {(['given', 'own'] as const).map((side) => (
            <section key={side} className={side === 'own' ? 'is-own' : undefined}>
              <b>{side === 'own' ? c.t.yourTurn : c.t.example}</b>
              <p><Marked text={typo(str(p[side]), c.lang)} /></p>
              <ol>
                {exampleRows(p).map((r, i) => (
                  <li key={i}>
                    {r.head && <span className="st-ex-head"><Marked text={typo(r.head, c.lang)} /></span>}
                    <span>{side === 'own' ? <GapLine c={c} text={r.yours} start={0} prefix={`e${i}-`} /> : <Marked text={typo(r.done, c.lang)} />}</span>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      );
    case 'open':
      return <TextInput c={c} k="a" wide area />;
    case 'mediation':
      return (
        <>
          <div className="st-source"><Marked text={typo(str(p.source), 'de')} /></div>
          <TextInput c={c} k="a" wide area />
        </>
      );
    case 'writing':
      return (
        <>
          {lines(p.starters).length > 0 && (
            <ul className="st-starters">
              {lines(p.starters).map((s, k) => (
                <li key={k}><Marked text={typo(s, c.lang)} /> …</li>
              ))}
            </ul>
          )}
          <TextInput c={c} k="a" wide area />
          {lines(p.checklist).length > 0 && (
            <ul className="st-checklist">
              {lines(p.checklist).map((s, k) => (
                <li key={k}>☐ <Marked text={typo(s, c.lang)} /></li>
              ))}
            </ul>
          )}
        </>
      );
    case 'jumble':
      return (
        <div className="st-rows">
          {lines(p.items).map((line, i) => (
            <OrderParts key={`${i}:${jumble(line).parts.join('/')}`} c={c} k={`j${i}`} />
          ))}
        </div>
      );
    case 'transform':
      return (
        <div className="st-rows">
          {rows(p.items).map(([source = '', target = ''], i) => (
            <div key={i} className="st-row is-stack">
              <div className="st-row-text">
                <Marked text={typo(source, c.lang)} /> {target && <span className="st-target">→ {target}</span>}
              </div>
              <TextInput c={c} k={`x${i}`} wide />
            </div>
          ))}
        </div>
      );
    case 'foldtest':
      return (
        <div className="st-rows">
          {rows(p.rows).map(([given = ''], i) => (
            <div key={i} className="st-row">
              <div className="st-row-text"><Marked text={given} /></div>
              <TextInput c={c} k={`f${i}`} />
            </div>
          ))}
        </div>
      );
    case 'picvocab': {
      const pics = str(p.pics).split('\n');
      return (
        <div className="st-pics" style={{ gridTemplateColumns: `repeat(${Math.min(num(p.cols, 3), 3)}, minmax(0, 1fr))` }}>
          {rows(p.items).map(([emoji = ''], i) => (
            <div key={i} className="st-pic-card">
              <Picture id={(pics[i] ?? '').trim()} emoji={emoji} />
              <TextInput c={c} k={`p${i}`} wide />
            </div>
          ))}
        </div>
      );
    }
    case 'wordweb':
      return (
        <div className="st-web">
          <div className="st-web-center">{str(p.center)}</div>
          {rows(p.branches).map(([head = '', words = ''], i) => (
            <div key={i} className="st-row is-stack">
              <b>{head}</b>
              <div className="st-web-words">
                {words
                  .split(',')
                  .map((w) => w.trim())
                  .map((w, k) =>
                    segments(w).some((s) => s.blank) ? (
                      <TextInput key={k} c={c} k={`w${i}-${k}`} />
                    ) : (
                      <span key={k} className="st-word">
                        {w}
                      </span>
                    ),
                  )}
              </div>
            </div>
          ))}
        </div>
      );
    case 'syntax': {
      const cols = lines(p.cols);
      return (
        <div className="st-table-wrap">
          <table className="st-table">
            <thead>
              <tr>
                {cols.map((col, k) => (
                  <th key={k}>{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows(p.rows).map((cells, i) => (
                <tr key={i}>
                  {cells.map((cell, k) => (
                    <td key={k}>{cell === '' || segments(cell).some((s) => s.blank) ? <TextInput c={c} k={`y${i}-${k}`} wide /> : <Marked text={cell} />}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    case 'order':
      return (
        <div className="st-rows">
          {printedSteps(p, block.id + str(p.mix)).map((s, k) => (
            <div key={k} className="st-row st-step">
              {s.given ? <span className="st-num is-given">{s.pos}</span> : <NumberPick c={c} k={`o${k}`} />}
              <div className="st-row-text">{str(p.code) === '1' ? <code className="st-code-line">{s.text}</code> : <Marked text={typo(s.text, c.lang)} />}</div>
            </div>
          ))}
        </div>
      );
    case 'sort': {
      const several = c.slots.get('k0')?.kind === 'multi';
      return (
        <div className="st-rows">
          {sortCards(lines(p.groups).slice(0, 4), p.items).map((card, i) => (
            <div key={i} className="st-row">
              <div className="st-row-text">
                <Marked text={typo(card.text, c.lang)} />
              </div>
              <Choices c={c} k={`k${i}`} multi={several} labels={{ [SORT_BOTH]: c.t.both }} />
            </div>
          ))}
        </div>
      );
    }
    case 'timeline': {
      let n = 0;
      return (
        <div className="st-rows st-timeline">
          {timelineView(timelineEntries(p.items), str(p.mode), '').entries.map((e, k) => {
            const start = n;
            const inTime = segments(e.time).filter((s) => s.blank).length;
            n += inTime + segments(e.event).filter((s) => s.blank).length;
            return (
              <div key={k} className="st-row st-tl-row">
                <span className="st-tl-time">
                  <GapLine c={c} text={e.time} start={start} prefix="l" />
                </span>
                <span className="st-row-text">
                  <GapLine c={c} text={e.event} start={start + inTime} prefix="l" />
                </span>
              </div>
            );
          })}
        </div>
      );
    }
    case 'profile': {
      let n = 0;
      return (
        <div className="st-table-wrap">
          {str(p.title).trim() && <div className="st-profile-title">{str(p.title)}</div>}
          <table className="st-table">
            <tbody>
              {rows(p.rows).map(([label = '', ...rest], k) => {
                const value = rest.join(' | ').trim();
                const start = n;
                n += segments(value).filter((s) => s.blank).length;
                return (
                  <tr key={k}>
                    <th>
                      <Marked text={typo(label, c.lang)} />
                    </th>
                    <td>{!value ? <TextInput c={c} k={`r${k}`} wide /> : <GapLine c={c} text={value} start={start} prefix="p" />}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      );
    }
    case 'crossword': {
      const clues = crosswordClues(p);
      const list = (down: boolean) => {
        const these = clues.filter((x) => x.down === down);
        return (
          these.length > 0 && (
            <div className="st-cw">
              <b className="st-cw-head">{down ? c.t.down : c.t.across}</b>
              {these.map((x) => (
                <div key={x.index} className="st-row">
                  <div className="st-row-text">
                    <b className="st-cw-num">{x.num}</b> <Marked text={typo(x.clue || '…', c.lang)} /> <span className="st-cw-len">({c.t.letters(x.len)})</span>
                  </div>
                  <TextInput c={c} k={`c${x.index}`} />
                </div>
              ))}
            </div>
          )
        );
      };
      return (
        <div className="st-rows">
          {list(false)}
          {list(true)}
        </div>
      );
    }
    default:
      return <p className="st-paper">{c.t.paper}</p>;
  }
}

export function Task({ block, num: n, help, t, bank, ...rest }: TaskProps) {
  const p = block.props;
  const slots = new Map(taskSlots(block).map((s) => [s.key, s]));
  const c: Ctx = { ...rest, slots, t, bank };
  const helpText = str(p.help).trim();
  return (
    <div className="ws-task st-task">
      <TaskRail block={block} lang={rest.lang}>
        {n}
      </TaskRail>
      <div className="ws-task-main">
        <div className="ws-task-head">
          <div className="ws-prompt"><Marked text={typo(str(p.prompt), rest.lang)} /></div>
        </div>
        {helpText && help && (
          <div className="ws-help" lang="de">
            <Marked text={typo(helpText, 'de')} />
          </div>
        )}
        <div className="st-body">
          <Body block={block} c={c} />
        </div>
        {str(p.tip).trim() && <Tip text={str(p.tip)} />}
      </div>
    </div>
  );
}

/** The tip of a task, folded away until asked for. */
function Tip({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="st-tip">
      <button type="button" className="st-link" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        💡 Tipp
      </button>
      {open && <p>{text}</p>}
    </div>
  );
}

/** Right/wrong icon for a result line. */
