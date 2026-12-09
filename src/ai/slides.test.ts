import { describe, expect, it } from 'vitest';
import { createSlide } from '../model/slides';
import { normalizeDoc } from '../model/normalize';
import { buildSlidesPrompt, planForSlides, slidesFromAnswer, slidesPrompt, type SlidesAiContext } from './slides';

describe('Mit KI bauen: Folien', () => {
  const old = [{ ...createSlide('image'), image: 'img-1' }];
  const base: SlidesAiContext = { subject: 'Geographie', grade: 7, topic: 'Vulkane', lessonTitle: 'Ausbruch', lang: 'de', help: false, plan: '', notes: '' };

  it('keeps only pictures the old slides, the sheet or the Materialpool have', () => {
    const { slides } = slidesFromAnswer(
      { slides: [{ layout: 'full', title: 'Was ist passiert?', image: 'img-1', search: 'volcano' }, { layout: 'image', title: 'x', image: 'made-up' }, { layout: 'big', title: '1,5 °C' }, { layout: 'image', image: 'pool-7' }] },
      old,
      undefined,
      ['pool-7'],
    );
    expect(slides.map((s) => s.layout)).toEqual(['full', 'image', 'big', 'image']);
    expect(slides[0]).toMatchObject({ image: 'img-1', search: 'volcano' });
    expect(slides[1].image).toBe('');
    expect(slides[3].image).toBe('pool-7');
    expect(() => slidesFromAnswer({ slides: [] }, old)).toThrow();
    expect(() => slidesFromAnswer({ text: 'Hallo' }, old)).toThrow(/slides/);
  });

  it('reads the slides from a list, an object or a Stundenpaket with the lesson, with a design', () => {
    const one = [{ layout: 'big', title: 'Warum?' }];
    expect(slidesFromAnswer(one, []).slides).toHaveLength(1);
    const pkg = { format: 'arbeitsblatt-baukasten-paket', modules: [{ number: 1, lessons: [{ number: 2, title: 'Ausbruch', slides: one, slideDesign: 'tafel' }] }] };
    expect(slidesFromAnswer(pkg, [])).toMatchObject({ design: 'tafel' });
    expect(slidesFromAnswer({ slides: one, slideDesign: 'bunt' }, [])).not.toHaveProperty('design');
  });

  it('sends the slides without ids and the sheet', () => {
    const doc = normalizeDoc({ pages: [{ title: 'Vulkane', blocks: [{ type: 'text', props: { text: 'Magma steigt auf.' } }] }] });
    const p = slidesPrompt(old, doc, base, 'Mehr Bilder');
    expect(p).toContain('Mehr Bilder');
    expect(p).toContain('Magma steigt auf.');
    expect(p).not.toContain(old[0].id);
    expect(p).toContain('Anleitung „Arbeitsblatt-Baukasten“ vom');
  });

  const lesson = normalizeDoc({
    pages: [
      { title: 'Verlauf', type: 'lehrkraft', blocks: [{ type: 'path', props: { steps: 'M1 | Die Klasse sieht den Vulkan. | Aufgabe 1 | Magma steigt auf.' } }] },
      { title: 'Vulkane', blocks: [{ type: 'image', props: { mat: 'M1', image: 'img-vulkan', caption: 'Abb. 1: Querschnitt' } }, { type: 'open', props: { prompt: 'Beschreibe M1.' } }] },
    ],
  });
  const ctx: SlidesAiContext = {
    ...base,
    plan: '## Die Stunde im Jahresplan\nWoche 12',
    recall: [{ q: 'Was ist Magma?', a: 'Gesteinsschmelze', where: 'Stunde 1' }],
    pool: [{ id: 'pool-7', name: 'Foto Ätna' }],
  };

  it('builds new slides from the whole lesson: Stundenverlauf, sheets, pictures, pool, recall, year plan', () => {
    const p = buildSlidesPrompt(lesson, ctx, '');
    expect(p).toContain('Stundenverlauf');
    expect(p).toContain('Die Klasse sieht den Vulkan.');
    expect(p).toContain('Beschreibe M1.');
    expect(p).toContain('`img-vulkan` Abb. 1: Querschnitt');
    expect(p).toContain('`pool-7` Foto Ätna');
    expect(p).toContain('Was ist Magma? | Gesteinsschmelze');
    expect(p).toContain('Woche 12');
    expect(p).toContain('höchstens drei Fragen');
    expect(p).toMatch(/Nie auf eine Folie: Niveau/);
    // Short: no Anleitung inside, no default fields.
    expect(p.length).toBeLessThan(4000);
    expect(p).not.toContain('"height":200');
  });

  it('English lessons: slides in English, German only as help when the module has it', () => {
    expect(buildSlidesPrompt(lesson, { ...ctx, lang: 'en', help: false }, '')).toContain('kein Deutsch auf den Folien');
    expect(buildSlidesPrompt(lesson, { ...ctx, lang: 'en', help: true }, '')).toContain('Deutsch nur als kleine Hilfe');
    expect(buildSlidesPrompt(lesson, ctx, '')).not.toContain('Englische Stunde');
  });

  it('leaves out the Kompetenzraster of the year-plan context (competences never go on slides)', () => {
    const plan = '## Die Stunde im Jahresplan\n- Stunde 1\n\n## Kompetenzraster des Moduls (verwende genau diese `id` für `competence`)\n- `s1` · Über die Schule sprechen\n\n## Die Stunden danach\n- Stunde 2';
    const p = planForSlides(plan);
    expect(p).toContain('Stunde 1');
    expect(p).toContain('Die Stunden danach');
    expect(p).not.toContain('Kompetenzraster');
    expect(buildSlidesPrompt(lesson, { ...ctx, plan }, '')).not.toContain('`s1`');
  });

  it('without a sheet: plans from the year plan and sends no empty lesson', () => {
    const empty = normalizeDoc({ pages: [{ title: 'Neu', blocks: [] }] });
    const p = buildSlidesPrompt(empty, ctx, '');
    expect(p).toContain('Ein Blatt gibt es noch nicht');
    expect(p).not.toContain('Die Stunde:');
    expect(p).not.toContain('[]');
  });

  it('lets new slides show the pictures of the sheet', () => {
    const { slides } = slidesFromAnswer({ slides: [{ layout: 'full', label: 'M1', title: 'Was passiert hier?', image: 'img-vulkan' }, { layout: 'image', image: 'erfunden' }] }, [], lesson);
    expect(slides[0].image).toBe('img-vulkan');
    expect(slides[1].image).toBe('');
  });
});
