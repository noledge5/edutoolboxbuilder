// Labor Unterricht, stage 1: write on the worksheet with the pencil, as in GoodNotes, on the iPad and on the beamer.
// Holds what is written (with undo), which solution pages are shown, the opened PDFs, the pictures and photo pages
// (stage 6) and the pen; keeps all of it on the device after every stroke and comes back to it after a reload.
import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type CSSProperties } from 'react';
import { ChevronLeft, ChevronRight, EyeOff, FlaskConical } from 'lucide-react';
import { Icon } from '../../icons';
import { berichtText } from './bericht';
import { anzahlEingaben, ohneSeiten, setzeEingabe, umziehen, type Eingaben, type Stelle } from './eingaben';
import { anzahlTextfelder, ohneLeere, textfeldAendern, textfeldDazu, textfelderOhne, textfeldWeg, type Stufe, type Textfeld, type Textfelder } from './textfelder';
import { anzahlBilder, bildAendern, bildDazu, bildEbene, bildEinfangen, bilderOhne, bildWeg, MAX_BILDER, platzFuerBild, versetzt, type Bild, type Bilder } from './bilder';
import { BildQuelle } from './BildEbene';
import { bildVerkleinern, heic, istBild } from './bildverkleinern';
import type { Doc } from '../../model/types';
import { BlattWahl } from './BlattWahl';
import { installiert } from '../../ui/installiert';
import type { Uebergabe } from './Labor';
import { Eingabeleiste, LEISTE_H } from './Eingabeleiste';
import { FELDER_EREIGNIS } from './Felder';
import { Flaeche, type FlaecheSteuer } from './Flaeche';
import { bildschirmHoehe, LaborTafel, ZoomQuelle } from './LaborTafel';
import { Leiste, type BildQuelleArt } from './Leiste';
import { Messung, fliesstext } from './messung';
import { Streifen, Uebersicht } from './Miniaturen';
import { oeffnePdf, PdfFehler, seitenGroessen } from './pdf';
import type { Antworten } from './pruefliste';
import { PdfQuelle } from './SeitenInhalt';
import { alleSeiten, fotoDatei, type OffeneTafel, type OffenesFoto, type OffenesPdf, type Vorlage } from './seiten';
import { ansichtMerken, bitteDauerhaft, loescheBild, loeschePdf, neuBeginnen, speichereAntworten, speichereBild, speicherePdf, speichereStand, speicherLage, type Ansicht, type Stand, type StiftWahl } from './speicher';
import { anzahlStriche, eigeneFarbe, STIFT_FARBEN, strichId, teststriche, TEXT_SCHRIFTEN, type Strich, type Tinte } from './tinte';
import { useVariante } from './useVariante';
import { bandUmgeschaltet } from './zeichnen';
import { aendern, anwenden, LEER, merken, rueckgaengig, wegnehmen, wiederholen, type Verlauf } from './verlauf';
import { ablageEinfuegen, ablageVon, bildGewandelt, feldGewandelt, istLeer, rahmenUm, strichGefaerbt, strichGewandelt, type Ablage, type Auswahl, type Wandel } from './lasso';
import { umriss as bildUmriss } from './bilder';

interface TintenStand {
  tinte: Tinte;
  verlauf: Verlauf;
}

type TintenSchritt =
  | { typ: 'dazu'; seite: string; striche: Strich[] }
  | { typ: 'weg'; seite: string; ids: string[] }
  /** Strokes changed in place (the lasso): one step to undo. */
  | { typ: 'aendern'; seite: string; striche: Strich[] }
  | { typ: 'zurueck' }
  | { typ: 'vor' }
  | { typ: 'seitenWeg'; praefix: string }
  | { typ: 'leer' }
  | { typ: 'band'; seite: string; id: string }
  | { typ: 'baender'; offen: boolean };

function tintenSchritt(s: TintenStand, x: TintenSchritt): TintenStand {
  switch (x.typ) {
    case 'dazu': {
      const a = { art: 'dazu' as const, seite: x.seite, striche: x.striche };
      return { tinte: anwenden(s.tinte, a), verlauf: merken(s.verlauf, a) };
    }
    case 'weg': {
      const a = wegnehmen(s.tinte, x.seite, new Set(x.ids));
      return a ? { tinte: anwenden(s.tinte, a), verlauf: merken(s.verlauf, a) } : s;
    }
    case 'aendern': {
      const a = aendern(s.tinte, x.seite, x.striche);
      return a ? { tinte: anwenden(s.tinte, a), verlauf: merken(s.verlauf, a) } : s;
    }
    case 'zurueck': {
      const r = rueckgaengig(s.verlauf, s.tinte);
      return r ? { tinte: r.t, verlauf: r.v } : s;
    }
    case 'vor': {
      const r = wiederholen(s.verlauf, s.tinte);
      return r ? { tinte: r.t, verlauf: r.v } : s;
    }
    case 'seitenWeg': {
      // a PDF taken away: its ink goes, and its steps leave the history (they would bring ink back onto pages that are
      // gone); the steps on the other pages stay, each page's ink stands on its own
      // the prefix ends in '-': `pdf-x-` takes `pdf-x-0`, `foto-x-` takes `foto-x` (never `foto-xy`)
      const tinte = Object.fromEntries(Object.entries(s.tinte).filter(([k]) => !(k + '-').startsWith(x.praefix)));
      const bleibt = (a: { seite: string }) => !(a.seite + '-').startsWith(x.praefix);
      return { tinte, verlauf: { zurueck: s.verlauf.zurueck.filter(bleibt), vor: s.verlauf.vor.filter(bleibt) } };
    }
    case 'leer':
      return { tinte: {}, verlauf: LEER };
    case 'band': {
      // a tape tapped open or shut: a look at what is under it, not an edit, so it is no step to undo (a tape brought
      // back with Wiederholen comes back shut, as it was laid: the safe side in front of a class)
      const liste = s.tinte[x.seite];
      if (!liste?.some((b) => b.id === x.id && b.art === 'band')) return s;
      return { ...s, tinte: { ...s.tinte, [x.seite]: liste.map((b) => (b.id === x.id ? { ...b, offen: !b.offen } : b)) } };
    }
    case 'baender': {
      // every tape on every page opened or shut at once; like one tap, no step to undo
      let anders = false;
      const tinte = Object.fromEntries(
        Object.entries(s.tinte).map(([k, liste]) => {
          if (!liste.some((b) => b.art === 'band' && !!b.offen !== x.offen)) return [k, liste];
          anders = true;
          return [k, liste.map((b) => (b.art === 'band' && !!b.offen !== x.offen ? { ...b, offen: x.offen } : b))];
        }),
      );
      return anders ? { ...s, tinte } : s;
    }
  }
}

interface Hinweis {
  text: string;
  fehler?: boolean;
  /** Stays until closed (or replaced). */
  bleibt?: boolean;
}

/** Room at the screen's edges (home indicator, rounded corners), measured from CSS. */
function useRaender() {
  const [r, setR] = useState({ oben: 0, unten: 0, links: 0, rechts: 0 });
  useEffect(() => {
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
    document.body.appendChild(probe);
    const messen = () => {
      const s = getComputedStyle(probe);
      const n = (v: string) => parseFloat(v) || 0;
      setR((alt) => {
        const neu = { oben: n(s.paddingTop), unten: n(s.paddingBottom), links: n(s.paddingLeft), rechts: n(s.paddingRight) };
        return JSON.stringify(neu) === JSON.stringify(alt) ? alt : neu;
      });
    };
    messen();
    window.addEventListener('resize', messen);
    return () => {
      window.removeEventListener('resize', messen);
      probe.remove();
    };
  }, []);
  return r;
}

/**
 * The on-screen keyboard: how tall it is and the part of the screen still visible above it (null: none up). iOS keeps
 * the layout as it is and scrolls the whole page to a focused field; the page is put back and the app shrinks to the
 * visible part instead, so the bar and the fields stay above the keyboard.
 */
function useTastatur() {
  const [t, setT] = useState<{ hoehe: number; oben: number; sicht: number } | null>(null);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const messen = () => {
      const hoehe = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
      const neu = hoehe > 40 ? { hoehe, oben: Math.round(vv.offsetTop), sicht: Math.round(vv.height) } : null;
      setT((alt) => (JSON.stringify(neu) === JSON.stringify(alt) ? alt : neu));
    };
    messen();
    // iOS may miss telling that the keyboard went (closed in the background, some home-screen apps): measured again
    // when a field lets go and when the app comes back
    let spaet: number | null = null;
    const nachher = () => {
      if (spaet) clearTimeout(spaet);
      spaet = window.setTimeout(messen, 350);
    };
    const zurueck = () => {
      if (document.visibilityState === 'visible') nachher();
    };
    vv.addEventListener('resize', messen);
    vv.addEventListener('scroll', messen);
    document.addEventListener('focusout', nachher);
    document.addEventListener('visibilitychange', zurueck);
    return () => {
      vv.removeEventListener('resize', messen);
      vv.removeEventListener('scroll', messen);
      document.removeEventListener('focusout', nachher);
      document.removeEventListener('visibilitychange', zurueck);
      if (spaet) clearTimeout(spaet);
    };
  }, []);
  return t;
}

const neueId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

interface Props {
  /** The open sheet: a lesson of the Baukasten, or null for the example. For another one the component is made anew. */
  blatt: string | null;
  doc: Doc;
  /** The lesson was changed in the Baukasten since the sheet was written on. */
  neuer: boolean;
  start: Stand;
  weiter: boolean;
  /** Shown at the start in place of "Weiter, wo du warst." */
  hinweis?: string;
  antworten: Antworten;
  /** Whether the list of lessons may open: asks for the Baukasten's code when one is set. */
  freigabe(): Promise<boolean>;
  /** Opens another sheet, or the same one anew; false when it is not there any more. */
  onWechsel(blatt: string | null, u: Uebergabe): Promise<boolean>;
  onNeueFassung(u: Uebergabe): Promise<void>;
}

export function Unterricht({ blatt, doc, neuer, start, weiter, hinweis: hinweisStart, antworten: antwortenStart, freigabe, onWechsel, onNeueFassung }: Props) {
  const anordnung = useVariante('anordnung') === 'buehne' ? 'buehne' : 'reihe';
  const leiste = useVariante('leiste') === 'seitenleiste' ? 'seitenleiste' : 'schwebend';
  const tippArt = useVariante('tippen') === 'leiste' ? 'leiste' : 'im-blatt';
  const werkzeugForm = useVariante('werkzeuge');
  const stabilArt = useVariante('stabil') === 'nachlauf' ? 'nachlauf' : 'schnur';
  const [pdfs, setPdfs] = useState<OffenesPdf[]>(start.pdfs);
  const [fotos, setFotos] = useState<OffenesFoto[]>(start.fotos);
  const [tafeln, setTafeln] = useState<OffeneTafel[]>(start.tafeln);
  const seiten = useMemo(() => alleSeiten(doc, pdfs, fotos, tafeln), [doc, pdfs, fotos, tafeln]);
  const seitenRef = useRef(seiten);
  seitenRef.current = seiten;
  const [{ tinte, verlauf }, tun] = useReducer(tintenSchritt, { tinte: start.tinte, verlauf: LEER });
  const [aufgedeckt, setAufgedeckt] = useState(() => new Set(start.aufgedeckt));
  const [eingaben, setEingaben] = useState<Eingaben>(start.eingaben);
  const [textfelder, setTextfelder] = useState<Textfelder>(start.textfelder);
  const [bilder, setBilder] = useState<Bilder>(start.bilder);
  /** The picture taken with the tool "Bild". */
  const [bildWahl, setBildWahl] = useState<{ seite: string; id: string } | null>(null);
  /** What the lasso took (stage 7), and what it copied (stays while the app is open). */
  const [lassoWahl, setLassoWahl] = useState<{ seite: string; wahl: Auswahl } | null>(null);
  const [ablage, setAblage] = useState<Ablage | null>(null);
  const [stift, setStiftWahl] = useState<StiftWahl>(start.stift);
  const [fingerWahl, setFingerWahl] = useState<boolean | null>(start.finger);
  const [stiftGesehen, setStiftGesehen] = useState(start.stiftGesehen);
  const finger = fingerWahl ?? !stiftGesehen;
  const [aktuell, setAktuell] = useState(() => (start.ansicht && seiten.some((s) => s.id === start.ansicht!.seite) ? start.ansicht.seite : seiten[0].id));
  const ansicht = useRef<Ansicht | null>(start.ansicht);
  const [seitenOffen, setSeitenOffen] = useState(false);
  const [labor, setLabor] = useState(false);
  /** Choosing another sheet (stage 9). */
  const [blattWahl, setBlattWahl] = useState(false);
  const [antworten, setAntworten] = useState<Antworten>(antwortenStart);
  // "Weiter, wo du warst." only when there is something to come back to: ink, a PDF, a shown solution, another place
  const [hinweis, setHinweis] = useState<Hinweis | null>(() => {
    if (hinweisStart) return { text: hinweisStart };
    if (neuer) return { text: 'Du hast dieses Blatt im Baukasten geändert. Die neue Fassung findest du unter „Blatt öffnen“.' };
    const a = start.ansicht;
    const woanders = !!a && (a.seite !== seiten[0].id || a.y > 40 || !a.eingepasst);
    return weiter && (anzahlStriche(start.tinte) > 0 || anzahlEingaben(start.eingaben) > 0 || anzahlTextfelder(start.textfelder) > 0 || anzahlBilder(start.bilder) > 0 || start.fotos.length > 0 || start.pdfs.length > 0 || start.aufgedeckt.length > 0 || woanders) ? { text: 'Weiter, wo du warst.' } : null;
  });
  const [ziehen, setZiehen] = useState(false);
  const steuer = useRef<FlaecheSteuer | null>(null);
  const messung = useMemo(() => new Messung(), []);
  const quelle = useMemo(() => new PdfQuelle(), []);
  const bildQuelle = useMemo(() => new BildQuelle(), []);
  const zoom = useMemo(() => new ZoomQuelle(), []);
  const datei = useRef<HTMLInputElement>(null);
  const bildDatei = useRef<HTMLInputElement>(null);
  const bildKamera = useRef<HTMLInputElement>(null);
  const fotoSeite = useRef<HTMLInputElement>(null);
  const raender = useRaender();
  const tastatur = useTastatur();
  const tastaturRef = useRef(tastatur);
  tastaturRef.current = tastatur;
  /** The field being typed in. */
  const [fokus, setFokus] = useState<HTMLElement | null>(null);
  /** Counts fields coming and going: a new render reads the input bar's previous and next again. */
  const [, setFelderStand] = useState(0);

  // — saving —

  const stand = useRef<Stand>(start);
  stand.current = { tinte, eingaben, textfelder, bilder, fotos, tafeln, aufgedeckt: [...aufgedeckt], pdfs, ansicht: ansicht.current, stift, finger: fingerWahl, stiftGesehen };
  const timer = useRef<number | null>(null);
  const fehlerGezeigt = useRef(false);
  /** The sheet is being left: nothing of it is written any more (its state is stored, or was just deleted). */
  const verlassen = useRef(false);
  const sichern = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (verlassen.current) return;
    speichereStand(blatt, { ...stand.current, ansicht: ansicht.current }).then(
      () => {
        // a later failure is told again
        fehlerGezeigt.current = false;
      },
      () => {
        if (fehlerGezeigt.current) return;
        fehlerGezeigt.current = true;
        setHinweis({ text: 'Speichern hat nicht geklappt. Ist der Speicher voll? Was du jetzt schreibst, kann nach dem Neuladen fehlen.', fehler: true, bleibt: true });
      },
    );
  }, [blatt]);
  const spaeter = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = window.setTimeout(sichern, 250);
  }, [sichern]);

  const antwortTimer = useRef<number | null>(null);
  const antwortenOffen = useRef<Antworten | null>(null);
  const antwortenSichern = useCallback(() => {
    if (antwortTimer.current) clearTimeout(antwortTimer.current);
    antwortTimer.current = null;
    const a = antwortenOffen.current;
    antwortenOffen.current = null;
    if (a) void speichereAntworten(a).catch(() => {});
  }, []);
  const antwortenAendern = (a: Antworten) => {
    setAntworten(a);
    antwortenOffen.current = a;
    if (antwortTimer.current) clearTimeout(antwortTimer.current);
    antwortTimer.current = window.setTimeout(antwortenSichern, 300);
  };

  const erstes = useRef(true);
  useEffect(() => {
    if (erstes.current) {
      erstes.current = false;
      return;
    }
    spaeter();
  }, [tinte, eingaben, textfelder, bilder, fotos, tafeln, aufgedeckt, pdfs, stift, fingerWahl, stiftGesehen, spaeter]);

  useEffect(() => {
    const weg = () => {
      if (document.visibilityState !== 'hidden') return;
      if (timer.current) sichern();
      antwortenSichern();
    };
    const raus = () => {
      if (timer.current) sichern();
      antwortenSichern();
    };
    document.addEventListener('visibilitychange', weg);
    window.addEventListener('pagehide', raus);
    return () => {
      document.removeEventListener('visibilitychange', weg);
      window.removeEventListener('pagehide', raus);
    };
  }, [sichern, antwortenSichern]);

  // — notices —

  useEffect(() => {
    if (!hinweis || hinweis.bleibt) return;
    // long enough to read: longer texts stay longer
    const t = window.setTimeout(() => setHinweis(null), Math.max(hinweis.fehler ? 6000 : 2600, hinweis.text.length * 65));
    return () => clearTimeout(t);
  }, [hinweis]);

  // — ink —

  const onStrich = useCallback((seite: string, s: Strich) => tun({ typ: 'dazu', seite, striche: [s] }), []);
  const onRadiert = useCallback((seite: string, ids: string[]) => tun({ typ: 'weg', seite, ids }), []);
  const onBand = useCallback((seite: string, id: string) => {
    bandUmgeschaltet(id);
    tun({ typ: 'band', seite, id });
  }, []);
  const baender = useMemo(() => {
    let zu = 0;
    let offen = 0;
    for (const liste of Object.values(tinte)) for (const s of liste) if (s.art === 'band') s.offen ? offen++ : zu++;
    return { zu, offen };
  }, [tinte]);
  const onAlleBaender = useCallback(
    (offen: boolean) => {
      for (const liste of Object.values(tinte)) for (const s of liste) if (s.art === 'band' && !!s.offen !== offen) bandUmgeschaltet(s.id);
      tun({ typ: 'baender', offen });
      messung.alleBaender();
    },
    [tinte, messung],
  );
  const onMenue = useCallback(() => messung.menue(), [messung]);
  // the eraser's "Seite leeren": everything on the page in view goes in one step, so Rückgängig brings it all back
  // as the eraser is set: only the pen's or the marker's strokes, tapes only when it takes them
  const { radiererNur, radiererBaender } = stift;
  const leerbar = useCallback((s: Strich) => (radiererNur !== 'alles' ? s.art === radiererNur : s.art !== 'band' || radiererBaender), [radiererNur, radiererBaender]);
  const seiteJetzt = useMemo(
    () => ({ name: seiten.find((x) => x.id === aktuell)?.kurz ?? 'Seite', striche: (tinte[aktuell] ?? []).filter(leerbar).length }),
    [seiten, aktuell, tinte, leerbar],
  );
  const onSeiteLeeren = useCallback(() => {
    const ids = (tinte[aktuell] ?? []).filter(leerbar).map((s) => s.id);
    if (!ids.length) return;
    tun({ typ: 'weg', seite: aktuell, ids });
    messung.geleert();
  }, [tinte, aktuell, leerbar, messung]);
  const gesehen = useRef(start.stiftGesehen);
  const fingerWahlJetzt = useRef(fingerWahl);
  fingerWahlJetzt.current = fingerWahl;
  const onStiftGesehen = useCallback(() => {
    if (gesehen.current) return;
    gesehen.current = true;
    setStiftGesehen(true);
    bitteDauerhaft();
    if (fingerWahlJetzt.current === null) setHinweis({ text: 'Stift erkannt: Mit dem Finger wird jetzt geblättert, nicht geschrieben.' });
  }, []);
  const onAufdecken = useCallback((id: string, an: boolean) => {
    setAufgedeckt((alt) => {
      const neu = new Set(alt);
      if (an) neu.add(id);
      else neu.delete(id);
      return neu;
    });
  }, []);
  const onAnsicht = useCallback(
    (a: Ansicht) => {
      const alt = ansicht.current;
      ansicht.current = a;
      if (!verlassen.current) ansichtMerken(blatt, a);
      if (!alt || alt.seite !== a.seite || Math.abs(alt.y - a.y) >= 1 || Math.abs(alt.faktor - a.faktor) > 1e-3 || alt.eingepasst !== a.eingepasst) spaeter();
    },
    [blatt, spaeter],
  );
  const onZoom = useCallback((z: number) => zoom.setze(z), [zoom]);
  const onText = useCallback((seite: string, stelle: string, text: string) => setEingaben((e) => setzeEingabe(e, seite, stelle, text)), []);
  const onStellen = useCallback((seite: string, stellen: Stelle[]) => setEingaben((e) => umziehen(e, seite, stellen)), []);
  const onTextfeldNeu = useCallback((seite: string, f: Textfeld) => setTextfelder((t) => textfeldDazu(t, seite, f)), []);
  const onTextfeldAendern = useCallback((seite: string, id: string, teil: Partial<Omit<Textfeld, 'id'>>) => setTextfelder((t) => textfeldAendern(t, seite, id, teil)), []);
  const onTextfeldWeg = useCallback((seite: string, id: string) => setTextfelder((t) => textfeldWeg(t, seite, id)), []);
  const onTextfeldStufe = useCallback((s: Stufe) => setStiftWahl((alt) => ({ ...alt, textfeldStufe: s })), []);
  const onBildWahl = useCallback((w: { seite: string; id: string } | null) => setBildWahl(w), []);
  /** When the opacity was last counted (a slider sends many changes). */
  const deckGezaehlt = useRef(0);
  const onBildAendern = useCallback((seite: string, id: string, teil: Partial<Omit<Bild, 'id' | 'datei'>>) => {
    setBilder((b) => bildAendern(b, seite, id, teil));
    if ('zuschnitt' in teil) messung.bildtool('zuschnitt');
    if ('spiegelH' in teil || 'spiegelV' in teil) messung.bildtool('spiegeln');
    if ('rahmen' in teil) messung.bildtool('rahmen');
    if ('deckkraft' in teil && performance.now() - deckGezaehlt.current > 1500) {
      deckGezaehlt.current = performance.now();
      messung.bildtool('deckkraft');
    }
  }, []);
  const onBildEbene = useCallback((seite: string, id: string, wohin: 'vorn' | 'hinten') => {
    setBilder((b) => bildEbene(b, seite, id, wohin));
    messung.bildtool('ebene');
  }, []);
  /** The picture a new file is to replace (the hidden file field opens for it). */
  const ersetzenZiel = useRef<{ seite: string; id: string } | null>(null);
  const bildErsetzenFeld = useRef<HTMLInputElement>(null);
  const onBildErsetzen = useCallback((seite: string, id: string) => {
    ersetzenZiel.current = { seite, id };
    bildErsetzenFeld.current?.click();
  }, []);
  const onBildWeg = useCallback((seite: string, id: string) => {
    setBilder((b) => bildWeg(b, seite, id));
    setBildWahl((w) => (w?.id === id ? null : w));
  }, []);
  const onBildDoppel = useCallback((seite: string, id: string) => {
    const s = seitenRef.current.find((x) => x.id === seite);
    if (!s) return;
    const neu = 'b' + neueId();
    const liste = stand.current.bilder[seite] ?? [];
    // a full page takes no copy: nothing new to take then
    if (liste.length >= MAX_BILDER || !liste.some((x) => x.id === id)) return;
    setBilder((b) => {
      const alt = b[seite]?.find((x) => x.id === id);
      return alt ? bildDazu(b, seite, versetzt(alt, neu, s.b, s.h)) : b;
    });
    setBildWahl({ seite, id: neu });
  }, []);

  // — typing —

  useEffect(() => {
    const rein = (e: FocusEvent) => {
      const t = e.target as HTMLElement;
      if (t.classList?.contains('ul-eingabe')) setFokus(t);
    };
    const raus = (e: FocusEvent) => {
      const t = e.target as HTMLElement;
      if (!t.classList?.contains('ul-eingabe') || (e.relatedTarget as HTMLElement | null)?.classList?.contains('ul-eingabe')) return;
      setFokus((f) => (f === t ? null : f));
    };
    // fields came or went: a focused one that went with its page lets go, and the bar looks at its neighbours again
    const felder = () => {
      setFokus((f) => (f && !f.isConnected ? null : f));
      setFelderStand((n) => n + 1);
    };
    document.addEventListener('focusin', rein);
    document.addEventListener('focusout', raus);
    window.addEventListener(FELDER_EREIGNIS, felder);
    return () => {
      document.removeEventListener('focusin', rein);
      document.removeEventListener('focusout', raus);
      window.removeEventListener(FELDER_EREIGNIS, felder);
    };
  }, []);

  // the browser scrolls a clipped box to bring a focused field into view (the surface, the stage); the camera does that
  // here, so the box goes back at once, or the page and the ink would lie apart
  useEffect(() => {
    const zurueck = (e: Event) => {
      const t = e.target;
      if (t instanceof HTMLElement && t.matches('.ul-flaeche, .ul-buehne, .ul-app, #root') && (t.scrollTop || t.scrollLeft)) {
        t.scrollTop = 0;
        t.scrollLeft = 0;
        const f = document.activeElement;
        if (f instanceof HTMLElement && f.classList.contains('ul-eingabe')) requestAnimationFrame(() => steuer.current?.zeigeFeld(f, leisteUntenRef.current));
      }
    };
    document.addEventListener('scroll', zurueck, true);
    return () => document.removeEventListener('scroll', zurueck, true);
  }, []);

  // another tool: the fields go (and with them the focus)
  useEffect(() => {
    if (stift.werkzeug === 'text') return;
    setFokus(null);
    // a text box left empty goes with the tool (it gets no blur when its field is taken away)
    setTextfelder(ohneLeere);
  }, [stift.werkzeug]);

  // another tool: the picture taken lets go, and so does what the lasso took
  useEffect(() => {
    if (stift.werkzeug !== 'bild') setBildWahl(null);
    if (stift.werkzeug !== 'lasso') setLassoWahl(null);
  }, [stift.werkzeug]);

  // — the lasso (stage 7) —

  /** The frame round what is taken, with the text boxes as laid out on the page. */
  const lassoRahmen = (seite: string, w: Auswahl) => {
    const s = stand.current;
    const ids = new Set(w.striche);
    const kaesten = [
      ...(s.bilder[seite] ?? []).filter((b) => w.bilder.includes(b.id)).map(bildUmriss),
      ...w.textfelder.flatMap((id) => {
        const el = document.querySelector<HTMLElement>(`.ul-seite[data-seite="${CSS.escape(seite)}"] .ul-textfeld[data-frei="${CSS.escape(id)}"]`);
        const f = s.textfelder[seite]?.find((x) => x.id === id);
        const m = el ? el.offsetParent?.getBoundingClientRect().width : 0;
        const pg = seitenRef.current.find((x) => x.id === seite);
        const k = el && m && pg ? m / pg.b : 0;
        return f ? [{ x: f.x, y: f.y, b: k ? el!.offsetWidth / k : 40, h: k ? el!.offsetHeight / k : 30 }] : [];
      }),
    ];
    return rahmenUm((s.tinte[seite] ?? []).filter((x) => ids.has(x.id)), kaesten);
  };
  const lassoNeueIds = (art: 'strich' | 'feld' | 'bild') => (art === 'strich' ? strichId() : art === 'feld' ? 'tf' + neueId() : 'b' + neueId());
  /** Items put onto a page: strokes as one step, text boxes and pictures beside; they are taken by the lasso then. */
  const lassoHinlegen = (seite: string, r: ReturnType<typeof ablageEinfuegen>) => {
    if (r.striche.length) tun({ typ: 'dazu', seite, striche: r.striche });
    if (r.textfelder.length) setTextfelder((t) => r.textfelder.reduce((acc, f) => textfeldDazu(acc, seite, f), t));
    if (r.bilder.length) setBilder((b) => r.bilder.reduce((acc, x) => bildDazu(acc, seite, x), b));
    setLassoWahl({ seite, wahl: r.auswahl });
  };
  const lassoKopie = (): Ablage | null => {
    const w = lassoWahl;
    if (!w) return null;
    const r = lassoRahmen(w.seite, w.wahl);
    if (!r) return null;
    const s = stand.current;
    return ablageVon(w.wahl, s.tinte[w.seite] ?? [], s.textfelder[w.seite] ?? [], s.bilder[w.seite] ?? [], r);
  };
  const lassoWeg = () => {
    const w = lassoWahl;
    if (!w) return;
    if (w.wahl.striche.length) tun({ typ: 'weg', seite: w.seite, ids: w.wahl.striche });
    if (w.wahl.textfelder.length) setTextfelder((t) => w.wahl.textfelder.reduce((acc, id) => textfeldWeg(acc, w.seite, id), t));
    if (w.wahl.bilder.length) setBilder((b) => w.wahl.bilder.reduce((acc, id) => bildWeg(acc, w.seite, id), b));
    setLassoWahl(null);
  };
  const lassoAktionen = {
    wandel(seite: string, t: Wandel) {
      const w = lassoWahl;
      if (!w || w.seite !== seite) return;
      const s = stand.current;
      const ids = new Set(w.wahl.striche);
      const pg = seitenRef.current.find((x) => x.id === seite);
      const striche = (s.tinte[seite] ?? []).filter((x) => ids.has(x.id)).map((x) => strichGewandelt(x, t));
      if (striche.length) tun({ typ: 'aendern', seite, striche });
      if (w.wahl.textfelder.length) setTextfelder((tf) => w.wahl.textfelder.reduce((acc, id) => {
        const f = acc[seite]?.find((x) => x.id === id);
        if (!f) return acc;
        const n = feldGewandelt(f, t);
        return textfeldAendern(acc, seite, id, { x: n.x, y: n.y, stufe: n.stufe });
      }, tf));
      if (w.wahl.bilder.length) setBilder((bb) => w.wahl.bilder.reduce((acc, id) => {
        const b = acc[seite]?.find((x) => x.id === id);
        if (!b) return acc;
        const n = pg ? bildEinfangen(bildGewandelt(b, t), pg.b, pg.h) : bildGewandelt(b, t);
        return bildAendern(acc, seite, id, { x: n.x, y: n.y, b: n.b, h: n.h });
      }, bb));
      messung.lassoBewegt();
    },
    farbe(v: string) {
      const w = lassoWahl;
      if (!w) return;
      const ids = new Set(w.wahl.striche);
      const striche = (stand.current.tinte[w.seite] ?? []).filter((x) => ids.has(x.id)).map((x) => strichGefaerbt(x, v));
      if (striche.length) tun({ typ: 'aendern', seite: w.seite, striche });
      if (w.wahl.textfelder.length) setTextfelder((tf) => w.wahl.textfelder.reduce((acc, id) => textfeldAendern(acc, w.seite, id, { farbe: v }), tf));
    },
    kopieren() {
      const k = lassoKopie();
      if (k) {
        setAblage(k);
        setHinweis({ text: 'Kopiert. Auf einer Seite: Lasso antippen, dann Einfügen (oder ⌘V).' });
      }
    },
    ausschneiden() {
      const k = lassoKopie();
      if (!k) return;
      setAblage(k);
      lassoWeg();
      setHinweis({ text: 'Ausgeschnitten. Auf einer Seite: Lasso antippen, dann Einfügen (oder ⌘V).' });
    },
    doppel() {
      const w = lassoWahl;
      const k = lassoKopie();
      const pg = w && seitenRef.current.find((x) => x.id === w.seite);
      if (!w || !k || !pg) return;
      lassoHinlegen(w.seite, ablageEinfuegen(k, k.rahmen.x + k.rahmen.b / 2 + 24, k.rahmen.y + k.rahmen.h / 2 + 24, pg.b, pg.h, lassoNeueIds));
    },
    weg: lassoWeg,
  };
  /** What was copied, onto the page in view, in the middle of what is seen of it. */
  const lassoEinfuegen = () => {
    if (!ablage) return;
    const pg = seitenRef.current.find((x) => x.id === aktuell);
    if (!pg || (pg.art === 'loesung' && !aufgedeckt.has(pg.id))) return;
    const sicht = steuer.current?.sichtAufSeite(pg.id) ?? { x: 0, y: 0, b: pg.b, h: pg.h };
    lassoHinlegen(pg.id, ablageEinfuegen(ablage, sicht.x + sicht.b / 2, sicht.y + sicht.h / 2, pg.b, pg.h, lassoNeueIds));
    setStiftWahl((alt) => (alt.werkzeug === 'lasso' ? alt : { ...alt, werkzeug: 'lasso' }));
    messung.lassoEingefuegt();
  };
  const lassoEinfuegenRef = useRef(lassoEinfuegen);
  lassoEinfuegenRef.current = lassoEinfuegen;
  const onLassoWahl = useCallback((w: { seite: string; wahl: Auswahl } | null) => {
    setLassoWahl(w && !istLeer(w.wahl) ? w : null);
    if (w && !istLeer(w.wahl)) messung.lassoAuswahl();
  }, [messung]);

  // — boards and pages (stage 7) —

  /** A copy of a page's ink, text boxes and pictures onto another page, with new ids. */
  const seiteKopieren = (von: string, nach: string) => {
    const s = stand.current;
    const striche = (s.tinte[von] ?? []).map((x) => ({ ...x, id: strichId(), punkte: [...x.punkte] }));
    if (striche.length) tun({ typ: 'dazu', seite: nach, striche });
    const felder = s.textfelder[von] ?? [];
    if (felder.length) setTextfelder((t) => felder.reduce((acc, f) => textfeldDazu(acc, nach, { ...f, id: 'tf' + neueId() }), t));
    const bb = s.bilder[von] ?? [];
    if (bb.length) setBilder((b) => bb.reduce((acc, x) => bildDazu(acc, nach, { ...x, id: 'b' + neueId() }), b));
  };
  const tafelNeu = (vorlage: Vorlage) => {
    const id = neueId();
    setTafeln((alt) => [...alt, { id, vorlage }]);
    ziel.current = `tafel-${id}`;
    setSeitenOffen(false);
  };
  const seiteDoppeln = (seite: string) => {
    if (seite === 'tafel' || seite.startsWith('tafel-')) {
      const id = neueId();
      const alt = tafeln.find((t) => `tafel-${t.id}` === seite);
      setTafeln((liste) => {
        const i = liste.findIndex((t) => t.id === alt?.id);
        const neu = [...liste];
        neu.splice(i + 1, 0, { id, vorlage: alt?.vorlage ?? 'leer' });
        return neu;
      });
      seiteKopieren(seite, `tafel-${id}`);
      ziel.current = `tafel-${id}`;
    } else if (seite.startsWith('foto-')) {
      const f = fotos.find((x) => `foto-${x.id}` === seite);
      if (!f) return;
      const id = neueId();
      setFotos((liste) => {
        const i = liste.findIndex((x) => x.id === f.id);
        const neu = [...liste];
        neu.splice(i + 1, 0, { id, name: f.name, b: f.b, h: f.h, datei: fotoDatei(f) });
        return neu;
      });
      seiteKopieren(seite, `foto-${id}`);
      ziel.current = `foto-${id}`;
    } else return;
    setHinweis({ text: 'Seite dupliziert.' });
  };
  const tafelWeg = (id: string) => {
    const seite = `tafel-${id}`;
    const praefix = seite + '-';
    tun({ typ: 'seitenWeg', praefix });
    setEingaben((e) => ohneSeiten(e, praefix));
    setTextfelder((t) => textfelderOhne(t, praefix));
    setBilder((b) => bilderOhne(b, praefix));
    setBildWahl((w) => (w?.seite === seite ? null : w));
    setLassoWahl((w) => (w?.seite === seite ? null : w));
    setTafeln((alt) => alt.filter((t) => t.id !== id));
    if (aktuell === seite) setAktuell('tafel');
  };
  const seiteWeg = (seite: string) => {
    if (seite.startsWith('tafel-')) tafelWeg(seite.slice(6));
    else if (seite.startsWith('foto-')) fotoWeg(seite.slice(5));
  };

  // the field stays in view: when it gets the focus and when the keyboard comes or goes (the app changed its height)
  const leisteZeigen = tippArt === 'leiste' && !!fokus;
  const leisteUnten = leisteZeigen ? LEISTE_H + (tastatur ? 0 : raender.unten) : 0;
  const leisteUntenRef = useRef(leisteUnten);
  leisteUntenRef.current = leisteUnten;
  useEffect(() => {
    if (!fokus) return;
    const t = window.setTimeout(() => {
      if (fokus.isConnected) steuer.current?.zeigeFeld(fokus, leisteUnten);
    }, 60);
    return () => clearTimeout(t);
  }, [fokus, tastatur?.hoehe, tastatur?.sicht, leisteUnten]);

  // for the report: the keyboard's height, keys from a hardware keyboard, text written with the pencil (Scribble)
  useEffect(() => {
    if (tastatur) messung.tastatur(tastatur.hoehe);
  }, [tastatur, messung]);
  useEffect(() => {
    let stiftAuf: { el: Element; t: number } | null = null;
    const runter = (e: PointerEvent) => {
      if (e.pointerType !== 'pen') return;
      const f = (e.target as Element).closest?.('.ul-eingabe');
      stiftAuf = f ? { el: f, t: performance.now() } : null;
    };
    const eingabe = (e: Event) => {
      if (stiftAuf && e.target === stiftAuf.el && performance.now() - stiftAuf.t < 5000) {
        messung.scribble();
        stiftAuf = null;
      }
    };
    const taste = (e: KeyboardEvent) => {
      if (!(e.target as Element).classList?.contains('ul-eingabe') || e.metaKey || e.ctrlKey) return;
      if ((e.key.length === 1 || e.key === 'Backspace') && (tastaturRef.current?.hoehe ?? 0) < 120) messung.hardware();
    };
    document.addEventListener('pointerdown', runter, true);
    document.addEventListener('input', eingabe, true);
    document.addEventListener('keydown', taste, true);
    return () => {
      document.removeEventListener('pointerdown', runter, true);
      document.removeEventListener('input', eingabe, true);
      document.removeEventListener('keydown', taste, true);
    };
  }, [messung]);

  // the first time the text tool is taken: how it works
  const textErklaert = useRef(start.stift.werkzeug === 'text');
  useEffect(() => {
    if (stift.werkzeug !== 'text' || textErklaert.current) return;
    textErklaert.current = true;
    setHinweis({ text: 'Text: Lücke, Zelle oder Linie antippen und tippen, oder eine freie Stelle für ein Textfeld. Mit dem Pencil hineinschreiben geht auch.' });
  }, [stift.werkzeug]);

  const teststricheEinfuegen = () => {
    // on the page in view; a covered solution page would hide them, so its sheet page takes them
    const s = seiten.find((x) => x.id === aktuell) ?? seiten[0];
    const ziel = s.art === 'loesung' && !aufgedeckt.has(s.id) ? s.id.replace('loesung-', 'blatt-') : s.id;
    const seite = seiten.find((x) => x.id === ziel) ?? s;
    tun({ typ: 'dazu', seite: seite.id, striche: teststriche(300, seite.b, seite.h, 7 + anzahlStriche(tinte)) });
    setLabor(false);
    setHinweis({ text: `300 Teststriche auf ${seite.kurz}. Rückgängig nimmt sie wieder weg.` });
    if (anordnung === 'buehne') setAktuell(seite.id);
    else requestAnimationFrame(() => steuer.current?.zeigeSeite(seite.id));
  };

  // — PDFs —

  const ziel = useRef<string | null>(null);
  const pdfOeffnen = async (f: File) => {
    if (!/\.pdf$/i.test(f.name) && f.type !== 'application/pdf') {
      setHinweis({ text: `„${f.name}“ ist keine PDF-Datei.`, fehler: true });
      return;
    }
    setHinweis({ text: 'PDF wird geöffnet …', bleibt: true });
    try {
      const bytes = await f.arrayBuffer();
      const d = await oeffnePdf(bytes);
      let groessen: [number, number][];
      try {
        groessen = await seitenGroessen(d);
      } catch (e) {
        void d.loadingTask.destroy();
        throw e;
      }
      const id = neueId();
      quelle.merke(id, bytes, d);
      let gesichert = true;
      try {
        await speicherePdf(id, bytes);
        quelle.gespeichert(id);
      } catch {
        gesichert = false;
      }
      ziel.current = `pdf-${id}-1`;
      setPdfs((alt) => [...alt, { id, name: f.name, groessen }]);
      setSeitenOffen(false);
      setLabor(false);
      setHinweis(gesichert ? null : { text: 'Das PDF ist offen, wird aber nicht gespeichert: Auf diesem Gerät ist kein Platz mehr. Nach dem Neuladen fehlt es.', fehler: true, bleibt: true });
    } catch (e) {
      setHinweis({ text: e instanceof PdfFehler ? e.message : 'Das PDF ließ sich nicht öffnen.', fehler: true, bleibt: true });
    }
  };

  // after a PDF is added: go to its first page once it is laid out
  useEffect(() => {
    const id = ziel.current;
    if (!id || !seiten.some((s) => s.id === id)) return;
    ziel.current = null;
    if (anordnung === 'buehne') setAktuell(id);
    else requestAnimationFrame(() => steuer.current?.zeigeSeite(id));
  }, [seiten, anordnung]);

  const pdfWeg = (id: string) => {
    quelle.entferne(id);
    void loeschePdf(id).catch(() => {});
    tun({ typ: 'seitenWeg', praefix: `pdf-${id}-` });
    setEingaben((e) => ohneSeiten(e, `pdf-${id}-`));
    setTextfelder((t) => textfelderOhne(t, `pdf-${id}-`));
    setBilder((b) => bilderOhne(b, `pdf-${id}-`));
    setBildWahl((w) => (w?.seite.startsWith(`pdf-${id}-`) ? null : w));
    setPdfs((alt) => alt.filter((p) => p.id !== id));
    if (aktuell.startsWith(`pdf-${id}-`)) setAktuell(seiten[0].id);
  };

  // — pictures and photo pages (stage 6) —

  /** Where a new picture goes: the page in view; a covered solution page would hide it, so its sheet page takes it. */
  const bildZiel = () => {
    const s = seiten.find((x) => x.id === aktuell) ?? seiten[0];
    const id = s.art === 'loesung' && !aufgedeckt.has(s.id) ? s.id.replace('loesung-', 'blatt-') : s.id;
    return seiten.find((x) => x.id === id) ?? s;
  };

  /** A picture onto the page in view, in its visible part, taken with the tool "Bild" at once. */
  const bildEinfuegen = async (f: Blob & { name?: string }, versatz = 0) => {
    if (!istBild(f)) {
      setHinweis({ text: `„${f.name || 'Die Datei'}“ ist kein Bild.`, fehler: true });
      return;
    }
    const s = bildZiel();
    if ((bilder[s.id]?.length ?? 0) >= MAX_BILDER) {
      setHinweis({ text: `Auf ${s.kurz} ist kein Platz für weitere Bilder.`, fehler: true });
      return;
    }
    setHinweis({ text: 'Bild wird eingefügt …', bleibt: true });
    let v: { blob: Blob; b: number; h: number };
    try {
      v = await bildVerkleinern(f);
    } catch {
      setHinweis({ text: heic(f) ? 'Das Bild ließ sich nicht öffnen. Fotos im Format HEIC gehen nur in Safari.' : 'Das Bild ließ sich nicht öffnen.', fehler: true, bleibt: true });
      return;
    }
    const dateiId = neueId();
    bildQuelle.merke(dateiId, v.blob);
    let gesichert = true;
    try {
      await speichereBild(dateiId, v.blob);
    } catch {
      gesichert = false;
    }
    const platz = platzFuerBild(v.b, v.h, s, steuer.current?.sichtAufSeite(s.id) ?? null);
    const bild = bildEinfangen({ id: 'b' + neueId(), ...platz, x: platz.x + versatz * 24, y: platz.y + versatz * 24, drehung: 0, datei: dateiId }, s.b, s.h);
    setBilder((b) => bildDazu(b, s.id, bild));
    setBildWahl({ seite: s.id, id: bild.id });
    setStiftWahl((alt) => ({ ...alt, werkzeug: 'bild', zuletzt: 'bild' }));
    setSeitenOffen(false);
    setLabor(false);
    messung.bildEingefuegt();
    setHinweis(gesichert ? null : { text: 'Das Bild ist eingefügt, wird aber nicht gespeichert: Auf diesem Gerät ist kein Platz mehr. Nach dem Neuladen fehlt es.', fehler: true, bleibt: true });
  };

  /** A new picture in the place of one: as wide as it was, about its middle, turned, mirrored and framed as it was; not cut. */
  const bildErsetzen = async (f: File) => {
    const z = ersetzenZiel.current;
    ersetzenZiel.current = null;
    if (!z) return;
    if (!istBild(f)) {
      setHinweis({ text: `„${f.name}“ ist kein Bild.`, fehler: true });
      return;
    }
    setHinweis({ text: 'Bild wird ersetzt …', bleibt: true });
    let v: { blob: Blob; b: number; h: number };
    try {
      v = await bildVerkleinern(f);
    } catch {
      setHinweis({ text: heic(f) ? 'Das Bild ließ sich nicht öffnen. Fotos im Format HEIC gehen nur in Safari.' : 'Das Bild ließ sich nicht öffnen.', fehler: true, bleibt: true });
      return;
    }
    const dateiId = neueId();
    bildQuelle.merke(dateiId, v.blob);
    let gesichert = true;
    try {
      await speichereBild(dateiId, v.blob);
    } catch {
      gesichert = false;
    }
    const s = seitenRef.current.find((x) => x.id === z.seite);
    setBilder((alle) => {
      const alt = alle[z.seite]?.find((x) => x.id === z.id);
      if (!alt || !s) return alle;
      let b = alt.b;
      let h = (alt.b * v.h) / Math.max(1, v.b);
      // a tall picture in place of a wide one: no taller than the page allows
      const k = Math.min(1, (s.h * 0.85) / h);
      b *= k;
      h *= k;
      const n = bildEinfangen({ ...alt, x: alt.x + alt.b / 2 - b / 2, y: alt.y + alt.h / 2 - h / 2, b, h }, s.b, s.h);
      return bildAendern(alle, z.seite, z.id, { x: Math.round(n.x * 10) / 10, y: Math.round(n.y * 10) / 10, b: Math.round(b * 10) / 10, h: Math.round(h * 10) / 10, datei: dateiId, zuschnitt: undefined });
    });
    messung.bildtool('ersetzt');
    setHinweis(gesichert ? null : { text: 'Das Bild ist ersetzt, wird aber nicht gespeichert: Auf diesem Gerät ist kein Platz mehr. Nach dem Neuladen fehlt es.', fehler: true, bleibt: true });
  };

  const bilderEinfuegen = async (liste: File[]) => {
    for (let i = 0; i < liste.length; i++) await bildEinfuegen(liste[i], i);
  };

  /** A photo as a page of its own, after the PDFs (in place of the document camera); the view goes to it. */
  const fotoSeiteNeu = async (f: File) => {
    if (!istBild(f)) {
      setHinweis({ text: `„${f.name}“ ist kein Bild.`, fehler: true });
      return;
    }
    setHinweis({ text: 'Foto wird als Seite angelegt …', bleibt: true });
    let v: { blob: Blob; b: number; h: number };
    try {
      v = await bildVerkleinern(f);
    } catch {
      setHinweis({ text: 'Das Foto ließ sich nicht öffnen.', fehler: true, bleibt: true });
      return;
    }
    const id = neueId();
    bildQuelle.merke(id, v.blob);
    let gesichert = true;
    try {
      await speichereBild(id, v.blob);
    } catch {
      gesichert = false;
    }
    ziel.current = `foto-${id}`;
    setFotos((alt) => [...alt, { id, name: f.name || 'Foto', b: v.b, h: v.h }]);
    setSeitenOffen(false);
    setLabor(false);
    setHinweis(gesichert ? null : { text: 'Die Fotoseite ist da, wird aber nicht gespeichert: Auf diesem Gerät ist kein Platz mehr. Nach dem Neuladen fehlt sie.', fehler: true, bleibt: true });
  };

  const fotoWeg = (id: string) => {
    const seite = `foto-${id}`;
    const praefix = seite + '-';
    // a duplicated photo page shares its bytes: they go only with the last page that shows them
    const f = fotos.find((x) => x.id === id);
    const d = f ? fotoDatei(f) : id;
    if (!fotos.some((x) => x.id !== id && fotoDatei(x) === d)) {
      bildQuelle.entferne(d);
      void loescheBild(d).catch(() => {});
    }
    setLassoWahl((w) => (w?.seite === seite ? null : w));
    tun({ typ: 'seitenWeg', praefix });
    setEingaben((e) => ohneSeiten(e, praefix));
    setTextfelder((t) => textfelderOhne(t, praefix));
    setBilder((b) => bilderOhne(b, praefix));
    setBildWahl((w) => (w?.seite === seite ? null : w));
    setFotos((alt) => alt.filter((f) => f.id !== id));
    if (aktuell === seite) setAktuell(seiten[0].id);
  };

  /** The clipboard as Safari and Chrome give it (asked for with a tap; Safari shows its own "Einsetzen" first). */
  const ausAblage = async () => {
    try {
      for (const teil of await navigator.clipboard.read()) {
        const typ = teil.types.find((t) => t.startsWith('image/'));
        if (!typ) continue;
        const blob = await teil.getType(typ);
        await bildEinfuegen(new File([blob], 'Zwischenablage', { type: typ }));
        return;
      }
      setHinweis({ text: 'In der Zwischenablage ist kein Bild.' });
    } catch {
      setHinweis({ text: 'Die Zwischenablage ließ sich nicht lesen. Erlaube das Einsetzen, oder füge mit ⌘V ein.', fehler: true });
    }
  };

  // the bar's choice: the file picker or the camera come from a hidden field, opened in the tap itself (iOS wants that)
  const bildHolen = (art: BildQuelleArt) => {
    if (art === 'ablage') {
      void ausAblage();
      return;
    }
    const el = art === 'datei' ? bildDatei.current : art === 'foto' ? bildKamera.current : fotoSeite.current;
    if (!el) return;
    el.value = '';
    el.click();
  };

  // ⌘V (or the edit menu) with a picture on the clipboard, when nothing is being typed in
  useEffect(() => {
    const einfuegen = (e: ClipboardEvent) => {
      const t = document.activeElement;
      if (t instanceof HTMLElement && t.closest('input, textarea, select, [contenteditable="true"]')) return;
      const d = e.clipboardData;
      const f = [...(d?.files ?? [])].find((x) => istBild(x)) ?? [...(d?.items ?? [])].find((i) => i.kind === 'file' && i.type.startsWith('image/'))?.getAsFile();
      if (!f) {
        // no picture: what the lasso copied, if anything
        if (lassoEinfuegenRef.current && ablageRef.current) {
          e.preventDefault();
          lassoEinfuegenRef.current();
        }
        return;
      }
      e.preventDefault();
      void bildEinfuegenRef.current(f);
    };
    document.addEventListener('paste', einfuegen);
    return () => document.removeEventListener('paste', einfuegen);
  }, []);

  const waehlen = () => {
    const el = datei.current;
    if (!el) return;
    el.value = '';
    el.click();
  };

  // drag and drop on the Mac
  useEffect(() => {
    let tiefe = 0;
    const istDatei = (e: DragEvent) => !!e.dataTransfer && [...e.dataTransfer.types].includes('Files');
    const rein = (e: DragEvent) => {
      if (!istDatei(e)) return;
      e.preventDefault();
      tiefe++;
      setZiehen(true);
    };
    const drueber = (e: DragEvent) => {
      if (!istDatei(e)) return;
      e.preventDefault();
      e.dataTransfer!.dropEffect = 'copy';
    };
    const raus = (e: DragEvent) => {
      if (!istDatei(e)) return;
      tiefe = Math.max(0, tiefe - 1);
      if (!tiefe) setZiehen(false);
    };
    const ab = (e: DragEvent) => {
      if (!istDatei(e)) return;
      e.preventDefault();
      tiefe = 0;
      setZiehen(false);
      // pictures onto the page in view, a PDF as pages of its own
      const liste = [...(e.dataTransfer?.files ?? [])];
      const bilderDa = liste.filter((f) => istBild(f));
      if (bilderDa.length) void bilderEinfuegenRef.current(bilderDa);
      else if (liste[0]) void pdfOeffnenRef.current(liste[0]);
    };
    window.addEventListener('dragenter', rein);
    window.addEventListener('dragover', drueber);
    window.addEventListener('dragleave', raus);
    window.addEventListener('drop', ab);
    return () => {
      window.removeEventListener('dragenter', rein);
      window.removeEventListener('dragover', drueber);
      window.removeEventListener('dragleave', raus);
      window.removeEventListener('drop', ab);
    };
  }, []);
  const pdfOeffnenRef = useRef(pdfOeffnen);
  pdfOeffnenRef.current = pdfOeffnen;
  const ablageRef = useRef(ablage);
  ablageRef.current = ablage;
  const bildEinfuegenRef = useRef(bildEinfuegen);
  bildEinfuegenRef.current = bildEinfuegen;
  const bilderEinfuegenRef = useRef(bilderEinfuegen);
  bilderEinfuegenRef.current = bilderEinfuegen;

  // — pages —

  const index = Math.max(0, seiten.findIndex((s) => s.id === aktuell));
  const blaettern = useCallback(
    (r: 1 | -1) => {
      setAktuell((alt) => {
        const i = seiten.findIndex((s) => s.id === alt);
        const n = Math.min(seiten.length - 1, Math.max(0, i + r));
        return seiten[n]?.id ?? alt;
      });
    },
    [seiten],
  );
  const seiteWaehlen = (id: string) => {
    if (anordnung === 'buehne') {
      setAktuell(id);
      setSeitenOffen(false);
    } else steuer.current?.zeigeSeite(id);
  };

  // the overview of the stage closes when switching to the row, and the other way round
  useEffect(() => setSeitenOffen(false), [anordnung]);

  // — undo and redo: the page where it happens comes into view first, so its effect can be seen —

  const zurSeite = (seite: string) => {
    if (!seiten.some((s) => s.id === seite)) return;
    if (anordnung === 'buehne') {
      if (seite !== aktuell) setAktuell(seite);
    } else if (!steuer.current?.siehtSeite(seite)) steuer.current?.zeigeSeite(seite);
  };
  const zurueck = () => {
    const a = verlauf.zurueck.at(-1);
    if (!a) return;
    zurSeite(a.seite);
    tun({ typ: 'zurueck' });
  };
  const vor = () => {
    const a = verlauf.vor.at(-1);
    if (!a) return;
    zurSeite(a.seite);
    tun({ typ: 'vor' });
  };
  const verlaufTasten = useRef({ zurueck, vor });
  verlaufTasten.current = { zurueck, vor };

  // — keys —

  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      // Esc closes the lab from anywhere in it, also from the note fields
      if (e.key === 'Escape' && labor) {
        setLabor(false);
        return;
      }
      if (t.closest('input, textarea, select, [contenteditable="true"]')) return;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) verlaufTasten.current.vor();
        else verlaufTasten.current.zurueck();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        verlaufTasten.current.vor();
        return;
      }
      // in the lab and in a row of choices the keys belong to them; Space and Enter press a focused button
      if (t.closest('.ul-labor, .ul-bw, [role="radiogroup"]')) return;
      if (t.closest('button') && (e.key === ' ' || e.key === 'Enter')) return;
      if (lassoWahl && (e.key === 'Backspace' || e.key === 'Delete')) {
        e.preventDefault();
        lassoWegRef.current();
        return;
      }
      if (lassoWahl && mod && (e.key === 'c' || e.key === 'x' || e.key === 'd')) {
        e.preventDefault();
        if (e.key === 'c') lassoAktionenRef.current.kopieren();
        else if (e.key === 'x') lassoAktionenRef.current.ausschneiden();
        else lassoAktionenRef.current.doppel();
        return;
      }
      if (e.key === 'Escape') {
        if (lassoWahl) setLassoWahl(null);
        else if (bildWahl) setBildWahl(null);
        else if (seitenOffen && anordnung === 'buehne') setSeitenOffen(false);
        else steuer.current?.zurueck();
      } else if (mod || e.altKey) return;
      else if (anordnung === 'buehne' && (e.key === 'ArrowRight' || e.key === 'PageDown')) {
        e.preventDefault();
        blaettern(1);
      } else if (anordnung === 'buehne' && (e.key === 'ArrowLeft' || e.key === 'PageUp')) {
        e.preventDefault();
        blaettern(-1);
      } else if (anordnung === 'reihe' && (e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey))) {
        e.preventDefault();
        steuer.current?.scrollen(window.innerHeight * 0.85);
      } else if (anordnung === 'reihe' && (e.key === 'PageUp' || (e.key === ' ' && e.shiftKey))) {
        e.preventDefault();
        steuer.current?.scrollen(-window.innerHeight * 0.85);
      } else if (anordnung === 'reihe' && e.key === 'ArrowDown') {
        e.preventDefault();
        steuer.current?.scrollen(80);
      } else if (anordnung === 'reihe' && e.key === 'ArrowUp') {
        e.preventDefault();
        steuer.current?.scrollen(-80);
      }
    };
    window.addEventListener('keydown', taste);
    return () => window.removeEventListener('keydown', taste);
  }, [anordnung, blaettern, labor, seitenOffen, bildWahl, lassoWahl]);
  const lassoAktionenRef = useRef(lassoAktionen);
  lassoAktionenRef.current = lassoAktionen;
  const lassoWegRef = useRef(lassoWeg);
  lassoWegRef.current = lassoWeg;

  // — the report —

  const bericht = async () =>
    berichtText({
      datum: new Date(),
      stand: { sha: __APP_VERSION__.sha, date: __APP_VERSION__.date },
      blatt: blatt === null ? 'Beispiel' : 'eigenes',
      wahl: { anordnung, leiste, werkzeuge: werkzeugForm, stabil: stabilArt, tippen: tippArt },
      finger,
      antworten,
      geraet: {
        ua: navigator.userAgent,
        bildschirm: { b: screen.width, h: screen.height },
        dpr: window.devicePixelRatio || 1,
        fenster: { b: window.innerWidth, h: window.innerHeight },
        quer: matchMedia('(orientation: landscape)').matches,
        homeBildschirm: installiert(),
        speicher: await speicherLage(),
      },
      stift: messung.daten(),
      fliesstext: fliesstext(zoom.wert(), bildschirmHoehe()),
      striche: anzahlStriche(tinte),
      pdfSeiten: pdfs.reduce((n, p) => n + p.groessen.length, 0),
      tippen: messung.tippdaten(),
      eingaben: anzahlEingaben(eingaben),
      textfelder: anzahlTextfelder(textfelder),
      bilder: anzahlBilder(bilder),
      fotoseiten: fotos.length,
      tafeln: 1 + tafeln.length,
      leiste: messung.leistendaten(),
      einstellung: stift,
      baender: baender.zu + baender.offen,
    });

  /** What goes along to the next sheet: the pen and the answers, just as they are. */
  const uebergabe = (): Uebergabe => ({ geraet: { stift, finger: fingerWahl, stiftGesehen }, antworten });

  /** Leaves this sheet, saved first: when that fails it stays open, so nothing written is lost. */
  const verlasse = async (weiterMit: () => Promise<boolean>) => {
    if (verlassen.current) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    antwortenSichern();
    try {
      await speichereStand(blatt, { ...stand.current, ansicht: ansicht.current });
    } catch {
      setHinweis({ text: 'Speichern hat nicht geklappt, deshalb bleibt dieses Blatt offen. Ist der Speicher voll?', fehler: true, bleibt: true });
      return;
    }
    verlassen.current = true;
    if (await weiterMit().catch(() => false)) return aufraeumen();
    verlassen.current = false;
    spaeter();
    setHinweis({ text: 'Das Blatt ließ sich nicht öffnen. Ist die Stunde noch im Baukasten?', fehler: true });
  };
  const aufraeumen = () => {
    quelle.alleEntfernen();
    bildQuelle.alleEntfernen();
  };

  const blattOeffnen = async () => {
    if (await freigabe()) {
      setLabor(false);
      setBlattWahl(true);
    }
  };

  const neu = async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    // the checklist stays: what was just ticked is written first
    antwortenSichern();
    verlassen.current = true;
    try {
      await neuBeginnen(blatt);
    } catch {
      verlassen.current = false;
      setHinweis({ text: 'Löschen hat nicht geklappt. Bitte die Seite neu laden und noch einmal versuchen.', fehler: true, bleibt: true });
      return;
    }
    const u = { antworten, hinweis: 'Alles ist gelöscht. Das Blatt ist wieder leer.' };
    // a lesson gone from the Baukasten has no sheet any more: the example takes its place
    if (!(await onWechsel(blatt, u).catch(() => false))) await onWechsel(null, u);
    aufraeumen();
  };

  // — layout —

  const schwebend = leiste === 'schwebend';
  const streifen = anordnung === 'reihe' && seitenOffen;
  const rand = useMemo(
    () => ({
      // with the rail the row still needs room for the name above the page (40 px)
      oben: (schwebend ? 84 : anordnung === 'reihe' ? 56 : 24) + raender.oben,
      unten: (anordnung === 'buehne' ? 92 : 32) + (tastatur ? 0 : raender.unten) + leisteUnten,
      seite: 20,
    }),
    [schwebend, anordnung, raender.oben, raender.unten, tastatur, leisteUnten],
  );
  const s = seiten[index];

  const stiftAendern = useCallback((x: Partial<StiftWahl>) => setStiftWahl((alt) => ({ ...alt, ...x })), []);

  // how typed text looks (the text tool's settings), for the fields and the input bar
  const textStil = useMemo(
    () =>
      ({
        '--ul-text-farbe': eigeneFarbe(stift.textFarbe) ? stift.textFarbe : (STIFT_FARBEN.find((f) => f.v === stift.textFarbe) ?? STIFT_FARBEN[1]).wert,
        '--ul-text-gr': String(stift.textGroesse / 100),
        '--ul-text-font': (TEXT_SCHRIFTEN.find((f) => f.v === stift.textSchrift) ?? TEXT_SCHRIFTEN[0]).css,
        '--ul-text-gewicht': stift.textFett ? '700' : '500',
        '--ul-text-stil': stift.textKursiv ? 'italic' : 'normal',
        '--ul-text-ausr': stift.textMitte ? 'center' : 'left',
        '--ul-text-just': stift.textMitte ? 'center' : 'flex-start',
      }) as CSSProperties,
    [stift.textFarbe, stift.textGroesse, stift.textSchrift, stift.textFett, stift.textKursiv, stift.textMitte],
  );

  return (
    <div
      className={`ul-app is-${leiste} is-${anordnung}`}
      data-stift={stift.werkzeug}
      data-werkzeuge={werkzeugForm}
      data-labor={labor ? 'offen' : undefined}
      data-tastatur={tastatur ? 'offen' : undefined}
      style={tastatur ? { ...textStil, top: tastatur.oben, bottom: 'auto', height: tastatur.sicht } : textStil}
    >
      {!schwebend && (
        <div className="ul-schiene">
          <Leiste
            art="seitenleiste"
            anordnung={anordnung}
            stift={stift}
            onStift={stiftAendern}
            onMenue={onMenue}
            baender={baender}
            onAlleBaender={onAlleBaender}
            seite={seiteJetzt}
            onSeiteLeeren={onSeiteLeeren}
            kannZurueck={verlauf.zurueck.length > 0}
            kannVor={verlauf.vor.length > 0}
            onZurueck={zurueck}
            onVor={vor}
            onEinpassen={() => steuer.current?.einpassen()}
            seitenOffen={seitenOffen}
            onSeiten={() => setSeitenOffen((o) => !o)}
            onBild={bildHolen}
            ablage={!!ablage}
            onEinfuegen={lassoEinfuegen}
          />
          <button type="button" className="ul-werkzeug ul-labor-knopf" aria-label="Labor" title="Labor" aria-expanded={labor} onClick={() => setLabor((o) => !o)}>
            <span className="ul-werkzeug-zeichen">
              <Icon icon={FlaskConical} size={22} />
            </span>
            <span className="ul-werkzeug-name">Labor</span>
          </button>
        </div>
      )}
      {streifen && <Streifen seiten={seiten} doc={doc} tinte={tinte} bilder={bilder} bildQuelle={bildQuelle} aufgedeckt={aufgedeckt} aktuell={aktuell} quelle={quelle} onWahl={seiteWaehlen} onBlatt={() => void blattOeffnen()} onPdf={waehlen} onTafel={tafelNeu} onDoppel={seiteDoppeln} onWeg={seiteWeg} />}
      <main className="ul-buehne">
        <Flaeche
          doc={doc}
          blockNachId={blatt !== null}
          seiten={seiten}
          anordnung={anordnung}
          aktuell={aktuell}
          onAktuell={setAktuell}
          onBlaettern={blaettern}
          tinte={tinte}
          aufgedeckt={aufgedeckt}
          onAufdecken={onAufdecken}
          stift={stift}
          finger={finger}
          onStrich={onStrich}
          onRadiert={onRadiert}
          onBand={onBand}
          onStiftGesehen={onStiftGesehen}
          eingaben={eingaben}
          onText={onText}
          onStellen={onStellen}
          textfelder={textfelder}
          onTextfeldNeu={onTextfeldNeu}
          onTextfeldAendern={onTextfeldAendern}
          onTextfeldWeg={onTextfeldWeg}
          onTextfeldStufe={onTextfeldStufe}
          bilder={bilder}
          bildWahl={bildWahl}
          onBildWahl={onBildWahl}
          onBildAendern={onBildAendern}
          onBildWeg={onBildWeg}
          onBildDoppel={onBildDoppel}
          onBildEbene={onBildEbene}
          onBildErsetzen={onBildErsetzen}
          lassoWahl={lassoWahl}
          onLassoWahl={onLassoWahl}
          lassoAktionen={lassoAktionen}
          bildQuelle={bildQuelle}
          messung={messung}
          quelle={quelle}
          rand={rand}
          start={start.ansicht}
          onAnsicht={onAnsicht}
          onZoom={onZoom}
          steuer={steuer}
        />
        {schwebend && (
          <>
            <div className="ul-schwebe">
              <Leiste
                art="schwebend"
                anordnung={anordnung}
                stift={stift}
                onStift={stiftAendern}
                onMenue={onMenue}
                baender={baender}
                onAlleBaender={onAlleBaender}
                seite={seiteJetzt}
                onSeiteLeeren={onSeiteLeeren}
                kannZurueck={verlauf.zurueck.length > 0}
                kannVor={verlauf.vor.length > 0}
                onZurueck={zurueck}
                onVor={vor}
                onEinpassen={() => steuer.current?.einpassen()}
                seitenOffen={seitenOffen}
                onSeiten={() => setSeitenOffen((o) => !o)}
                onBild={bildHolen}
                ablage={!!ablage}
                onEinfuegen={lassoEinfuegen}
              />
            </div>
            <button type="button" className="ul-labor-chip" aria-label="Labor" title="Labor" aria-expanded={labor} onClick={() => setLabor((o) => !o)}>
              <Icon icon={FlaskConical} size={18} />
              <span>Labor</span>
            </button>
          </>
        )}
        {leisteZeigen && fokus && <Eingabeleiste feld={fokus} text={fokus.dataset.frei ? (textfelder[fokus.dataset.seite ?? '']?.find((f) => f.id === fokus.dataset.frei)?.text ?? '') : (eingaben[fokus.dataset.seite ?? '']?.[fokus.dataset.stelle ?? ''] ?? '')} tastatur={!!tastatur} />}
        {anordnung === 'buehne' && s && (
          <nav className="ul-blaettern" aria-label="Blättern">
            <button type="button" className="ul-rund" aria-label="Vorige Seite" title="Vorige Seite" disabled={index === 0} onClick={() => blaettern(-1)}>
              <Icon icon={ChevronLeft} size={24} />
            </button>
            <p className="ul-blaettern-text">
              <b>{s.kurz}</b>
              <span>
                Seite {index + 1} von {seiten.length}
              </span>
            </p>
            <button type="button" className="ul-rund" aria-label="Nächste Seite" title="Nächste Seite" disabled={index === seiten.length - 1} onClick={() => blaettern(1)}>
              <Icon icon={ChevronRight} size={24} />
            </button>
            {s.art === 'loesung' && aufgedeckt.has(s.id) && (
              <>
                <span className="ul-blaettern-trenner" aria-hidden="true" />
                <button type="button" className="ul-verdecken is-im-band" onClick={() => onAufdecken(s.id, false)}>
                  <Icon icon={EyeOff} size={16} />
                  Verdecken
                </button>
              </>
            )}
          </nav>
        )}
        {anordnung === 'buehne' && seitenOffen && (
          <Uebersicht seiten={seiten} doc={doc} tinte={tinte} bilder={bilder} bildQuelle={bildQuelle} aufgedeckt={aufgedeckt} aktuell={aktuell} quelle={quelle} onWahl={seiteWaehlen} onBlatt={() => void blattOeffnen()} onPdf={waehlen} onTafel={tafelNeu} onDoppel={seiteDoppeln} onWeg={seiteWeg} onZu={() => setSeitenOffen(false)} />
        )}
        {hinweis && (
          <div className={'ul-hinweis' + (hinweis.fehler ? ' is-fehler' : '')} role={hinweis.fehler ? 'alert' : 'status'}>
            <p>{hinweis.text}</p>
            {hinweis.bleibt && !hinweis.text.endsWith('…') && (
              <button type="button" className="ui-btn btn-ghost is-small" onClick={() => setHinweis(null)}>
                Schließen
              </button>
            )}
          </div>
        )}
        {ziehen && (
          <div className="ul-ablage" aria-hidden="true">
            <p>PDF oder Bild hier ablegen</p>
          </div>
        )}
      </main>
      <LaborTafel
        offen={labor}
        onZu={() => setLabor(false)}
        zoom={zoom}
        finger={finger}
        onFinger={setFingerWahl}
        antworten={antworten}
        onAntworten={antwortenAendern}
        onTeststriche={teststricheEinfuegen}
        onPdf={waehlen}
        onBlatt={() => void blattOeffnen()}
        onWerkzeug={(v) => {
          setStiftWahl((alt) => ({ ...alt, werkzeug: v, zuletzt: v }));
          setLabor(false);
        }}
        pdfs={pdfs}
        onPdfWeg={pdfWeg}
        fotos={fotos}
        onFotoWeg={fotoWeg}
        bericht={bericht}
        onNeu={() => void neu()}
        stand={`${__APP_VERSION__.sha || 'lokal'}`}
      />
      {blattWahl && (
        <BlattWahl
          offen={blatt}
          neuer={neuer}
          onZu={() => setBlattWahl(false)}
          onWahl={(id) => {
            setBlattWahl(false);
            if (id !== blatt) void verlasse(() => onWechsel(id, uebergabe()));
          }}
          onNeueFassung={() => {
            setBlattWahl(false);
            void verlasse(async () => {
              await onNeueFassung(uebergabe());
              return true;
            });
          }}
        />
      )}
      <input
        ref={datei}
        type="file"
        accept="application/pdf,.pdf"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void pdfOeffnen(f);
        }}
      />
      <input
        ref={bildDatei}
        type="file"
        accept="image/*"
        multiple
        hidden
        data-bild="datei"
        onChange={(e) => {
          const liste = [...(e.target.files ?? [])];
          e.target.value = '';
          if (liste.length) void bilderEinfuegen(liste);
        }}
      />
      <input
        ref={bildErsetzenFeld}
        type="file"
        accept="image/*"
        hidden
        data-bild="ersetzen"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void bildErsetzen(f);
          else ersetzenZiel.current = null;
        }}
      />
      <input
        ref={bildKamera}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        data-bild="kamera"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void bildEinfuegen(f);
        }}
      />
      <input
        ref={fotoSeite}
        type="file"
        accept="image/*"
        hidden
        data-bild="seite"
        onChange={(e) => {
          // no capture: the iPad offers the camera, the photo library and Files (a page photographed earlier)
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void fotoSeiteNeu(f);
        }}
      />
    </div>
  );
}

