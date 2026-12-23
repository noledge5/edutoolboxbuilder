// The Aufgaben-Werkstatt (04.12.2026): all exercise formats with their samples (beispiele.ts) and exercises pasted from
// Claude, each in a frame the size of a phone or an iPad, played in the real round (Runde) with hearts, „Prüfen“,
// feedback, hero and sounds. „Richtig lösen“ / „Falsch lösen“ play it by themselves (scripts/spieltest-helfer.js).
import { useEffect, useMemo, useRef, useState } from 'react';
import helferUrl from '../../../scripts/spieltest-helfer.js?url';
import { Runde } from '../app/Runde';
import { karteKey, loesungText } from '../rules';
import { LEERER_STAND, PAKET_FORMAT, UEBUNGS_ARTEN, type Paket, type UebungsArt } from '../types';
import { BEISPIELE, FORMATE, type Beispiel } from './beispiele';
import { einlesen, ladeEigene, speichereEigene } from './eigene';
import { pruefeFrage } from '../poolPruefung';
import { AlsKind } from '../teacher/AlsKind';

declare global {
  interface Window {
    __aufgabe?: unknown;
    __bilder?: Record<string, string>;
    __aufgabenIds?: string[];
    __eigeneEinlesen?: (text: string, lang: 'de' | 'en') => { ids: string[]; fehler: string[] };
    T?: { solve(richtig: boolean): Promise<unknown> };
  }
}

const finde = (id: string): Beispiel | undefined => [...BEISPIELE, ...ladeEigene()].find((b) => b.id === id);

/** A package around one exercise, so the round finds its language and pictures. */
const paketVon = (b: Beispiel): Paket => ({
  format: PAKET_FORMAT,
  v: 1,
  stunde: 'werkstatt',
  nummer: 1,
  titel: b.titel,
  modul: { id: 'werkstatt', nummer: 1, titel: 'Werkstatt', icon: '' },
  fach: b.lang === 'en' ? 'Englisch' : 'Geographie',
  lang: b.lang,
  uebungen: [b.u],
  ...(b.bilder ? { bilder: b.bilder } : {}),
});

/** One exercise alone, in the real round (`?spiel=<id>`). The overview talks to it by messages. */
export function Spiel({ id }: { id: string }) {
  const b = useMemo(() => finde(id), [id]);
  const [nr, setNr] = useState(0);
  const [ergebnis, setErgebnis] = useState<boolean | null>(null);
  useEffect(() => {
    window.__aufgabe = b?.u;
    window.__bilder = b?.bilder;
    // the playtest helper solves the exercise on screen (T.solve), here and in the check script
    const s = document.createElement('script');
    s.src = helferUrl;
    document.head.appendChild(s);
    const nachricht = (e: MessageEvent) => {
      if (e.data?.werkstatt === 'neu') {
        setErgebnis(null);
        setNr((n) => n + 1);
      }
      if (e.data?.werkstatt === 'loesen') void window.T?.solve(!!e.data.richtig);
    };
    window.addEventListener('message', nachricht);
    return () => {
      window.removeEventListener('message', nachricht);
      s.remove();
    };
  }, [b]);
  if (!b) return <p className="aw-leer">Diese Aufgabe gibt es nicht (mehr): {id}</p>;
  if (ergebnis !== null)
    return (
      <main className="lq-app lq-ergebnis aw-fertig">
        <h1>{ergebnis ? 'Geschafft!' : 'Beim ersten Versuch falsch'}</h1>
        <button type="button" className="lq-knopf" onClick={() => (setErgebnis(null), setNr((n) => n + 1))}>
          Nochmal
        </button>
      </main>
    );
  return (
    <Runde
      key={nr}
      uebungen={[{ u: b.u, stunde: 'werkstatt' }]}
      stunde="werkstatt"
      runde={0}
      // already met once, so „Schreiben“ is typed here (a new word would be laid with letters, formate.ts)
      stand={{ ...LEERER_STAND, leitner: { [karteKey('werkstatt', b.u.id)]: [1, 0] } }}
      herzen={3}
      titel={`${FORMATE[b.u.art].name} · ${b.titel}`}
      held={{}}
      onAbbruch={() => setNr((n) => n + 1)}
      onFertig={(_s, _r, e) => setErgebnis(e[0] ?? false)}
      paketVon={() => paketVon(b)}
    />
  );
}

const GERAETE = [
  { id: 'handy', name: 'Handy', w: 390, h: 844 },
  { id: 'klein', name: 'Kleines Handy', w: 375, h: 667 },
  { id: 'ipad', name: 'iPad', w: 820, h: 1180 },
  { id: 'quer', name: 'iPad quer', w: 1180, h: 820 },
] as const;

/** All formats and samples side by side. */
export function AufgabenWerkstatt() {
  const [eigene, setEigene] = useState<Beispiel[]>(() => ladeEigene());
  const [format, setFormat] = useState<UebungsArt | 'eigene' | 'alle'>(() => {
    const f = new URLSearchParams(location.search).get('format');
    return f && (UEBUNGS_ARTEN as readonly string[]).includes(f) ? (f as UebungsArt) : 'alle';
  });
  const [geraet, setGeraet] = useState<(typeof GERAETE)[number]['id']>('handy');
  const [text, setText] = useState('');
  const [lang, setLang] = useState<'de' | 'en'>('en');
  const [meldung, setMeldung] = useState<string[]>([]);
  const alle = [...BEISPIELE, ...eigene];
  const zeigen = alle.filter((b) => format === 'alle' || (format === 'eigene' ? b.id.startsWith('eigen-') : b.u.art === format));
  const g = GERAETE.find((x) => x.id === geraet)!;
  const zoom = g.w > 600 ? 0.42 : 0.72;

  const lesen = (t: string, l: 'de' | 'en') => {
    const r = einlesen(t, l, alle.map((b) => b.id));
    const neu = [...eigene, ...r.neu];
    setEigene(neu);
    speichereEigene(neu);
    return r;
  };
  // for the check script: the ids, and pasting from a file
  useEffect(() => {
    window.__aufgabenIds = alle.map((b) => b.id);
    window.__eigeneEinlesen = (t, l) => {
      const r = lesen(t, l);
      return { ids: r.neu.map((b) => b.id), fehler: r.fehler };
    };
  });

  return (
    <div className="aw">
      <header className="aw-kopf">
        <div>
          <h1>Aufgaben-Werkstatt</h1>
          <p>
            Jedes Format mit Beispielen, gespielt in der echten Runde. {BEISPIELE.length} Beispiele in {UEBUNGS_ARTEN.length} Formaten
            {eigene.length ? `, ${eigene.length} eigene` : ''}. Prüfen für alle Größen: <code>npm run aufgaben</code>.
          </p>
        </div>
        <label className="aw-wahl">
          Gerät
          <select value={geraet} onChange={(e) => setGeraet(e.target.value as typeof geraet)}>
            {GERAETE.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name} ({x.w}×{x.h})
              </option>
            ))}
          </select>
        </label>
      </header>

      <nav className="aw-filter" aria-label="Formate">
        {(['alle', ...UEBUNGS_ARTEN, ...(eigene.length ? ['eigene' as const] : [])] as const).map((f) => (
          <button key={f} type="button" aria-pressed={format === f} onClick={() => setFormat(f)}>
            {f === 'alle' ? 'Alle' : f === 'eigene' ? 'Eigene' : FORMATE[f].name}
            <small>{f === 'alle' ? alle.length : f === 'eigene' ? eigene.length : alle.filter((b) => b.u.art === f).length}</small>
          </button>
        ))}
      </nav>

      <details className="aw-einfuegen">
        <summary>Eigene Aufgaben einfügen (z. B. Claudes Antwort für den Fragenpool)</summary>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={8} placeholder='{"uebungen": [{"art": "richtigfalsch", "frage": "Stimmt das?", "aussage": "12 = twelve", "richtig": true}]}' />
        <div className="aw-zeile">
          <label className="aw-wahl">
            Sprache des Fachs
            <select value={lang} onChange={(e) => setLang(e.target.value as 'de' | 'en')}>
              <option value="en">Englisch</option>
              <option value="de">Deutsch</option>
            </select>
          </label>
          <button
            type="button"
            className="aw-knopf"
            disabled={!text.trim()}
            onClick={() => {
              const r = lesen(text, lang);
              setMeldung([`${r.neu.length} Aufgaben eingelesen.`, ...r.fehler]);
              if (r.neu.length) {
                setText('');
                setFormat('eigene');
              }
            }}
          >
            Einlesen
          </button>
          {eigene.length > 0 && (
            <button
              type="button"
              className="aw-knopf aw-leise"
              onClick={() => {
                setEigene([]);
                speichereEigene([]);
                setFormat('alle');
              }}
            >
              Eigene löschen
            </button>
          )}
        </div>
        {meldung.length > 0 && (
          <ul className="aw-meldung" role="status">
            {meldung.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        )}
      </details>

      <div className="aw-raster" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${Math.round(g.w * zoom) + 24}px, 1fr))` }}>
        {zeigen.map((b) => (
          <Karte key={b.id + geraet} b={b} w={g.w} h={g.h} zoom={zoom} andere={alle} />
        ))}
      </div>
    </div>
  );
}

function Karte({ b, w, h, zoom, andere }: { b: Beispiel; w: number; h: number; zoom: number; andere: Beispiel[] }) {
  const rahmen = useRef<HTMLIFrameElement>(null);
  // the same quality check the teacher sees in the pool (poolPruefung.ts)
  const befunde = useMemo(() => pruefeFrage(b.u, { lang: b.lang, andere: andere.map((x) => x.u) }), [b, andere]);
  // the teacher's window „Als Kind spielen“ with this exercise (as in the pool)
  const [lehrer, setLehrer] = useState(false);
  const senden = (nachricht: object) => rahmen.current?.contentWindow?.postMessage({ ...nachricht }, location.origin);
  return (
    <article className="aw-karte">
      <header>
        <b>{FORMATE[b.u.art].name}</b> · {b.titel}
        <span className="aw-marken">
          <span>{b.lang === 'en' ? 'EN' : 'DE'}</span>
          {b.u.niveau && <span>Niveau {b.u.niveau}</span>}
          {!FORMATE[b.u.art].prompt && <span title="Claude schreibt dieses Format nicht für den Pool">nur von Hand</span>}
        </span>
      </header>
      <div className="aw-rahmen" style={{ width: w * zoom, height: h * zoom }}>
        <iframe ref={rahmen} title={`${FORMATE[b.u.art].name}: ${b.titel}`} src={`aufgaben.html?spiel=${encodeURIComponent(b.id)}`} width={w} height={h} loading="lazy" style={{ transform: `scale(${zoom})` }} />
      </div>
      <div className="aw-zeile">
        <button type="button" className="aw-knopf" onClick={() => senden({ werkstatt: 'loesen', richtig: true })}>
          Richtig lösen
        </button>
        <button type="button" className="aw-knopf" onClick={() => senden({ werkstatt: 'loesen', richtig: false })}>
          Falsch lösen
        </button>
        <button type="button" className="aw-knopf aw-leise" onClick={() => senden({ werkstatt: 'neu' })}>
          Neu
        </button>
        <a className="aw-knopf aw-leise" href={`aufgaben.html?spiel=${encodeURIComponent(b.id)}`} target="_blank" rel="noreferrer">
          Einzeln
        </a>
        <button type="button" className="aw-knopf aw-leise" onClick={() => setLehrer(true)}>
          Lehrer-Vorschau
        </button>
      </div>
      {lehrer && <AlsKind titel={b.titel} modus="frage" src="vorschau.html" laden={async () => paketVon(b)} onClose={() => setLehrer(false)} />}
      {befunde.length > 0 && (
        <ul className="aw-befunde">
          {befunde.map((x) => (
            <li key={x.art} className={x.schwere === 'fehler' ? 'aw-fehler' : 'aw-hinweis'}>
              {x.text}
            </li>
          ))}
        </ul>
      )}
      <dl className="aw-info">
        <dt>Lösung</dt>
        <dd>{loesungText(b.u).replace(/\*\*/g, '')}</dd>
        {b.u.tipp && (
          <>
            <dt>Tipp</dt>
            <dd>{b.u.tipp}</dd>
          </>
        )}
        {b.u.erklaerung && (
          <>
            <dt>Erklärung</dt>
            <dd>{b.u.erklaerung}</dd>
          </>
        )}
      </dl>
    </article>
  );
}
