import { describe, expect, it, vi } from 'vitest';
import { createSlide, type Slide } from '../model/slides';
import { normalizeDoc } from '../model/normalize';
import { AiError } from './client';
import { buildSlidesPrompt, questionsPrompt, type SlidesAiContext } from './slides';
import { checkFromAnswer, checkSlidesPrompt, questionsFromAnswer, runSlidesAgent, slidesSystem, type AgentDeps, type AgentStage } from './slidesAgent';

const ctx: SlidesAiContext = { subject: 'Englisch', grade: 6, topic: 'Back to school', lessonTitle: 'My timetable', lang: 'en', help: true, plan: '## Die Stunde im Jahresplan\n- Stunde 1', notes: '' };
const doc = normalizeDoc({
  pages: [
    { title: 'Verlauf', type: 'lehrkraft', blocks: [{ type: 'text', props: { text: 'Einstieg: Bild vom Schulhof.' } }] },
    { title: 'My timetable', blocks: [{ type: 'gap', props: { prompt: 'Complete.', text: 'On Monday I have [[Maths]] first.' } }] },
  ],
});

describe('Folien-Agent', () => {
  it('works from the section „Folien“ of the Anleitung and answers only in JSON', () => {
    const s = slidesSystem();
    expect(s).toContain('Erst denken, dann Folien');
    expect(s).toContain('Wie du planst');
    expect(s).toContain('| `quiz` |');
    expect(s).not.toContain('Folien für eine vorhandene Stunde');
    expect(s).not.toMatch(/\{\{[A-Z_]+\}\}/);
    expect(s).toContain('nur mit dem JSON');
  });

  it('asks its questions as JSON, without the chat note, with the whole lesson', () => {
    const p = questionsPrompt(doc, ctx, 'Mehr Bilder');
    expect(p).toContain('{"questions"');
    expect(p).toContain('höchstens drei');
    expect(p).toContain('Mehr Bilder');
    expect(p).toContain('On Monday I have [[Maths]] first.');
    expect(p).not.toContain('Anleitung „Arbeitsblatt-Baukasten“ vom');
  });

  it('reads at most three questions, each with its suggestion', () => {
    expect(questionsFromAnswer({ questions: [{ question: ' Einstieg? ', suggestion: 'Ein Bild' }, { question: '' }, 'Material?', { question: 'A' }, { question: 'B' }] })).toEqual([
      { question: 'Einstieg?', suggestion: 'Ein Bild' },
      { question: 'Material?', suggestion: '' },
      { question: 'A', suggestion: '' },
    ]);
    expect(questionsFromAnswer({ questions: [] })).toEqual([]);
    expect(() => questionsFromAnswer({ slides: [] })).toThrow(/questions/);
  });

  it('builds with the answers and lets the Baukasten set in the pictures', () => {
    const p = buildSlidesPrompt(doc, ctx, '', { answers: [{ question: 'Einstieg?', answer: 'Foto vom Schulhof' }, { question: 'Wand?', answer: '' }] });
    expect(p).toContain('Einstieg? → Foto vom Schulhof');
    expect(p).toContain('Wand? → Entscheide du.');
    expect(p).toContain('der Baukasten setzt das Bild danach ein');
    expect(p).not.toContain('frag mich kurz');
    expect(p).not.toContain('Anleitung „Arbeitsblatt-Baukasten“ vom');
    expect(p).toContain('{"slides": […]}');
  });

  it('shows Claude its slides with what was measured and the sheet', () => {
    const slides = [{ ...createSlide('full'), title: 'Our school', image: 'img-1', source: 'Jo, CC BY 2.0, Flickr' }, createSlide('exit')];
    const p = checkSlidesPrompt(slides, doc, ctx, { problems: [[], ['„On Monday I have …“ ist abgeschnitten']], pictures: true });
    expect(p).toContain('Folie 1 bis 2');
    expect(p).toContain('Folie 2: „On Monday I have …“ ist abgeschnitten');
    expect(p).toContain('"image":"img-1"');
    expect(p).toContain('Jo, CC BY 2.0, Flickr');
    expect(p).toContain('On Monday I have Maths first.');
    expect(p).toContain('Nie auf eine Folie');
    expect(checkSlidesPrompt(slides, doc, ctx, { problems: [], pictures: false })).toContain('Bilder der Folien gibt es auf diesem Gerät nicht');
    // Only pictures the Baukasten searched may be swapped; with the teacher's own pictures nothing is promised.
    expect(checkSlidesPrompt(slides, doc, ctx, { problems: [], pictures: true }, { found: ['img-1'], refill: true })).toMatch(/gesucht hat \(`img-1`\)[\s\S]*Bilder des Blatts und des Materialpools bleiben/);
    const self = checkSlidesPrompt(slides, doc, ctx, { problems: [], pictures: true }, { found: [], refill: false });
    expect(self).toContain('Bilder setzt die Lehrkraft selbst ein');
    expect(self).not.toContain('der Baukasten sucht dann ein neues');
  });

  it('reads the look: nothing to change, or all slides with the pictures and their sources kept', () => {
    const old = [{ ...createSlide('full'), image: 'img-1', source: 'Jo, CC BY 2.0, Flickr' }];
    expect(checkFromAnswer({ findings: [], slides: null }, old, doc, [])).toEqual({ findings: [], slides: null, notes: [] });
    const r = checkFromAnswer({ findings: ['Folie 1: kürzer'], slides: [{ layout: 'full', title: 'School', image: 'img-1', source: 'Jo' }, { layout: 'image', image: 'invented', source: 'Someone, CC BY' }] }, old, doc, []);
    expect(r.findings).toEqual(['Folie 1: kürzer']);
    // The licence line stays as it was with its picture, and goes with it.
    expect(r.slides?.[0]).toMatchObject({ image: 'img-1', source: 'Jo, CC BY 2.0, Flickr' });
    expect(r.slides?.[1]).toMatchObject({ image: '', source: '' });
    expect(() => checkFromAnswer('kaputt', old, doc, [])).toThrow();
  });

  const fake = (answers: unknown[], o: { failAt?: number } = {}) => {
    const stages: AgentStage[] = [];
    let n = 0;
    const deps: AgentDeps = {
      ask: vi.fn(async () => {
        n++;
        if (n === o.failAt) throw new AiError('abort', 'Abgebrochen.');
        return { json: answers[n - 1], usd: 0.1 };
      }),
      fillImages: vi.fn(async (slides: Slide[]) => ({ slides: slides.map((s) => (!s.image && s.search ? { ...s, image: 'found', source: 'Openverse' } : s)), notes: [], usd: 0.04 })),
      look: vi.fn(async (slides: Slide[]) => ({ problems: slides.map((s) => (s.title.length > 20 ? ['zu lang'] : [])), images: [{ type: 'image/jpeg' as const, data: 'AAA' }] })),
      stage: (s) => stages.push(s),
    };
    return { deps, stages };
  };
  const input = { mode: 'build' as const, doc, context: ctx, wish: '', answers: [], old: [], pool: [], refill: true };

  it('builds, sets in pictures, looks, improves once and counts what it cost', async () => {
    const { deps, stages } = fake([
      { slides: [{ layout: 'title', title: 'A title that is far too long' }, { layout: 'full', title: 'Look', search: 'school yard' }] },
      { findings: ['Folie 1: Titel gekürzt'], slides: [{ layout: 'title', title: 'My timetable' }, { layout: 'full', title: 'Look', image: 'found' }] },
    ]);
    const r = await runSlidesAgent(input, deps);
    expect(stages).toEqual(['build', 'images', 'look', 'check', 'fix']);
    expect(r.slides.map((s) => s.title)).toEqual(['My timetable', 'Look']);
    expect(r.slides[1]).toMatchObject({ image: 'found', source: 'Openverse' });
    expect(r.findings).toEqual(['Folie 1: Titel gekürzt']);
    expect(r.problems).toEqual([]);
    expect(r.checked).toBe(true);
    expect(r.usd).toBeCloseTo(0.28);
    expect(deps.look).toHaveBeenLastCalledWith(expect.anything(), false, undefined);
    expect(vi.mocked(deps.ask).mock.calls[1][0].user).toContain('gesucht hat (`found`)');
    expect(vi.mocked(deps.ask).mock.calls[1][0].images).toHaveLength(1);
  });

  it('keeps the built slides, marked as not checked, when the look is stopped', async () => {
    const { deps } = fake([{ slides: [{ layout: 'title', title: 'A title that is far too long' }] }], { failAt: 2 });
    const r = await runSlidesAgent(input, deps);
    expect(r.checked).toBe(false);
    expect(r.slides).toHaveLength(1);
    expect(r.unchecked).toBe('Abgebrochen.');
    expect(r.problems).toEqual(['Folie 1: zu lang']);
  });

  it('ends with the error when the build fails', async () => {
    const { deps } = fake([{ text: 'Hallo' }]);
    await expect(runSlidesAgent(input, deps)).rejects.toThrow(/slides/);
    expect(deps.fillImages).not.toHaveBeenCalled();
  });
});
