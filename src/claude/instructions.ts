// The instructions for Claude ("Anleitung für Claude"): a hand-written guide (anleitung.md) with the block reference,
// the icon list, the Bildungsplan areas, the school year and a compact example generated from the code, so they
// always match what the app accepts.
import template from './anleitung.md?raw';
import { FOREIGN_LANGUAGE_DOMAINS } from '../library/curriculum';
import { BW_2026_27, dayText, schoolWeekCount, schoolWeeks } from '../library/yearplan';
import { BLOCK_ORDER, BLOCK_TYPES, GROUPS, type FieldDef } from '../model/blockTypes';
import type { BlockType } from '../model/types';
import { TOPIC_ICONS } from '../topicIcons';
import { lessonExample } from './examples';

export const APP_URL = 'https://noledge5.github.io/edutoolboxbuilder/';
export const INSTRUCTIONS_FILE_NAME = 'Arbeitsblatt-Baukasten Anleitung fuer Claude.md';

/** What each block is for, in the words of the teacher. */
const BLOCK_USE: Record<BlockType, string> = {
  heading: 'Zwischenüberschrift auf der Seite.',
  text: 'Kurzer Informations- oder Materialtext; als Material mit `mat` (z. B. `"M1"`).',
  hint: 'Kasten mit Titel für Tipps, Sicherheitshinweise oder Einschränkungen.',
  merksatz: 'Zur Sicherung, gern mit Lücken.',
  wordbank: 'Begriffe als Hilfe für Lücken oder Beschriftungen.',
  image: 'Platz für ein Bild mit Bildunterschrift; in `search` englische Suchwörter für die Bildsuche der Lehrkraft, die Quelle trägt der Baukasten ein. In `labels` nur die Wörter, die Lehrkraft setzt sie aufs Bild: `labelStyle` `"nummern"` (mit Legende), `"luecken"` (zum Ausfüllen, z. B. „Beschrifte M2“) oder `"text"` (Wörter im Bild).',
  flow: 'Stationen nebeneinander, mit Pfeilen verbunden (bis etwa 5).',
  chart: 'Klimadiagramm (10 °C = 20 mm), Säulen oder Linie.',
  qr: 'QR-Code zu einem Link (Video, Simulation, Karte).',
  code: 'Mit Zeilennummern und Hervorhebung, z. B. Python zum Lesen und Nachvollziehen.',
  open: 'Mit Schreiblinien.',
  mc: 'Eine oder mehrere richtig.',
  gap: 'Mit Lösungen in den Lücken.',
  table: 'Spaltenköpfe und erste Spalte sind vorgegeben. `fill` `"werte"`: Zellen gedruckt, als Daten zum Auswerten.',
  match: 'Linke und rechte Spalte werden mit Linien verbunden.',
  draw: 'Feld zum Zeichnen, Beschriften oder Rechnen.',
  order: 'In richtiger Folge eingeben. `code` `"1"`: Programmzeilen (Einrückung bleibt), gut vor dem eigenen Schreiben.',
  sort: 'Begriffe in Gruppen: Spalten, Ankreuzen oder zwei Kreise (Venn, genau 2 Gruppen).',
  timeline: 'Lücken für Ereignisse (mit Wortspeicher) oder Zeiten.',
  profile: 'Tier, Land, Person: Merkmale mit Angaben, Lücken oder Linien, mit Bild.',
  errors: 'Fach- oder Sprachfehler finden und verbessern.',
  crossword: 'Legt sich selbst aus (5 bis 10 Wörter mit gemeinsamen Buchstaben).',
  wordsearch: '6 bis 10 Fachbegriffe zum Wiederholen.',
  warmup: 'Rückblick zu Beginn: 2–3 Fragen aus früheren Stunden (Abruffragen aus dem Kontext), nie Stoff dieser Stunde, z. B. `Was hält die Folie zurück? | Wärmestrahlung | Stunde 2`.',
  example: 'Ein neuer Weg Schritt für Schritt vorgemacht, daneben zum Selbermachen mit Lücken: Grammatik, Karten und Diagramme auswerten, Programme nachvollziehen. Danach eine Aufgabe ohne Beispiel.',
  control: 'Lösungen am Ende des Blatts; der Baukasten holt sie selbst aus den Aufgaben. Nicht im Test.',
  selfcheck: '„Ich kann …“ mit Smileys, am Ende einer Stunde.',
  plan: 'Nur Lehrkraft-Seite: Stundenverlauf als Tabelle.',
  goal: 'Nur Lehrkraft-Seite: Ziel der Stunde und Bildungsplanbezug.',
  hook: 'Nur Lehrkraft-Seite: Art, Impuls, Auflösung und Leitfrage; daraus baut der Baukasten die Einstiegsfolie.',
  path: 'Nur Lehrkraft-Seite: der Lernweg der Stunde, den du **vor** den Blättern planst; Blätter und Folien folgen ihm. Je Zeile ein Lernschritt mit Material (M1 …), Aufgabe (mit Seite) und Erkenntnis.',
  expect: 'Nur Lehrkraft-Seite: typische Schüleraussagen und ihre Bewertung.',
  recall: 'Nur Lehrkraft-Seite: Fragen zum Stoff dieser Stunde, mit Antworten. Der Baukasten stellt sie in späteren Stunden, nicht in dieser.',
  vocab: 'Eine Liste je Wortfeld (Überschrift = Wortfeld); leere Spalten fallen weg. Für anschauliche Wörter (Dinge, Tiere, Essen) in `picwords` ein englisches Suchwort, dann bekommt die Liste eine Bildspalte, die die Lehrkraft füllt; `pics` lässt du leer.',
  foldtest: 'Vorgegebenes Wort, Schreiblinie, Faltlinie, Lösung zum Selbstkontrollieren; als „test“ ohne Lösungsspalte.',
  picvocab: 'Bilder (Emoji oder eingefügte Bilder) mit Beschriftungslinie („Label the pictures“).',
  wordweb: 'Mindmap: Mitte und Äste mit Wörtern, Lücken und Lösungen.',
  grammar: 'Regel, Signalwörter und Beispielsätze.',
  forms: 'Konjugation, z. B. to be, have got, simple present; auch mit Lücken.',
  jumble: 'Die Wörter eines Satzes erscheinen gemischt, die Lösung ist der Satz.',
  transform: 'Ausgangssatz → Zielform (z. B. negative, question) mit Schreiblinie.',
  syntax: 'Tabelle mit farbigen Spalten (subject, verb, object, place, time).',
  listening: 'Phase, Track im Lehrwerk, QR-Code zur Audiodatei, Transkript.',
  reading: 'Mit automatischen Zeilennummern und Worterklärungen als Fußnote.',
  truefalse: 'Mehrere Aussagen in einer Tabelle zum Ankreuzen.',
  phrases: 'Zweispaltig: Englisch | Deutsch.',
  rolecards: 'Karten A und B zum Ausschneiden, z. B. für Information Gap.',
  bingo: 'Raster für „Find someone who …“ (mit Namenslinie) oder Bingo.',
  writing: 'Satzanfänge mit Linien und eine Checkliste für den eigenen Text.',
  mediation: 'Deutsche Vorlage im Kasten, englische Aufgabe, Schreiblinien, Lösung.',
  gradescale: 'Zählt die Punkte aller Aufgaben (Inhalt und Sprache) und zeigt die Punktbereiche der Noten 1–6.',
  tipcards: 'Zum Ausschneiden: sammelt die Tipps aller Aufgaben des Blatts.',
};

const VARIANT_TEXT = '`"accent-2"`, `"accent"`, `"neutral"`';

/** Fields every task has, or every material block: described once, not with each block. */
const COMMON = new Set(['sym', 'form', 'level', 'points', 'langPoints', 'competence', 'tip', 'help', 'mat']);

/** A field in short: its key, the format hint of its label, its values. */
function fieldText(f: FieldDef): string {
  const hint = /\(([^)]*)\)/.exec(f.label)?.[1];
  const values =
    f.kind === 'seg'
      ? f.options.map((o) => `\`${JSON.stringify(o.v)}\``).join('/')
      : f.kind === 'number'
        ? `${f.min}–${f.max}`
        : f.kind === 'variant'
          ? VARIANT_TEXT
          : f.kind === 'image'
            ? 'Bild-ID'
            : f.kind === 'pics'
              ? 'Bild-IDs je Zeile'
              : f.kind === 'audio'
                ? 'setzt die Lehrkraft, leer lassen'
                : '';
  const more = [hint, values].filter(Boolean).join('; ');
  return `\`${f.key}\`${more ? ` (${more})` : ''}`;
}

/** One block type in the reference, one line: what it is for and its own fields. */
export function blockEntry(t: BlockType): string {
  const T = BLOCK_TYPES[t];
  const fields = T.fields.filter((f) => f.kind !== 'preset' && !COMMON.has(f.key)).map(fieldText);
  const mat = T.fields.some((f) => f.key === 'mat') ? ' Material: `mat`.' : '';
  return `- **\`${t}\`** ${T.label}${T.task ? ' (Aufgabe)' : ''}${T.span === 12 ? '' : `, Breite ${T.span}`}. ${BLOCK_USE[t]} Felder: ${fields.join(', ') || '–'}.${mat}`;
}

/**
 * The didactic guidelines in short, for the requests that do not carry the whole Anleitung (Stunde prüfen). Keep it in
 * step with „Wie du planst“ and the „Feste Regeln“ in anleitung.md.
 */
export const DIDACTICS_BRIEF =
  'Didaktisch (Kurzfassung der Leitlinien): Jeder Auftrag beginnt mit einem Operator und verlangt genau, was er sagt. Niveau G vor allem Wiedergeben (AFB I: nennen, beschreiben, zuordnen), ' +
  'M Anwenden und Zusammenhänge herstellen (AFB II: erklären, vergleichen, auswerten), E Beurteilen und Gestalten (AFB III: beurteilen, begründet Stellung nehmen, entwickeln). ' +
  'Aufgaben verlangen Denken statt Abschreiben (vergleichen, begründen, vorhersagen, Fehler finden); falsche Antworten beim Ankreuzen sind typische Fehlvorstellungen. ' +
  'Hilfen in Stufen als `tip` (erst den Blick lenken, dann eine Strategie, dann ein Teil der Lösung), sprachliche Hilfen (Wortspeicher, Satzanfänge), einfache Sprache: ein Auftrag je Satz. ' +
  'Jede Aufgabe ist allein mit dem lösbar, was davor auf dem Blatt steht (Infotext, Material, Abbildung) oder aus früheren Stunden sicher bekannt ist; das Wissen kommt vor der Aufgabe. ' +
  'Die Aufgaben steigen vom Einfachen zum Schweren (erst AFB I, dann II, dann III). Neue Fachbegriffe werden eingeführt (Infotext, Merksatz), gesichert und danach benutzt; was die Klasse aus den Stunden davor kennt, wird aufgegriffen statt neu erklärt. ' +
  'Steht ein Klassenprofil oder stehen Grundsätze der Lehrkraft im Auftrag, richte dich danach.';

function blockReference(): string {
  return GROUPS.map((g, gi) => {
    const types = BLOCK_ORDER.filter((t) => BLOCK_TYPES[t].group === gi);
    return `**${g.label}**\n${types.map(blockEntry).join('\n')}`;
  }).join('\n\n');
}

const holidays = () =>
  BW_2026_27.holidays.map((h) => `${h.name} ${dayText(h.from, true)}–${dayText(h.to, true)}`).join(', ') +
  `; erster Schultag ${dayText(BW_2026_27.start, true)}, letzter ${dayText(BW_2026_27.end, true)}.`;

/** The date of this Anleitung. A chat request names it, so Claude says when its copy in the project is older. */
export const INSTRUCTIONS_DATE = '24.12.2026';
export const VERSION_NOTE = `Diese Anfrage gehört zur Anleitung „Arbeitsblatt-Baukasten“ vom ${INSTRUCTIONS_DATE}. Nennt deine Anleitung einen älteren Stand oder keinen, sag es mir in einem Satz, bevor du baust (die neue lädt man im Baukasten unter „Mit KI bauen“).`;

/** The full instructions as Markdown. */
export function claudeInstructions(): string {
  const fill: Record<string, string> = {
    APP_URL,
    STAND: INSTRUCTIONS_DATE,
    BEREICHE: FOREIGN_LANGUAGE_DOMAINS.map((d) => `„${d}“`).join(', '),
    SCHULJAHR: BW_2026_27.name,
    SCHULWOCHEN: String(schoolWeekCount(schoolWeeks(BW_2026_27))),
    FERIEN: holidays(),
    BAUSTEINE: blockReference(),
    SYMBOLE: TOPIC_ICONS.map((i) => i.key).join(', '),
    BEISPIEL: JSON.stringify(lessonExample()),
  };
  // Only the known placeholders: {{s}} and the like in the text are examples of the highlight syntax.
  return template.replace(/\{\{([A-Z_]+)\}\}/g, (all, key: string) => fill[key] ?? all);
}

/** The placeholders the template must contain (checked by the tests). */
export const PLACEHOLDERS = ['STAND', 'APP_URL', 'BEREICHE', 'SCHULJAHR', 'SCHULWOCHEN', 'FERIEN', 'BAUSTEINE', 'SYMBOLE', 'BEISPIEL'];
export { template as instructionsTemplate };
