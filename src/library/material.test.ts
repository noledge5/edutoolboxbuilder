import { describe, expect, it } from 'vitest';
import { libraryImages } from '../sync/engine';
import { blockImages, createBlock, createPage } from '../model/ops';
import { createElement, createSlide, mapSlideImages, normalizeSlides, slideImages } from '../model/slides';
import { linkMaterial } from '../storage/files';
import { blockFor, blocksFor, kindOfFile, materialFiles, materialMeta, mergeMaterial, readMaterial, taskMaterial, unionMaterial, withBlocks } from './material';
import { readModule } from './read';
import { PACKAGE_FORMAT, packageFromModule, readPackage } from './package';
import { seedLibrary } from './model';
import type { Material } from './types';

const audio: Material = { id: 'm1', kind: 'audio', name: 'Dialogue at school', file: 'i-audio', url: '', type: 'audio/mpeg', size: 2_516_582, seconds: 187, at: 1 };
const link: Material = { id: 'm2', kind: 'link', name: 'BBC', file: '', url: 'https://www.bbc.co.uk/learningenglish', type: '', size: 0, seconds: 0, at: 2 };

describe('Materialpool', () => {
  it('tells pictures, audio and PDFs apart, also without a type (Safari)', () => {
    expect(kindOfFile({ type: 'audio/mpeg', name: 'a.mp3' })).toBe('audio');
    expect(kindOfFile({ type: '', name: 'Track 12.M4A' })).toBe('audio');
    expect(kindOfFile({ type: 'image/png', name: 'x.png' })).toBe('bild');
    expect(kindOfFile({ type: '', name: 'Auftrag.pdf' })).toBe('pdf');
    expect(kindOfFile({ type: 'application/zip', name: 'x.zip' })).toBeNull();
  });

  it('reads material leniently and keeps it with the module', () => {
    const read = readMaterial([audio, link, { kind: 'audio', name: 'ohne Datei' }, { kind: 'link', url: 'javascript:alert(1)' }, { kind: 'video', file: 'x' }, 'kaputt']);
    expect(read).toEqual([audio, link]);
    const m = readModule({ id: 'mod', subject: 'Englisch', grade: 6, material: [audio] });
    expect(m?.material).toEqual([audio]);
    expect(readModule({ id: 'mod', subject: 'Englisch', grade: 6 })).not.toHaveProperty('material');
  });

  it('describes material in one line', () => {
    expect(materialMeta(audio)).toBe('Audio · 3:07 · 2,4 MB');
    expect(materialMeta(link)).toBe('Link · bbc.co.uk');
    expect(materialMeta({ ...audio, kind: 'bild', seconds: 0, size: 348_000 })).toBe('Bild · 340 KB');
  });

  it('makes a link from what was typed, or none', () => {
    expect(linkMaterial('www.bbc.co.uk/learningenglish', '')).toMatchObject({ kind: 'link', url: 'https://www.bbc.co.uk/learningenglish', name: 'bbc.co.uk' });
    expect(linkMaterial('https://example.org/a', 'Mein Link')?.name).toBe('Mein Link');
    expect(linkMaterial('kein link', '')).toBeNull();
    expect(linkMaterial('ftp://example.org', '')).toBeNull();
  });

  it('puts a picture, an audio file or a link into a lesson as a block at the end of the last pupil page', () => {
    expect(blockFor(audio)).toMatchObject({ type: 'listening', props: { audio: 'i-audio', track: 'Dialogue at school', url: '' } });
    expect(blockFor(link)).toMatchObject({ type: 'qr', props: { url: link.url, caption: 'BBC' } });
    expect(blockFor({ ...audio, kind: 'bild', file: 'i-pic' })).toMatchObject({ type: 'image', props: { image: 'i-pic', caption: 'Dialogue at school' } });
    expect(blockFor({ ...audio, kind: 'pdf' })).toBeNull();
    const pupil = { ...createPage(), type: 'uebung' as const, blocks: [createBlock('text')] };
    const teacher = { ...createPage(), type: 'lehrkraft' as const, blocks: [] };
    const b = blockFor(audio)!;
    const doc = withBlocks({ pages: [pupil, teacher] }, [b]);
    expect(doc.pages[0].blocks.map((x) => x.id)).toEqual([pupil.blocks[0].id, b.id]);
    expect(doc.pages[1].blocks).toEqual([]);
    expect(pupil.blocks).toHaveLength(1);
  });

  it('counts the audio of blocks and slides and the pool files as stored files (kept, synced, saved)', () => {
    expect(blockImages(createBlock('listening', { audio: 'i-a' }))).toEqual(['i-a']);
    const slide = { ...createSlide('blank'), elements: [createElement('audio', { audio: 'i-b' }), createElement('image', { image: 'i-c' })] };
    expect(slideImages([slide])).toEqual(['i-b', 'i-c']);
    expect(mapSlideImages(slide, (id) => id + '!').elements.map((e) => [e.audio, e.image])).toEqual([
      ['i-b!', ''],
      ['', 'i-c!'],
    ]);
    const [again] = normalizeSlides([slide]);
    expect(again.elements[0]).toMatchObject({ kind: 'audio', audio: 'i-b' });
    const lib = seedLibrary();
    lib.modules[0] = { ...lib.modules[0], material: [audio, link] };
    expect(materialFiles(lib.modules)).toEqual(['i-audio']);
    expect(libraryImages(lib)).toContain('i-audio');
  });

  it('takes the pool along in a Stundenpaket, with fresh file ids, and adds up into an existing pool', () => {
    const lib = seedLibrary();
    const m = { ...lib.modules[0], material: [audio, link] };
    const file = { ...packageFromModule(m, []), images: { 'i-audio': 'data:audio/mpeg;base64,AAAA' } };
    expect(file.modules[0].material).toEqual([
      { kind: 'audio', name: 'Dialogue at school', file: 'i-audio', type: 'audio/mpeg', size: 2_516_582, seconds: 187 },
      { kind: 'link', name: 'BBC', url: link.url },
    ]);
    const p = readPackage({ ...file, format: PACKAGE_FORMAT });
    const got = p.modules[0].module.material!;
    expect(got.map((x) => x.kind)).toEqual(['audio', 'link']);
    expect(got[0].file).not.toBe('i-audio');
    expect(p.images[got[0].file]).toBe('data:audio/mpeg;base64,AAAA');
    const without = readPackage({ ...file, images: {} });
    expect(without.modules[0].module.material!.map((x) => x.kind)).toEqual(['link']);
    expect(without.notes.join(' ')).toContain('Dialogue at school');
    expect(mergeMaterial([audio], [{ ...audio, id: 'x', file: 'other' }, link]).map((x) => x.id)).toEqual(['m1', 'm2']);
  });

  it('keeps tasks taken off a sheet, named by their first text, and gives fresh copies for a lesson', () => {
    const task = createBlock('gap', { prompt: 'Complete the sentences about your school day, please.', image: '' });
    const pic = createBlock('image', { image: 'i-pic', caption: '' });
    const x = taskMaterial([task, pic], 'Stunde 2: Telling the time');
    expect(x).toMatchObject({ kind: 'aufgabe', name: 'Complete the sentences about your school day, please.', from: 'Stunde 2: Telling the time' });
    expect(materialMeta(x)).toBe('2 Bausteine · aus Stunde 2: Telling the time');
    expect(materialMeta(taskMaterial([task], ''))).toBe('Lückentext');
    task.props.prompt = 'geändert';
    expect(x.blocks![0].props.prompt).not.toBe('geändert');
    const copies = blocksFor(x)!;
    expect(copies.map((b) => b.type)).toEqual(['gap', 'image']);
    expect(copies[0].id).not.toBe(x.blocks![0].id);
    expect(blocksFor({ ...x, blocks: [createBlock('open', { competence: 'k-weg' })] }, ['k1'])![0].props.competence).toBe('');
    expect(materialFiles([{ ...seedLibrary().modules[0], material: [x] }])).toEqual(['i-pic']);
    const [again] = readMaterial([JSON.parse(JSON.stringify(x))]);
    expect(again.blocks!.map((b) => b.type)).toEqual(['gap', 'image']);
    expect(readMaterial([{ kind: 'aufgabe', blocks: [] }])).toEqual([]);
  });

  it('takes tasks along in a Stundenpaket, with the fresh ids of pictures and competences', () => {
    const lib = seedLibrary();
    const m0 = lib.modules[0];
    const comp = m0.competences[0]?.id ?? '';
    const x = taskMaterial([createBlock('open', { prompt: 'Beschreibe das Bild.', competence: comp }), createBlock('image', { image: 'i-pic' })], 'Stunde 1');
    const file = { ...packageFromModule({ ...m0, material: [x] }, []), images: { 'i-pic': 'data:image/png;base64,AAAA' } };
    const p = readPackage(file);
    const [got] = p.modules[0].module.material!;
    expect(got.kind).toBe('aufgabe');
    expect(got.from).toBe('Stunde 1');
    expect(got.blocks![1].props.image).not.toBe('i-pic');
    expect(p.images[String(got.blocks![1].props.image)]).toBe('data:image/png;base64,AAAA');
    if (comp) expect(p.modules[0].module.competences.map((c) => c.id)).toContain(got.blocks![0].props.competence);
  });

  it('keeps what the other device put into the pool since the last sync', () => {
    expect(unionMaterial([audio], [audio, { ...link, at: 50 }], 100)).toEqual([audio]);
    expect(unionMaterial([audio], [audio, { ...link, at: 150 }], 100)).toEqual([audio, { ...link, at: 150 }]);
    const w = [audio];
    expect(unionMaterial(w, [], 0)).toBe(w);
  });
});
