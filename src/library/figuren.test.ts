import { describe, expect, it } from 'vitest';
import { bildName, callNames, figurenIn, figurenInPicture, figurenOf, figurFiles, initials, newFigur, nextOrder, picturesToMake, portraitAspect, portraitPrompt, readFigur, readFiguren, sheetPrompt, showsFiguren, voiceText } from './figuren';
import { hasProposal, proposalFor, RUNDE_ENGLISCH_5 } from './figurenrunde';
import type { Figur } from './types';

const fig = (over: Partial<Figur>): Figur => ({ ...newFigur('Englisch', 5, 0, 1), ...over });

describe('Figuren lesen', () => {
  it('needs an id, a subject and a grade', () => {
    expect(readFigur(null)).toBeNull();
    expect(readFigur({ id: 'a', grade: 5 })).toBeNull();
    expect(readFigur({ id: 'a', subject: 'Englisch' })).toBeNull();
    expect(readFigur({ subject: 'Englisch', grade: 5 })).toBeNull();
  });

  it('reads what it can, cuts long texts and keeps only file ids', () => {
    const f = readFigur({ id: 'a', subject: ' Englisch ', grade: 5, art: 'drache', name: 'x'.repeat(100), looks: 'tall', portrait: '../geheim', sheet: 'data:image/png;base64,AAA', sample: 'i1abc', order: 'zwei', changedBy: 'Kuhl', updatedAt: 7 });
    expect(f).toMatchObject({ subject: 'Englisch', art: 'person', looks: 'tall', portrait: '', sheet: '', sample: 'i1abc', order: 0, changedBy: 'Kuhl', updatedAt: 7 });
    expect(f!.name).toHaveLength(60);
    expect(readFigur({ id: 'b', subject: 'Englisch', grade: 5, art: 'tier' })!.art).toBe('tier');
    expect(readFiguren([{ id: 'a', subject: 'Englisch', grade: 5 }, 'Unsinn', { id: '' }])).toHaveLength(1);
  });

  it('keeps a long subject whole, so her Figurenrunde finds her after a reload, and needs a whole grade', () => {
    const subject = 'Bilingualer Sachfachunterricht Geographie (Englisch), Zug A und B';
    expect(subject.length).toBeGreaterThan(60);
    expect(readFigur({ id: 'a', subject, grade: 7 })!.subject).toBe(subject);
    expect(readFigur({ id: 'a', subject: 'Englisch', grade: 5.5 })).toBeNull();
  });
});

describe('Figurenrunde', () => {
  it('belongs to its curriculum and keeps its order', () => {
    const lib = { figuren: [fig({ id: 'c', order: 2, name: 'C' }), fig({ id: 'a', order: 0, name: 'A' }), fig({ id: 'x', grade: 6 }), fig({ id: 'b', order: 1, name: 'B' })] };
    expect(figurenOf(lib, 'Englisch', 5).map((f) => f.id)).toEqual(['a', 'b', 'c']);
    expect(figurenOf({}, 'Englisch', 5)).toEqual([]);
    expect(nextOrder(figurenOf(lib, 'Englisch', 5))).toBe(3);
    expect(nextOrder([])).toBe(0);
  });

  it('lists its stored pictures and voice samples', () => {
    expect(figurFiles([fig({ portrait: 'p1', sheet: '', sample: 's1' }), fig({ sheet: 'b1' })])).toEqual(['p1', 's1', 'b1']);
    expect(figurFiles(undefined)).toEqual([]);
  });

  it('has a proposal for Englisch 5 only, with fresh ids after the Figuren there are', () => {
    expect(hasProposal('Englisch', 5)).toBe(true);
    expect(hasProposal('Englisch', 6)).toBe(false);
    expect(hasProposal('Geographie', 5)).toBe(false);
    const list = proposalFor('Englisch', 5, 3, 9);
    expect(list).toHaveLength(RUNDE_ENGLISCH_5.length);
    expect(new Set(list.map((f) => f.id)).size).toBe(list.length);
    expect(list.map((f) => f.order)).toEqual(list.map((_, k) => 3 + k));
    expect(list.every((f) => f.subject === 'Englisch' && f.grade === 5 && f.updatedAt === 9)).toBe(true);
    // Each one holds up as stored, so the sync and the backup keep it whole.
    for (const f of list) expect(readFigur(f)).toEqual(f);
  });

  it('gives every person of the proposal a look, a voice and a sample text, and every name once', () => {
    const people = RUNDE_ENGLISCH_5.filter((f) => f.art === 'person');
    expect(people.length).toBeGreaterThanOrEqual(5);
    for (const f of people) {
      expect(f.looks.length).toBeGreaterThan(80);
      expect(f.voice).toMatch(/British|accent|English/);
      expect(f.intro).toMatch(/I'm/);
    }
    const names = RUNDE_ENGLISCH_5.map((f) => f.name);
    expect(new Set(names).size).toBe(names.length);
    expect(RUNDE_ENGLISCH_5.some((f) => f.art === 'ort')).toBe(true);
  });
});

describe('Namen in Texten', () => {
  const lena = fig({ id: 'l', name: 'Lena Weber' });
  const sam = fig({ id: 's', name: 'Sam Okafor' });
  const evans = fig({ id: 'e', name: 'Mr Evans' });
  const dog = fig({ id: 'd', name: 'Biscuit', art: 'tier' });
  const school = fig({ id: 'o', name: 'Seaview School, Brighton', art: 'ort' });
  const all = [lena, sam, evans, dog, school];
  const ids = (t: string) => figurenIn(t, all).map((f) => f.id);

  it('knows first names, a teacher by title, a place by its parts', () => {
    expect(callNames(lena)).toEqual(['Lena Weber', 'Lena']);
    expect(callNames(evans)).toEqual(['Mr Evans']);
    expect(callNames(school)).toEqual(['Seaview School, Brighton', 'Seaview School', 'Brighton']);
    expect(callNames(fig({ name: '' }))).toEqual([]);
  });

  it('finds the Figuren a text speaks of', () => {
    expect(ids('Lena and Sam on the beach in Brighton')).toEqual(['l', 's', 'o']);
    expect(ids("Lenas Hund? No, it's Maya's dog Biscuit.")).toEqual(['l', 'd']);
    expect(ids("Lena's bike")).toEqual(['l']);
    expect(ids('Mr Evans at the board')).toEqual(['e']);
  });

  it('does not take words that only begin like a name', () => {
    expect(ids('Am Samstag essen wir einen biscuit.')).toEqual([]);
    expect(ids('Mr Evansville')).toEqual([]);
  });

  it('writes two letters for a Figur without a picture', () => {
    expect(initials('Lena Weber')).toBe('LW');
    expect(initials('Mr Evans')).toBe('ME');
    expect(initials('Biscuit')).toBe('B');
    expect(initials('')).toBe('?');
  });
});

describe('Bilder der Figuren', () => {
  const lena = fig({ name: 'Lena Weber', looks: 'girl with a mustard-yellow scrunchie' });

  it('asks for a realistic portrait without text, a sheet from it, wide for a place', () => {
    expect(portraitPrompt(lena)).toMatch(/Realistic photograph.*mustard-yellow scrunchie.*No text/);
    expect(sheetPrompt(lena)).toMatch(/same person as in the reference picture.*mustard-yellow.*No text/);
    expect(sheetPrompt({ ...lena, art: 'tier' })).toMatch(/same animal/);
    expect(portraitAspect(lena)).toBe('1:1');
    expect(portraitAspect({ art: 'ort' })).toBe('16:9');
  });

  it('asks for a school textbook of any subject, not an English one', () => {
    for (const f of [lena, { ...lena, art: 'tier' as const }, { ...lena, art: 'ort' as const }]) {
      expect(portraitPrompt(f)).toMatch(/school textbook/);
      expect(portraitPrompt(f) + sheetPrompt(f)).not.toMatch(/English/);
    }
  });

  it('calls the picture of a place a picture, of a person or an animal a portrait', () => {
    expect(bildName('portrait', 'person')).toBe('Porträt');
    expect(bildName('portrait', 'tier')).toBe('Porträt');
    expect(bildName('portrait', 'ort')).toBe('Bild');
    expect(bildName('sheet', 'ort')).toBe('Ansichten');
  });

  it('names the Figuren of a picture in the order of their reference pictures', () => {
    const text = figurenInPicture([lena, fig({ name: 'Biscuit', art: 'tier', looks: 'beagle' })]);
    expect(text).toMatch(/1\. Lena Weber: girl.* 2\. Biscuit: beagle/);
    expect(figurenInPicture([])).toBe('');
  });
});

describe('Figurenbogen', () => {
  it('links the Figurenrunde where there are Figuren or a proposal', () => {
    expect(showsFiguren({}, 'Englisch', 5)).toBe(true);
    expect(showsFiguren({}, 'Geographie', 9)).toBe(false);
    expect(showsFiguren({ figuren: [fig({ subject: 'Geographie', grade: 9 })] }, 'Geographie', 9)).toBe(true);
  });

  it('makes the portrait before the views and skips what is there', () => {
    const list = [fig({ id: 'a' }), fig({ id: 'b', portrait: 'p1' }), fig({ id: 'c', portrait: 'p2', sheet: 's2' }), fig({ id: 'd', sheet: 's3' })];
    expect(picturesToMake(list)).toEqual([
      { id: 'a', todo: ['portrait', 'sheet'] },
      { id: 'b', todo: ['sheet'] },
      { id: 'd', todo: ['portrait'] },
    ]);
  });

  it('hands the speech program who she is, how she sounds and the sample text', () => {
    const lena = fig({ name: 'Lena Weber', role: '11, from Stuttgart', voice: 'Girl, 11, light German accent.', speech: 'Clear, simple English.', intro: "Hi, I'm Lena." });
    expect(voiceText(lena)).toBe("Lena Weber (11, from Stuttgart)\nVoice: Girl, 11, light German accent.\nWay of speaking: Clear, simple English.\nSample text: Hi, I'm Lena.");
    expect(voiceText(fig({}))).toBe('Neue Figur');
  });
});
