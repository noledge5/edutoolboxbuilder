// Sample library for `npm run demo`: three subjects, several classes, modules with real-looking worksheets, planned and
// empty ones. Only the demo mode loads it, into its own browser storage (its own port), never into the teacher's data.
import { createBlock as b } from '../model/ops';
import { seedDoc } from '../model/seed';
import type { Block, Doc, Page, SheetType, WorkForm } from '../model/types';
import type { Competence, Lesson, Library, Module } from '../library/types';
import { BW_2026_27 } from '../library/yearplan';

const HOUR = 3_600_000;
const FOOTER = 'Musterschule';

function page(title: string, kicker: string, type: SheetType, form: WorkForm, blocks: Block[]): Page {
  return { title, kicker, type, form, nameField: type === 'lehrkraft' ? 'aus' : 'name', blocks };
}

function doc(m: Module, n: number, pages: Page[]): Doc {
  return { icon: m.icon, lang: m.lang, help: m.help, footer: `${FOOTER} · ${m.subject}`, code: `K${m.grade} · M${m.number} · S${n}`, pages };
}

function comp(id: string, area: string, g: string, m: string, e: string, lessons: string, domain = ''): Competence {
  return { id, area, g, m, e, lessons, domain };
}

function mod(id: string, subject: string, grade: number, number: number, title: string, icon: string, description: string, weeks: number, competences: Competence[] = []): Module {
  return {
    id,
    subject,
    grade,
    number,
    title,
    icon,
    description,
    competences,
    lang: /englisch/i.test(subject) ? 'en' : 'de',
    help: true,
    textbook: /englisch/i.test(subject) ? 'Green Line' : '',
    weeks,
    start: '',
    updatedAt: Date.now() - 400 * HOUR,
  };
}

/** A worked-out lesson (with pages) or a planned one (no pages, a planning note). */
function lesson(m: Module, number: number, title: string, pages: Page[] | null, plan = '', ago = 200): Lesson {
  return {
    id: `${m.id}-s${number}`,
    moduleId: m.id,
    number,
    title,
    textbook: '',
    plan,
    role: '',
    competences: [],
    doc: doc(m, number, pages ?? [page(title, `Klasse ${m.grade} · ${m.title}`, 'uebung', 'allein', [])]),
    slides: [],
    slideDesign: 'organisch',
    boards: [],
    updatedAt: Date.now() - ago * HOUR,
  };
}

export function demoLibrary(): Library {
  // — Geographie, Klasse 9 —
  const klima = mod('demo-geo9-m1', 'Geographie', 9, 1, 'Das Klima kippt', 'thermometer-sun', 'Vom Zusammenhang zwischen CO₂ und Temperatur zum Mechanismus des Treibhauseffekts.', 5, [
    comp('k1', 'Klimadiagramme lesen', 'Ich kann Temperatur und Niederschlag ablesen.', 'Ich kann zwei Klimadiagramme vergleichen.', 'Ich kann aus einem Diagramm auf die Klimazone schließen.', '1', 'Methodenkompetenz'),
    comp('k2', 'Den Treibhauseffekt erklären', 'Ich kann die Schritte im Fließschema nennen.', 'Ich kann den Treibhauseffekt mit eigenen Worten erklären.', 'Ich kann natürlichen und zusätzlichen Treibhauseffekt unterscheiden.', '2, 3', 'Analysekompetenz'),
    comp('k3', 'Folgen beurteilen', 'Ich kann Folgen des Klimawandels nennen.', 'Ich kann Folgen für eine Region beschreiben.', 'Ich kann Maßnahmen bewerten.', '4', 'Urteilskompetenz'),
  ]);
  const seed = seedDoc();
  const klimaLessons = [
    lesson(klima, 1, 'CO₂ und Temperatur', [
      page('Zwei Kurven, ein Zusammenhang?', 'Klasse 9 · CO₂ und Temperatur', 'uebung', 'zu zweit', [
        b('text', { text: 'Seit 1850 messen Wetterstationen die Temperatur. Seit 1958 misst eine Station auf dem Mauna Loa (Hawaii) den CO₂-Gehalt der Luft.' }),
        b('image', { caption: 'M1: CO₂-Gehalt und Temperatur seit 1850', height: 150 }, 7),
        b('hint', { title: 'So liest du ein Diagramm', text: 'Erst die Achsen, dann der Verlauf, dann die Ausreißer.' }, 5),
        b('mc', { prompt: 'Wie hat sich der CO₂-Gehalt seit 1958 entwickelt?', options: 'Er ist gleich geblieben.\n*Er ist stetig gestiegen.\nEr ist gesunken.' }),
        b('table', { prompt: 'Lies die Werte ab.', cols: 'Jahr\nCO₂ (ppm)\nTemperatur (°C)', rows: '1960\n1990\n2020' }),
        b('open', { prompt: 'Beweisen die beiden Kurven, dass CO₂ die Erde erwärmt? Begründe.', lines: 3 }),
      ]),
    ], '', 30),
    { ...lesson(klima, 2, 'Der Treibhauseffekt', null, '', 2), doc: { ...seed, footer: `${FOOTER} · Geographie` } },
    lesson(klima, 3, 'Natürlich oder gemacht?', [
      page('Natürlicher und zusätzlicher Treibhauseffekt', 'Klasse 9 · Sicherung', 'sicherung', 'allein', [
        b('warmup', { items: 'Wie hat sich der CO₂-Gehalt seit 1958 entwickelt? | Er ist stetig gestiegen. | Stunde 1\nWelches Glas wurde im Versuch wärmer? | das Glas mit der Folie | Stunde 2' }),
        b('heading', { text: 'Ohne Treibhauseffekt kein Leben' }),
        b('gap', { prompt: 'Ergänze.', text: 'Ohne den natürlichen Treibhauseffekt läge die Durchschnittstemperatur bei [[−18]] °C, mit ihm bei etwa [[15]] °C.' }),
        b('match', { prompt: 'Ordne zu.', left: 'Kohlenstoffdioxid\nMethan\nLachgas', right: 'Rinderhaltung und Reisanbau\nDüngung in der Landwirtschaft\nVerbrennen von Kohle, Öl und Gas', solution: '2, 3, 1' }),
        b('wordbank', { words: 'Verkehr\nIndustrie\nLandwirtschaft\nHeizen' }),
        b('merksatz', { text: 'Der Mensch [[verstärkt]] den natürlichen Treibhauseffekt.' }),
        b('control', {}),
      ]),
    ], '', 50),
    lesson(klima, 4, 'Folgen in Europa', null, 'Gruppenpuzzle: Alpen, Mittelmeer, Nordsee. Je Gruppe ein Steckbrief.', 120),
  ];
  const platten = mod('demo-geo9-m2', 'Geographie', 9, 2, 'Die Erde in Bewegung', 'mountain', 'Plattentektonik, Vulkane und Erdbeben.', 4);
  const plattenLessons = [
    lesson(platten, 1, 'Platten treiben auseinander', [
      page('Die Erde in Bewegung', 'Klasse 9 · Plattentektonik', 'uebung', 'allein', [
        b('flow', { steps: 'Magma steigt auf | am Rücken\nNeue Kruste | entsteht\nPlatten | driften auseinander' }),
        b('open', { prompt: 'Beschreibe mit dem Fließschema, wie ein Mittelozeanischer Rücken entsteht.', lines: 4 }),
        b('mc', { prompt: 'Wie schnell bewegen sich die Platten etwa?', options: 'wenige Millimeter pro Jahr\n*wenige Zentimeter pro Jahr\nwenige Meter pro Jahr' }),
        b('draw', { prompt: 'Zeichne eine Subduktionszone und beschrifte sie.', height: 150 }),
      ]),
    ], '', 90),
    lesson(platten, 2, 'Vulkane', null, 'Vulkantypen an Plattengrenzen, Fallbeispiel Ätna.', 140),
    lesson(platten, 3, 'Erdbeben', null, 'Erdbebenwellen, Richter-Skala, Verhalten im Ernstfall.', 140),
  ];
  const bevoelkerung = mod('demo-geo9-m3', 'Geographie', 9, 3, 'Bevölkerung und Migration', 'users', 'Bevölkerungsdiagramme, Push- und Pull-Faktoren.', 4);
  const bevLessons = [
    lesson(bevoelkerung, 1, 'Bevölkerungspyramiden', null, 'Drei Pyramiden vergleichen: Niger, Deutschland, Japan.', 160),
    lesson(bevoelkerung, 2, 'Warum Menschen wandern', null, 'Push- und Pull-Faktoren an Fallbeispielen.', 160),
  ];
  const global = mod('demo-geo9-m4', 'Geographie', 9, 4, 'Globalisierung', 'globe', '', 0);

  // — Geographie, Klasse 7 and 5 —
  const wetter = mod('demo-geo7-m1', 'Geographie', 7, 1, 'Wetter und Klima', 'cloud-sun-rain', 'Wetterelemente messen und Klimadiagramme zeichnen.', 4);
  const wetterLessons = [
    lesson(wetter, 1, 'Wir messen das Wetter', [
      page('Unsere Wetterstation', 'Klasse 7 · Wetter und Klima', 'versuch', 'Gruppe', [
        b('text', { text: 'Eine Woche lang messt ihr jeden Morgen um 8 Uhr Temperatur, Niederschlag und Wind auf dem Schulhof.' }),
        b('table', { prompt: 'Trage eure Messwerte ein.', cols: 'Tag\nTemperatur (°C)\nNiederschlag (mm)\nWind', rows: 'Montag\nDienstag\nMittwoch\nDonnerstag\nFreitag' }),
        b('hint', { title: 'Achtung', text: 'Das Thermometer hängt im Schatten, 2 m über dem Boden.' }),
        b('open', { prompt: 'An welchem Tag war es am wärmsten? Woran lag das?', lines: 2 }),
      ]),
    ], '', 70),
    lesson(wetter, 2, 'Klimadiagramme zeichnen', [
      page('Ein Klimadiagramm zeichnen', 'Klasse 7 · Wetter und Klima', 'uebung', 'allein', [
        b('flow', { steps: 'Achsen | zeichnen\nNiederschlag | als Säulen\nTemperatur | als Linie\nKlimazone | bestimmen' }),
        b('chart', { mat: 'M1', kind: 'klima', mode: 'zeichnen', title: 'Freiburg im Breisgau (278 m)', values: 'J | 2,1 | 58\nF | 3,3 | 56\nM | 7,1 | 62\nA | 10,5 | 70\nM | 14,8 | 96\nJ | 18,0 | 105\nJ | 20,1 | 93\nA | 19,6 | 92\nS | 15,9 | 72\nO | 11,2 | 72\nN | 6,0 | 70\nD | 3,0 | 71', height: 230, source: 'Deutscher Wetterdienst, Mittel 1991 bis 2020' }, 12),
        b('open', { prompt: 'Zeichne das Klimadiagramm von Freiburg in die Achsen von M1. Nimm die Werte aus der Tabelle.', lines: 0 }),
        b('merksatz', { text: 'Temperatur ist eine [[Linie]], Niederschlag sind [[Säulen]].' }),
      ]),
    ], '', 75),
  ];
  const gewaesser = mod('demo-geo7-m2', 'Geographie', 7, 2, 'Flüsse und Meere', 'waves', 'Vom Quellbach zur Mündung.', 3);
  const gewLessons = [
    lesson(gewaesser, 1, 'Ein Fluss von der Quelle bis zur Mündung', [
      page('Der Rhein', 'Klasse 7 · Flüsse und Meere', 'uebung', 'allein', [
        b('order', {
          prompt: 'Bringe die Abschnitte des Rheins in die richtige Reihenfolge. Nummeriere sie.',
          items: 'Quelle: Der Rhein entspringt in den Alpen.\nOberlauf: Das Wasser fließt schnell und gräbt ein tiefes Tal.\nMittellauf: Der Fluss wird breiter und fließt ruhiger.\nUnterlauf: Der Fluss ist breit und langsam, er lagert Sand ab.\nMündung: Der Rhein fließt in die Nordsee.',
          first: '1',
          level: '1',
        }),
        b('profile', {
          prompt: 'Ergänze den Steckbrief mit Hilfe der Karte im Atlas.',
          title: 'Steckbrief: Der Rhein',
          rows: 'Länge | 1233 km\nQuelle | [[in den Alpen (Schweiz)]]\nMündung | [[in die Nordsee]]\nLänder | [[Schweiz, Liechtenstein, Österreich, Deutschland, Frankreich, Niederlande]]\nGroße Städte am Rhein | ',
          pic: 'ohne',
          level: '2',
        }),
        b('errors', { level: '3' }),
      ]),
    ], '', 180),
  ];
  const karten = mod('demo-geo5-m1', 'Geographie', 5, 1, 'Mit Karten unterwegs', 'map', 'Himmelsrichtungen, Maßstab und Legende.', 3);
  const kartenLessons = [
    lesson(karten, 1, 'Himmelsrichtungen', [
      page('Wo ist Norden?', 'Klasse 5 · Mit Karten unterwegs', 'uebung', 'allein', [
        b('image', { caption: 'M1: Der Schulhof von oben', height: 180 }),
        b('gap', { prompt: 'Ergänze die Himmelsrichtungen.', text: 'Die Sonne geht im [[Osten]] auf und im [[Westen]] unter. Mittags steht sie im [[Süden]].' }),
        b('mc', { prompt: 'Wo liegt die Turnhalle vom Eingang aus?', options: 'im Norden\n*im Osten\nim Westen' }),
      ]),
    ], '', 100),
  ];

  // — Englisch —
  const school = mod('demo-eng6-m1', 'Englisch', 6, 1, 'Back to school', 'school', 'Talking about school subjects, timetables and the time.', 4, [
    comp('s1', 'Über die Schule sprechen', 'Ich kann Schulfächer nennen.', 'Ich kann sagen, welche Fächer ich mag und warum.', 'Ich kann meinen Schultag zusammenhängend beschreiben.', '1', 'Sprechen – an Gesprächen teilnehmen'),
    comp('s2', 'Uhrzeiten verstehen', 'Ich kann volle und halbe Stunden verstehen.', 'Ich kann Uhrzeiten aus einem Hörtext heraushören.', 'Ich kann einen Stundenplan nach Gehörtem ergänzen.', '2', 'Hör-/Hörsehverstehen'),
    comp('s3', 'Wörter rund um die Schule', 'Ich kann Schulsachen benennen.', 'Ich kann Wörter zur Schule in Sätzen verwenden.', 'Ich kann das Wortfeld Schule ergänzen.', '', 'Sprachliche Mittel: Wortschatz'),
  ]);
  const schoolLessons = [
    lesson(school, 1, 'My timetable', [
      page('My new timetable', 'Class 6 · Unit 1: Back to school', 'uebung', 'zu zweit', [
        b('wordbank', { words: 'Maths\nEnglish\nGerman\nPE\nArt\nMusic' }),
        b('table', { prompt: 'Fill in your timetable.', cols: 'Time\nMonday\nTuesday\nWednesday', rows: '8:00\n8:45\n9:50\n10:35' }),
        b('gap', { prompt: 'Complete the sentences.', text: 'On Monday I have [[Maths]] first. My favourite subject is ___ because ___.' }),
        b('open', { prompt: 'Ask your partner: What is your favourite day? Why?', lines: 2 }),
      ]),
      page('Words: At school', 'Class 6 · Unit 1: Back to school', 'vocab', 'allein', [
        b('vocab', {
          title: 'At school',
          rows: 'timetable | ˈtaɪmteɪbl | Stundenplan | My timetable is on the wall.\nsubject | ˈsʌbdʒɪkt | Schulfach | Art is my favourite subject.\nbreak | breɪk | Pause | We play football in the break.\nhomework | ˈhəʊmwɜːk | Hausaufgaben | I do my homework at five.\nto borrow | ˈbɒrəʊ | ausleihen | Can I borrow your ruler?\nto be late | bi leɪt | zu spät kommen | Sorry, I’m late.',
        }),
      ]),
    ], '', 6),
    lesson(school, 2, 'Telling the time', [
      page('What time is it?', 'Class 6 · Unit 1: Back to school', 'uebung', 'allein', [
        b('example', {
          prompt: 'How do you say the time? Look at the example. Then do the same.',
          help: 'Wie sagt man die Uhrzeit? Schau dir das Beispiel an. Mach es dann genauso.',
          given: '7:40',
          own: '9:50',
          steps: 'Before or after half past? | after: use “to”\nMinutes to the next hour | 20 minutes to 8\nSay it | It’s twenty to eight.',
          yours: '[[after]]: use “[[to]]”\n[[10]] minutes to [[10]]\n[[It’s ten to ten.]]',
        }),
        b('match', { prompt: 'Match the clocks and the times.', left: 'quarter past eight\nhalf past nine\nten to eleven', right: '9:30\n10:50\n8:15', solution: '2, 3, 1' }),
        b('mc', { prompt: 'School starts at 7:55. That is …', options: '*five to eight\nfive past eight\nfive to seven' }),
        b('merksatz', { text: 'We say [[past]] after the hour and [[to]] before the next hour.' }),
      ]),
    ], '', 20),
  ];
  // The Materialpool: a link to the topic and a task for later (files need the device's store, the Rundgang puts an
  // audio file in).
  school.material = [
    { id: 'demo-mat-1', kind: 'link', name: 'BBC Learning English', file: '', url: 'https://www.bbc.co.uk/learningenglish', type: '', size: 0, seconds: 0, at: 0 },
    {
      id: 'demo-mat-2',
      kind: 'aufgabe',
      name: 'Match the times and the clocks.',
      file: '',
      url: '',
      type: '',
      size: 0,
      seconds: 0,
      at: 0,
      from: 'Stunde 2: Telling the time',
      blocks: [b('match', { prompt: 'Match the times and the clocks.', left: 'half past seven\nquarter to nine\nten past three', right: '8:45\n3:10\n7:30', solution: '3, 1, 2' })],
    },
  ];
  const family: Module = {
    ...mod('demo-eng6-m2', 'Englisch', 6, 2, 'My family and me', 'home', 'Family words, possessive s, describing people.', 4, [
      comp('f1', 'Die eigene Familie vorstellen', 'Ich kann Familienmitglieder benennen.', 'Ich kann meine Familie in einfachen Sätzen vorstellen.', 'Ich kann eine Person ausführlich beschreiben.', '1', 'Sprechen – zusammenhängendes monologisches Sprechen'),
      comp('f2', 'Possessive s', 'Ich kann sagen, wem etwas gehört (Tom’s bag).', 'Ich kann das possessive s richtig schreiben.', 'Ich kann Singular und Plural unterscheiden (the girls’ room).', '2', 'Sprachliche Mittel: Grammatik'),
      comp('f3', 'Wörter zur Familie', 'Ich kann Wörter zur Familie verstehen.', 'Ich kann sie in Sätzen verwenden.', 'Ich kann Personen damit beschreiben.', '1', 'Sprachliche Mittel: Wortschatz'),
      comp('f4', 'Ein Steckbrief', 'Ich kann einen Steckbrief ausfüllen.', 'Ich kann einen kurzen Text über eine Person schreiben.', 'Ich kann einen Text über meine Familie gliedern.', '', 'Schreiben'),
    ]),
    wordFields: [
      {
        id: 'demo-wf-family',
        name: 'family',
        words: [
          { en: 'mother', de: 'Mutter', example: 'My mother is a nurse.' },
          { en: 'father', de: 'Vater', example: '' },
          { en: 'grandparents', de: 'Großeltern', example: 'My grandparents live in Ulm.' },
          { en: 'aunt', de: 'Tante', example: '' },
          { en: 'uncle', de: 'Onkel', example: '' },
        ],
      },
      {
        id: 'demo-wf-looks',
        name: 'looks',
        words: [
          { en: 'tall', de: 'groß', example: 'My brother is tall.' },
          { en: 'curly hair', de: 'lockiges Haar', example: '' },
        ],
      },
    ],
  };
  const familyLessons = [lesson(family, 1, 'This is my family', null, 'Family tree, possessive s.', 150), lesson(family, 2, 'Describing people', null, 'Adjectives for looks and character.', 150)];
  const london = mod('demo-eng8-m1', 'Englisch', 8, 1, 'Life in London', 'landmark', 'Sights, the Tube and asking the way.', 5);
  const londonLessons = [
    lesson(london, 1, 'Getting around London', [
      page('On the Tube', 'Class 8 · Unit 3: Life in London', 'uebung', 'zu zweit', [
        b('text', { text: 'Maya and her brother want to go from King\'s Cross to the London Eye. They look at the Tube map.' }),
        b('image', { caption: 'M1: Part of the Tube map', height: 160 }),
        b('open', { prompt: 'Write down the way: Take the … line to …, then change to …', lines: 3 }),
        b('hint', { title: 'Useful phrases', text: 'Excuse me, how do I get to …? · Take the … line. · Change at …' }),
        b('errors', {
          prompt: 'There are three mistakes in Maya’s text. Find them and correct them.',
          help: 'Im Text sind drei Fehler. Finde und verbessere sie.',
          text: 'Yesterday Maya and her brother go to the London Eye. They takes the Tube from King’s Cross. The trip was great and they see the whole city.',
          fixes: 'go | went\ntakes | took\nsee | saw',
          mode: 'text',
        }),
      ]),
    ], '', 40),
  ];

  // — Informatik —
  const algo = mod('demo-inf10-m1', 'Informatik', 10, 1, 'Algorithmen mit Python', 'code', 'Variablen, Schleifen und Verzweigungen in Python.', 6);
  const algoLessons = [
    lesson(algo, 1, 'Schleifen', [
      page('Immer wieder: die for-Schleife', 'Klasse 10 · Algorithmen mit Python', 'uebung', 'allein', [
        b('code', { code: 'summe = 0\nfor i in range(1, 6):\n    summe = summe + i\nprint(summe)', language: 'python' }),
        b('table', { prompt: 'Verfolge das Programm Schritt für Schritt.', cols: 'Durchlauf\ni\nsumme', rows: '1\n2\n3\n4\n5' }),
        b('mc', { prompt: 'Was gibt das Programm aus?', options: '5\n10\n*15' }),
        b('open', { prompt: 'Ändere das Programm so, dass es die Zahlen von 1 bis 100 addiert.', lines: 3 }),
        b('order', {
          prompt: 'Das Programm soll den Countdown 3, 2, 1, „Start!“ ausgeben. Bringe die Zeilen in die richtige Reihenfolge.',
          items: 'zahl = 3\nwhile zahl > 0:\n    print(zahl)\n    zahl = zahl - 1\nprint("Start!")',
          code: '1',
        }),
      ]),
    ], '', 12),
    lesson(algo, 2, 'Verzweigungen', null, 'if, elif, else am Beispiel Notenrechner.', 130),
    lesson(algo, 3, 'Wie alles begann', [
      page('Vom Rechenautomaten zum Smartphone', 'Klasse 10 · Algorithmen mit Python', 'uebung', 'allein', [
        b('timeline', {}),
        b('wordsearch', { prompt: 'Finde die acht Begriffe im Wortgitter und kreise sie ein.' }),
      ]),
    ], '', 125),
  ];
  const daten = mod('demo-inf10-m2', 'Informatik', 10, 2, 'Daten und Codierung', 'binary', '', 3);
  // A sheet that teaches a way: recall, a worked example beside the first own try, practice, and words to check with.
  const datenLessons = [
    lesson(daten, 1, 'Binärzahlen', [
      page('Zählen mit 0 und 1', 'Klasse 10 · Daten und Codierung', 'uebung', 'allein', [
        b('warmup', { items: 'Was gibt print(2 + 3 * 4) aus? | 14 | Modul 1, Stunde 1\nWas macht eine for-Schleife? | Sie wiederholt Befehle eine bestimmte Zahl von Malen. | Modul 1, Stunde 1' }),
        b('example', {
          prompt: 'Schau dir das Beispiel an. Rechne dann genauso.',
          given: '13 als Binärzahl',
          steps: 'Durch 2 teilen, Rest notieren | 13 : 2 = 6 Rest 1\nMit dem Ergebnis weiter | 6 : 2 = 3 Rest 0\nBis 0 herauskommt | 3 : 2 = 1 Rest 1; 1 : 2 = 0 Rest 1\nReste von unten nach oben lesen | 1101',
          own: '10 als Binärzahl',
          yours: '10 : 2 = [[5]] Rest [[0]]\n5 : 2 = [[2]] Rest [[1]]\n2 : 2 = [[1]] Rest [[0]]; 1 : 2 = [[0]] Rest [[1]]\n[[1010]]',
        }),
        b('gap', { prompt: 'Rechne um.', text: '6 = [[110]] · 9 = [[1001]] · 15 = [[1111]] · 1100 = [[12]] · 10101 = [[21]]' }),
        b('open', { prompt: 'Warum reichen einem Computer zwei Ziffern? Erkläre es in zwei Sätzen.', lines: 3 }),
        b('control', { mode: 'mix', extra: '1011' }),
      ]),
    ], '', 170),
  ];

  // — Biologie —
  const wald = mod('demo-bio5-m1', 'Biologie', 5, 1, 'Tiere im Wald', 'squirrel', 'Säugetiere und Vögel des Waldes, Steckbriefe, Spuren.', 4);
  const waldLessons = [
    lesson(wald, 1, 'Säugetiere und Vögel', [
      page('Wer lebt im Wald?', 'Klasse 5 · Tiere im Wald', 'uebung', 'allein', [
        b('sort', {
          prompt: 'Was haben Säugetiere und Vögel gemeinsam? Ordne die Merkmale zu.',
          groups: 'Säugetiere\nVögel',
          items: 'Fell | 1\nFedern | 2\nsäugen ihre Jungen | 1\nlegen Eier | 2\nWirbelsäule | beide\ngleichwarm | beide\natmen mit Lungen | beide',
          mode: 'venn',
          level: '2',
        }),
        b('profile', { level: '1' }),
      ]),
      page('Rätsel zum Wald', 'Klasse 5 · Tiere im Wald', 'uebung', 'allein', [
        b('crossword', { level: '1' }),
        b('wordsearch', { prompt: 'Finde die acht Waldtiere im Wortgitter.', words: 'Fuchs\nDachs\nReh\nSpecht\nEule\nIgel\nHase\nWildschwein', size: 12, dirs: 'leicht', level: '1' }),
      ]),
    ], '', 8),
    lesson(wald, 2, 'Spuren im Wald', null, 'Fährten, Fraßspuren und Kot bestimmen.', 160),
  ];

  const modules = [klima, platten, bevoelkerung, global, wetter, gewaesser, karten, school, family, london, algo, daten, wald];
  const lessons = [...klimaLessons, ...plattenLessons, ...bevLessons, ...wetterLessons, ...gewLessons, ...kartenLessons, ...schoolLessons, ...familyLessons, ...londonLessons, ...algoLessons, ...datenLessons, ...waldLessons];
  return {
    settings: {
      subjects: ['Geographie', 'Englisch', 'Informatik', 'Biologie'],
      footerBase: FOOTER,
      schoolYear: BW_2026_27,
      subjectColors: {},
      principles: '',
      classProfiles: {},
      updatedAt: Date.now() - 500 * HOUR,
    },
    modules,
    lessons,
    handouts: [],
    // Stunde 1 of „Back to school“ was held: Stunde 2 shows its Nachbereitung at the top.
    reviews: [
      {
        id: 'nb-demo-eng6-m1-s1',
        lessonId: 'demo-eng6-m1-s1',
        status: 'teilweise',
        note: 'Stundenplan ausgefüllt, aber Aufgabe 3 (Partnerfragen) nicht mehr geschafft. Nächste Stunde kurz anfangen.',
        at: Date.now() - 26 * HOUR,
        updatedAt: Date.now() - 26 * HOUR,
      },
    ],
    deleted: {},
  };
}
