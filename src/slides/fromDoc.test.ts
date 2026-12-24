import { describe, expect, it } from 'vitest';
import { createBlock } from '../model/ops';
import { seedDoc } from '../model/seed';
import type { Block, Doc, Page } from '../model/types';
import { questionsOf, recallQuestions, type EarlierLesson } from '../model/abruf';
import { phaseKind, pickedSlides, planRows, suggestSlides } from './fromDoc';

const page = (type: Page['type'], blocks: Block[], title = 'Seite'): Page => ({ title, kicker: '', type, form: 'allein', nameField: 'aus', blocks });
const teacher = (...blocks: Block[]) => page('lehrkraft', blocks, 'Stundenverlauf');
const withTeacher = (doc: Doc, ...blocks: Block[]): Doc => ({ ...doc, pages: [teacher(...blocks), ...doc.pages] });

const PLAN = [
  '0–5 | Abrufphase | 3 Fragen ins Lernjournal | Einzel | Lernjournal',
  '5–10 | Einstieg | Schätzfrage, dann Leitfrage | Plenum | Tafel',
  '10–15 | Erarbeitung | Lies den Versuchsaufbau. | Einzel | AB S. 1',
  '15–25 | Erarbeitung | Führt den Versuch durch, notiert die Werte. | Partner | AB S. 1',
  '25–30 | Erarbeitung | Vergleicht mit einer anderen Gruppe. | Gruppe | AB S. 1',
  '30–35 | Besprechung | Ergebnisse vergleichen | Plenum | Folie',
  '35–42 | Sicherung | Fließschema und Merksatz | Einzel | AB S. 2',
  '42–45 | Exit | Zurück zur Leitfrage | Plenum |',
].join('\n');

const earlierLesson = (where: string, sameModule: boolean, items: string, merksatz = ''): EarlierLesson => ({
  where,
  sameModule,
  doc: { ...seedDoc(), pages: [teacher(createBlock('recall', { items })), page('sicherung', merksatz ? [createBlock('merksatz', { text: merksatz })] : [])] },
});

describe('slides along the course of the lesson', () => {
  it('reads the phases of the plan', () => {
    const rows = planRows([createBlock('plan', { rows: PLAN })]);
    expect(rows.map((r) => r.kind)).toEqual(['abruf', 'einstieg', 'arbeit', 'arbeit', 'arbeit', 'besprechung', 'sicherung', 'exit']);
    expect(rows[3]).toMatchObject({ minutes: 10, form: 'zu zweit', material: 'AB S. 1' });
    expect(phaseKind('Warm-up')).toBe('einstieg');
    expect(phaseKind('Check')).toBe('exit');
    expect(phaseKind('Vocabulary')).toBe('arbeit');
  });

  it('asks earlier lessons, spaced: the last one, an earlier one, an earlier module', () => {
    const earlier = [
      earlierLesson('Stunde 3', true, 'Frage A? | a\nFrage B? | b'),
      earlierLesson('Stunde 2', true, 'Frage C? | c'),
      earlierLesson('Stunde 1', true, ''),
      earlierLesson('Modul 1 · Stunde 4', false, '', 'Wasser [[verdunstet]] über dem Meer.'),
    ];
    expect(recallQuestions(earlier).map((q) => q.where)).toEqual(['Stunde 3', 'Stunde 2', 'Modul 1 · Stunde 4']);
    expect(recallQuestions(earlier)[2]).toMatchObject({ q: 'Ergänze: Wasser … über dem Meer.', a: 'verdunstet' });
    // Only one earlier lesson: its questions fill the slide.
    expect(recallQuestions(earlier.slice(0, 1)).map((q) => q.q)).toEqual(['Frage A?', 'Frage B?']);
    expect(recallQuestions([])).toEqual([]);
    // Tasks with a single right answer or a short solution count too.
    expect(questionsOf({ ...seedDoc() }).map(([q]) => q)).toContain('Unsere Vorhersage: Welches Glas wird nach 15 Minuten wärmer sein?');
  });

  it('follow the plan: recall, beginning, work with its steps, discussion, Merksatz', () => {
    const hook = createBlock('hook', { kind: 'schaetzen', impulse: 'Wie viel wärmer wird es?', answer: 'etwa 3 °C', question: 'Wie genau erwärmt CO₂ die Luft?' });
    const doc = withTeacher(seedDoc(), createBlock('plan', { rows: PLAN }), hook, createBlock('recall', { items: 'Was hält die Folie zurück? | Wärmestrahlung' }));
    const sections = suggestSlides(doc, 'Der Treibhauseffekt', { earlier: [earlierLesson('Stunde 1', true, 'Was misst ppm? | den CO₂-Anteil')], lessonNumber: 2 });
    expect(sections.map((s) => s.label)).toEqual([
      'Start',
      'Abrufphase · 5 min',
      'Einstieg · Schätzfrage · 5 min',
      'Arbeitsphase 1 · Erarbeitung · Versuch · S. 1 · 20 min',
      'Arbeitsphase 2 · Sicherung · S. 2 · 7 min',
      'Sicherung und Exit · 3 min',
    ]);
    const slides = pickedSlides(sections);
    // The title does not give the key question away: the beginning leads to it.
    expect(slides[0]).toMatchObject({ layout: 'title', text: '' });
    expect(slides[1]).toMatchObject({ layout: 'list', title: 'Aus dem Gedächtnis', items: 'Was misst ppm? | den CO₂-Anteil', reveal: true });
    expect(slides[2]).toMatchObject({ layout: 'big', label: 'Schätzfrage', title: 'Wie viel wärmer wird es?', text: 'etwa 3 °C' });
    expect(slides[2].anims).toEqual({ text: { step: 1, anim: 'zoom' } });
    expect(slides[3]).toMatchObject({ layout: 'statement', label: 'Leitfrage', title: 'Wie genau erwärmt CO₂ die Luft?' });
    // Ich – Du – Wir as steps with their minutes; the work form of the first step.
    const work = slides.find((s) => s.layout === 'work')!;
    expect(work).toMatchObject({
      phase: 'Erarbeitung',
      form: 'allein',
      minutes: 20,
      title: 'Bearbeite Aufgabe 1–4 auf S. 1.',
      items: 'Ich: Lies den Versuchsaufbau. | 5\nDu: Führt den Versuch durch, notiert die Werte. | 10\nGruppe: Vergleicht mit einer anderen Gruppe. | 5',
    });
    // The discussion's course goes to the first task of the phase.
    const first = slides.find((s) => s.layout === 'task' && s.label.startsWith('Aufgabe 1 · S. 1'))!;
    expect(first.notes).toContain('Besprechung: Ergebnisse vergleichen');
    const exit = slides[slides.length - 1];
    expect(exit).toMatchObject({ layout: 'exit', text: 'Zurück zur Leitfrage: Wie genau erwärmt CO₂ die Luft?', minutes: 3 });
    // This lesson's recall questions are offered for the exit, not ticked.
    const own = sections[sections.length - 1].items.find((i) => i.label.startsWith('Abruffragen dieser Stunde'))!;
    expect(own.on).toBe(false);
    expect(own.slide.items).toBe('Was hält die Folie zurück? | Wärmestrahlung');
  });

  it('say why there is no recall and turn each kind of beginning into its slide', () => {
    const doc = withTeacher(seedDoc(), createBlock('plan', { rows: PLAN }));
    const sections = suggestSlides(doc, 'T');
    expect(sections[1].note).toBe('Noch keine früheren Stunden zum Abrufen.');
    expect(sections[2].note).toContain('Baustein „Einstieg“');
    // Without a beginning the key question stays on the title.
    expect(sections[0].items[0].slide.text).toBe('');
    const layouts: Record<string, string> = {};
    for (const kind of ['bild', 'zitat', 'fall', 'video', 'versuch', 'abstimmung', 'raetsel', 'vorwissen']) {
      const hook = createBlock('hook', { kind, impulse: 'Impuls', answer: 'Ja / Nein / Vielleicht', url: 'https://youtu.be/abcdefghijk', question: 'Leitfrage?' });
      const s = suggestSlides(withTeacher(seedDoc(), hook), 'T');
      layouts[kind] = s[1].items.map((i) => i.slide.layout).join(' ');
      if (kind === 'abstimmung') expect(s[1].items[0].slide).toMatchObject({ vote: true, items: 'Ja\nNein\nVielleicht' });
      if (kind === 'video') expect(s[1].items[0].slide.elements[0]).toMatchObject({ kind: 'video', url: 'https://youtu.be/abcdefghijk' });
    }
    expect(layouts).toEqual({
      bild: 'full statement',
      zitat: 'quote',
      fall: 'quote',
      video: 'blank statement',
      versuch: 'statement statement',
      abstimmung: 'compare statement',
      raetsel: 'task statement',
      vorwissen: 'statement statement',
    });
  });
});

describe('the newer blocks on slides', () => {
  const sheet = (...blocks: Block[]): Doc => ({ ...seedDoc(), pages: [page('uebung', blocks, 'Flüsse')] });
  const all = (doc: Doc) => suggestSlides(doc, 'T').flatMap((s) => s.items);
  const of = (doc: Doc, prompt: string) => all(doc).find((i) => i.slide.title === prompt)!.slide;

  it('make Ordnen slides of a Reihenfolge and of Sortieren, the middle of two circles a column between them', () => {
    const doc = sheet(
      createBlock('order', { prompt: 'Ordne.', items: 'Quelle\nOberlauf\nMündung' }),
      createBlock('sort', { prompt: 'Sortiere.', groups: 'Säugetiere\nVögel', items: 'Fell | 1\nFedern | 2\nWirbelsäule | beide', mode: 'venn' }),
      createBlock('sort', { prompt: 'Tabelle.', groups: 'A\nB', items: 'x | beide\ny | 1', mode: 'tabelle' }),
    );
    expect(of(doc, 'Ordne.')).toMatchObject({ layout: 'sort', items: 'Quelle\nOberlauf\nMündung', label: 'Aufgabe 1' });
    expect(of(doc, 'Sortiere.')).toMatchObject({ layout: 'sort', items: 'Fell | Säugetiere\nWirbelsäule | beide\nFedern | Vögel' });
    // A term in every column of a table has no column of its own: a task slide with its groups.
    expect(of(doc, 'Tabelle.')).toMatchObject({ layout: 'task', items: 'x | A · B\ny | A' });
  });

  it('fall back to a task slide when a Reihenfolge or Sortieren is too long for Ordnen', () => {
    const steps = Array.from({ length: 12 }, (_, i) => `Schritt ${i + 1}`).join('\n');
    const doc = sheet(createBlock('order', { prompt: 'Lang.', items: steps }));
    const slides = all(doc).filter((i) => i.slide.title === 'Lang.');
    expect(slides.map((i) => i.slide.layout)).toEqual(['task', 'task']);
    // Every step with its place, nothing dropped.
    expect(slides.flatMap((i) => i.slide.items.split('\n'))).toHaveLength(12);
  });

  it('make a Zeitstrahl of a Zeitstrahl (gaps as plain words) and a task of one asking the times', () => {
    const doc = sheet(
      createBlock('timeline', { prompt: 'Ereignisse.', items: '1492 | Kolumbus\n1789 | [[Revolution]]', mode: 'ereignisse' }),
      createBlock('timeline', { prompt: 'Zeiten.', items: '1492 | Kolumbus', mode: 'zeiten' }),
    );
    expect(of(doc, 'Ereignisse.')).toMatchObject({ layout: 'timeline', items: '1492 | Kolumbus\n1789 | Revolution', reveal: true });
    expect(of(doc, 'Zeiten.')).toMatchObject({ layout: 'task', items: 'Kolumbus | 1492' });
  });

  it('make Fehler finden of a Fehlertext and task slides with solutions of the rest', () => {
    const doc = sheet(
      createBlock('errors', { prompt: 'Fehler.', text: 'Der Rhein mündet in die Ostsee.', fixes: 'Ostsee | Nordsee' }),
      createBlock('profile', { prompt: 'Steckbrief.', rows: 'Name | Fuchs\nNahrung | [[Mäuse]]\nFeind | ' }),
      createBlock('crossword', { prompt: 'Rätsel.', words: 'Fuchs | Tier\nDachs | Gräbt' }),
      createBlock('wordsearch', { prompt: 'Suche.', words: 'Fuchs\nDachs' }),
      createBlock('wordsearch', { prompt: 'Nicht alle.', words: 'Fuchs\nfuchs\nDonaudampfschifffahrt\nIgel', size: 8 }),
    );
    expect(of(doc, 'Fehler.')).toMatchObject({ layout: 'errors', text: 'Der Rhein mündet in die Ostsee.', items: 'Ostsee | Nordsee', reveal: true });
    expect(of(doc, 'Steckbrief.')).toMatchObject({ layout: 'task', items: '**Name:** Fuchs\n**Nahrung:** | Mäuse\n**Feind:** …' });
    expect(of(doc, 'Rätsel.').items.split('\n').sort()).toEqual(['1 Senkrecht: Gräbt | Dachs', '2 Waagerecht: Tier | Fuchs']);
    expect(of(doc, 'Suche.')).toMatchObject({ layout: 'task', text: 'Fuchs · Dachs' });
    // Only the words in the grid, as the sheet lists them: each once, none too long.
    expect(of(doc, 'Nicht alle.')).toMatchObject({ text: 'Fuchs · Igel' });
  });

  it('show a diagram to read before the work, one to draw afterwards, with its kind and unit', () => {
    const doc = sheet(
      createBlock('chart', { title: 'Einwohner', kind: 'linie', values: '2000 | 5\n2010 | 6', unit: 'Mio.', mode: 'zeigen', source: 'Statistik' }),
      createBlock('order', { prompt: 'Ordne.', items: 'a\nb' }),
      createBlock('chart', { title: 'Zeichne', kind: 'klima', values: 'J | 1 | 50\nF | 2 | 40', mode: 'zeichnen' }),
    );
    const order = all(doc).map((i) => i.slide.title);
    expect(order.indexOf('Einwohner')).toBeLessThan(order.indexOf('Ordne.'));
    expect(order.indexOf('Zeichne')).toBeGreaterThan(order.indexOf('Ordne.'));
    expect(of(doc, 'Einwohner')).toMatchObject({ layout: 'chart', items: '2000 | 5\n2010 | 6', chart: 'linie', unit: 'Mio.', source: 'Statistik' });
    expect(of(doc, 'Zeichne')).toMatchObject({ layout: 'chart', items: 'J | 1 | 50\nF | 2 | 40', unit: '' });
    // Without values there is nothing to show.
    expect(all(sheet(createBlock('chart', { title: 'Leer', values: '' }))).some((i) => i.slide.title === 'Leer')).toBe(false);
  });

  it('keep a picture before a task with a slide of its own kind', () => {
    const doc = sheet(createBlock('image', { image: 'data:image/png;base64,AAA', source: 'X' }), createBlock('order', { prompt: 'Ordne.', items: 'a\nb' }));
    expect(all(doc).find((i) => i.slide.layout === 'image')?.slide).toMatchObject({ image: 'data:image/png;base64,AAA', source: 'X' });
  });

  it('never crash on empty newer blocks', () => {
    const types = ['order', 'sort', 'timeline', 'profile', 'errors', 'crossword', 'wordsearch', 'chart'] as const;
    const doc = sheet(...types.map((t) => createBlock(t, Object.fromEntries(Object.keys(createBlock(t).props).map((k) => [k, ''])))));
    expect(() => pickedSlides(suggestSlides(doc, 'T'))).not.toThrow();
  });
});
