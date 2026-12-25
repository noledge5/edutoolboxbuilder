// Labor Unterricht, stage 9: which sheet is open, and the Baukasten's code before the teacher's own ones. The list of
// lessons and the sheets with their solutions belong behind the same code as the Baukasten itself (src/sperre): it is
// asked at the start when an own sheet is open, before the list (not again while the app is in use, as in the
// Baukasten), and when the app comes back after a long pause. While
// a sheet is shown it never closes by itself: in class the iPad may lie untouched for a long time, on the beamer.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Sperrbild } from '../../sperre/SperreRahmen';
import { ladeSperre, PAUSE_MINUTEN, type Sperre } from '../../sperre/sperre';
import { nimmNeueFassung, oeffne, type Geraet, type Offen } from './oeffnen';
import type { Antworten } from './pruefliste';
import { merkeOffenes, speichereStand } from './speicher';
import { Unterricht } from './Unterricht';

const PAUSE = PAUSE_MINUTEN * 60_000;

/** What the sheet hands over when it is left: it has saved itself before. */
export interface Uebergabe {
  /** Missing: the settings go back to the first ones ("Neu beginnen"). */
  geraet?: Geraet;
  antworten: Antworten;
  /** Shown over the sheet that opens. */
  hinweis?: string;
}

interface Frage {
  sperre: Sperre;
  /** What to do instead of typing the code; missing: there is no way around it. */
  abbruch?: string;
  fertig(ok: boolean): void;
}

export function Labor({ start, antworten: antwortenStart }: { start: string | null; antworten: Antworten }) {
  const [offen, setOffen] = useState<(Offen & { runde: number; hinweis?: string }) | null>(null);
  const [antworten, setAntworten] = useState(antwortenStart);
  const [frage, setFrage] = useState<Frage | null>(null);
  /** Until when the code typed counts. */
  const auf = useRef(0);
  const runde = useRef(0);

  /** True at once when there is no code or it was typed just now, else when it was typed; false when given up. */
  const freigabe = useCallback(async (abbruch?: string): Promise<boolean> => {
    // when the device's storage cannot be read, there are no lessons to protect either
    const sperre = await ladeSperre().catch(() => null);
    if (!sperre || Date.now() < auf.current) return true;
    return new Promise((ok) =>
      setFrage({
        sperre,
        abbruch,
        fertig: (gut) => {
          if (gut) auf.current = Date.now() + PAUSE;
          setFrage(null);
          ok(gut);
        },
      }),
    );
  }, []);

  /** Opens a sheet in place of the one shown; false when it is not there any more (the one shown stays). */
  const zeige = useCallback(async (id: string | null, u?: Uebergabe): Promise<boolean> => {
    const o = await oeffne(id, u?.geraet);
    if (!o) return false;
    // the pen comes along for good, also when the app is closed before the first stroke
    if (u?.geraet) await speichereStand(id, o.stand).catch(() => {});
    if (u) setAntworten(u.antworten);
    setOffen({ ...o, runde: ++runde.current, hinweis: u?.hinweis });
    return true;
  }, []);

  // every touch and key keeps the code typed before valid
  useEffect(() => {
    const benutzt = () => {
      if (Date.now() < auf.current) auf.current = Date.now() + PAUSE;
    };
    const arten = ['pointerdown', 'keydown'] as const;
    for (const a of arten) window.addEventListener(a, benutzt, { passive: true, capture: true });
    return () => {
      for (const a of arten) window.removeEventListener(a, benutzt, { capture: true });
    };
  }, []);

  const begonnen = useRef(false);
  useEffect(() => {
    if (begonnen.current) return;
    begonnen.current = true;
    void (async () => {
      if (start !== null && (await freigabe('Beispielblatt zeigen')) && (await zeige(start).catch(() => false))) return;
      await zeige(null);
    })();
  }, [start, freigabe, zeige]);

  // away for a long time (put aside, another app): the code again before an own sheet shows
  const eigenes = offen !== null && offen.id !== null;
  useEffect(() => {
    if (!eigenes) return;
    let seit = document.visibilityState === 'hidden' ? Date.now() : null;
    const wechsel = () => {
      if (document.visibilityState === 'hidden') seit ??= Date.now();
      else {
        if (seit !== null && Date.now() - seit > PAUSE) {
          auf.current = 0;
          void freigabe();
        }
        seit = null;
      }
    };
    document.addEventListener('visibilitychange', wechsel);
    return () => document.removeEventListener('visibilitychange', wechsel);
  }, [eigenes, freigabe]);

  // behind the code the sheet stands still: no keys, no paste, no files dropped on it
  const zu = frage !== null;
  useEffect(() => {
    if (!zu) return;
    const halt = (e: Event) => {
      if ((e.target as Element | null)?.closest?.('.sperre')) return;
      e.stopImmediatePropagation();
      e.preventDefault();
    };
    const arten = ['keydown', 'paste', 'dragover', 'drop'] as const;
    for (const a of arten) window.addEventListener(a, halt, true);
    return () => {
      for (const a of arten) window.removeEventListener(a, halt, true);
    };
  }, [zu]);

  return (
    <>
      {offen && (
        <div className={zu ? 'sperre-dahinter' : undefined} inert={zu || undefined}>
          <Unterricht
            key={offen.runde}
            blatt={offen.id}
            doc={offen.doc}
            neuer={offen.neuer !== null}
            start={offen.stand}
            weiter={offen.weiter}
            hinweis={offen.hinweis}
            antworten={antworten}
            freigabe={() => freigabe('Abbrechen')}
            onWechsel={async (id, u) => {
              if (!(await zeige(id, u))) return false;
              await merkeOffenes(id).catch(() => {});
              return true;
            }}
            onNeueFassung={async (u) => {
              if (offen.id === null || !offen.neuer) return;
              await nimmNeueFassung(offen.id, offen.neuer);
              await zeige(offen.id, u);
            }}
          />
        </div>
      )}
      {frage && <Sperrbild sperre={frage.sperre} abbruch={frage.abbruch} onAbbruch={() => frage.fertig(false)} onStand={(sperre) => setFrage((f) => f && { ...f, sperre })} onAuf={() => frage.fertig(true)} />}
    </>
  );
}
