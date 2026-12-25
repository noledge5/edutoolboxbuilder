// Labor Unterricht: the report the teacher copies into the chat: when, which lab build, his choice, every answer of
// the checklist with its note, and what the device measured. Plain German text, numbers with a decimal comma.
import type { Leistendaten, Stiftdaten, Tippdaten } from './messung';
import { BAND_FARBEN, BAND_MUSTER, eigeneFarbe, inMm, LASER_FARBEN, MARKER_FARBEN, STIFT_FARBEN, TEXT_SCHRIFTEN, type Farbe } from './tinte';
import type { StiftWahl } from './speicher';
import { fliesstextText } from './messung';
import { PRUEFLISTE, type Antworten } from './pruefliste';
import { wahlText, type Wahl } from './varianten';
import { STUFEN } from './textfelder';

export interface Geraet {
  ua: string;
  bildschirm: { b: number; h: number };
  dpr: number;
  fenster: { b: number; h: number };
  quer: boolean;
  homeBildschirm: boolean;
  /** navigator.storage: persisted() and estimate(); null where the browser has none. */
  speicher: { dauerhaft: boolean | null; belegt: number | null; gesamt: number | null } | null;
}

export interface BerichtDaten {
  datum: Date;
  /** The build (vite.config.ts, __APP_VERSION__): short commit id and commit time. */
  stand: { sha: string; date: string };
  /** The example or one of the teacher's own sheets (stage 9); never its title. */
  blatt: 'Beispiel' | 'eigenes';
  wahl: Wahl;
  finger: boolean;
  antworten: Antworten;
  geraet: Geraet;
  stift: Stiftdaten;
  fliesstext: { px: number; anteil: number };
  striche: number;
  pdfSeiten: number;
  tippen: Tippdaten;
  /** Fields with typed text. */
  eingaben: number;
  /** Text boxes with text on the pages (stage 5). */
  textfelder: number;
  /** Pictures on the pages and photo pages (stage 6). */
  bilder: number;
  fotoseiten: number;
  /** Board pages, the first one included (stage 7). */
  tafeln: number;
  /** What the bar of stage 3 showed. */
  leiste: Leistendaten;
  /** The pen as it is set now. */
  einstellung: StiftWahl;
  /** Tapes on the pages now. */
  baender: number;
}

const zwei = (n: number) => String(n).padStart(2, '0');
export const tag = (d: Date) => `${zwei(d.getDate())}.${zwei(d.getMonth() + 1)}.${d.getFullYear()}`;
const uhr = (d: Date) => `${zwei(d.getHours())}:${zwei(d.getMinutes())}`;

/** A number with a decimal comma. */
export const zahl = (n: number, stellen = 1) => n.toFixed(stellen).replace('.', ',');

export function bytes(n: number): string {
  if (n >= 1e9) return `${zahl(n / 1e9)} GB`;
  if (n >= 1e6) return `${zahl(n / 1e6)} MB`;
  if (n >= 1e3) return `${zahl(n / 1e3, 0)} KB`;
  return `${n} Byte`;
}

const janein = (b: boolean) => (b ? 'ja' : 'nein');

/** A pen colour by its name, or "eigene Farbe #…". */
const farbName = (v: string, farben: Farbe[] = STIFT_FARBEN) => (eigeneFarbe(v) ? `eigene Farbe ${v}` : (farben.find((f) => f.v === v) ?? farben[0]).l);
const mm = (einheiten: number) => `${zahl(inMm(einheiten), 2)} mm`;
const prozent = (v: number) => (v > 0 ? `${Math.round(v)} %` : 'aus');

export function berichtText(d: BerichtDaten): string {
  const g = d.geraet;
  const e = d.einstellung;
  const s = d.stift;
  const standTag = d.stand.date ? new Date(d.stand.date) : null;
  const zeilen = [
    'Labor Unterricht, Etappe 9: Bericht',
    `Datum: ${tag(d.datum)}, ${uhr(d.datum)}`,
    `Laborstand: ${d.stand.sha || 'unbekannt'}${standTag && !Number.isNaN(standTag.getTime()) ? ` vom ${tag(standTag)}` : ''}`,
    `Blatt: ${d.blatt}`,
    `Gewählt: ${wahlText(d.wahl)}`,
    `Mit dem Finger schreiben: ${d.finger ? 'an' : 'aus'}`,
    '',
    'Prüfliste',
  ];
  PRUEFLISTE.forEach((p, i) => {
    const e = d.antworten[p.plan];
    zeilen.push(`${i + 1}. ${p.text} (Plan ${p.plan}): ${e?.antwort ?? 'offen'}`);
    if (e?.notiz?.trim()) zeilen.push(...e.notiz.trim().split('\n').map((z, k) => (k ? '   ' : '   Notiz: ') + z));
  });
  zeilen.push(
    '',
    'Gerät',
    `Browser: ${g.ua}`,
    `Bildschirm: ${g.bildschirm.b} × ${g.bildschirm.h}, Pixeldichte ${zahl(g.dpr, g.dpr % 1 ? 2 : 0)}`,
    `Fenster: ${g.fenster.b} × ${g.fenster.h}, ${g.quer ? 'quer' : 'hochkant'}`,
    `Home-Bildschirm-App: ${janein(g.homeBildschirm)}`,
    fliesstextText(d.fliesstext),
    `Stift gesehen: ${janein(s.stiftGesehen)}`,
    `Druck: ${s.druck ? `${zahl(s.druck.min, 2)} bis ${zahl(s.druck.max, 2)}` : 'nicht gemessen'}`,
    `Neigung gesehen: ${janein(s.neigung)}${s.hoehenwinkel ? ` (Höhenwinkel ${Math.round(s.hoehenwinkel.min)}° bis ${Math.round(s.hoehenwinkel.max)}°)` : ''}`,
    `Punkte je Bewegung (gebündelt): ${s.gebuendelt === null ? 'nicht gemessen' : `${zahl(s.gebuendelt)} im Schnitt`}`,
    `Vorhergesagte Punkte: ${s.vorhersage ? 'ja' : 'nein'}`,
    `Bildzeit beim Schreiben: ${s.bildzeit ? `${zahl(s.bildzeit.p50)} ms im Median, ${zahl(s.bildzeit.p95)} ms bei 95 %` : 'nicht gemessen'}`,
    `Fingerkontakt: ${s.kontakt ? `${Math.round(s.kontakt.p50)} px im Median, höchstens ${Math.round(s.kontakt.max)} px` : 'nicht gemessen'}`,
    `Als Handballen übergangen: ${s.verworfen ? `${s.verworfen.anzahl} (${Math.round(s.verworfen.p50)} px im Median, ab ${Math.round(s.verworfen.min)} px)` : 'keine'}`,
    `Zoomen mit zwei Fingern begonnen: ${s.zweiFinger} Mal`,
    `Bildschirmtastatur: ${d.tippen.tastatur ? `bis ${d.tippen.tastatur} px hoch` : 'nicht gesehen'}`,
    `Tasten ohne Bildschirmtastatur (Hardware-Tastatur): ${d.tippen.hardware}`,
    `Mit dem Pencil in Felder geschrieben (Scribble): ${d.tippen.scribble} Mal`,
    `Felder mit getipptem Text: ${d.eingaben}`,
    `Textfelder: ${d.textfelder} auf den Seiten, ${d.leiste.textfelder} angelegt, neue ${(STUFEN.find((s) => s.v === d.einstellung.textfeldStufe) ?? STUFEN[1]).l}`,
    `Bilder: ${d.bilder} auf den Seiten, ${d.leiste.bilder} eingefügt, ${d.fotoseiten} Fotoseiten`,
    `Lasso: ${d.leiste.lasso.auswahlen} Auswahlen, ${d.leiste.lasso.bewegt} verschoben oder skaliert, ${d.leiste.lasso.eingefuegt} eingefügt; Tafeln: ${d.tafeln}`,
    `Bildtools: ${d.leiste.bildtools.zuschnitt} zugeschnitten, ${d.leiste.bildtools.spiegeln} gespiegelt, Deckkraft ${d.leiste.bildtools.deckkraft}, Rahmen ${d.leiste.bildtools.rahmen}, Ebene ${d.leiste.bildtools.ebene}, ${d.leiste.bildtools.ersetzt} ersetzt`,
    `Stift jetzt: ${farbName(e.stiftFarbe)}, ${mm(e.stiftBreite)}, Glättung ${prozent(e.glaettung)}, Stabilisierung ${prozent(e.stabil)}, Formen gerade ziehen ${e.formen ? 'an' : 'aus'}`,
    `Marker jetzt: ${farbName(e.markerFarbe, MARKER_FARBEN)}, ${mm(e.markerBreite)}, Glättung ${prozent(e.markerGlaettung)}, Stabilisierung ${prozent(e.markerStabil)}`,
    `Band jetzt: ${e.bandForm === 'flaeche' ? 'Fläche' : `Streifen ${mm(e.bandBreite)}, einrasten ${e.bandEinrasten ? 'an' : 'aus'}`}, ${farbName(e.bandFarbe, BAND_FARBEN)}, ${(BAND_MUSTER.find((m) => m.v === e.bandMuster) ?? BAND_MUSTER[0]).l}`,
    `Text jetzt: ${farbName(e.textFarbe)}, ${Math.round(e.textGroesse)} %, Schrift ${(TEXT_SCHRIFTEN.find((f) => f.v === e.textSchrift) ?? TEXT_SCHRIFTEN[0]).l}${e.textFett ? ', fett' : ''}${e.textKursiv ? ', kursiv' : ''}, ${e.textMitte ? 'zentriert' : 'linksbündig'}, Autokorrektur ${e.textKorrektur ? 'an' : 'aus'}`,
    `Laser jetzt: ${e.laserArt === 'spot' ? 'Spotlight' : `Punkt, Spur ${e.laserSpur > 0 ? `${zahl(e.laserSpur / 1000)} s` : 'aus'}`}, ${farbName(e.laserFarbe, LASER_FARBEN)}, Größe ${Math.round((e.laserGroesse / 6) * 100)} %`,
    `Radierer jetzt: ${Math.round(e.radiererGroesse * 2)} px, ${e.radiererNur === 'alles' ? `alles, Bänder ${e.radiererBaender ? 'mit' : 'nicht'}` : e.radiererNur === 'stift' ? 'nur Stift' : 'nur Marker'}, ${d.leiste.geleert} Mal Seite geleert`,
    `Formen gerade gezogen: ${d.leiste.formen.linie} Linien, ${d.leiste.formen.ellipse} Kreise oder Ellipsen, ${d.leiste.formen.rechteck} Rechtecke, ${d.leiste.formen.vieleck} Dreiecke, schräge Rechtecke oder Vielecke, ${d.leiste.formen.pfeil} Pfeile`,
    `Abdeckband: ${d.leiste.baender} gelegt, ${d.baender} auf den Seiten, ${d.leiste.bandAuf} Mal auf- oder zugedeckt, ${d.leiste.alleBaender} Mal alle auf einmal`,
    `Menüs der Leiste geöffnet: ${d.leiste.menue} Mal`,
    `Striche: ${d.striche}`,
    `PDF-Seiten geöffnet: ${d.pdfSeiten}`,
  );
  const sp = g.speicher;
  zeilen.push(`Speicher dauerhaft: ${sp?.dauerhaft === null || !sp ? 'unbekannt' : janein(sp.dauerhaft)}`);
  zeilen.push(`Speicher belegt: ${sp?.belegt != null ? bytes(sp.belegt) : 'unbekannt'}${sp?.gesamt ? ` von ${bytes(sp.gesamt)}` : ''}`);
  return zeilen.join('\n');
}
