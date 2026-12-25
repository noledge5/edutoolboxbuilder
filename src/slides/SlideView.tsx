// One slide at its full size (1920 × 1080), after the design's slide reference. The caller scales it.
import { Fragment, type CSSProperties, type ReactNode } from 'react';
import { Check, Hand, Lightbulb, MessagesSquare, Star, Timer, User, Users, UsersRound } from 'lucide-react';
import { Icon } from '../icons';
import { labelPin, partSteps, shownItems, SORT_AT, SORT_PICK, sortGroups, sortMixed, workSteps, type Slide, type SlideAnim, type SlideDesign } from '../model/slides';
import { chartRows, climateStats, formatNum } from '../model/chart';
import { errorParts } from '../model/moreTasks';
import { chartKindOf, ChartSvg } from '../sheet/MoreBlocks';
import { THEMES, WORK_FORMS_EN } from '../model/themes';
import type { Lang, WorkForm } from '../model/types';
import { typo } from '../sheet/lang';
import { themeVars } from '../sheet/SheetPage';
import { lookClasses, typeClass, type Look } from '../model/look';
import { useImageUrl } from '../storage/images';
import { topicIcon } from '../topicIcons';
import { ElementView } from './elements';
import { partCss } from '../model/partstyle';
import { Rich } from './Rich';

export { Rich };

export const SLIDE_W = 1920;
export const SLIDE_H = 1080;

/** What all slides of a lesson share. */
export interface SlideContext {
  /** The look of the slides (fonts, background, bars, boxes). */
  design: SlideDesign;
  /** Subject design, used with the design "Organisch". */
  look?: Look | null;
  icon: string;
  lang: Lang;
  /** Header bar line: "Der Treibhauseffekt · Klasse 9 · Stunde 2" */
  kicker: string;
  /** Title slide line: "Klasse 9 · Modul 1: Das Klima kippt · Stunde 2" */
  titleKicker: string;
  footer: string;
}

interface SlideViewProps {
  slide: Slide;
  /** Slide number in the footer. */
  number: number;
  ctx: SlideContext;
  /**
   * Presenting: the clicks so far on this slide; what comes later is hidden, what just came is animated.
   * null shows everything (editing, printing, thumbnails).
   */
  step: number | null;
  /** Editing: answers that come on a click are pale, entries that come on a click show their click number. */
  edit?: boolean;
  /** Presenting: videos play. */
  live?: boolean;
  /** Printing: videos become a QR code. */
  print?: boolean;
  /** Handout for the class: solutions that come on a click stay blank. */
  noAnswers?: boolean;
  /** Presenting: answers, gaps and covers tapped open before their click (see `nextStep`). */
  opened?: ReadonlySet<string>;
  /** Presenting a vote: hands counted per box. */
  votes?: Record<number, number>;
  /** PowerPoint export with clicks: covers stay (they go on their click in PowerPoint). */
  keepCovers?: boolean;
  style?: CSSProperties;
}

const NO_KEYS: ReadonlySet<string> = new Set();

/** The icon of a work form. */
export const formIcon = (form: WorkForm | '') => (form === 'allein' ? User : form === 'zu zweit' ? Users : form === 'Gruppe' ? UsersRound : form === 'Plenum' ? MessagesSquare : User);

const TEXT = {
  de: { question: 'Leitfrage', note: 'Hinweis', solution: 'Lösung', minutes: 'Minuten', votes: 'Hände', evaluation: 'Auswertung' },
  en: { question: 'Key question', note: 'Note', solution: 'Solution', minutes: 'minutes', votes: 'hands', evaluation: 'What it shows' },
};

function Header({ slide, ctx, edit }: { slide: Slide; ctx: SlideContext; edit: boolean }) {
  const en = ctx.lang === 'en';
  const form = slide.form ? (en ? WORK_FORMS_EN[slide.form] : slide.form) : '';
  const formText = slide.layout === 'work' ? '' : [form, slide.minutes ? `${slide.minutes} min` : ''].filter(Boolean).join(' · ');
  return (
    <div className="sl-bar" data-om-raster={ctx.look && ctx.design === 'organisch' ? '' : undefined}>
      <div className="sl-bar-icon">
        <Icon icon={topicIcon(ctx.icon)} size={36} />
      </div>
      <div className="sl-bar-kicker">{ctx.kicker}</div>
      {slide.phase && (
        <div className="sl-phase" {...(edit ? { 'data-edit': 'phase' } : {})}>
          {slide.phase}
        </div>
      )}
      {formText && (
        <div className="sl-form">
          {slide.form && <Icon icon={formIcon(slide.form)} size={24} />}
          {formText}
        </div>
      )}
    </div>
  );
}

function Footer({ ctx, number }: { ctx: SlideContext; number: number }) {
  return (
    <div className="sl-foot">
      <span>{ctx.footer}</span>
      <b>{number}</b>
    </div>
  );
}

/** Classes of something that appears on click `at`: hidden before, animated when it comes. */
type Appear = (at: number, anim: SlideAnim) => string;

/** In the editor: the click on which something appears. */
const Badge = ({ at, edit }: { at: number; edit: boolean }) => (edit && at > 0 ? <span className="sl-step-badge">{at}</span> : null);

function Picture({ id, source, hint }: { id: string; source: string; hint?: string }) {
  const img = useImageUrl(id);
  return (
    <figure className="sl-figure">
      <div className={'sl-picture' + (img.status === 'ready' ? ' has-image' : '')}>
        {img.status === 'ready' ? <img src={img.url} alt="" /> : <span>{img.status === 'missing' ? 'Bild fehlt auf diesem Gerät' : hint || 'Bild'}</span>}
      </div>
      {source && <figcaption>Quelle: {source}</figcaption>}
    </figure>
  );
}

/** A picture at its own proportions with pins over it, placed in per cent of the picture (Bild beschriften). */
function PinPicture({ id, source, hint, children }: { id: string; source: string; hint?: string; children: ReactNode }) {
  const img = useImageUrl(id);
  return (
    <figure className="sl-figure sl-pinpic">
      <div className={'sl-pinpic-box' + (img.status === 'ready' ? ' has-image' : '')}>
        {img.status === 'ready' ? <img src={img.url} alt="" /> : <span className="sl-pinpic-empty">{img.status === 'missing' ? 'Bild fehlt auf diesem Gerät' : hint || 'Bild'}</span>}
        {children}
      </div>
      {source && <figcaption>Quelle: {source}</figcaption>}
    </figure>
  );
}

/** The line above a task: "Aufgabe 2 · ★★☆ · 3 P.", with the stars drawn like on the sheet. */
function TaskLabel({ text }: { text: string }) {
  return (
    <>
      {text.split(/([★☆]+)/).map((bit, k) =>
        k % 2 ? (
          <span key={k} className="sl-stars">
            {[...bit].map((c, j) => (
              <Star key={j} size={30} strokeWidth={2.5} fill={c === '★' ? 'currentColor' : 'none'} className={c === '★' ? '' : 'is-off'} aria-hidden="true" />
            ))}
          </span>
        ) : (
          bit
        ),
      )}
    </>
  );
}

/** A card over an answer while presenting: tapping it uncovers the answer (`data-card` is its key). */
const Card = ({ k, label }: { k: string; label: string }) => (
  <span className="sl-card" data-card={k}>
    {label}
  </span>
);

/** How the n-th of `total` gaps shows: its classes, and the card over it while presenting. */
type GapLook = (n: number, total: number) => { cls: string; card: { k: string; label: string } | null };

/**
 * Text with gaps: "The cat [[sits]] on the mat." The words in the gaps come on a click; "___" is a gap
 * without a given word. With cards each gap lies under its own card.
 */
function GapText({ text, lang, ghost, data, gap }: { text: string; lang: Lang; ghost: boolean; data: Record<string, string>; gap: GapLook }) {
  const total = (text.match(/\[\[.+?\]\]/g) ?? []).length;
  let n = -1;
  return (
    <>
      {text.split(/(\[\[.+?\]\]|_{3,})/).map((bit, k) => {
        if (k % 2 === 0) return <Rich key={k} text={bit} lang={lang} />;
        if (bit.startsWith('_')) return <span key={k} className="sl-gap is-empty" />;
        const g = gap(++n, total);
        return (
          <span key={k} className={'sl-gap' + (g.card ? ' is-covered' : '')} {...data}>
            <span className={'sl-gap-word' + (ghost ? ' is-ghost' : '') + g.cls}>{typo(bit.slice(2, -2), lang)}</span>
            {g.card && <Card k={g.card.k} label={g.card.label} />}
          </span>
        );
      })}
    </>
  );
}

const BOX_COLORS = ['var(--color-surface)', 'var(--color-accent-200)', 'var(--color-accent-2-200)', 'var(--color-accent-3-200)'];
const FD_BOX_COLORS = ['var(--fd-surface)', 'var(--fd-p-200)', 'var(--fd-s-200)', 'var(--fd-t-200)'];
const FD_FLOW_COLORS = ['var(--fd-p-200)', 'var(--fd-s-200)', 'var(--fd-t-200)', 'var(--fd-n-300)'];
const FLOW_COLORS = ['var(--color-accent-200)', 'var(--color-accent-2-200)', 'var(--color-accent-300)', 'var(--color-neutral-300)', 'var(--color-accent-3-200)', 'var(--color-accent-4-200)'];

export function SlideView({ slide: s, number, ctx, step, edit = false, live = false, print = false, noAnswers = false, opened = NO_KEYS, votes, keepCovers = false, style }: SlideViewProps) {
  const lang = ctx.lang;
  const items = shownItems(s);
  const parts = partSteps(s);
  // A subject design takes the place of "Organisch"; its palette gives the sheet type's colours (not inline).
  const look = ctx.design === 'organisch' ? ctx.look : null;
  const vars = (look ? { ...style } : { ...themeVars(THEMES[s.type] ?? THEMES.uebung), ...style }) as CSSProperties;
  const boxColors = look ? FD_BOX_COLORS : BOX_COLORS;
  const flowColors = look ? FD_FLOW_COLORS : FLOW_COLORS;
  const appear: Appear = (at, anim) => {
    if (step === null || at === 0) return '';
    if (at > step) return ' is-later';
    return anim === 'none' ? '' : ` sl-anim-${anim}`;
  };
  /** Presenting with cards: answers that come later lie under a card, unless they were tapped open. */
  const cardsOn = step !== null && s.cards;
  /** Classes and marks of a part: hidden, covered or animated while presenting, its click number while editing. */
  const part = (key: string) => {
    const p = parts.get(key);
    const at = p?.step ?? 0;
    const hidden = noAnswers && p?.answer && at > 0;
    const later = step !== null && at > step;
    // Tapped open: keeps its animation class after its click came, so it does not play again.
    const tapped = step !== null && at > 0 && opened.has(key);
    const covered = !hidden && cardsOn && !!p?.answer && later && !tapped;
    const cls = hidden ? ' is-later' : covered ? ' is-covered' : tapped ? ' sl-anim-flip' : appear(at, p?.anim ?? 'fade');
    return { cls, covered, badge: <Badge at={at} edit={edit} />, at, data: { 'data-part': key } };
  };
  /** The card label of an entry: its number, or its letter on a task with several entries. */
  const entryLabel = (i: number) => (s.layout === 'task' ? (items.length > 1 ? String.fromCharCode(97 + i) : '') : String(i + 1));
  /** The gaps of a part ("gaps", "answer:2"): under a card each while covered, tapped open one by one. */
  const gapLook =
    (key: string, entry: string): GapLook =>
    (n, total) => {
      const g = part(key);
      const sub = `${key}#${n}`;
      if (step !== null && opened.has(sub)) return { cls: ' sl-anim-flip', card: null };
      if (g.covered) return { cls: '', card: { k: sub, label: total > 1 ? `${entry}${n + 1}` : entry || '?' } };
      return { cls: g.cls, card: null };
    };
  /** In the editor: a text that can be edited right on the slide (double click or double tap). */
  const ed = (target: string) => (edit ? { 'data-edit': target } : {});
  // Answers (and box texts, meanings) that come after their entry are pale while editing.
  const ghost = (i: number) => edit && (parts.get(`answer:${i}`)?.step ?? 0) > (parts.get(`item:${i}`)?.step ?? 0);
  /** The big sentence of a Merksatz or statement, with its gaps. */
  const gapTitle = () => {
    const g = part('gaps');
    return <GapText text={s.title} lang={lang} ghost={edit && g.at > (parts.get('title')?.step ?? 0)} data={g.data} gap={gapLook('gaps', '')} />;
  };
  const h1 = (cls = '') => {
    const p = part('title');
    return (
      <h1 className={'sl-h1' + cls + p.cls} {...p.data} {...ed('title')}>
        {p.badge}
        <Rich text={s.title} lang={lang} />
      </h1>
    );
  };
  const sub = () => {
    if (!s.text) return null;
    const p = part('text');
    return (
      <div className={'sl-sub' + p.cls} {...p.data} {...ed('text')}>
        {p.badge}
        <Rich text={s.text} lang={lang} />
      </div>
    );
  };
  const second = (i: number, cls: string, text: string, long = false) => {
    const p = part(`answer:${i}`);
    return (
      <div className={cls + (long && text.length > 24 ? ' is-long' : '') + (ghost(i) ? ' is-ghost' : '') + p.cls} {...p.data} {...ed(`answer:${i}`)}>
        {p.badge}
        <Rich text={text} lang={lang} />
        {p.covered && <Card k={`answer:${i}`} label={entryLabel(i) || '?'} />}
      </div>
    );
  };

  let body: ReactNode;
  switch (s.layout) {
    case 'title': {
      const t = part('title');
      const x = part('text');
      body = (
        <>
          <div className="sl-deco is-one" data-om-raster={look ? '' : undefined} />
          <div className="sl-deco is-two" data-om-raster={look ? '' : undefined} />
          <div className="sl-title-icon">
            <Icon icon={topicIcon(ctx.icon)} size={60} />
          </div>
          <div className="sl-title-kicker">{ctx.titleKicker}</div>
          <h1 className={'sl-title-h1' + t.cls} {...t.data} {...ed('title')}>
            {t.badge}
            <Rich text={s.title} lang={lang} />
          </h1>
          {s.text && (
            <div className={'sl-title-sub' + x.cls} {...x.data} {...ed('text')}>
              {x.badge}
              <Rich text={s.text} lang={lang} />
            </div>
          )}
        </>
      );
      break;
    }
    case 'exit': {
      const t = part('title');
      const x = part('text');
      body = (
        <>
          <div className="sl-deco is-exit" />
          <Header slide={s} ctx={ctx} edit={edit} />
          {s.text && (
            <div className={'sl-exit-text' + x.cls} {...x.data} {...ed('text')}>
              {x.badge}
              <Rich text={s.text} lang={lang} />
            </div>
          )}
          <div className={'sl-exit-main' + t.cls} {...t.data}>
            {t.badge}
            {s.label && (
              <div className="sl-exit-label" {...ed('label')}>
                {s.label}
              </div>
            )}
            <h1 className="sl-exit-h1" {...ed('title')}>
              {gapTitle()}
            </h1>
          </div>
          <Footer ctx={ctx} number={number} />
        </>
      );
      break;
    }
    case 'list':
      body = (
        <>
          <div className="sl-head">
            {h1()}
            {sub()}
          </div>
          <div className={'sl-list' + (items.length > 4 ? ' is-many' : '')}>
            {items.map(([q, a], i) => {
              const p = part(`item:${i}`);
              return (
                <div key={i} className={'sl-item' + p.cls} {...p.data}>
                  {p.badge}
                  <div className="sl-num">{i + 1}</div>
                  <div className="sl-item-text" {...ed(`item:${i}`)}>
                    <Rich text={q} lang={lang} />
                  </div>
                  {a && second(i, 'sl-answer', a, true)}
                </div>
              );
            })}
          </div>
        </>
      );
      break;
    case 'task': {
      const t = part('title');
      const x = part('text');
      const pic = part('image');
      const num = /\d+[a-z]?/i.exec(s.label)?.[0] ?? '';
      const main = items.length > 0 || !!s.text.trim();
      body = (
        <>
          <div className={'sl-task-head' + t.cls} {...t.data}>
            {t.badge}
            {num && <div className="sl-num is-task">{num}</div>}
            <div className="sl-task-lead">
              {s.label && (
                <div className="sl-label" {...ed('label')}>
                  <TaskLabel text={s.label} />
                </div>
              )}
              <h1 className={'sl-task-h1' + (s.title.length > 110 ? ' is-long' : '')} {...ed('title')}>
                <Rich text={s.title} lang={lang} />
              </h1>
              {s.help && (
                <div className="sl-task-help" lang="de" {...ed('help')}>
                  <Rich text={s.help} lang="de" />
                </div>
              )}
            </div>
          </div>
          <div className={'sl-task-body' + (s.image && main ? ' has-image' : '')}>
            {main && (
              <div className="sl-task-main">
                {items.length > 0 && (
                  <div className={'sl-task-items' + (items.length > 4 ? ' is-many' : '')}>
                    {items.map(([q, a], i) => {
                      const p = part(`item:${i}`);
                      const g = part(`answer:${i}`);
                      return (
                        <div key={i} className={'sl-task-item' + p.cls} {...p.data}>
                          {p.badge}
                          {items.length > 1 && <div className="sl-task-letter">{String.fromCharCode(97 + i)}</div>}
                          <div className="sl-item-text" {...ed(`item:${i}`)}>
                            <GapText text={q} lang={lang} ghost={ghost(i)} data={g.data} gap={gapLook(`answer:${i}`, entryLabel(i))} />
                          </div>
                          {a && second(i, 'sl-answer', a, true)}
                        </div>
                      );
                    })}
                  </div>
                )}
                {s.text.trim() && (
                  <div className={'sl-solution' + (edit && x.at > 0 ? ' is-ghost' : '') + x.cls} {...x.data}>
                    {x.badge}
                    <div className="sl-solution-label">{TEXT[lang].solution}</div>
                    <div className="sl-solution-text" {...ed('text')}>
                      <Rich text={s.text} lang={lang} />
                    </div>
                    {x.covered && <Card k="text" label={TEXT[lang].solution} />}
                  </div>
                )}
              </div>
            )}
            {s.image && (
              <div className={'sl-figure-wrap' + pic.cls} {...pic.data}>
                {pic.badge}
                <Picture id={s.image} source={s.source} />
              </div>
            )}
          </div>
        </>
      );
      break;
    }
    case 'work': {
      const t = part('title');
      const x = part('text');
      const steps = workSteps(s);
      const total = s.minutes || steps.reduce((k, st) => k + st.minutes, 0);
      // Steps with their own work form (Ich – Du – Wir) need no form for the whole phase.
      const form = s.form && !steps.some((st) => st.form) ? (lang === 'en' ? WORK_FORMS_EN[s.form] : s.form) : '';
      body = (
        <div className={'sl-wp' + (steps.length ? ' has-steps' : '')}>
          <div className="sl-wp-main">
            <div className={'sl-lead' + t.cls} {...t.data}>
              {t.badge}
              {s.label && (
                <div className="sl-label" {...ed('label')}>
                  {s.label}
                </div>
              )}
              <h1 className={'sl-h1 sl-wp-h1' + (s.title.length > 90 ? ' is-long' : '')} {...ed('title')}>
                <Rich text={s.title} lang={lang} />
              </h1>
            </div>
            {steps.length > 0 && (
              <ol className="sl-wp-steps">
                {steps.map((st, i) => {
                  const state = step === null || steps.length < 2 ? '' : i < step ? ' is-done' : i === step ? ' is-current' : ' is-coming';
                  return (
                    <li key={i} className={'sl-wp-step' + state}>
                      <span className="sl-wp-who">
                        <Icon icon={state === ' is-done' ? Check : formIcon(st.form)} size={34} />
                        {st.who && <b>{st.who}</b>}
                      </span>
                      <span className="sl-wp-text" {...ed(`item:${i}`)}>
                        <Rich text={st.text} lang={lang} />
                      </span>
                      {st.minutes > 0 && (
                        <span className="sl-wp-min" {...ed(`answer:${i}`)}>
                          {st.minutes} min
                        </span>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
            {s.text && (
              <div className={'sl-hint' + x.cls} {...x.data}>
                {x.badge}
                <div className="sl-hint-icon">
                  <Icon icon={Lightbulb} size={36} />
                </div>
                <div className="sl-hint-text" {...ed('text')}>
                  <Rich text={s.text} lang={lang} />
                </div>
              </div>
            )}
          </div>
          {(total > 0 || form) && (
            <div className="sl-wp-side">
              {total > 0 && (
                <div className="sl-wp-clock">
                  <Icon icon={Timer} size={56} />
                  <b>{total}</b>
                  <span>{TEXT[lang].minutes}</span>
                </div>
              )}
              {form && (
                <div className="sl-wp-form">
                  <Icon icon={formIcon(s.form)} size={44} />
                  {form}
                </div>
              )}
            </div>
          )}
        </div>
      );
      break;
    }
    case 'quote': {
      const x = part('text');
      const t = part('title');
      body = (
        <>
          {s.text && (
            <div className={'sl-quote' + x.cls} {...x.data}>
              {x.badge}
              {s.label && (
                <div className="sl-small" {...ed('label')}>
                  {s.label}
                </div>
              )}
              <div className={'sl-quote-text' + (/^\s*[„“”"«»‚‘]/.test(s.text) ? ' is-hanging' : '')} {...ed('text')}>
                <Rich text={s.text} lang={lang} />
              </div>
            </div>
          )}
          <div className={'sl-lead' + t.cls} {...t.data}>
            {t.badge}
            <div className="sl-label">{TEXT[lang].question}</div>
            <h1 className="sl-h1 is-big" {...ed('title')}>
              <Rich text={s.title} lang={lang} />
            </h1>
          </div>
        </>
      );
      break;
    }
    case 'statement': {
      const t = part('title');
      const x = part('text');
      body = (
        <>
          <div className={'sl-lead' + t.cls} {...t.data}>
            {t.badge}
            {s.label && (
              <div className="sl-label" {...ed('label')}>
                {s.label}
              </div>
            )}
            <h1 className="sl-h1 is-statement" {...ed('title')}>
              {gapTitle()}
            </h1>
          </div>
          {s.text && (
            <div className={'sl-hint' + x.cls} {...x.data}>
              {x.badge}
              <div className="sl-hint-icon">
                <Icon icon={Lightbulb} size={36} />
              </div>
              <div className="sl-hint-text" {...ed('text')}>
                <Rich text={s.text} lang={lang} />
              </div>
            </div>
          )}
        </>
      );
      break;
    }
    case 'bullets':
      body = (
        <>
          <div className="sl-head">
            {s.label && (
              <div className="sl-label" {...ed('label')}>
                {s.label}
              </div>
            )}
            {h1()}
            {sub()}
          </div>
          <div className={'sl-bullets' + (items.length > 5 ? ' is-many' : '')}>
            {items.map(([point, detail], i) => {
              const p = part(`item:${i}`);
              return (
                <div key={i} className={'sl-bullet' + p.cls} {...p.data}>
                  {p.badge}
                  <div className="sl-bullet-dot" />
                  <div className="sl-bullet-body">
                    <div className="sl-bullet-text" {...ed(`item:${i}`)}>
                      <Rich text={point} lang={lang} />
                    </div>
                    {detail && second(i, 'sl-bullet-detail', detail)}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      );
      break;
    case 'text': {
      const x = part('text');
      body = (
        <>
          <div className="sl-head">
            {s.label && (
              <div className="sl-label" {...ed('label')}>
                {s.label}
              </div>
            )}
            {h1()}
          </div>
          <div className={'sl-reading' + (s.text.length > 700 ? ' is-long' : '') + x.cls} {...x.data} {...ed('text')}>
            {x.badge}
            {s.text.split(/\n\s*\n/).map((para, k) => (
              <p key={k}>
                <Rich text={para} lang={lang} />
              </p>
            ))}
          </div>
        </>
      );
      break;
    }
    case 'quiz':
      body = (
        <>
          <div className="sl-head">
            {s.label && (
              <div className="sl-label" {...ed('label')}>
                {s.label}
              </div>
            )}
            {h1()}
          </div>
          <div className={'sl-quiz' + (items.length > 2 ? ' is-grid' : '')}>
            {items.map(([answer, right], i) => {
              const p = part(`item:${i}`);
              const r = part(`answer:${i}`);
              const shown = right && !r.covered && !r.cls.includes('is-later');
              return (
                <div key={i} className={'sl-quiz-option' + (shown ? ' is-right' : '') + p.cls} {...p.data} {...(step !== null ? { 'data-vote': i } : {})}>
                  {p.badge}
                  <div className="sl-quiz-letter">{String.fromCharCode(65 + i)}</div>
                  <div className="sl-quiz-text" {...ed(`item:${i}`)}>
                    <Rich text={answer} lang={lang} />
                  </div>
                  {step !== null && (
                    <div className="sl-quiz-votes" title={TEXT[lang].votes} data-unvote={i}>
                      <Icon icon={Hand} size={30} />
                      <b>{votes?.[i] ?? 0}</b>
                    </div>
                  )}
                  {right && (
                    <div className={'sl-quiz-check' + (ghost(i) ? ' is-ghost' : '') + r.cls} {...r.data}>
                      {r.badge}
                      ✓{r.covered && <Card k={`answer:${i}`} label={String.fromCharCode(65 + i)} />}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {sub()}
        </>
      );
      break;
    case 'sort': {
      const sol = part('solution');
      const solved = step === null ? !noAnswers : sol.at <= step || opened.has('solution');
      const groups = sortGroups(s);
      const mixed = sortMixed(s);
      const taps = votes ?? {};
      const picked = (taps[SORT_PICK] ?? 0) - 1;
      const placeOf = (i: number) => (solved ? (groups.length ? groups.indexOf(items[i][1].trim()) + 1 : i + 1) : (taps[SORT_AT + i] ?? 0));
      const card = (i: number, num?: number) => (
        <div key={i} className={'sl-sort-card' + (picked === i && !solved ? ' is-picked' : '') + (solved && step !== null ? ' sl-anim-fade' : '')} {...(step !== null && !solved ? { 'data-sort-card': i } : {})} {...ed(`item:${i}`)}>
          {num !== undefined && <span className="sl-sort-num">{num}</span>}
          <Rich text={items[i][0]} lang={lang} />
        </div>
      );
      const pile = mixed.filter((i) => !placeOf(i));
      body = (
        <>
          <div className="sl-head">
            {s.label && (
              <div className="sl-label" {...ed('label')}>
                {s.label}
              </div>
            )}
            {h1()}
            {sub()}
          </div>
          {groups.length ? (
            <div className="sl-sort-cols" style={{ gridTemplateColumns: `repeat(${groups.length}, minmax(0, 1fr))` }} {...sol.data}>
              {sol.badge}
              {groups.map((g, c) => (
                <div key={c} className={'sl-sort-col' + (picked >= 0 && !solved ? ' is-target' : '')} {...(step !== null && !solved ? { 'data-sort-col': c } : {})}>
                  <div className="sl-sort-head">
                    <Rich text={g} lang={lang} />
                  </div>
                  {items.map((_, i) => (placeOf(i) === c + 1 ? card(i) : null))}
                </div>
              ))}
            </div>
          ) : (
            <div className="sl-sort-order" {...sol.data}>
              {sol.badge}
              {items
                .map((_, i) => i)
                .filter((i) => placeOf(i))
                .sort((a, b) => placeOf(a) - placeOf(b))
                .map((i) => card(i, placeOf(i)))}
            </div>
          )}
          {pile.length > 0 && <div className="sl-sort-pile">{pile.map((i) => card(i))}</div>}
        </>
      );
      break;
    }
    case 'compare':
      body = (
        <>
          {h1()}
          <div className="sl-compare" style={{ gridTemplateColumns: `repeat(${Math.max(1, items.length)}, minmax(0, 1fr))` }}>
            {items.map(([head, text], i) => {
              const p = part(`item:${i}`);
              return (
                <div key={i} className={'sl-box' + (s.vote ? ' is-vote' : '') + p.cls} style={{ background: boxColors[i % boxColors.length] }} {...p.data} {...(s.vote && step !== null ? { 'data-vote': i } : {})}>
                  {p.badge}
                  {s.vote && (step !== null || edit) && (
                    <div className="sl-vote" title={TEXT[lang].votes} {...(step !== null ? { 'data-unvote': i } : {})}>
                      <Icon icon={Hand} size={34} />
                      {step !== null && <b>{votes?.[i] ?? 0}</b>}
                    </div>
                  )}
                  <div className="sl-box-head" {...ed(`item:${i}`)}>
                    <Rich text={head} lang={lang} />
                  </div>
                  {text && second(i, 'sl-box-text', text)}
                </div>
              );
            })}
          </div>
          {sub()}
        </>
      );
      break;
    case 'flow':
      body = (
        <>
          {h1()}
          <div className={'sl-flow' + (items.length > 4 ? ' is-many' : '')} style={{ gridTemplateColumns: items.map(() => 'minmax(0, 1fr)').join(' 56px ') }}>
            {items.map(([head, text], i) => {
              const p = part(`item:${i}`);
              const anim = parts.get(`item:${i}`)?.anim ?? 'fade';
              return (
                <Fragment key={i}>
                  {i > 0 && (
                    <div className={'sl-arrow' + appear(p.at, anim === 'none' ? 'none' : 'fade')} data-with={`item:${i}`}>
                      →
                    </div>
                  )}
                  <div className={'sl-step' + p.cls} style={{ background: flowColors[i % flowColors.length] }} {...p.data}>
                    {p.badge}
                    <div className="sl-step-head" {...ed(`item:${i}`)}>
                      <Rich text={head} lang={lang} />
                    </div>
                    {text && second(i, 'sl-step-text', text)}
                  </div>
                </Fragment>
              );
            })}
          </div>
          {sub()}
        </>
      );
      break;
    case 'timeline': {
      const n = Math.max(1, items.length);
      body = (
        <>
          {h1()}
          <div className={'sl-tl' + (n > 5 ? ' is-many' : '')} style={{ gridTemplateColumns: `repeat(${n * 2}, minmax(0, 1fr))` }}>
            <div className="sl-tl-axis" style={{ gridColumn: `1 / ${2 * n + 1}` }} />
            {items.map(([time, event], i) => {
              const p = part(`item:${i}`);
              // Events above and below the line by turns, so each may be twice as wide as its place.
              const w = Math.min(1, 2 * i, 2 * n - 2 - 2 * i);
              return (
                <Fragment key={i}>
                  <div className={'sl-tl-mark' + p.cls} style={{ gridColumn: `${2 * i + 1} / ${2 * i + 3}` }} {...p.data}>
                    {p.badge}
                    <span className="sl-tl-time" {...ed(`item:${i}`)}>
                      <Rich text={time} lang={lang} />
                    </span>
                  </div>
                  {event && (
                    <div className={'sl-tl-cell ' + (i % 2 ? 'is-below' : 'is-above')} style={{ gridColumn: `${2 * i + 1 - w} / ${2 * i + 3 + w}` }}>
                      {second(i, 'sl-tl-event', event)}
                    </div>
                  )}
                </Fragment>
              );
            })}
          </div>
          {sub()}
        </>
      );
      break;
    }
    case 'chart': {
      const pic = part('image');
      const x = part('text');
      const data = chartRows(s.items).slice(0, 24);
      // Three columns (Monat | °C | mm) make a Klimadiagramm; other values are bars or a line, as chosen.
      const kind = chartKindOf(data) === 'klima' ? 'klima' : s.chart;
      const stats = kind === 'klima' ? climateStats(data) : null;
      body = (
        <>
          <div className="sl-head">
            {s.label && (
              <div className="sl-label" {...ed('label')}>
                {s.label}
              </div>
            )}
            {h1()}
          </div>
          <div className={'sl-chart-row' + (s.text.trim() ? ' has-text' : '')}>
            <div className={'sl-chart' + pic.cls} {...pic.data}>
              {pic.badge}
              {stats && (
                <div className="sl-chart-stats">
                  <span className="is-temp">{stats.mean != null ? `${formatNum(stats.mean, lang, 1, true)} °C` : ''}</span>
                  <span className="is-rain">{stats.sum != null ? `${formatNum(stats.sum, lang, 0)} mm` : ''}</span>
                </div>
              )}
              <ChartSvg data={data} kind={kind} w={kind === 'klima' ? 420 : 460} h={240} lang={lang} label={s.title} unit={kind === 'klima' ? '' : s.unit.trim()} />
              {s.source.trim() && <div className="sl-chart-source">Quelle: {s.source.trim()}</div>}
            </div>
            {s.text.trim() && (
              <div className={'sl-solution' + (edit && x.at > 0 ? ' is-ghost' : '') + x.cls} {...x.data}>
                {x.badge}
                <div className="sl-solution-label">{TEXT[lang].evaluation}</div>
                <div className="sl-solution-text" {...ed('text')}>
                  <Rich text={s.text} lang={lang} />
                </div>
                {x.covered && <Card k="text" label={TEXT[lang].evaluation} />}
              </div>
            )}
          </div>
        </>
      );
      break;
    }
    case 'labels': {
      const pic = part('image');
      body = (
        <>
          <div className="sl-head">
            {h1()}
            {sub()}
          </div>
          <div className="sl-labels">
            <div className={'sl-labels-pic' + pic.cls} {...pic.data}>
              {pic.badge}
              <PinPicture id={s.image} source={s.source} hint={s.describe}>
                {items.map((it, i) => {
                  const pin = labelPin(it);
                  if (!pin) return null;
                  const p = part(`item:${i}`);
                  return (
                    <span key={i} className={'sl-pin' + p.cls} style={{ left: `${pin.x}%`, top: `${pin.y}%` }} {...p.data}>
                      {p.badge}
                      {i + 1}
                    </span>
                  );
                })}
              </PinPicture>
            </div>
            <div className={'sl-legend' + (items.length > 5 ? ' is-many' : '')}>
              {items.map(([term], i) => {
                const p = part(`answer:${i}`);
                return (
                  <div key={i} className="sl-legend-row">
                    <span className="sl-num">{i + 1}</span>
                    <div className={'sl-legend-term' + (ghost(i) ? ' is-ghost' : '') + p.cls} {...p.data} {...ed(`item:${i}`)}>
                      {p.badge}
                      <Rich text={term} lang={lang} />
                      {p.covered && <Card k={`answer:${i}`} label={String(i + 1)} />}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      );
      break;
    }
    case 'errors': {
      const x = part('text');
      const { parts: bits } = errorParts(
        s.text,
        items.map(([wrong, right]) => ({ wrong, right })),
      );
      body = (
        <>
          <div className="sl-head">
            {s.label && (
              <div className="sl-label" {...ed('label')}>
                {s.label}
              </div>
            )}
            {h1()}
          </div>
          <div className={'sl-errors' + (s.text.length > 240 ? ' is-long' : '') + x.cls} {...x.data} {...ed('text')}>
            {x.badge}
            {bits.map((b, k) => {
              if (!b.fix) return <Rich key={k} text={b.text} lang={lang} />;
              const p = part(`answer:${b.n}`);
              return (
                <span key={k} className="sl-err">
                  {typo(b.text, lang)}
                  <span className={'sl-err-fix' + (edit && p.at > 0 ? ' is-ghost' : '') + p.cls} {...p.data}>
                    {p.badge}
                    <span className="sl-err-strike" />
                    {b.fix.right && <span className="sl-err-right">{typo(b.fix.right, lang)}</span>}
                  </span>
                </span>
              );
            })}
          </div>
        </>
      );
      break;
    }
    case 'words':
      body = (
        <>
          <div className="sl-head">
            {h1()}
            {sub()}
          </div>
          <div className={'sl-words' + (items.length > 6 ? ' is-many' : '')}>
            {items.map(([word, meaning], i) => {
              const p = part(`item:${i}`);
              return (
                <div key={i} className={'sl-word' + p.cls} {...p.data}>
                  {p.badge}
                  <div className="sl-word-main" {...ed(`item:${i}`)}>
                    <Rich text={word} lang={lang} />
                  </div>
                  {meaning && second(i, 'sl-word-meaning', meaning)}
                </div>
              );
            })}
          </div>
        </>
      );
      break;
    case 'image': {
      const pic = part('image');
      const x = part('text');
      body = (
        <>
          {h1()}
          <div className={'sl-image-row' + (s.text ? ' has-text' : '')}>
            <div className={'sl-figure-wrap' + pic.cls} {...pic.data}>
              {pic.badge}
              <Picture id={s.image} source={s.source} hint={s.describe} />
            </div>
            {s.text && (
              <div className={'sl-image-text' + x.cls} {...x.data} {...ed('text')}>
                {x.badge}
                <Rich text={s.text} lang={lang} />
              </div>
            )}
          </div>
        </>
      );
      break;
    }
    case 'full': {
      const pic = part('image');
      const t = part('title');
      const x = part('text');
      body = (
        <>
          <div className={'sl-full-pic' + pic.cls} {...pic.data}>
            {pic.badge}
            <Picture id={s.image} source={s.source} hint={s.describe} />
          </div>
          <div className="sl-full-band" data-om-raster="">
            {s.label && (
              <div className="sl-label" {...ed('label')}>
                {s.label}
              </div>
            )}
            <h1 className={'sl-h1' + t.cls} {...t.data} {...ed('title')}>
              {t.badge}
              <Rich text={s.title} lang={lang} />
            </h1>
            {s.text && (
              <div className={'sl-sub' + x.cls} {...x.data} {...ed('text')}>
                {x.badge}
                <Rich text={s.text} lang={lang} />
              </div>
            )}
          </div>
        </>
      );
      break;
    }
    case 'big': {
      const t = part('title');
      const x = part('text');
      body = (
        <div className="sl-big">
          {s.label && (
            <div className="sl-label" {...ed('label')}>
              {s.label}
            </div>
          )}
          <h1 className={'sl-big-h1' + t.cls} {...t.data} {...ed('title')}>
            {t.badge}
            <Rich text={s.title} lang={lang} />
          </h1>
          {s.text && (
            <div className={'sl-sub' + x.cls} {...x.data} {...ed('text')}>
              {x.badge}
              <Rich text={s.text} lang={lang} />
            </div>
          )}
        </div>
      );
      break;
    }
    case 'blank':
      body = s.title.trim() ? h1() : null;
      break;
  }

  /** A cover: there until its click or a tap; pale in the editor; gone on printed slides that show the answers. */
  const coverClass = (at: number, id: string) => {
    if (step === null) return edit ? 'is-edit' : print && !noAnswers && !keepCovers ? 'is-gone is-still' : '';
    return (at > 0 && step >= at) || opened.has(`el:${id}`) ? 'is-gone' : '';
  };
  let covers = 0;
  const framed = s.layout !== 'title' && s.layout !== 'exit' && s.layout !== 'full';
  // Parts the teacher changed on the slide (moved, size, colour …), for this slide only.
  const sid = s.id.replace(/[^\w-]/g, '');
  // Twice the class: stronger than the designs' rules for headings and answers.
  const changed = s.styles ? partCss(s, `.sl-slide.sl-slide[data-sid="${sid}"]`) : '';
  return (
    <div className={`sl-slide is-${s.layout} is-d-${ctx.design}` + (look ? lookClasses(look) + typeClass(s.type) : '')} style={vars} lang={lang} data-sid={sid}>
      {changed && <style>{changed}</style>}
      {framed && <Header slide={s} ctx={ctx} edit={edit} />}
      {body}
      {framed && <Footer ctx={ctx} number={number} />}
      {s.elements.length > 0 && (
        <div className="sl-elements">
          {s.elements.map((e) =>
            e.kind === 'cover' ? (
              <ElementView key={e.id} e={e} lang={lang} className={coverClass(e.step, e.id)} live={live} print={print} label={e.text || String(++covers)} />
            ) : (
              <ElementView key={e.id} e={e} lang={lang} className={appear(e.step, e.anim).trim()} live={live} print={print} />
            ),
          )}
        </div>
      )}
    </div>
  );
}

/** A slide at a given width, scaled from its full size. */
export function SlideBox(props: { slide: Slide; number: number; ctx: SlideContext; width: number; edit?: boolean; print?: boolean; noAnswers?: boolean }) {
  const { slide, number, ctx, width, edit = false, print = false, noAnswers = false } = props;
  const scale = width / SLIDE_W;
  return (
    <div className="sl-box-frame" style={{ width, height: SLIDE_H * scale }}>
      <SlideView slide={slide} number={number} ctx={ctx} step={null} edit={edit} print={print} noAnswers={noAnswers} style={{ transform: `scale(${scale})` }} />
    </div>
  );
}
