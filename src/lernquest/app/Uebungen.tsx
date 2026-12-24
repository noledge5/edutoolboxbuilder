// The exercises on screen: tap, listen and tap, true/false, pairs, gap with tiles, word order, sort into groups, pick
// the picture, tap the places on a picture. Each reports its answer to the round (`onChange`), which checks it when the child taps „Prüfen“ (pairs
// and places check themselves when all are done). In English packages a speaker reads statements and words aloud.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';
import { richParts } from '../../model/text';
import { gemischt, gleich, gleicheAntwort, nurZahlen, punktTrifft, satz, type Antwort } from '../rules';
import { beschriftet, buchstabenKacheln, schritte, strichVon, wertAn, zahlText } from '../formate';
import { emojiTeile } from '../emoji';
import { Emoji, MitEmojis } from './Emoji';
import type { Uebung } from '../types';
import { auftritt, brumm, useFlug } from './feder';
import { HakenIcon, KreuzIcon } from './icons';
import { tonAn } from './speicher';
import { ton as klang } from './ton';
import { kannVorlesen, tonVorladen, vorlesen } from './vorlesen';

/** Every tap sounds and is felt (Android). */
const ton = (art: Parameters<typeof klang>[0]) => {
  klang(art);
  brumm(art === 'falsch' ? [24, 50, 24] : 8, tonAn());
};

/** Text with **bold** and {{marked}}, like on the sheet. */
export function Rich({ text }: { text: string }) {
  return (
    <>
      {richParts(text).map((p, i) =>
        p.mark ? (
          <mark key={i} className={p.bold ? 'lq-b' : undefined}>
            <MitEmojis text={p.text} />
          </mark>
        ) : p.bold ? (
          <b key={i}>
            <MitEmojis text={p.text} />
          </b>
        ) : (
          <span key={i}>
            <MitEmojis text={p.text} />
          </span>
        ),
      )}
    </>
  );
}

interface Props {
  u: Uebung;
  /** Mixes options and tiles the same way for the same try. */
  seed: string;
  /** After „Prüfen“: nothing can change any more. */
  locked: boolean;
  onChange: (a: Antwort | null) => void;
  /** Language of the package: English statements and words get a speaker. */
  lang?: 'de' | 'en';
  /** The package's own pictures for „Bild wählen“ (key → data URL). */
  bilder?: Record<string, string>;
  /** Enter in a typed answer: the round checks it. */
  onEnter?: () => void;
}

/** A speaker that reads `text` in English (nothing on devices without a voice). */
export function Vorlesen({ text, gross = false }: { text: string; gross?: boolean }) {
  // The recording loads as soon as the speaker shows, so the tap plays it at once.
  useEffect(() => tonVorladen([text]), [text]);
  if (!kannVorlesen()) return null;
  return (
    <span className={`lq-vorlesen ${gross ? 'gross' : ''}`}>
      <button type="button" className="lq-lautsprecher" aria-label="Vorlesen" onClick={() => vorlesen(text)}>
        <LautsprecherIcon />
        {gross && <span>Anhören</span>}
      </button>
      {gross && (
        <button type="button" className="lq-lautsprecher langsam" aria-label="Langsam vorlesen" onClick={() => vorlesen(text, true)}>
          langsam
        </button>
      )}
    </span>
  );
}

const LautsprecherIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
    <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />
  </svg>
);
/** A statement, with a speaker in English packages. */
function Aussage({ text, lang }: { text: string; lang?: 'de' | 'en' }) {
  return (
    <p className="lq-aussage">
      <Rich text={text} />
      {lang === 'en' && <Vorlesen text={text} />}
    </p>
  );
}

export function UebungView(props: Props) {
  const { u } = props;
  // The answers come in one after the other, once per exercise (22.12.2026).
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (el.current) auftritt(el.current.querySelectorAll(':is(.lq-optionen, .lq-bilder, .lq-rf, .lq-paare > div, .lq-kacheln, .lq-gruppen, .lq-wortsatz) > *'));
  }, []);
  return (
    <div className="lq-uebung" ref={el}>
      <p className="lq-frage">
        <Rich text={u.frage} />
      </p>
      {u.art === 'waehlen' && <Waehlen {...props} u={u} />}
      {u.art === 'richtigfalsch' && <RichtigFalsch {...props} u={u} />}
      {u.art === 'paare' && <Paare {...props} u={u} />}
      {u.art === 'luecke' && <Luecke {...props} u={u} />}
      {u.art === 'reihenfolge' && <Reihenfolge {...props} u={u} />}
      {u.art === 'gruppen' && <Gruppen {...props} u={u} />}
      {u.art === 'bild' && <Bild {...props} u={u} />}
      {u.art === 'punkt' && <Punkt {...props} u={u} />}
      {u.art === 'schreiben' && <Schreiben {...props} u={u} />}
      {u.art === 'zahlenstrahl' && <Zahlenstrahl {...props} u={u} />}
      {u.art === 'markieren' && <Markieren {...props} u={u} />}
      {u.art === 'buchstaben' && <Buchstaben {...props} u={u} />}
    </div>
  );
}

type P<A extends Uebung['art']> = Omit<Props, 'u'> & {
  u: Extract<Uebung, { art: A }>;
};

function Waehlen({ u, seed, locked, onChange, lang }: P<'waehlen'>) {
  const order = useMemo(
    () =>
      gemischt(
        u.optionen.map((_, i) => i),
        seed,
      ),
    [u, seed],
  );
  const [chosen, setChosen] = useState<number[]>([]);
  // A device may have the speech interface but no voice (or the sound is off in class): the text can be shown instead.
  const [lesen, setLesen] = useState(false);
  const multi = u.richtig.length > 1;
  const tap = (i: number) => {
    if (locked) return;
    ton(multi && chosen.includes(i) ? 'zuruecklegen' : 'waehlen');
    const next = multi ? (chosen.includes(i) ? chosen.filter((x) => x !== i) : [...chosen, i]) : [i];
    setChosen(next);
    onChange(next.length ? { art: 'waehlen', gewaehlt: next } : null);
  };
  return (
    <>
      {u.hoeren &&
        (kannVorlesen() && !locked && !lesen ? (
          <>
            <Vorlesen text={u.hoeren} gross />
            <button type="button" className="lq-link" onClick={() => setLesen(true)}>
              Ich höre nichts – Text zeigen
            </button>
          </>
        ) : (
          <Aussage text={u.hoeren} lang="en" />
        ))}
      {u.aussage && <Aussage text={u.aussage} lang={lang} />}
      {multi && <p className="lq-hinweis">Mehrere Antworten sind richtig.</p>}
      <div className="lq-optionen">
        {order.map((i) => {
          const on = chosen.includes(i);
          const state = locked ? (u.richtig.includes(i) ? 'ok' : on ? 'nein' : '') : on ? 'an' : '';
          return (
            <button key={i} type="button" className={`lq-option ${state}`} aria-pressed={on} onClick={() => tap(i)}>
              <Rich text={u.optionen[i]} />
            </button>
          );
        })}
      </div>
    </>
  );
}

function RichtigFalsch({ u, locked, onChange, lang }: P<'richtigfalsch'>) {
  const [wert, setWert] = useState<boolean | null>(null);
  const tap = (w: boolean) => {
    if (locked) return;
    ton('waehlen');
    setWert(w);
    onChange({ art: 'richtigfalsch', wert: w });
  };
  const cls = (w: boolean) => (locked ? (u.richtig === w ? 'ok' : wert === w ? 'nein' : '') : wert === w ? 'an' : '');
  return (
    <>
      <Aussage text={u.aussage} lang={lang} />
      <div className="lq-rf">
        <button type="button" className={`lq-option lq-gross ${cls(true)}`} aria-pressed={wert === true} onClick={() => tap(true)}>
          <HakenIcon /> richtig
        </button>
        <button type="button" className={`lq-option lq-gross ${cls(false)}`} aria-pressed={wert === false} onClick={() => tap(false)}>
          <KreuzIcon /> falsch
        </button>
      </div>
    </>
  );
}

function Paare({ u, seed, locked, onChange }: P<'paare'>) {
  const left = useMemo(
    () =>
      gemischt(
        u.paare.map((_, i) => i),
        `${seed}:l`,
      ),
    [u, seed],
  );
  const right = useMemo(
    () =>
      gemischt(
        u.paare.map((_, i) => i),
        `${seed}:r`,
      ),
    [u, seed],
  );
  const [sel, setSel] = useState<{ side: 'l' | 'r'; i: number } | null>(null);
  // Done per side: two pairs may share a text („big – groß“, „large – groß“), then either of them is a match.
  const [done, setDone] = useState<{ l: number[]; r: number[] }>({ l: [], r: [] });
  const [wrong, setWrong] = useState<{ l: number; r: number } | null>(null);
  const [fehler, setFehler] = useState(0);
  const tap = (side: 'l' | 'r', i: number) => {
    if (locked || done[side].includes(i)) return;
    if (!sel || sel.side === side) {
      ton('waehlen');
      setSel({ side, i });
      return;
    }
    const l = side === 'l' ? i : sel.i;
    const r = side === 'r' ? i : sel.i;
    setSel(null);
    if (l === r || (u.paare[l][0] === u.paare[r][0] || u.paare[l][1] === u.paare[r][1])) {
      ton('richtig');
      const next = { l: [...done.l, l], r: [...done.r, r] };
      setDone(next);
      if (next.l.length === u.paare.length) onChange({ art: 'paare', fehler });
    } else {
      ton('falsch');
      setFehler(fehler + 1);
      setWrong({ l, r });
      window.setTimeout(() => setWrong(null), 600);
    }
  };
  const cls = (side: 'l' | 'r', i: number) => (done[side].includes(i) ? 'ok fertig' : wrong && wrong[side] === i ? 'nein wackeln' : sel?.side === side && sel.i === i ? 'an' : '');
  return (
    <>
      <p className="lq-hinweis">Tippe links, dann das passende Wort rechts.</p>
      <div className="lq-paare">
        <div>
          {left.map((i) => (
            <button key={i} type="button" className={`lq-option ${cls('l', i)}`} disabled={done.l.includes(i)} onClick={() => tap('l', i)}>
              <Rich text={u.paare[i][0]} />
            </button>
          ))}
        </div>
        <div>
          {right.map((i) => (
            <button key={i} type="button" className={`lq-option ${cls('r', i)}`} disabled={done.r.includes(i)} onClick={() => tap('r', i)}>
              <Rich text={u.paare[i][1]} />
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

/** Tiles to lay: each tile once; `gelegt` holds indexes into `kacheln` (null: gap still empty). */
function useTiles(kacheln: string[], slots: number | null, locked: boolean, report: (words: string[] | null) => void) {
  const [gelegt, setGelegt] = useState<(number | null)[]>(slots === null ? [] : Array(slots).fill(null));
  const update = (next: (number | null)[]) => {
    setGelegt(next);
    const full = slots === null ? next.length === kacheln.length : next.every((x) => x !== null);
    report(full ? next.map((x) => kacheln[x!]) : null);
  };
  const put = (k: number) => {
    if (locked || gelegt.includes(k)) return;
    ton('legen');
    if (slots === null) return update([...gelegt, k]);
    const free = gelegt.indexOf(null);
    if (free < 0) return;
    const next = [...gelegt];
    next[free] = k;
    update(next);
  };
  const take = (pos: number) => {
    if (locked || gelegt[pos] === null) return;
    ton('zuruecklegen');
    update(slots === null ? gelegt.filter((_, i) => i !== pos) : gelegt.map((x, i) => (i === pos ? null : x)));
  };
  return { gelegt, put, take };
}

function Luecke({ u, seed, locked, onChange }: P<'luecke'>) {
  const tiles = useMemo(() => gemischt(u.kacheln, seed), [u, seed]);
  const gaps = (u.teile.length - 1) / 2;
  const { gelegt, put, take } = useTiles(tiles, gaps, locked, (w) => onChange(w ? { art: 'luecke', gelegt: w } : null));
  const feld = useFlug<HTMLDivElement>();
  return (
    <div className="lq-flugfeld" ref={feld}>
      <p className="lq-satz">
        {u.teile.map((t, i) =>
          i % 2 === 0 ? (
            <span key={i}>
              <Rich text={t} />
            </span>
          ) : (
            <button
              key={i}
              type="button"
              className={`lq-luecke ${gelegt[(i - 1) / 2] !== null ? 'voll' : ''} ${locked ? (gleich(tiles[gelegt[(i - 1) / 2] ?? -1] ?? '', t) ? 'ok' : 'nein') : ''}`}
              // an empty gap has only a space inside: without a name a screen reader says just „button“ (28.11.2026)
              aria-label={gelegt[(i - 1) / 2] === null ? `Lücke ${(i + 1) / 2}, leer` : `Lücke ${(i + 1) / 2}: ${tiles[gelegt[(i - 1) / 2]!]}`}
              onClick={() => take((i - 1) / 2)}
            >
              {gelegt[(i - 1) / 2] !== null ? (
                <span className="lq-luecke-wort" data-flug={gelegt[(i - 1) / 2]!}>
                  {tiles[gelegt[(i - 1) / 2]!]}
                </span>
              ) : (
                ' '
              )}
            </button>
          ),
        )}
      </p>
      <div className="lq-kacheln">
        {tiles.map((t, k) => (
          <button key={k} type="button" data-flug={gelegt.includes(k) ? undefined : k} aria-hidden={gelegt.includes(k) || undefined} className={`lq-kachel ${gelegt.includes(k) ? 'weg' : ''}`} disabled={gelegt.includes(k)} onClick={() => put(k)}>
            <MitEmojis text={t} />
          </button>
        ))}
      </div>
    </div>
  );
}

function Reihenfolge({ u, seed, locked, onChange }: P<'reihenfolge'>) {
  // The tiles come already mixed from the package; mixed again per try, so a second try looks different.
  const tiles = useMemo(() => gemischt(u.kacheln, seed), [u, seed]);
  const { gelegt, put, take } = useTiles(tiles, null, locked, (w) => onChange(w ? { art: 'reihenfolge', gelegt: w } : null));
  const feld = useFlug<HTMLDivElement>();
  return (
    <div className="lq-flugfeld" ref={feld}>
      {u.hinweis && (
        <p className="lq-aussage">
          <Rich text={u.hinweis} />
        </p>
      )}
      <div className={`lq-zeile ${locked ? (gleich(satz(gelegt.map((k) => tiles[k!])), u.loesung) ? 'ok' : 'nein') : ''}`} role="group" aria-label="Dein Satz">
        {gelegt.map((k, pos) => (
          <button key={k} type="button" className="lq-kachel" data-flug={k!} onClick={() => take(pos)}>
            {tiles[k!]}
          </button>
        ))}
      </div>
      <div className="lq-kacheln">
        {tiles.map((t, k) => (
          <button key={k} type="button" data-flug={gelegt.includes(k) ? undefined : k} aria-hidden={gelegt.includes(k) || undefined} className={`lq-kachel ${gelegt.includes(k) ? 'weg' : ''}`} disabled={gelegt.includes(k)} onClick={() => put(k)}>
            <MitEmojis text={t} />
          </button>
        ))}
      </div>
    </div>
  );
}

function Gruppen({ u, seed, locked, onChange }: P<'gruppen'>) {
  // The cards come one by one in a mixed order; a placed card can be tapped to take it back.
  const order = useMemo(
    () =>
      gemischt(
        u.karten.map((_, i) => i),
        seed,
      ),
    [u, seed],
  );
  const [wo, setWo] = useState<(number | null)[]>(() => u.karten.map(() => null));
  const naechste = order.find((i) => wo[i] === null);
  const update = (next: (number | null)[]) => {
    setWo(next);
    onChange(next.every((x) => x !== null) ? { art: 'gruppen', zuordnung: next as number[] } : null);
  };
  const legen = (g: number) => {
    if (locked || naechste === undefined) return;
    ton('legen');
    update(wo.map((x, i) => (i === naechste ? g : x)));
  };
  const zurueck = (i: number) => {
    if (locked) return;
    ton('zuruecklegen');
    update(wo.map((x, k) => (k === i ? null : x)));
  };
  const feld = useFlug<HTMLDivElement>();
  return (
    <div className="lq-flugfeld" ref={feld}>
      {naechste !== undefined ? (
        <div className="lq-sortkarte" aria-live="polite">
          <span key={naechste} className="lq-sortkarte-text" data-flug={naechste}>
            <Rich text={u.karten[naechste][0]} />
          </span>
        </div>
      ) : (
        !locked && <p className="lq-hinweis">Alle Karten liegen. Tippe eine Karte an, um sie zurückzuholen.</p>
      )}
      <div className={`lq-gruppen${u.gruppen.length > 2 ? ' eng' : ''}`} style={{ gridTemplateColumns: `repeat(${u.gruppen.length}, minmax(0, 1fr))` }}>
        {u.gruppen.map((g, gi) => (
          <div key={gi} className="lq-gruppe">
            <button type="button" className="lq-option lq-gruppe-kopf" disabled={locked || naechste === undefined} onClick={() => legen(gi)}>
              <Rich text={g} />
            </button>
            {order
              .filter((i) => wo[i] === gi)
              .map((i) => (
                <button key={i} type="button" data-flug={i} className={`lq-option lq-gruppe-karte ${locked ? (u.karten[i][1] === gi ? 'ok' : 'nein') : ''}`} onClick={() => zurueck(i)} disabled={locked}>
                  <Rich text={u.karten[i][0]} />
                </button>
              ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/** The picture of an answer: one emoji large, several (or one without a picture) as text. */
function BildEmoji({ text }: { text: string }) {
  const teile = emojiTeile(text.trim());
  return teile.length === 1 && teile[0].emoji ? <Emoji className="lq-emoji-bild" zeichen={teile[0].text} stumm /> : <span className="lq-emoji">{text}</span>;
}

function Bild({ u, seed, locked, onChange, lang, bilder = {} }: P<'bild'>) {
  const order = useMemo(
    () =>
      gemischt(
        u.bilder.map((_, i) => i),
        seed,
      ),
    [u, seed],
  );
  const [chosen, setChosen] = useState<number | null>(null);
  const tap = (i: number) => {
    if (locked) return;
    ton('waehlen');
    setChosen(i);
    onChange({ art: 'bild', gewaehlt: i });
  };
  return (
    <>
      <p className="lq-aussage lq-wort">
        <Rich text={u.wort} />
        {lang === 'en' && <Vorlesen text={u.wort} />}
      </p>
      <div className="lq-bilder">
        {order.map((i, n) => {
          const b = u.bilder[i];
          const src = bilder[b];
          const state = locked ? (i === u.richtig ? 'ok' : chosen === i ? 'nein' : '') : chosen === i ? 'an' : '';
          return (
            <button key={i} type="button" className={`lq-option lq-bild ${state}`} aria-pressed={chosen === i} aria-label={`Bild ${n + 1}`} onClick={() => tap(i)}>
              {src ? <img src={src} alt="" /> : <BildEmoji text={b} />}
            </button>
          );
        })}
      </div>
    </>
  );
}

function Schreiben({ u, locked, onChange, lang, onEnter }: P<'schreiben'>) {
  const [text, setText] = useState('');
  return (
    <>
      {u.aussage && <Aussage text={u.aussage} />}
      {/* No help from the keyboard: it would write the answer, or „correct“ a right one. */}
      <input
        className={`lq-eingabe ${locked ? (u.loesungen.some((l) => gleicheAntwort(l, text)) ? 'ok' : 'nein') : ''}`}
        value={text}
        readOnly={locked}
        autoFocus
        aria-label="Deine Antwort"
        placeholder="Tippe deine Antwort"
        lang={lang}
        autoCapitalize="off"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="done"
        inputMode={nurZahlen(u.loesungen) ? 'decimal' : undefined}
        maxLength={120}
        onChange={(e) => {
          setText(e.target.value);
          onChange(e.target.value.trim() ? { art: 'schreiben', text: e.target.value } : null);
        }}
        onKeyDown={(e) => e.key === 'Enter' && !locked && onEnter?.()}
      />
    </>
  );
}

/** The pin that shows a place on the number line. */
const Nadel = ({ stelle, klasse = '' }: { stelle: number; klasse?: string }) => (
  <span className={`lq-nadel ${klasse}`} style={{ left: `${stelle}%` }} aria-hidden>
    <svg viewBox="0 0 40 52" width="40" height="52">
      <path d="M20 51C16 41 5 33 5 19a15 15 0 0 1 30 0c0 14-11 22-15 32z" fill="currentColor" />
      <circle cx="20" cy="19" r="6" className="lq-nadel-auge" />
    </svg>
  </span>
);

/** A number line: tap or drag to set the pin, arrow keys or the two buttons to move it mark by mark. */
function Zahlenstrahl({ u, locked, onChange, lang }: P<'zahlenstrahl'>) {
  const n = schritte(u.von, u.bis, u.schritt) ?? 1;
  const [strich, setStrich] = useState<number | null>(null);
  const [zieht, setZieht] = useState(false);
  const ziel = strichVon(u, u.richtig);
  const zahlen = useMemo(() => beschriftet(u), [u]);
  const setze = (i: number) => {
    const neu = Math.max(0, Math.min(n, i));
    if (locked || neu === strich) return;
    ton('tipp');
    setStrich(neu);
    onChange({ art: 'zahlenstrahl', wert: wertAn(u, neu) });
  };
  // Without a pin yet, the first step starts in the middle.
  const weiter = (d: number) => setze(strich === null ? Math.round(n / 2) : strich + d);
  const nach = (e: PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setze(Math.round((n * (e.clientX - r.left)) / Math.max(1, r.width)));
  };
  const taste = (e: KeyboardEvent) => {
    const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -5, PageUp: 5 }[e.key];
    if (d === undefined && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    if (d !== undefined) weiter(d);
    else setze(e.key === 'Home' ? 0 : n);
  };
  const richtig = locked && strich === ziel;
  return (
    <>
      {u.aussage && <Aussage text={u.aussage} lang={lang} />}
      <div className="lq-strahl">
        <div
          className={`lq-strahl-flaeche ${zieht ? 'zieht' : ''}`}
          role="slider"
          tabIndex={0}
          aria-label={`Zahlenstrahl von ${zahlText(u.von)} bis ${zahlText(u.bis)}, ein Strich ist ${zahlText(u.schritt)}`}
          aria-valuemin={0}
          aria-valuemax={n}
          aria-valuenow={strich ?? 0}
          aria-valuetext={strich === null ? 'noch keine Nadel' : `${strich}. Strich nach ${zahlText(u.von)}`}
          aria-disabled={locked}
          onKeyDown={taste}
          onPointerDown={(e) => {
            if (locked) return;
            e.currentTarget.setPointerCapture?.(e.pointerId);
            setZieht(true);
            nach(e);
          }}
          onPointerMove={(e) => zieht && nach(e)}
          onPointerUp={() => setZieht(false)}
          onPointerCancel={() => setZieht(false)}
        >
          <span className="lq-strahl-linie" />
          {Array.from({ length: n + 1 }, (_, i) => (
            <span key={i} className={`lq-strahl-strich ${zahlen.includes(i) ? 'gross' : ''}`} style={{ left: `${(100 * i) / n}%` }}>
              {zahlen.includes(i) && <b>{zahlText(wertAn(u, i))}</b>}
            </span>
          ))}
          {locked && !richtig && ziel !== null && <Nadel stelle={(100 * ziel) / n} klasse="ok" />}
          {strich !== null && <Nadel stelle={(100 * strich) / n} klasse={locked ? (richtig ? 'ok' : 'nein') : ''} />}
        </div>
      </div>
      <div className="lq-strahl-knoepfe">
        <button type="button" className="lq-option" aria-label="Einen Strich nach links" disabled={locked || strich === 0} onClick={() => weiter(-1)}>
          ←
        </button>
        <span className="lq-hinweis">{strich === null ? 'Tippe auf den Strahl oder zieh die Nadel.' : 'Ein Strich weiter oder zurück'}</span>
        <button type="button" className="lq-option" aria-label="Einen Strich nach rechts" disabled={locked || strich === n} onClick={() => weiter(1)}>
          →
        </button>
      </div>
    </>
  );
}

/** Tap the words asked for; with all places taken, the oldest choice makes room. */
function Markieren({ u, locked, onChange, lang }: P<'markieren'>) {
  const [gewaehlt, setGewaehlt] = useState<number[]>([]);
  const n = u.richtig.length;
  const tap = (i: number) => {
    if (locked) return;
    ton(gewaehlt.includes(i) ? 'zuruecklegen' : 'waehlen');
    const next = gewaehlt.includes(i) ? gewaehlt.filter((x) => x !== i) : [...gewaehlt, i].slice(-n);
    setGewaehlt(next);
    onChange(next.length === n ? { art: 'markieren', gewaehlt: next } : null);
  };
  return (
    <>
      <p className="lq-hinweis" aria-live="polite">
        {n === 1 ? 'Tippe ein Wort an.' : `Tippe ${n} Wörter an: ${gewaehlt.length} von ${n}.`}
      </p>
      <p className="lq-wortsatz" lang={lang}>
        {u.woerter.map((w, i) => {
          const an = gewaehlt.includes(i);
          return (
            <button key={i} type="button" className={`lq-wortteil ${locked ? (u.richtig.includes(i) ? 'ok' : an ? 'nein' : '') : an ? 'an' : ''}`} aria-pressed={an} onClick={() => tap(i)}>
              {w}
            </button>
          );
        })}
      </p>
    </>
  );
}

/** Spell a word with letter tiles; on a keyboard the letters can be typed. */
function Buchstaben({ u, seed, locked, onChange, lang }: P<'buchstaben'>) {
  const tiles = useMemo(() => buchstabenKacheln(u, seed), [u, seed]);
  const wort = [...u.wort];
  const { gelegt, put, take } = useTiles(tiles, wort.length, locked, (w) => onChange(w ? { art: 'buchstaben', text: w.join('') } : null));
  const feld = useFlug<HTMLDivElement>();
  useEffect(() => {
    const taste = (e: globalThis.KeyboardEvent) => {
      if (locked || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('[aria-modal]')) return;
      if (e.key === 'Backspace') return take(gelegt.findLastIndex((x) => x !== null));
      const frei = tiles.flatMap((t, k) => (!gelegt.includes(k) && t.toLowerCase() === e.key.toLowerCase() ? [k] : []));
      // The capital only when it was typed as one, as long as both are there.
      if (frei.length) put(frei.find((k) => tiles[k] === e.key) ?? frei[0]);
    };
    window.addEventListener('keydown', taste);
    return () => window.removeEventListener('keydown', taste);
  });
  return (
    <div className="lq-flugfeld" ref={feld}>
      {u.aussage && <Aussage text={u.aussage} lang={lang === 'en' ? 'de' : lang} />}
      <div className="lq-wortfeld" role="group" aria-label="Dein Wort">
        {gelegt.map((k, pos) => (
          <button
            key={pos}
            type="button"
            className={`lq-luecke lq-stelle ${k !== null ? 'voll' : ''} ${locked ? (k !== null && tiles[k].toLowerCase() === wort[pos].toLowerCase() ? 'ok' : 'nein') : ''}`}
            aria-label={k === null ? `Stelle ${pos + 1}, leer` : `Stelle ${pos + 1}: ${tiles[k]}`}
            onClick={() => take(pos)}
          >
            {k !== null ? (
              <span className="lq-luecke-wort" data-flug={k}>
                {tiles[k]}
              </span>
            ) : (
              ' '
            )}
          </button>
        ))}
      </div>
      <div className="lq-kacheln lq-buchstaben">
        {tiles.map((t, k) => (
          <button key={k} type="button" data-flug={gelegt.includes(k) ? undefined : k} aria-hidden={gelegt.includes(k) || undefined} className={`lq-kachel ${gelegt.includes(k) ? 'weg' : ''}`} disabled={gelegt.includes(k)} onClick={() => put(k)}>
            <MitEmojis text={t} />
          </button>
        ))}
      </div>
    </div>
  );
}

/** Where a tap landed on the picture, in percent. */
function prozent(e: MouseEvent<HTMLElement>): { x: number; y: number } {
  const r = e.currentTarget.getBoundingClientRect();
  return { x: (100 * (e.clientX - r.left)) / Math.max(1, r.width), y: (100 * (e.clientY - r.top)) / Math.max(1, r.height) };
}

function Punkt({ u, seed, locked, onChange, bilder = {} }: P<'punkt'>) {
  // The places are asked one by one in a mixed order; each tap is judged at once, a miss shows the right place.
  const order = useMemo(
    () =>
      gemischt(
        u.punkte.map((_, i) => i),
        seed,
      ),
    [u, seed],
  );
  const [getippt, setGetippt] = useState<{ ziel: number; x: number; y: number }[]>([]);
  // Keyboard (28.11.2026): the arrow keys move a crosshair over the picture, Enter or Space taps there – the iPad with a
  // keyboard and the teacher's Mac could not do this exercise before (the picture was not focusable).
  const [zeiger, setZeiger] = useState<{ x: number; y: number } | null>(null);
  const ziel = order[getippt.length];
  const tap = (e: MouseEvent<HTMLElement>) => {
    const { x, y } = prozent(e);
    tippen(x, y);
  };
  const taste = (e: KeyboardEvent<HTMLElement>) => {
    if (locked || ziel === undefined) return;
    const s = e.shiftKey ? 1 : 4;
    const z = zeiger ?? { x: 50, y: 50 };
    const schritt: Record<string, [number, number]> = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] };
    const d = schritt[e.key];
    if (d) {
      e.preventDefault();
      setZeiger({ x: Math.min(100, Math.max(0, z.x + d[0])), y: Math.min(100, Math.max(0, z.y + d[1])) });
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      tippen(z.x, z.y);
    }
  };
  const tippen = (x: number, y: number) => {
    if (locked || ziel === undefined) return;
    const next = [...getippt, { ziel, x, y }];
    ton(punktTrifft(u.punkte, ziel, x, y) ? 'richtig' : 'falsch');
    setGetippt(next);
    if (next.length === u.punkte.length) onChange({ art: 'punkt', getippt: next });
  };
  const src = bilder[u.bild];
  return (
    <>
      <p className="lq-aussage lq-wort" aria-live="polite">
        {ziel !== undefined ? (
          <>
            Tippe auf: <b>{u.punkte[ziel][2]}</b>
          </>
        ) : (
          'Fertig!'
        )}
      </p>
      {u.punkte.length > 1 && (
        <p className="lq-hinweis">
          {Math.min(getippt.length + 1, u.punkte.length)} von {u.punkte.length}
        </p>
      )}
      <div className="lq-karte-bild">
        <div
          className="lq-karte-flaeche"
          onClick={tap}
          onKeyDown={taste}
          role="button"
          tabIndex={locked || ziel === undefined ? -1 : 0}
          aria-label={ziel !== undefined ? `Bild: tippe auf ${u.punkte[ziel][2]}. Mit den Pfeiltasten zielen, mit Enter tippen.` : 'Bild'}
        >
          {src && <img src={src} alt="" draggable={false} />}
          {zeiger && !locked && ziel !== undefined && <span className="lq-zeiger" style={{ left: `${zeiger.x}%`, top: `${zeiger.y}%` }} aria-hidden />}
          {getippt.map((t, i) => {
            const ok = punktTrifft(u.punkte, t.ziel, t.x, t.y);
            const [px, py, name] = u.punkte[t.ziel];
            return (
              <span key={i}>
                <span className={`lq-marke ${ok ? 'ok' : 'nein'}`} style={{ left: `${t.x}%`, top: `${t.y}%` }} aria-hidden />
                {!ok && <span className="lq-marke ok ziel" style={{ left: `${px}%`, top: `${py}%` }} aria-hidden />}
                <span className="lq-marke-name" style={{ left: `${ok ? t.x : px}%`, top: `${ok ? t.y : py}%` }}>
                  {name}
                </span>
              </span>
            );
          })}
        </div>
      </div>
    </>
  );
}
