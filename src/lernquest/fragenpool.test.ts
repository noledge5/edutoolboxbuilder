import { describe, expect, it } from 'vitest';
import { createBlock, createPage } from '../model/ops';
import { readLesson } from '../library/read';
import type { Lesson, Module } from '../library/types';
import { fragenAus } from './boss';
import { ablenkerVon, bilderDerStunde, denkfehlerAus, denkfehlerText, poolSystem, POOL_FORMAT, freigegeben, mitZusatz, punktAufgabe, lueckeAus, lueckeText, neueId, poolAnfrage, poolAusAntwort, poolPrompt, readPool, readUebung, reihenfolgeAus, seitenJson, bilderFuerClaude, stundenText } from './fragenpool';
import { buildPaket, exercisesOf, KARTE_SEITE, KARTEN_MAX, mitBildern, readPaket } from './paket';
import { istRichtig, loesungText, punktTrifft, richtigeAntwort } from './rules';
import type { PoolEintrag, Uebung } from './types';

const modul = { id: 'm1', number: 2, title: 'Family', icon: 'users', subject: 'Englisch', grade: 5, lang: 'en' } as unknown as Module;
const stunde = (pool?: PoolEintrag[]): Lesson => {
  const pg = { ...createPage(), title: 'My family', blocks: [createBlock('mc', { prompt: 'Wähle.', options: '* mother\nfather' }), createBlock('text', { text: 'Tom has got a sister.' })] };
  const lehrer = { ...createPage(), type: 'lehrkraft' as const, title: 'Geheim', blocks: [createBlock('text', { text: 'Nur für die Lehrkraft' })] };
  return { id: 'l1', moduleId: 'm1', number: 3, title: 'My family', doc: { pages: [pg, lehrer] }, ...(pool ? { pool } : {}), updatedAt: 1 } as unknown as Lesson;
};

const antwort = {
  format: 'lernquest-fragenpool',
  uebungen: [
    { art: 'waehlen', frage: 'Was passt?', optionen: ['sister', 'brother', 'mother'], richtig: [0] },
    { art: 'hoeren', text: 'Tom has got a sister.', optionen: ['Tom hat eine Schwester.', 'Tom hat einen Bruder.'], richtig: 0 },
    { art: 'richtigfalsch', aussage: 'Tom has got a sister.', richtig: true },
    { art: 'paare', paare: [['mother', 'Mutter'], ['father', 'Vater'], ['sister', 'Schwester']] },
    { art: 'luecke', satz: 'Tom has got a [sister].', ablenker: ['brother', 'sister', 'aunt'] },
    { art: 'reihenfolge', loesung: 'I have got a brother.' },
    { art: 'gruppen', frage: 'Sortiere.', gruppen: ['male', 'female'], karten: [['father', 0], ['mother', 1], ['brother', 0], ['aunt', 1]] },
    // Broken ones are left out:
    { art: 'waehlen', optionen: ['nur eine'], richtig: [0] },
    { art: 'gruppen', gruppen: ['a', 'b'], karten: [['x', 0], ['y', 0], ['z', 0]] },
    { art: 'luecke', satz: 'Keine Lücke.' },
    { art: 'unbekannt' },
    'Quatsch',
  ],
};

describe('KI-Fragenpool (Stufe 5)', () => {
  it('liest Claudes Antwort, gibt neue Ids und lässt Unbrauchbares weg', () => {
    const { neu, verworfen } = poolAusAntwort(antwort, ['pool-000000'], true);
    expect(neu.map((u) => u.art)).toEqual(['waehlen', 'waehlen', 'richtigfalsch', 'paare', 'luecke', 'reihenfolge', 'gruppen']);
    expect(verworfen).toBe(5);
    expect(new Set(neu.map((u) => u.id)).size).toBe(neu.length);
    expect(neu.every((u) => u.id.startsWith('pool-') && u.id !== 'pool-000000')).toBe(true);
    // Every exercise is solvable and reads back the same.
    for (const u of neu) {
      expect(istRichtig(u, richtigeAntwort(u)), u.art).toBe(true);
      expect(readUebung(u)).toEqual(u);
      expect(loesungText(u)).not.toBe('');
    }
    const hoeren = neu[1];
    expect(hoeren.art === 'waehlen' && hoeren.hoeren).toBe('Tom has got a sister.');
    const luecke = neu[4];
    if (luecke.art !== 'luecke') throw new Error();
    // The answer is no distractor twice.
    expect(ablenkerVon(luecke).sort()).toEqual(['aunt', 'brother']);
    expect(lueckeText(luecke)).toBe('Tom has got a [sister].');
  });

  it('lässt „hoeren“ in deutschen Stunden weg und meldet eine Antwort ohne Übungen', () => {
    expect(poolAusAntwort(antwort, [], false).neu.some((u) => u.art === 'waehlen' && u.hoeren)).toBe(false);
    expect(() => poolAusAntwort({ x: 1 }, [], true)).toThrow(/uebungen/);
    expect(() => poolAusAntwort({ uebungen: [{ art: 'x' }] }, [], true)).toThrow(/keine brauchbare/);
  });

  it('prüft streng: falsche Stellen, fehlende Lösung in den Kacheln, zu lange Texte', () => {
    const ok: Uebung = { art: 'waehlen', id: 'a', frage: 'F', optionen: ['x', 'y'], richtig: [1] };
    expect(readUebung(ok)).toEqual(ok);
    expect(readUebung({ ...ok, richtig: [2] })).toBeNull();
    expect(readUebung({ ...ok, richtig: [1, 1] })).toBeNull();
    expect(readUebung({ ...ok, frage: 'x'.repeat(300) })).toBeNull();
    expect(readUebung({ art: 'luecke', id: 'b', frage: 'F', teile: ['A ', 'b', '.'], kacheln: ['c', 'd'] })).toBeNull();
    expect(readUebung({ art: 'bild', id: 'c', frage: 'F', wort: 'dog', bilder: ['🐶', '🐱'], richtig: 0 })).not.toBeNull();
    expect(readUebung({ art: 'bild', id: 'c', frage: 'F', wort: 'dog', bilder: ['🐶'], richtig: 0 })).toBeNull();
  });

  it('baut Lücke und Reihenfolge aus dem, was die Lehrkraft tippt', () => {
    const l = lueckeAus('x', 'F', 'Paris is the [capital] of [France].', ['city', 'capital']);
    expect(l?.teile).toEqual(['Paris is the ', 'capital', ' of ', 'France', '.']);
    expect(l && ablenkerVon(l)).toEqual(['city']);
    expect(lueckeAus('x', 'F', 'Ohne Lücke', [])).toBeNull();
    const r = reihenfolgeAus('y', 'F', 'Where do you live?');
    expect(r?.kacheln.slice().sort()).toEqual(['?', 'Where', 'do', 'live', 'you'].sort());
    expect(r && istRichtig(r, richtigeAntwort(r))).toBe(true);
    expect(reihenfolgeAus('y', 'F', 'Eins')).toBeNull();
  });

  it('gibt nur freigegebene Übungen ins Lernpaket, keine Aufgaben 1:1 vom Blatt (19.11.2026)', () => {
    const [a, b] = poolAusAntwort(antwort, [], true).neu;
    const l = stunde([
      { u: a, frei: true },
      { u: b, frei: false },
    ]);
    const p = buildPaket(modul, l);
    expect(exercisesOf(l.doc.pages)).toHaveLength(1);
    expect(p.uebungen.map((u) => u.id)).toEqual([a.id]);
    expect(freigegeben(l.pool)).toEqual([a]);
    expect(buildPaket(modul, stunde()).uebungen).toHaveLength(0);
  });

  it('hält den Pool beim Laden einer Stunde, ältere Stunden bleiben ohne', () => {
    const u: Uebung = { art: 'richtigfalsch', id: 'pool-1', frage: 'F', aussage: 'A', richtig: false };
    const raw = { ...stunde(), pool: [{ u, frei: true }, { u, frei: false }, { u: { art: 'x' } }, null] };
    expect(readLesson(raw)?.pool).toEqual([{ u, frei: true }]);
    expect(readLesson(stunde())).not.toHaveProperty('pool');
    expect(readPool('kaputt')).toEqual([]);
  });

  it('schickt Claude nur die Seiten der Kinder, keine Lehrkraft-Seite', () => {
    const t = stundenText(stunde());
    expect(t).toContain('Tom has got a sister.');
    expect(t).not.toContain('Nur für die Lehrkraft');
    const prompt = poolPrompt({ modul, stunde: stunde(), klasse: 'lebhaft, zwei Kinder mit LRS', vorhanden: exercisesOf(stunde().doc.pages), wuensche: '' });
    expect(prompt).toContain('Englisch-Stunde');
    expect(prompt).toContain('lebhaft');
    expect(prompt).toContain('mother');
    expect(prompt).not.toContain('Wünsche');
  });

  it('gibt neue Ids, die noch frei sind', () => {
    let n = 0;
    const rnd = () => [0, 0, 0.5][n++];
    expect(neueId(['pool-000000'], rnd)).not.toBe('pool-000000');
  });
});

describe('Neue Formate (Stufe 5)', () => {
  const gruppen: Uebung = { art: 'gruppen', id: 'g', frage: 'Sortiere.', gruppen: ['Laubbaum', 'Nadelbaum'], karten: [['Eiche', 0], ['Tanne', 1], ['Buche', 0]] };

  it('prüft das Sortieren in Gruppen und nennt die Lösung', () => {
    expect(istRichtig(gruppen, { art: 'gruppen', zuordnung: [0, 1, 0] })).toBe(true);
    expect(istRichtig(gruppen, { art: 'gruppen', zuordnung: [0, 1, 1] })).toBe(false);
    expect(istRichtig(gruppen, { art: 'gruppen', zuordnung: [0, 1] })).toBe(false);
    expect(loesungText(gruppen)).toBe('Laubbaum: Eiche, Buche; Nadelbaum: Tanne');
  });

  it('macht aus jeder Karte eine Bossfrage, aus Bildern keine', () => {
    expect(fragenAus(gruppen).map((f) => [f.aussage, f.richtig])).toEqual([
      ['Eiche', 0],
      ['Tanne', 1],
      ['Buche', 0],
    ]);
    expect(fragenAus({ art: 'bild', id: 'b', frage: 'F', wort: 'dog', bilder: ['🐶', '🐱'], richtig: 0 })).toEqual([]);
    const hoeren: Uebung = { art: 'waehlen', id: 'h', frage: 'Hör zu.', hoeren: 'a dog', optionen: ['Hund', 'Katze'], richtig: [0] };
    expect(fragenAus(hoeren)[0].aussage).toBe('a dog');
  });

  it('macht aus Bild-Vokabeln „Bild wählen“ mit Emojis und eigenen Bildern', async () => {
    const b = createBlock('picvocab', { items: '🐶 | dog\n🐱 | cat\n | bird\n🐟 | fish / fishes', pics: '\n\nimg123\n' });
    const us = exercisesOf([{ ...createPage(), blocks: [b] }]);
    expect(us.map((u) => u.art === 'bild' && u.wort)).toEqual(['dog', 'cat', 'bird', 'fish']);
    for (const u of us) {
      if (u.art !== 'bild') throw new Error();
      expect(u.bilder.length).toBe(4);
      expect(new Set(u.bilder).size).toBe(4);
      expect(istRichtig(u, { art: 'bild', gewaehlt: u.richtig })).toBe(true);
    }
    const bird = us[2];
    expect(bird.art === 'bild' && bird.bilder[bird.richtig]).toBe('img:img123');

    // In the package the own picture travels as a small JPEG; without it the exercises that need it are left out.
    const l = { ...stunde(), doc: { pages: [{ ...createPage(), blocks: [b] }] }, pool: us.map((u) => ({ u, frei: true })) } as Lesson;
    const mit = await mitBildern(buildPaket(modul, l), async (id) => (id === 'img123' ? 'data:image/jpeg;base64,AAA' : null));
    expect(mit.bilder).toEqual({ 'img:img123': 'data:image/jpeg;base64,AAA' });
    expect(mit.uebungen).toHaveLength(4);
    const ohne = await mitBildern(buildPaket(modul, l), async () => null);
    expect(ohne.uebungen.every((u) => u.art === 'bild' && !u.bilder.includes('img:img123'))).toBe(true);
    expect(ohne).not.toHaveProperty('bilder');
    // Reading it back keeps what can be shown.
    expect(readPaket(mit)?.uebungen).toHaveLength(4);
    expect(readPaket({ ...mit, bilder: { 'img:img123': 'javascript:alert(1)' } })?.uebungen).toHaveLength(ohne.uebungen.length);
  });

  it('lässt Übungsarten einer neueren Version im Paket weg', () => {
    const l = stunde();
    const p = buildPaket(modul, { ...l, pool: exercisesOf(l.doc.pages).map((u) => ({ u, frei: true })) });
    const neu = readPaket({ ...p, uebungen: [...p.uebungen, { art: 'punkt', id: 'z' }, { art: 'bild', id: 'kaputt' }, null] });
    expect(neu?.uebungen.map((u) => u.art)).toEqual(['waehlen']);
  });
});

describe('Punkt auf Karte/Bild (Stufe 5)', () => {
  const punkte: [number, number, string][] = [
    [20, 30, 'Rhein'],
    [70, 40, 'Donau'],
    [50, 80, 'Bodensee'],
  ];
  const u = punktAufgabe('pool-k', 'abc', punkte);

  it('trifft, wenn der nächste Punkt der gesuchte ist und nicht zu weit weg', () => {
    expect(punktTrifft(punkte, 0, 22, 33)).toBe(true);
    expect(punktTrifft(punkte, 0, 31, 30)).toBe(true);
    expect(punktTrifft(punkte, 0, 40, 30)).toBe(false); // too far
    expect(punktTrifft(punkte, 1, 22, 33)).toBe(false); // nearer to Rhein
    expect(punktTrifft([[10, 10, 'a'], [14, 10, 'b']], 0, 12.5, 10)).toBe(false); // nearer to b
    expect(istRichtig(u, richtigeAntwort(u))).toBe(true);
    expect(istRichtig(u, { art: 'punkt', getippt: [{ ziel: 0, x: 20, y: 30 }, { ziel: 0, x: 20, y: 30 }, { ziel: 2, x: 50, y: 80 }] })).toBe(false);
    expect(istRichtig(u, { art: 'punkt', getippt: [{ ziel: 0, x: 20, y: 30 }, { ziel: 1, x: 90, y: 90 }, { ziel: 2, x: 50, y: 80 }] })).toBe(true); // one slip of three is allowed
    expect(istRichtig(u, { art: 'punkt', getippt: [{ ziel: 0, x: 20, y: 30 }, { ziel: 1, x: 90, y: 90 }, { ziel: 2, x: 5, y: 5 }] })).toBe(false);
    expect(loesungText(u)).toContain('grünen Punkte');
    expect(fragenAus(u)).toEqual([]);
  });

  it('prüft streng: Bild, Prozent, Namen', () => {
    expect(readUebung(u)).toEqual(u);
    expect(readUebung({ ...u, bild: 'img:abc' })).toBeNull();
    expect(readUebung({ ...u, bild: 'karte:../x' })).toBeNull();
    expect(readUebung({ ...u, punkte: [] })).toBeNull();
    expect(readUebung({ ...u, punkte: [[120, 3, 'x']] })).toBeNull();
    expect(readUebung({ ...u, punkte: [[1, 2, 'x'], [3, 4, 'X']] })).toBeNull();
    expect(readUebung({ ...u, punkte: [[1, 2, '']] })).toBeNull();
    expect(readUebung({ ...u, punkte: Array.from({ length: 7 }, (_, i) => [i, i, `p${i}`]) })).toBeNull();
  });

  it('findet die Bilder der Kinderseiten, nicht die der Lehrkraft', () => {
    const bild = createBlock('image', { image: 'abc', caption: 'Abb. 1: Flüsse' });
    const leer = createBlock('image', { image: '' });
    const geheim = createBlock('image', { image: 'zzz' });
    const fremd = createBlock('image', { image: 'pdf:3/seite 1' });
    const l = { ...stunde(), doc: { pages: [{ ...createPage(), blocks: [bild, leer, fremd] }, { ...createPage(), type: 'lehrkraft', blocks: [geheim] }] } } as Lesson;
    expect(bilderDerStunde(l)).toEqual([{ id: 'abc', titel: 'Abb. 1: Flüsse' }]);
  });

  it('schickt das Bild groß mit, höchstens drei; ohne Bild fällt die Aufgabe weg', async () => {
    const pool = ['a', 'b', 'c', 'd'].map((id, i) => ({ u: punktAufgabe(`pool-${i}`, id, punkte), frei: true }));
    const l = stunde(pool);
    const seiten: number[] = [];
    const p = await mitBildern(buildPaket(modul, l), async (id, seite) => {
      seiten.push(seite);
      return `data:image/jpeg;base64,${id}`;
    });
    expect(seiten).toEqual(Array(KARTEN_MAX).fill(KARTE_SEITE));
    expect(p.uebungen.filter((x) => x.art === 'punkt')).toHaveLength(KARTEN_MAX);
    expect(readPaket(p)?.uebungen.filter((x) => x.art === 'punkt')).toHaveLength(KARTEN_MAX);
    expect(readPaket({ ...p, bilder: {} })?.uebungen.filter((x) => x.art === 'punkt')).toHaveLength(0);
    const ohne = await mitBildern(buildPaket(modul, l), async () => null);
    expect(ohne.uebungen.some((x) => x.art === 'punkt')).toBe(false);
  });
});

describe('KI-Pool automatisch (Stufe B)', () => {
  const b = {
    uebungen: [
      { art: 'schreiben', frage: 'Schreib es auf Englisch.', aussage: 'die Schwester', loesungen: ['sister', 'the sister'], niveau: 3, erklaerung: 'sister = Schwester.' },
      { art: 'richtigfalsch', aussage: 'Tom has got a sister.', richtig: true, niveau: 1, erklaerung: 'So steht es im Text.' },
      { art: 'luecke', satz: 'Tom has got a [sister].', ablenker: ['aunt'], niveau: 2, erklaerung: 'x'.repeat(300) },
      { art: 'waehlen', optionen: ['a', 'b'], richtig: [0], niveau: 7 },
      { art: 'schreiben', aussage: 'ohne Lösung', loesungen: [] },
    ],
  };

  it('liest Niveau, Erklärung und „Selbst schreiben“ aus Claudes Antwort', () => {
    const { neu, verworfen } = poolAusAntwort(b, [], true);
    expect(verworfen).toBe(1);
    expect(neu.map((u) => [u.art, u.niveau, u.erklaerung])).toEqual([
      ['schreiben', 3, 'sister = Schwester.'],
      ['richtigfalsch', 1, 'So steht es im Text.'],
      // A too long explanation and an unknown level are dropped, the exercise stays.
      ['luecke', 2, undefined],
      ['waehlen', undefined, undefined],
    ]);
    for (const u of neu) expect(readUebung(u)).toEqual(u);
  });

  it('wertet Getipptes nachsichtig: Groß und klein, Leerzeichen, Satzzeichen am Ende, jede Schreibweise', () => {
    const u = poolAusAntwort(b, [], true).neu[0];
    expect(istRichtig(u, richtigeAntwort(u))).toBe(true);
    for (const text of ['Sister', '  sister ', 'THE SISTER', 'sister.']) expect(istRichtig(u, { art: 'schreiben', text }), text).toBe(true);
    for (const text of ['sistar', 'brother', '']) expect(istRichtig(u, { art: 'schreiben', text }), text).toBe(false);
    expect(loesungText(u)).toBe('sister');
    expect(fragenAus(u)).toEqual([]);
  });

  it('legt die ganze Station von leicht nach schwer ins Paket, ohne Niveau in die Mitte', () => {
    const u = (id: string, niveau?: 1 | 2 | 3): PoolEintrag => ({ u: { art: 'richtigfalsch', id, frage: 'Stimmt das?', aussage: id, richtig: true, ...(niveau ? { niveau } : {}) }, frei: true });
    const l = stunde([u('s', 3), u('ohne'), u('l', 1), u('m', 2), u('l2', 1)]);
    const p = buildPaket(modul, l);
    expect(p.uebungen.map((x) => x.id)).toEqual(['l', 'l2', 'ohne', 'm', 's']);
  });

  it('behält Erklärung und Niveau, wenn die Lehrkraft eine Aufgabe ändert', () => {
    const alt = poolAusAntwort(b, [], true).neu[1];
    const neu = reihenfolgeAus(alt.id, 'Ordne.', 'Tom has got a sister.');
    expect(mitZusatz(neu!, alt.erklaerung ?? '', alt.niveau)).toMatchObject({ art: 'reihenfolge', erklaerung: 'So steht es im Text.', niveau: 1 });
    expect(mitZusatz(neu!, '  ', undefined)).toEqual(neu);
  });

  it('bittet um 30 Übungen in drei Stufen mit Erklärung', () => {
    const a = poolAnfrage({ modul, stunde: stunde(), klasse: '', vorhanden: [], wuensche: '' });
    expect(a.system).toMatch(/30 Übungen/);
    expect(a.system).toMatch(/"niveau"/);
    expect(a.system).toMatch(/"erklaerung"/);
    expect(a.system).toMatch(/schreiben/);
    expect(a.user).toContain('My family');
  });
});

// Testfall der Lehrkraft (19.11.2026): Präpositionen mit Ball und Box. Die Aufgaben leben vom Bild des Blatts.
describe('Lösbare Fragen aus dem Blatt (20.11.2026)', () => {
  const englisch = {
    ...modul,
    title: 'Where is it?',
    competences: [
      { id: 'k1', area: 'Ortsangaben mit Präpositionen machen', g: 'in, on, under nennen', m: 'Lage beschreiben', e: 'Weg beschreiben', lessons: '3, 4', domain: 'Sprechen' },
      { id: 'k2', area: 'Uhrzeiten nennen', g: '', m: '', e: '', lessons: '7', domain: 'Sprechen' },
      { id: 'k3', area: 'Wörter rund ums Haus', g: '', m: '', e: '', lessons: '1–4', domain: 'Wortschatz' },
    ],
  } as unknown as Module;
  const praep = (): Lesson => {
    const pg = {
      ...createPage(),
      title: 'Where is the ball?',
      blocks: [
        createBlock('image', { image: 'praep-1', caption: 'Abb. 1: Where is the ball?', describe: 'Ball 1 liegt in einem Karton, Ball 2 auf dem Karton, Ball 3 unter dem Karton, Ball 4 neben dem Karton.', source: 'Schulbuch S. 34', search: 'ball box prepositions', labels: '1\n2\n3\n4', mat: 'M1' }),
        createBlock('mc', { prompt: 'Look at M1. Where is ball 1?', options: '* in\non\nunder', competence: 'k1' }),
        createBlock('gap', { prompt: 'Complete.', text: 'Ball 3 is [[under]] the box.' }),
        createBlock('picvocab', { prompt: 'Label the pictures.', items: '🐶 | dog\n | box', pics: '\nbox-1' }),
      ],
    };
    const lehrer = { ...createPage(), type: 'lehrkraft' as const, title: 'Geheim', blocks: [createBlock('text', { text: 'Nur für die Lehrkraft' })] };
    return { id: 'l3', moduleId: 'm1', number: 3, title: 'Prepositions', doc: { pages: [pg, lehrer] }, updatedAt: 1 } as unknown as Lesson;
  };

  it('schickt die Schülerseiten als JSON: Bausteine mit Lösungen und Bildbeschreibung, ohne Lehrkraft-Seite und Layout', () => {
    const j = JSON.parse(seitenJson(praep(), englisch));
    expect(j.seiten).toHaveLength(1);
    const [bild, mc, gap, vokabeln] = j.seiten[0].bausteine;
    expect(bild).toMatchObject({ typ: 'image', image: 'img:praep-1', describe: expect.stringContaining('Ball 3 unter dem Karton') });
    expect(bild).not.toHaveProperty('source');
    expect(bild).not.toHaveProperty('height');
    expect(bild).not.toHaveProperty('mat');
    // The solutions stay: * before the right answer, [[…]] in a gap.
    expect(mc).toMatchObject({ typ: 'mc', options: '* in\non\nunder', competence: 'Ortsangaben mit Präpositionen machen' });
    expect(gap.text).toBe('Ball 3 is [[under]] the box.');
    expect(vokabeln.pics).toBe('\nimg:box-1');
    expect(j.legende.mc).toMatchObject({ name: 'Ankreuzen', options: expect.stringContaining('richtige mit * davor') });
    expect(j.legende.mc).not.toHaveProperty('help');
    expect(j.legende.gap.text).toContain('[[Wort]]');
    expect(JSON.stringify(j)).not.toContain('Nur für die Lehrkraft');
  });

  it('kürzt ein langes Blatt so, dass das JSON gültig bleibt', () => {
    const l = praep();
    l.doc.pages[0].blocks = [createBlock('reading', { text: 'Long text. '.repeat(2000) }), ...Array.from({ length: 200 }, (_, i) => createBlock('text', { text: `Satz ${i} `.repeat(20) }))];
    const t = seitenJson(l, englisch);
    expect(t.length).toBeLessThanOrEqual(16000);
    const j = JSON.parse(t);
    expect(j.gekuerzt).toBe(true);
    // The long reading text is cut, the next blocks still come along.
    expect(j.seiten[0].bausteine[0].text.length).toBeLessThanOrEqual(4001);
    expect(j.seiten[0].bausteine.length).toBeGreaterThan(5);
  });

  it('nennt die Bilder, die Claude zeigen darf, das Kompetenzraster und die Regel „ohne Blatt lösbar“', () => {
    expect(bilderFuerClaude(praep())).toEqual([
      { id: 'praep-1', zeigt: expect.stringContaining('Ball 1 liegt in einem Karton') },
      { id: 'box-1', zeigt: expect.stringContaining('box') },
    ]);
    const a = poolAnfrage({ modul: englisch, stunde: praep(), klasse: '', vorhanden: [], wuensche: '' });
    expect(a.user).toContain('"typ":"mc"');
    expect(a.user).toContain('img:praep-1');
    expect(a.user).toMatch(/diese Stunde.*Ortsangaben mit Präpositionen/);
    expect(a.user).toContain('Uhrzeiten nennen');
    expect(a.user).not.toContain('(diese Stunde) Uhrzeiten');
    expect(a.user).toContain('(diese Stunde) Wörter rund ums Haus');
    expect(a.user).not.toContain('Nur für die Lehrkraft');
    expect(a.system).toMatch(/ohne das Blatt lösbar/i);
    expect(a.system).toContain('"art":"bild"');
    expect(a.system).not.toContain('"tipps"');
  });

  it('nimmt „Bild wählen“ mit Emoji oder Bildern der Stunde, sonst nicht', () => {
    const bild = (bilder: string[], richtig: unknown = 0) => ({ art: 'bild', wort: 'dog', bilder, richtig, niveau: 1 });
    const r = poolAusAntwort(
      {
        uebungen: [
          bild(['🐶', '🐱', '🇩🇪']),
          bild(['img:praep-1', 'img:box-1'], [1]),
          bild(['img:fremd', '🐶']),
          bild(['dog', 'cat']),
          bild(['🐶', '🐶']),
          bild(['1️⃣', '2️⃣']),
        ],
      },
      [],
      true,
      ['praep-1', 'box-1'],
    );
    expect(r.verworfen).toBe(4);
    expect(r.neu.map((u) => u.art === 'bild' && u.bilder)).toEqual([['🐶', '🐱', '🇩🇪'], ['img:praep-1', 'img:box-1']]);
    expect(r.neu[0]).toMatchObject({ frage: 'Welches Bild passt?', richtig: 0 });
    expect(r.neu[1]).toMatchObject({ richtig: 1 });
    // Without the lesson's pictures no own picture comes through.
    expect(() => poolAusAntwort({ uebungen: [bild(['img:praep-1', 'img:box-1'])] }, [], true)).toThrow();
  });
});

describe('Sätze zu falschen Antworten (23.12.2026)', () => {
  const u = { art: 'waehlen', id: 'a', frage: 'She ___ here.', optionen: ['is', 'am', 'are'], richtig: [0] };
  it('keeps only sentences for wrong answers the exercise really has', () => {
    const denkfehler = [
      { antwort: 'AM', satz: ' am passt nur zu I. ' },
      { antwort: 'am', satz: 'doppelt' },
      { antwort: 'is', satz: 'stimmt ja' },
      { antwort: 'be', satz: 'gibt es hier nicht' },
      { antwort: 'are', satz: 'x'.repeat(161) },
      'kaputt',
    ];
    expect(readUebung({ ...u, denkfehler })).toMatchObject({ denkfehler: [{ antwort: 'AM', satz: 'am passt nur zu I.' }] });
    expect(readUebung({ ...u, denkfehler: 'nein' })).not.toHaveProperty('denkfehler');
    expect(readUebung({ art: 'richtigfalsch', id: 'r', frage: 'Stimmt das?', aussage: 'x', richtig: true, denkfehler })).not.toHaveProperty('denkfehler');
  });
  it('takes what children often write wrong for typed answers', () => {
    const s = { art: 'schreiben', id: 's', frage: 'Schreib es.', loesungen: ['sister'], denkfehler: [{ antwort: 'sistar', satz: 'Am Ende steht er.' }, { antwort: 'Sister', satz: 'richtig' }] };
    expect(readUebung(s)?.denkfehler).toEqual([{ antwort: 'sistar', satz: 'Am Ende steht er.' }]);
  });
  it('comes from Claude and survives the teacher’s editor', () => {
    const [neu] = poolAusAntwort({ format: POOL_FORMAT, uebungen: [{ ...u, denkfehler: [{ antwort: 'am', satz: 'am passt nur zu I.' }] }] }, [], true).neu;
    expect(neu.denkfehler).toHaveLength(1);
    expect(denkfehlerText(neu)).toBe('am = am passt nur zu I.');
    expect(mitZusatz(neu, '', undefined, '', denkfehlerAus('am = Nur bei I.\n\nare = Nur bei you, we, they.'))?.denkfehler).toEqual([
      { antwort: 'am', satz: 'Nur bei I.' },
      { antwort: 'are', satz: 'Nur bei you, we, they.' },
    ]);
    expect(poolSystem()).toContain('"denkfehler"');
  });
});
