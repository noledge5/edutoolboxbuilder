// Sample exercises of every format for the Aufgaben-Werkstatt (lernquest/aufgaben.html), the check script
// (scripts/aufgaben-pruefen.mjs) and the completeness test (formate.test.tsx), 04.12.2026. Each format has a plain sample
// and edge cases (long texts, listening, several right answers, pictures, numbers). A new format needs an entry in
// FORMATE (TypeScript enforces it) and at least two samples here; formate.test.tsx says what else it needs.
import { lueckeAus, readUebung, reihenfolgeAus } from '../fragenpool';
import type { Antwort } from '../rules';
import type { Uebung, UebungsArt } from '../types';

/** What the workshop and the test need to know per format. `prompt`: Claude may write it for the pool (poolSystem);
 *  `boss`: the boss fight can ask it (boss.ts fragenAus). */
export const FORMATE: Record<UebungsArt, { name: string; prompt: boolean; boss: boolean }> = {
  waehlen: { name: 'Auswählen', prompt: true, boss: true },
  richtigfalsch: { name: 'Richtig oder falsch', prompt: true, boss: true },
  paare: { name: 'Paare finden', prompt: true, boss: true },
  luecke: { name: 'Lücke füllen', prompt: true, boss: true },
  reihenfolge: { name: 'Reihenfolge', prompt: true, boss: false },
  gruppen: { name: 'Sortieren', prompt: true, boss: true },
  bild: { name: 'Bild wählen', prompt: true, boss: false },
  punkt: { name: 'Orte im Bild', prompt: false, boss: false },
  schreiben: { name: 'Schreiben', prompt: true, boss: false },
};

export interface Beispiel {
  /** Unique; also the address of the frame (aufgaben.html#spiel=<id>). */
  id: string;
  titel: string;
  lang: 'de' | 'en';
  u: Uebung;
  /** Pictures of the package for „Bild wählen“ (img:…) and places (karte:…). */
  bilder?: Record<string, string>;
}

const svg = (inhalt: string, w = 120, h = 120) =>
  'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${inhalt}</svg>`);
const BILDER: Record<string, string> = {
  'img:sonne': svg('<rect width="120" height="120" fill="#a9d2ff"/><circle cx="60" cy="60" r="30" fill="#ffc531"/>'),
  'img:mond': svg('<rect width="120" height="120" fill="#173a1c"/><circle cx="60" cy="60" r="30" fill="#f6f1df"/><circle cx="74" cy="52" r="26" fill="#173a1c"/>'),
  'img:stern': svg('<rect width="120" height="120" fill="#2f62b0"/><path d="M60 22l11 24 26 3-19 18 5 26-23-13-23 13 5-26-19-18 26-3z" fill="#ffc531"/>'),
  'karte:insel': svg(
    '<rect width="400" height="260" fill="#a9d2ff"/><path d="M60 140q40-90 140-80t150 60q-10 70-120 90T60 140z" fill="#7cc35a"/><circle cx="120" cy="120" r="9" fill="#8a5a2c"/><circle cx="300" cy="110" r="9" fill="#8a5a2c"/><circle cx="220" cy="190" r="9" fill="#8a5a2c"/>',
    400,
    260,
  ),
};

const pruef = (u: Uebung | null, id: string): Uebung => {
  const r = u && readUebung(u);
  if (!r) throw new Error(`Beispiel kaputt: ${id}`);
  return r;
};
const b = (id: string, titel: string, lang: 'de' | 'en', u: Uebung | null, bilder?: Record<string, string>): Beispiel => ({ id, titel, lang, u: pruef(u, id), ...(bilder ? { bilder } : {}) });

export const BEISPIELE: Beispiel[] = [
  b('waehlen-einfach', 'Einfach, mit Tipp', 'en', {
    art: 'waehlen', id: 'waehlen-einfach', frage: 'Tippe die richtige Antwort an.', aussage: 'I ___ Tom.', optionen: ['am', 'is', 'are'], richtig: [0],
    tipp: 'Bei „I“ steht immer dieselbe Form von „to be“.', erklaerung: 'Zu „I“ gehört „am“: I am Tom.', niveau: 1,
  }),
  b('waehlen-hoeren', 'Hören', 'en', {
    art: 'waehlen', id: 'waehlen-hoeren', frage: 'Hör zu. Was passt?', hoeren: 'She has two brothers.', optionen: ['Sie hat zwei Brüder.', 'Sie hat zwei Schwestern.', 'Sie hat keinen Bruder.'], richtig: [0], niveau: 2,
  }),
  b('waehlen-zwei', 'Zwei richtige, viele Optionen', 'de', {
    art: 'waehlen', id: 'waehlen-zwei', frage: 'Welche Flüsse fließen durch Deutschland? Tippe beide an.', optionen: ['Rhein', 'Donau', 'Themse', 'Seine', 'Wolga'], richtig: [0, 1], niveau: 2,
  }),
  b('rf-kurz', 'Kurz', 'en', { art: 'richtigfalsch', id: 'rf-kurz', frage: 'Stimmt das?', aussage: '12 = twelve', richtig: true, niveau: 1 }),
  b('rf-lang', 'Lange Aussage, falsch', 'de', {
    art: 'richtigfalsch', id: 'rf-lang', frage: 'Stimmt das?', aussage: 'Die Sonne dreht sich jeden Tag einmal um die Erde, deshalb wird es morgens hell und abends wieder dunkel.', richtig: false,
    erklaerung: 'Die Erde dreht sich um sich selbst – darum gibt es Tag und Nacht.', niveau: 2,
  }),
  b('paare-drei', 'Drei Paare', 'en', { art: 'paare', id: 'paare-drei', frage: 'Finde die Paare.', paare: [['eleven', '11'], ['twelve', '12'], ['twenty', '20']], niveau: 1 }),
  b('paare-lang', 'Fünf Paare, lange Wörter', 'de', {
    art: 'paare', id: 'paare-lang', frage: 'Welche Hauptstadt gehört zu welchem Land?',
    paare: [['Mecklenburg-Vorpommern', 'Schwerin'], ['Baden-Württemberg', 'Stuttgart'], ['Nordrhein-Westfalen', 'Düsseldorf'], ['Rheinland-Pfalz', 'Mainz'], ['Schleswig-Holstein', 'Kiel']], niveau: 2,
  }),
  b('luecke-eine', 'Eine Lücke', 'en', lueckeAus('luecke-eine', 'Ergänze die Lücke.', 'There [are] two pens.', ['is', 'am'])),
  b('luecke-drei', 'Drei Lücken', 'en', lueckeAus('luecke-drei', 'Ergänze die Lücken.', 'I [am] Tom and you [are] Lisa. She [is] my sister.', ['be'])),
  b('reihenfolge-kurz', 'Kurzer Satz', 'en', reihenfolgeAus('reihenfolge-kurz', 'Bring die Wörter in die richtige Reihenfolge.', 'I like my new school.')),
  b('reihenfolge-lang', 'Zehn Wörter, mit Hinweis', 'de', reihenfolgeAus('reihenfolge-lang', 'Bring die Wörter in die richtige Reihenfolge.', 'Die Erde dreht sich in 24 Stunden einmal um sich selbst.', 'Beginne mit „Die Erde“.')),
  b('gruppen-zwei', 'Zwei Gruppen', 'en', {
    art: 'gruppen', id: 'gruppen-zwei', frage: 'Einzahl oder Mehrzahl?', gruppen: ['Singular', 'Plural'],
    karten: [['a book', 0], ['two cats', 1], ['a pen', 0], ['three boxes', 1], ['an apple', 0], ['children', 1]], niveau: 2,
  }),
  b('gruppen-drei', 'Drei Gruppen', 'de', {
    art: 'gruppen', id: 'gruppen-drei', frage: 'Auf welchem Kontinent liegt das Land?', gruppen: ['Europa', 'Afrika', 'Asien'],
    karten: [['Frankreich', 0], ['Kenia', 1], ['Japan', 2], ['Polen', 0], ['Ägypten', 1], ['Indien', 2]], niveau: 2,
  }),
  b('bild-emoji', 'Emoji', 'en', { art: 'bild', id: 'bild-emoji', frage: 'Welches Bild passt?', wort: 'apple', bilder: ['🐶', '🍎', '📚', '🚲'], richtig: 1, niveau: 1 }),
  b('bild-eigene', 'Eigene Bilder', 'de', { art: 'bild', id: 'bild-eigene', frage: 'Welches Bild zeigt den Mond?', wort: 'der Mond', bilder: ['img:sonne', 'img:mond', 'img:stern'], richtig: 1, niveau: 1 }, BILDER),
  b('punkt-drei', 'Drei Orte', 'de', {
    art: 'punkt', id: 'punkt-drei', frage: 'Tippe die Orte auf der Insel an.', bild: 'karte:insel', punkte: [[30, 46, 'Hafen'], [75, 42, 'Burg'], [55, 73, 'Mühle']],
  }, BILDER),
  b('punkt-einer', 'Ein Ort', 'de', { art: 'punkt', id: 'punkt-einer', frage: 'Wo liegt die Burg?', bild: 'karte:insel', punkte: [[75, 42, 'Burg']] }, BILDER),
  b('schreiben-wort', 'Vokabel', 'en', {
    art: 'schreiben', id: 'schreiben-wort', frage: 'Schreib das Wort auf Englisch.', aussage: 'die Schwester', loesungen: ['sister', 'the sister'], tipp: 'Es fängt mit „s“ an.', niveau: 3,
  }),
  b('schreiben-zahl', 'Zahl (Zahlentastatur)', 'de', { art: 'schreiben', id: 'schreiben-zahl', frage: 'Rechne.', aussage: '7 · 12', loesungen: ['84'], niveau: 2 }),
  b('schreiben-komma', 'Kommazahl', 'de', { art: 'schreiben', id: 'schreiben-komma', frage: 'Schreib als Dezimalzahl.', aussage: 'ein Viertel', loesungen: ['0,25'], niveau: 3 }),
];

/** A wrong answer for any exercise, so every sample (and every pasted one) can be played wrong too. */
export function falscheAntwort(u: Uebung): Antwort {
  switch (u.art) {
    case 'waehlen':
      return { art: 'waehlen', gewaehlt: [u.optionen.findIndex((_, i) => !u.richtig.includes(i))] };
    case 'richtigfalsch':
      return { art: 'richtigfalsch', wert: !u.richtig };
    case 'paare':
      return { art: 'paare', fehler: u.paare.length };
    case 'luecke': {
      const recht = u.teile.filter((_, i) => i % 2 === 1);
      const anders = u.kacheln.find((k) => k !== recht[0]) ?? '';
      return { art: 'luecke', gelegt: [anders, ...recht.slice(1)] };
    }
    case 'reihenfolge':
      return { art: 'reihenfolge', gelegt: [...u.kacheln].reverse() };
    case 'gruppen':
      return { art: 'gruppen', zuordnung: u.karten.map(([, g]) => (g + 1) % u.gruppen.length) };
    case 'bild':
      return { art: 'bild', gewaehlt: (u.richtig + 1) % u.bilder.length };
    case 'punkt':
      return { art: 'punkt', getippt: u.punkte.map((_, ziel) => ({ ziel, x: 0, y: 0 })) };
    case 'schreiben':
      return { art: 'schreiben', text: 'xyz' };
  }
}
