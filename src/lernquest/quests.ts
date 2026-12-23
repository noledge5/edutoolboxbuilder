// Story quests (23.12.2026): „Der Nebel des Vergessens“ in ten chapters. The story is the learning system told as a tale: what
// nobody thinks of any more sinks into the fog, and it lifts where somebody remembers. So every scene is a few of the
// child's own repetition exercises, first those that are due (`questAufgaben`), and the texts name what they are about
// ({thema}: the title of the station, {fach}: the subject). One chapter a day; its reward comes once, from the server
// (`lq_quest` and `lq_quest_melden` in supabase/migrations/20261214_lernquest_dorf_zwei.sql, compared by a test).
import { heuteDran, karteKey, tagNummer, trainingKarten, type ExtraWiederholen } from './rules';
import type { Avatar } from './teile';
import type { Paket, Stand, Uebung } from './types';

export type PersonId = 'alma' | 'bruno' | 'lale' | 'noor' | 'juri' | 'runa' | 'nebel' | 'fuchs';
export interface Person {
  name: string;
  rolle: string;
  /** Drawn like a hero; the fog and the fox have drawings of their own. */
  avatar?: Avatar;
}
export const PERSONEN: Record<PersonId, Person> = {
  alma: { name: 'Alma', rolle: 'hütet die Bibliothek', avatar: { haut: 1, frisur: 'dutt', haarfarbe: 4, mund: 'laecheln', augen: 'brille', kleidung: 'weste', werkzeug: 'buch', hintergrund: 'bibliothek' } },
  bruno: { name: 'Bruno', rolle: 'steht in der Schmiede', avatar: { haut: 3, frisur: 'glatze', mund: 'grinsen', kopf: 'stirnband', kleidung: 'latzhose', werkzeug: 'hammer', hintergrund: 'vulkan' } },
  lale: { name: 'Lale', rolle: 'backt für das ganze Dorf', avatar: { haut: 2, frisur: 'zopf', haarfarbe: 1, mund: 'lachen', kopf: 'kochmuetze', kleidung: 'karohemd', hintergrund: 'wiese' } },
  noor: { name: 'Noor', rolle: 'zählt die Sterne', avatar: { haut: 4, frisur: 'afro', haarfarbe: 1, mund: 'laecheln', kleidung: 'sternenmantel', werkzeug: 'fernrohr', hintergrund: 'nacht' } },
  juri: { name: 'Juri', rolle: 'fährt zur See', avatar: { haut: 5, frisur: 'wuschelkopf', haarfarbe: 3, mund: 'staunen', kopf: 'kapitaensmuetze', kleidung: 'matrosenanzug', begleiter: 'papagei', hintergrund: 'strand' } },
  runa: { name: 'Runa', rolle: 'bewacht das Burgtor', avatar: { haut: 0, frisur: 'zoepfe', haarfarbe: 3, mund: 'ernst', kopf: 'ritterhelm', kleidung: 'ruestung', werkzeug: 'dreizack', hintergrund: 'burg' } },
  nebel: { name: 'Der Nebel', rolle: '…' },
  fuchs: { name: 'Finn', rolle: 'dein Fuchs' },
};

/** Two ways through a scene: `mutig` takes the hardest exercises, `ruhig` those that are due anyway. */
export type Weg = 'mutig' | 'ruhig';
export interface Zeile {
  wer: PersonId;
  text: string;
}
export interface Szene {
  /** What is said before the exercises. */
  vorher: Zeile[];
  /** A decision before the exercises: what the button says and what follows. */
  wahl?: { frage: string; mutig: string; ruhig: string };
  /** What the answers do in the story: „Zeilen“ → „2 von 3 Zeilen sind zurück.“ */
  einheit: string;
  /** Said when at least half was right at the first try, or else. */
  gut: Zeile;
  schwer: Zeile;
}
export interface Quest {
  id: string;
  titel: string;
  /** Hero level needed. */
  ab: number;
  /** The reward besides a chest: a hero part or a piece of furniture. */
  teil?: string;
  moebel?: string;
  szenen: [Szene, Szene, Szene];
  ende: Zeile[];
}

export const QUESTS: Quest[] = [
  {
    id: 'leeres-buch',
    titel: 'Das leere Buch',
    ab: 1,
    teil: 'nebellaterne',
    szenen: [
      {
        vorher: [
          { wer: 'alma', text: 'Gut, dass du da bist! Heute Nacht ist Nebel durchs Fenster gekrochen. Jetzt fehlen in meinen Büchern ganze Zeilen.' },
          { wer: 'alma', text: 'Hier stand etwas über „{thema}“. Weißt du noch, was? Dann schreibt sich die Seite von selbst.' },
        ],
        einheit: 'Zeilen',
        gut: { wer: 'alma', text: 'Schau, die Buchstaben kommen zurück! Du hast dich erinnert, und der Nebel weicht.' },
        schwer: { wer: 'alma', text: 'Ein paar Zeilen flackern noch. Das macht nichts: Beim zweiten Mal hast du sie gewusst.' },
      },
      {
        vorher: [
          { wer: 'fuchs', text: 'Riechst du das? Der Nebel zieht unter das große Regal.' },
          { wer: 'alma', text: 'Dort stehen die ältesten Bücher. Mit „{thema}“ hat sich lange niemand mehr beschäftigt.' },
        ],
        wahl: { frage: 'Wie gehst du vor?', mutig: 'Unters Regal kriechen', ruhig: 'Buch für Buch suchen' },
        einheit: 'Bücher',
        gut: { wer: 'fuchs', text: 'Hah! Er schrumpft. Der Nebel mag es gar nicht, wenn jemand etwas weiß.' },
        schwer: { wer: 'fuchs', text: 'Zäher Bursche. Aber du hast nicht aufgegeben, und das merkt er.' },
      },
      {
        vorher: [{ wer: 'alma', text: 'Nur noch die letzte Seite. Sie ist die wichtigste, denn darauf steht, was dieser Nebel eigentlich ist.' }],
        einheit: 'Wörter',
        gut: { wer: 'alma', text: 'Jetzt kann ich es lesen!' },
        schwer: { wer: 'alma', text: 'Es ist noch blass, aber ich kann es lesen.' },
      },
    ],
    ende: [
      { wer: 'alma', text: '„Der Nebel des Vergessens legt sich auf alles, woran niemand mehr denkt. Wer sich erinnert, vertreibt ihn.“' },
      { wer: 'alma', text: 'Nimm diese Laterne. Sie leuchtet mit dem, was du weißt. Ich glaube, das war erst der Anfang.' },
    ],
  },
  {
    id: 'kaltes-feuer',
    titel: 'Das kalte Feuer',
    ab: 2,
    moebel: 'm-nebelglas',
    szenen: [
      {
        vorher: [
          { wer: 'bruno', text: 'Verflixt! Das Schmiedefeuer ist aus, und ich weiß nicht mehr, wie man es anzündet. Ich mache das seit dreißig Jahren!' },
          { wer: 'fuchs', text: 'Der Nebel war hier. Zeig ihm, was du über „{thema}“ weißt, dann wird es warm.' },
        ],
        einheit: 'Funken',
        gut: { wer: 'bruno', text: 'Funken! Echte Funken! Weiter so.' },
        schwer: { wer: 'bruno', text: 'Es glimmt. Aus Glut wird Feuer, man muss nur dranbleiben.' },
      },
      {
        vorher: [
          { wer: 'bruno', text: 'Beim Schmieden schlägt man nicht einmal fest zu, sondern oft und mit Pausen. Sonst bricht das Eisen.' },
          { wer: 'bruno', text: 'Beim Lernen ist es genauso, hat meine Großmutter gesagt. Nimm den Hammer: „{thema}“!' },
        ],
        wahl: { frage: 'Womit fängst du an?', mutig: 'Mit dem härtesten Eisen', ruhig: 'Mit dem weichen Eisen' },
        einheit: 'Hammerschläge',
        gut: { wer: 'bruno', text: 'Sauberer Schlag. Du hast das Zeug zum Schmieden!' },
        schwer: { wer: 'bruno', text: 'Schief ist nicht schlimm. Man legt es wieder ins Feuer und schlägt noch einmal.' },
      },
      {
        vorher: [{ wer: 'bruno', text: 'Da sitzt noch ein Rest Nebel im Kamin. Den fangen wir. Halt das Glas auf und erinnere dich!' }],
        einheit: 'Nebelfetzen',
        gut: { wer: 'bruno', text: 'Deckel drauf! Gefangen.' },
        schwer: { wer: 'bruno', text: 'Einer ist entwischt, aber der Rest sitzt im Glas.' },
      },
    ],
    ende: [
      { wer: 'bruno', text: 'Das Feuer brennt wieder. Komm vorbei, wann immer du zwei Dinge übrig hast: Ich schmiede dir etwas Selteneres daraus.' },
      { wer: 'bruno', text: 'Und das Glas mit dem Nebel gehört dir. Stell es dir ins Zimmer. Hörst du? Es summt ganz leise.' },
    ],
  },
  {
    id: 'brot-ohne-namen',
    titel: 'Brot ohne Namen',
    ab: 3,
    szenen: [
      {
        vorher: [
          { wer: 'lale', text: 'Alle Schilder im Laden sind leer! Welches ist das Roggenbrot, welches der Kuchen? Ich weiß es nicht mehr.' },
          { wer: 'lale', text: 'Hilf mir, die Schilder neu zu schreiben. Auf dem ersten ging es um „{thema}“, glaube ich.' },
        ],
        einheit: 'Schilder',
        gut: { wer: 'lale', text: 'Roggen, Dinkel, Mohn! Alles wieder da.' },
        schwer: { wer: 'lale', text: 'Das eine Schild wackelt noch, aber lesen kann ich es.' },
      },
      {
        vorher: [
          { wer: 'lale', text: 'Jetzt das Rezeptbuch. Meine Mutter hat gesagt: Wer ein Rezept nur einmal liest, vergisst es. Wer es dreimal backt, kann es.' },
        ],
        wahl: { frage: 'Welches Rezept zuerst?', mutig: 'Die Torte mit sieben Schichten', ruhig: 'Das tägliche Brot' },
        einheit: 'Zutaten',
        gut: { wer: 'lale', text: 'Das duftet! Genau so muss es sein.' },
        schwer: { wer: 'lale', text: 'Etwas krümelig. Morgen backen wir es noch einmal, dann sitzt es.' },
      },
      {
        vorher: [{ wer: 'fuchs', text: 'Der Nebel hat sich im Ofen versteckt! Denk an „{thema}“, dann treiben wir ihn durch den Schornstein.' }],
        einheit: 'Ofenbleche',
        gut: { wer: 'fuchs', text: 'Puff! Weg ist er. Und die Brötchen sind fertig.' },
        schwer: { wer: 'fuchs', text: 'Husten muss ich, aber der Ofen ist frei.' },
      },
    ],
    ende: [
      { wer: 'lale', text: 'Danke! Der Nebel ist zum Fluss gezogen. Er wirkte gar nicht böse, eher … hungrig.' },
      { wer: 'lale', text: 'Hier, eine Truhe aus meinem Keller. Ich habe vergessen, was drin ist. Du findest es heraus.' },
    ],
  },
  {
    id: 'bruecke-im-nebel',
    titel: 'Die Brücke im Nebel',
    ab: 4,
    teil: 'goldfeder',
    szenen: [
      {
        vorher: [
          { wer: 'fuchs', text: 'Die Brücke ist weg! Nein, warte. Sie ist noch da, aber man sieht sie nur, wo jemand fest auftritt.' },
          { wer: 'fuchs', text: 'Jedes Brett ist etwas, das du weißt. Das erste heißt „{thema}“.' },
        ],
        einheit: 'Bretter',
        gut: { wer: 'fuchs', text: 'Fest wie Stein. Weiter, nicht nach unten schauen!' },
        schwer: { wer: 'fuchs', text: 'Uff, das hat geknarrt. Aber es hält.' },
      },
      {
        vorher: [{ wer: 'fuchs', text: 'Wir sind in der Mitte. Unter uns rauscht es. Da liegt eine Feder auf dem Geländer, sie schreibt von allein!' }],
        wahl: { frage: 'Was tust du?', mutig: 'Über die Lücke springen', ruhig: 'Schritt für Schritt gehen' },
        einheit: 'Schritte',
        gut: { wer: 'fuchs', text: 'So sicher bist du noch nie gegangen!' },
        schwer: { wer: 'fuchs', text: 'Ein Fuß war nass. Trotzdem sind wir drüben, fast.' },
      },
      {
        vorher: [
          { wer: 'nebel', text: 'Huuu … Was wollt ihr hier? Alles, was ich habe, habt ihr selbst liegen lassen.' },
          { wer: 'fuchs', text: 'Er kann sprechen! Schnell, sag ihm etwas über „{thema}“!' },
        ],
        einheit: 'Antworten',
        gut: { wer: 'nebel', text: 'Das … das weißt du noch? Merkwürdig. Das hatte ich für mich behalten wollen.' },
        schwer: { wer: 'nebel', text: 'Du musstest überlegen. Aber du hast es dir wiedergeholt. Hm.' },
      },
    ],
    ende: [
      { wer: 'fuchs', text: 'Er ist aufs Meer hinausgezogen. „Selbst liegen lassen“, hat er gesagt. Was meint er damit?' },
      { wer: 'fuchs', text: 'Nimm die goldene Feder mit. Wer etwas aufschreibt, behält es besser.' },
    ],
  },
  {
    id: 'kapitaen-ohne-kurs',
    titel: 'Kapitän ohne Kurs',
    ab: 5,
    szenen: [
      {
        vorher: [
          { wer: 'juri', text: 'Ahoi! Meine Seekarte ist weiß wie ein Bettlaken. Ich weiß nicht einmal, wo mein Hafen liegt.' },
          { wer: 'juri', text: 'In der Ecke lese ich gerade noch „{thema}“. Hilfst du mir, den Rest zu zeichnen?' },
        ],
        einheit: 'Seezeichen',
        gut: { wer: 'juri', text: 'Da ist die Küste! Und da mein Hafen!' },
        schwer: { wer: 'juri', text: 'Die Küste ist etwas krumm, aber wir finden hin.' },
      },
      {
        vorher: [{ wer: 'juri', text: 'Sturm von Westen! Bei Sturm hilft nur, was man im Schlaf kann. Für Neues ist jetzt keine Zeit.' }],
        wahl: { frage: 'Welcher Kurs?', mutig: 'Mitten durch den Sturm', ruhig: 'Im Windschatten der Insel' },
        einheit: 'Wellen',
        gut: { wer: 'juri', text: 'Festhalten! Und durch! Mit dir fahre ich überallhin.' },
        schwer: { wer: 'juri', text: 'Nass bis auf die Knochen, aber das Schiff schwimmt.' },
      },
      {
        vorher: [
          { wer: 'juri', text: 'Hörst du das Pfeifen? Da treiben Flaschen im Wasser, mit Zetteln darin. Alles Dinge, die jemand einmal wusste.' },
        ],
        einheit: 'Flaschen',
        gut: { wer: 'juri', text: 'Wir haben sie alle an Bord. „Bitte nicht vergessen“ steht auf jeder.' },
        schwer: { wer: 'juri', text: 'Eine ist abgetrieben. Die holen wir beim nächsten Mal.' },
      },
    ],
    ende: [
      { wer: 'juri', text: 'Der Nebel zerstört nichts. Er sammelt! Er hebt alles auf, was wir verlieren.' },
      { wer: 'juri', text: 'Er ist zum Leuchtturm gezogen. Diese Truhe trieb zwischen den Flaschen, sie gehört dir.' },
    ],
  },
  {
    id: 'dunkler-turm',
    titel: 'Der dunkle Leuchtturm',
    ab: 6,
    moebel: 'm-dorfglocke',
    szenen: [
      {
        vorher: [
          { wer: 'juri', text: 'Der Leuchtturm ist finster. Neunzig Stufen, und auf jeder steht eine Frage.' },
          { wer: 'fuchs', text: 'Die unterste fragt nach „{thema}“. Das haben wir doch schon einmal geübt!' },
        ],
        einheit: 'Stufen',
        gut: { wer: 'fuchs', text: 'Ich bin aus der Puste, du nicht. Das ist der Vorteil, wenn man etwas zweimal lernt.' },
        schwer: { wer: 'fuchs', text: 'Kurz verschnaufen. Wer die Stufe kennt, stolpert beim nächsten Mal nicht.' },
      },
      {
        vorher: [{ wer: 'nebel', text: 'Bleibt unten! Hier oben ist mein Schatz: Lieder, Wörter, Zahlen, Namen. Keiner hat danach gefragt.' }],
        wahl: { frage: 'Was sagst du?', mutig: '„Dann frag mich etwas Schweres!“', ruhig: '„Zeigst du mir deinen Schatz?“' },
        einheit: 'Schätze',
        gut: { wer: 'nebel', text: 'Du kennst sie ja wirklich. Früher kamen viele zu Besuch.' },
        schwer: { wer: 'nebel', text: 'Du suchst danach. Das hat lange niemand getan.' },
      },
      {
        vorher: [{ wer: 'juri', text: 'Jetzt die Lampe! Sie brennt nur mit einer Erinnerung, die hell genug ist. Nimm „{thema}“!' }],
        einheit: 'Lichtstrahlen',
        gut: { wer: 'juri', text: 'Licht! Man sieht es bis ins Dorf!' },
        schwer: { wer: 'juri', text: 'Es flackert, aber es leuchtet. Jeden Tag ein bisschen heller.' },
      },
    ],
    ende: [
      { wer: 'juri', text: 'Unter der Treppe hing diese alte Glocke. Häng sie vor dein Haus. Wer läutet, sagt: Ich habe etwas nicht vergessen.' },
      { wer: 'fuchs', text: 'Der Nebel hat traurig ausgesehen, findest du nicht?' },
    ],
  },
  {
    id: 'sternkarte',
    titel: 'Die Sterne ohne Linien',
    ab: 8,
    szenen: [
      {
        vorher: [
          { wer: 'noor', text: 'Alle Sterne sind noch da. Aber die Linien dazwischen fehlen, und ohne Linien gibt es keine Bilder.' },
          { wer: 'noor', text: 'So ist es auch im Kopf: Einzelnes vergisst man, Verbundenes bleibt. Verbinde „{thema}“!' },
        ],
        einheit: 'Linien',
        gut: { wer: 'noor', text: 'Der Große Bär! Er brummt fast.' },
        schwer: { wer: 'noor', text: 'Sieht eher aus wie ein großer Hamster. Aber man erkennt ihn.' },
      },
      {
        vorher: [{ wer: 'noor', text: 'Siehst du den Stern dort? Er ist weit weg, und sein Licht ist alt. Manches Wissen ist auch so: lange her und trotzdem hell.' }],
        wahl: { frage: 'Welchen Stern holst du zuerst?', mutig: 'Den entferntesten', ruhig: 'Den hellsten' },
        einheit: 'Sterne',
        gut: { wer: 'noor', text: 'Du hast ihn wieder zum Funkeln gebracht.' },
        schwer: { wer: 'noor', text: 'Er blinkt noch unsicher. Schau in ein paar Tagen wieder nach ihm.' },
      },
      {
        vorher: [{ wer: 'noor', text: 'Mit der letzten Linie zeigt die Karte den Weg zum Nebel nach Hause. Bereit für „{thema}“?' }],
        einheit: 'Sternbilder',
        gut: { wer: 'noor', text: 'Da! Er wohnt in der alten Burg, ganz oben.' },
        schwer: { wer: 'noor', text: 'Die Karte ist nicht perfekt, aber die Burg sehe ich deutlich.' },
      },
    ],
    ende: [
      { wer: 'noor', text: 'Geh nicht hin, um zu kämpfen. Geh hin, um zuzuhören.' },
      { wer: 'noor', text: 'Und nimm die Truhe mit. Eine Sternschnuppe hat sie in meinen Garten geworfen, ehrlich!' },
    ],
  },
  {
    id: 'burgtor',
    titel: 'Das Tor der Burg',
    ab: 10,
    moebel: 'm-erinnerungsbaum',
    szenen: [
      {
        vorher: [
          { wer: 'runa', text: 'Halt! Ich bewache dieses Tor. Vor wem, das weiß ich leider nicht mehr.' },
          { wer: 'runa', text: 'Das Losungswort hatte mit „{thema}“ zu tun. Sag es, und du darfst durch.' },
        ],
        einheit: 'Riegel',
        gut: { wer: 'runa', text: 'Klack, klack, klack. Alle Riegel offen!' },
        schwer: { wer: 'runa', text: 'Einer klemmt. Mit der Schulter geht es.' },
      },
      {
        vorher: [{ wer: 'runa', text: 'Im Hof steht ein kahler Baum. Früher hing an jedem Zweig eine Erinnerung.' }],
        wahl: { frage: 'Wo fängst du an?', mutig: 'Ganz oben in der Krone', ruhig: 'Bei den unteren Zweigen' },
        einheit: 'Blätter',
        gut: { wer: 'runa', text: 'Er schlägt aus! Mitten im Winter seines Lebens.' },
        schwer: { wer: 'runa', text: 'Kleine Knospen. Gieß sie morgen wieder.' },
      },
      {
        vorher: [{ wer: 'runa', text: 'Jetzt fällt es mir ein! Ich bewache das Tor nicht vor dem Nebel. Ich bewache es für ihn. Er war einmal unser Freund.' }],
        einheit: 'Erinnerungen',
        gut: { wer: 'runa', text: 'Dass ich das vergessen konnte! Danke, dass du geholfen hast.' },
        schwer: { wer: 'runa', text: 'Es kommt nur langsam zurück, aber es kommt.' },
      },
    ],
    ende: [
      { wer: 'runa', text: 'Nimm einen Setzling vom Baum der Erinnerung mit. Er wächst mit allem, was du dir merkst.' },
      { wer: 'runa', text: 'Der Nebel wartet oben im Turm. Ich glaube, er hat Angst vor dir. Sei freundlich.' },
    ],
  },
  {
    id: 'herz-des-nebels',
    titel: 'Im Herzen des Nebels',
    ab: 12,
    teil: 'nebelchen',
    szenen: [
      {
        vorher: [
          { wer: 'nebel', text: 'Du bist gekommen. Alle anderen laufen weg, wenn sie merken, dass sie etwas vergessen haben.' },
          { wer: 'nebel', text: 'Ich bin aus vergessenen Dingen gemacht. Wenn niemand sie besucht, werde ich größer und größer. Weißt du noch etwas über „{thema}“?' },
        ],
        einheit: 'Erinnerungen',
        gut: { wer: 'nebel', text: 'Oh. Mir wird ganz leicht!' },
        schwer: { wer: 'nebel', text: 'Du hast gezögert und bist trotzdem geblieben. Das ist noch schöner.' },
      },
      {
        vorher: [{ wer: 'nebel', text: 'Ich wollte euch nie etwas wegnehmen. Ich wollte nur, dass jemand vorbeikommt und fragt.' }],
        wahl: { frage: 'Was bietest du an?', mutig: '„Gib mir dein Schwerstes!“', ruhig: '„Ich komme jetzt öfter.“' },
        einheit: 'Wolken',
        gut: { wer: 'nebel', text: 'Sieh nur, ich schrumpfe! Ich passe ja schon durch die Tür.' },
        schwer: { wer: 'nebel', text: 'Lass dir Zeit. Ich habe auch nicht an einem Tag so groß werden müssen.' },
      },
      {
        vorher: [{ wer: 'nebel', text: 'Noch eine letzte Runde, bitte. Wie früher. „{thema}“ war immer mein Lieblingsspiel.' }],
        einheit: 'Lacher',
        gut: { wer: 'nebel', text: 'Hihi! Ich bin wieder klein. So klein war ich, als ich noch Freunde hatte.' },
        schwer: { wer: 'nebel', text: 'Hihi! Du rätst ja so gern wie ich. Und jetzt weißt du es.' },
      },
    ],
    ende: [
      { wer: 'nebel', text: 'Darf ich mitkommen? Ich verspreche, ich lege mich nur noch auf Dinge, die du bald wieder besuchen solltest.' },
      { wer: 'fuchs', text: 'Ein Nebelchen als Freund! Es sagt dir, was du bald vergisst. Praktischer geht es nicht.' },
    ],
  },
  {
    id: 'fest-der-erinnerung',
    titel: 'Das Fest der Erinnerung',
    ab: 14,
    teil: 'lichtkrone',
    szenen: [
      {
        vorher: [
          { wer: 'lale', text: 'Heute feiert das ganze Dorf! Jeder bringt etwas mit, das er nie vergessen will.' },
          { wer: 'lale', text: 'Für den Kuchen brauche ich „{thema}“. Du weißt schon, die Zuckerschrift.' },
        ],
        einheit: 'Kerzen',
        gut: { wer: 'lale', text: 'Alle Kerzen brennen!' },
        schwer: { wer: 'lale', text: 'Eine ist ausgegangen, die zünden wir gleich wieder an.' },
      },
      {
        vorher: [{ wer: 'bruno', text: 'Ich schmiede eine Krone für die Person, die uns das Erinnern beigebracht hat. Rate mal, für wen!' }],
        wahl: { frage: 'Welches Licht kommt in die Krone?', mutig: 'Das vom höchsten Berg', ruhig: 'Das aus dem eigenen Fenster' },
        einheit: 'Lichter',
        gut: { wer: 'bruno', text: 'Sie leuchtet von allein. So etwas habe ich noch nie geschmiedet.' },
        schwer: { wer: 'bruno', text: 'Noch ein Schlag, noch einer. Gutes Licht braucht Übung.' },
      },
      {
        vorher: [{ wer: 'nebel', text: 'Darf ich auch etwas mitbringen? Ein Spiel über „{thema}“! Zum Abschluss, für alle.' }],
        einheit: 'Feuerwerke',
        gut: { wer: 'nebel', text: 'Wuuusch! Hast du das gesehen?' },
        schwer: { wer: 'nebel', text: 'Wusch! Das eine kam etwas schief, aber alle haben geklatscht.' },
      },
    ],
    ende: [
      { wer: 'alma', text: 'Ich habe eine neue Seite in das leere Buch geschrieben: „Vergessen ist nicht schlimm. Man muss nur wieder hingehen.“' },
      { wer: 'bruno', text: 'Die Lichtkrone gehört dir. Das ganze Dorf hat sie verdient, und du hast sie getragen, bevor es sie gab.' },
    ],
  },
];
export const questVon = (id: string) => QUESTS.find((q) => q.id === id);

export const SZENE_AUFGABEN = 3;
export const QUEST_AUFGABEN = 3 * SZENE_AUFGABEN;
/** Exercises the child must have met before the story has something to remember. */
export const QUEST_AB_KARTEN = 6;

export type QuestLage = { art: 'bereit'; quest: Quest } | { art: 'morgen' } | { art: 'fertig' } | { art: 'karten'; fehlt: number } | { art: 'stufe'; quest: Quest };
/** What the notice board says: the next chapter, or why it has to wait. */
export function questLage(stand: Pick<Stand, 'quests' | 'questTag' | 'leitner'>, stufe: number, tag: string): QuestLage {
  const quest = QUESTS.find((q) => !stand.quests?.includes(q.id));
  if (!quest) return { art: 'fertig' };
  if (stand.questTag === tag) return { art: 'morgen' };
  if (stufe < quest.ab) return { art: 'stufe', quest };
  const n = Object.keys(stand.leitner).length;
  return n < QUEST_AB_KARTEN ? { art: 'karten', fehlt: QUEST_AB_KARTEN - n } : { art: 'bereit', quest };
}

export interface QuestAufgabe {
  u: Uebung;
  stunde: string;
}
/**
 * The exercises of a scene, only such as the child has met: `ruhig` first what is due today, `mutig` first what is hardest;
 * filled up with the other, then with anything known. `schon`: keys used in earlier scenes of the chapter.
 */
export function questAufgaben(pakete: Paket[], leitner: Stand['leitner'], extra: ExtraWiederholen | null | undefined, tag: string, weg: Weg, schon: ReadonlySet<string>, seed: string, n = SZENE_AUFGABEN): QuestAufgabe[] {
  const karten = new Map<string, QuestAufgabe>();
  for (const p of pakete) for (const u of p.uebungen) karten.set(karteKey(p.stunde, u.id), { u, stunde: p.stunde });
  const gespielt = new Set([...karten.keys()].filter((k) => leitner[k] && !schon.has(k)));
  const dran = heuteDran(leitner, [...karten.keys()], extra, tag).filter((k) => gespielt.has(k));
  const schwer = trainingKarten(leitner, gespielt, seed);
  const jetzt = tagNummer(tag);
  const rest = [...gespielt].sort((a, b) => leitner[a][1] - jetzt - (leitner[b][1] - jetzt) || (a < b ? -1 : 1));
  const reihe = weg === 'mutig' ? [...schwer, ...dran, ...rest] : [...dran, ...rest, ...schwer];
  return [...new Set(reihe)].slice(0, n).map((k) => karten.get(k)!);
}

/** The words of a scene with its topic and subject filled in from the exercises it will ask. */
export function mitThema(text: string, aufgaben: readonly QuestAufgabe[], paketVon: (stunde: string) => Paket | undefined): string {
  const p = aufgaben.map((a) => paketVon(a.stunde)).find(Boolean);
  return text.replaceAll('{thema}', p?.titel ?? 'was du gelernt hast').replaceAll('{fach}', p?.fach ?? 'Schule');
}
