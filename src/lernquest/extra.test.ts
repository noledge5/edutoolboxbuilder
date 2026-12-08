import { describe, expect, it } from 'vitest';
import { newLesson, newModule, seedLibrary } from '../library/model';
import { readExtra } from '../library/read';
import type { ExtraPaket, Library } from '../library/types';
import { entriesOf, mergeRemote, toSend } from '../sync/merge';
import { auswertenThemen } from './auswertung';
import { bilderInAufgaben, buildExtraPaket, EXTRA_ARTEN, extraAlsStunde, extraBilder, extraInhalt, extraModulId, extraStunde, extraVerschieben, extraZiele, mitExtras, mitMaterial, newExtra, regionLabel } from './extra';
import { bilderDerStunde, bilderFuerClaude, poolAnfrage, poolAusAntwort, poolPrompt } from './fragenpool';
import { libraryImages } from '../sync/engine';
import { EXTRA_BILDER_MAX, EXTRA_MATERIAL_MAX } from '../library/types';
import { regionenVon, regionName } from './karte';
import { buildPaket } from './paket';
import { freiFuer, vokabelListen } from './teacher/ExtraPakete';
import { LEERER_STAND, type Uebung } from './types';

const rf = (id: string, niveau?: 1 | 2 | 3): Uebung => ({ art: 'richtigfalsch', id, frage: 'Stimmt das?', aussage: id, richtig: true, ...(niveau ? { niveau } : {}) });

function extra(id: string, art: 'grammatik' | 'wortschatz', createdAt: number, title = id): ExtraPaket {
  return { ...newExtra('Englisch', 6, art, title, '', 'en', createdAt), id, pool: [{ u: rf(`${id}-a`, 3), frei: true }, { u: rf(`${id}-b`, 1), frei: true }, { u: rf(`${id}-c`), frei: false }] };
}

describe('Extra-Pakete: Paket', () => {
  const a = extra('xa', 'grammatik', 1, 'simple past');
  const b = extra('xb', 'grammatik', 2, 'going to');
  const c = extra('xc', 'wortschatz', 3, 'Wetter');
  const alle = [b, c, a];

  it('nimmt nur freigegebene Übungen, von leicht nach schwer, unter eigenem Schlüssel', () => {
    const p = buildExtraPaket(a, alle, ['xa']);
    expect(p.stunde).toBe('extra-xa');
    expect(p.stunde.length).toBeLessThanOrEqual(64);
    expect(p.uebungen.map((u) => u.id)).toEqual(['xa-b', 'xa-a']);
    expect(p).toMatchObject({ titel: 'simple past', nummer: 1, fach: 'Englisch', lang: 'en', modul: { id: extraModulId(a), titel: 'Grammatik-Turm', icon: 'castle' } });
  });

  it('nummeriert je Region nach Anlage und zeigt nur freigeschaltete Pakete als Stationen', () => {
    const p = buildExtraPaket(b, alle, ['xb']);
    expect(p.nummer).toBe(2);
    expect(p.modul.stunden).toEqual([{ nummer: 2, titel: 'going to' }]);
    expect(buildExtraPaket(b, alle, ['xa', 'xb', 'xc']).modul.stunden).toEqual([
      { nummer: 1, titel: 'simple past' },
      { nummer: 2, titel: 'going to' },
    ]);
    // Wortschatz ist eine eigene Region.
    expect(buildExtraPaket(c, alle, ['xc']).modul).toMatchObject({ titel: 'Wortschatz-Wald', nummer: 1002 });
    expect(extraModulId(c)).not.toBe(extraModulId(a));
  });

  it('liest freigeschaltete Extra-Pakete aus den Stunden der Klasse', () => {
    expect(freiFuer(['b123', extraStunde(a), 'extra-xc'])).toEqual(['xa', 'xc']);
  });

  it('gibt Claude das Thema und die Wörter statt der Arbeitsblätter', () => {
    const e = { ...a, words: 'rain = Regen\nsun = Sonne', art: 'wortschatz' as const, title: 'Wortfeld Wetter' };
    const { modul, stunde } = extraAlsStunde(e, [e]);
    const prompt = poolPrompt({ modul, stunde, klasse: '', vorhanden: [], wuensche: '', inhalt: extraInhalt(e) });
    expect(prompt).toContain('## Thema des Extra-Pakets');
    expect(prompt).toContain('Thema: Wortfeld Wetter');
    expect(prompt).toContain('rain = Regen');
    expect(prompt).not.toContain('Inhalt der Stunde');
    expect(prompt).not.toContain('Modul 1002');
  });
});

describe('Extra-Pakete: Karte', () => {
  it('stellt Extra-Regionen hinter die Module und macht sie nie zur aktuellen Station', () => {
    const lib = seedLibrary();
    const m = { ...newModule(lib, 'Englisch', 6), number: 3 };
    const l = { ...newLesson(lib, m), id: 'l1', pool: [{ u: rf('l-a'), frei: true }] };
    const e = { ...extra('xa', 'grammatik', 1), subject: 'Englisch' };
    const pakete = [buildExtraPaket(e, [e]), buildPaket(m, l, [l])];
    const regionen = regionenVon(pakete, 'Englisch', LEERER_STAND);
    expect(regionen.map((r) => r.titel)).toEqual([m.title, 'Grammatik-Turm']);
    expect(regionen[0].stationen[0].zustand).toBe('aktuell');
    expect(regionen[1].stationen[0].zustand).toBe('offen');
    // Ist die Stunde erledigt, bleibt die Extra-Station trotzdem „offen“.
    const fertig = regionenVon(pakete, 'Englisch', { ...LEERER_STAND, bestwerte: { l1: [100] } });
    expect(fertig[1].stationen[0].zustand).toBe('offen');
    expect(regionName(regionen[1].id, regionen[1].nummer)).toBe('Extra');
    expect(regionName(regionen[0].id, regionen[0].nummer)).toBe('Region 3');
  });
});

describe('Extra-Pakete: Bibliothek', () => {
  it('liest gespeicherte Pakete und weist kaputte ab', () => {
    const e = extra('xa', 'wortschatz', 5);
    expect(readExtra(JSON.parse(JSON.stringify(e)))).toEqual(e);
    expect(readExtra({ id: 'x', grade: 6 })).toBeNull();
    expect(readExtra(null)).toBeNull();
  });

  it('findet die Vokabellisten eines Fachs und einer Klassenstufe', () => {
    const lib = seedLibrary();
    const m = newModule(lib, 'Englisch', 6);
    const l = newLesson(lib, m);
    l.doc.pages[0].blocks.push({ id: 'v1', type: 'vocab', props: { title: 'Weather', rows: 'rain | reɪn | Regen | It rains.\nsun |  | Sonne |' } } as never);
    const listen = vokabelListen({ ...lib, modules: [m], lessons: [l] }, 'Englisch', 6);
    expect(listen).toEqual([{ id: 'v1', name: `M${m.number} S${l.number}: Weather`, words: 'rain = Regen\nsun = Sonne' }]);
    // Word fields of the module come first, words without German as the English word alone.
    const mf = { ...m, wordFields: [{ id: 'f1', name: 'family', words: [{ en: 'mother', de: 'Mutter', example: '' }, { en: 'cousin', de: '', example: '' }, { en: '', de: 'leer', example: '' }] }] };
    expect(vokabelListen({ ...lib, modules: [mf], lessons: [l] }, 'Englisch', 6).map((x) => [x.id, x.name, x.words])).toEqual([
      ['wf-f1', `M${m.number} Wortfeld: family`, 'mother = Mutter\ncousin'],
      ['v1', `M${m.number} S${l.number}: Weather`, 'rain = Regen\nsun = Sonne'],
    ]);
    expect(vokabelListen({ ...lib, modules: [m], lessons: [l] }, 'Englisch', 7)).toEqual([]);
  });

  it('gleicht Extra-Pakete zwischen Geräten ab, auch gelöschte', () => {
    const lib: Library = { ...seedLibrary(), extras: [] };
    const e = extra('xa', 'grammatik', 10);
    const hier: Library = { ...lib, extras: [{ ...e, updatedAt: 10 }] };
    expect(toSend(hier, {}).map((x) => x.key)).toContain('x:xa');
    // Das andere Gerät bekommt es.
    const remote = new Map(entriesOf(hier).map((x) => [x.key, JSON.parse(JSON.stringify(x.value))]));
    const r = mergeRemote(lib, remote, { s: 1 });
    expect(r.extras.map((x) => x.id)).toEqual(['xa']);
    expect(r.library.extras?.map((x) => x.id)).toEqual(['xa']);
    // Auf einem Gerät gelöscht: das andere entfernt es und bringt es nicht zurück.
    const geloescht = new Map<string, unknown>([['d', { xa: 20 }]]);
    const r2 = mergeRemote(hier, geloescht, { s: 1 });
    expect(r2.removedExtras).toEqual(['xa']);
    expect(r2.library.extras).toEqual([]);
    // Eine neuere Fassung gewinnt.
    const neuer = new Map<string, unknown>([['x:xa', { ...e, title: 'neu', updatedAt: 30 }]]);
    expect(mergeRemote(hier, neuer, { s: 1 }).library.extras?.[0].title).toBe('neu');
  });
});

describe('moving an Extra-Paket to another subject and grade', () => {
  const leer = seedLibrary();
  const modul = (subject: string, grade: number, lang: 'de' | 'en') => ({ ...newModule(leer, subject, grade), lang });
  const lib = { modules: [modul('Chemie', 10, 'de'), modul('Englisch', 5, 'en'), modul('Englisch', 5, 'de'), modul('', 0, 'de')] };

  it('offers each subject and grade once, English when a module there is English', () => {
    expect(extraZiele(lib)).toEqual([
      { subject: 'Chemie', grade: 10, lang: 'de' },
      { subject: 'Englisch', grade: 5, lang: 'en' },
    ]);
  });

  it('keeps id and exercises, takes subject, grade and language of the target', () => {
    const e = { ...newExtra('Chemie', 10, 'grammatik', 'simple past', '', 'de', 1), pool: [{ u: { art: 'waehlen', id: 'a', frage: 'f', optionen: ['x', 'y'], richtig: [0] }, frei: true }] } as ExtraPaket;
    const m = extraVerschieben(e, { subject: 'Englisch', grade: 5, lang: 'en' }, 5);
    expect(m).toMatchObject({ id: e.id, subject: 'Englisch', grade: 5, lang: 'en', title: 'simple past', updatedAt: 5, createdAt: 1 });
    expect(m.pool).toBe(e.pool);
    expect(extraModulId(m)).toBe('extra-grammatik-5-Englisch');
  });
});

describe('Extra-Pakete: Lehrkraft-Ansichten', () => {
  const a = extra('xa', 'grammatik', 1, 'simple past');
  const b = extra('xb', 'grammatik', 2, 'going to');
  const c = extra('xc', 'wortschatz', 3, 'Wetter');

  it('nimmt freigeschaltete Extra-Pakete als Module und Stunden dazu, eine Region je Art', () => {
    const lib = { ...seedLibrary(), extras: [a, b, c] };
    expect(mitExtras(lib, [])).toBe(lib);
    const x = mitExtras(lib, ['extra-xa', 'extra-xb', 'l1']);
    const neu = x.modules.slice(lib.modules.length);
    expect(neu.map((m) => m.id)).toEqual([extraModulId(a)]);
    expect(x.lessons.slice(lib.lessons.length).map((l) => [l.id, l.moduleId, l.number])).toEqual([
      ['extra-xa', extraModulId(a), 1],
      ['extra-xb', extraModulId(a), 2],
    ]);
    // Die Bibliothek selbst bleibt unverändert.
    expect(lib.modules.some((m) => m.id === extraModulId(a))).toBe(false);
  });

  it('benennt Extra-Regionen ohne Modulnummer', () => {
    const { modul } = extraAlsStunde(c, [c]);
    expect(regionLabel(modul)).toBe('Englisch 6 · Wortschatz-Wald');
    expect(regionLabel({ id: 'm1', subject: 'Deutsch', grade: 5, number: 3, title: 'Märchen' })).toBe('Deutsch 5 · Modul 3: Märchen');
  });

  it('wertet Extra-Pakete je Thema aus den Wiederholkarten der Kinder aus', () => {
    const p = buildExtraPaket(a, [a], ['xa']);
    const r = auswertenThemen([p], [
      { id: 'k1', leitner: { 'extra-xa/xa-a': [3, 1], 'extra-xa/xa-b': [1, 1] } },
      { id: 'k2', leitner: {} },
    ]);
    expect(r.zeilen).toHaveLength(1);
    expect(r.zeilen[0]).toMatchObject({ id: 'extra-xa', name: 'simple past', aufgaben: 2, anteil: 0.5 });
    expect(r.zeilen[0].kinder.k1).toMatchObject({ geuebt: 2, sitzt: 1, wackelt: 1, hilfe: true });
    expect(r.zeilen[0].kinder.k2.anteil).toBeNull();
  });
});

describe('Extra-Pakete: eigenes Material (06.12.2026)', () => {
  const geo = (bilder: string[] = []) =>
    mitMaterial(newExtra('Erdkunde', 7, 'thema', 'Klimazonen der Erde', '', 'de', 1), {
      material: 'Die Tropen liegen am Äquator. Dort ist es das ganze Jahr warm und feucht.',
      anleitung: 'Karte lesen üben, keine Paare',
      bilder,
    });

  it('ist eine eigene Region je Fach und Klassenstufe, hinter den Modulen, in jedem Fach', () => {
    const e = { ...geo(), id: 'xg' };
    expect(extraModulId(e)).toBe('extra-thema-7-Erdkunde');
    const p = buildExtraPaket(e, [e], ['xg']);
    expect(p).toMatchObject({ stunde: 'extra-xg', fach: 'Erdkunde', modul: { id: 'extra-thema-7-Erdkunde', titel: 'Entdecker-Insel', icon: EXTRA_ARTEN.thema.icon, nummer: 1003 } });
    expect(regionName(p.modul.id, p.modul.nummer)).toBe('Extra');
    expect(regionLabel(extraAlsStunde(e).modul)).toBe('Erdkunde 7 · Entdecker-Insel');
    // Eine Grammatik-Region im selben Fach bleibt eine andere.
    expect(extraModulId({ ...e, art: 'grammatik' })).not.toBe(extraModulId(e));
  });

  it('gibt Claude Material und Anleitung, für eigenes Material nur daraus', () => {
    const t = extraInhalt(geo(['ibild1']));
    expect(t).toContain('Extra-Paket Eigenes Material');
    expect(t).toContain('Grundlage ist nur das Thema, das Material und die Bilder des Materials');
    expect(t).toContain('nur aus dem Material');
    expect(t).toContain('ohne das Blatt lösbar');
    expect(t).toContain('## Anleitung der Lehrkraft');
    expect(t).toContain('Karte lesen üben, keine Paare');
    expect(t).toContain('## Material der Lehrkraft');
    expect(t).toContain('Die Tropen liegen am Äquator.');
    // Grammatik und Wortschatz nehmen Material und Anleitung auch.
    const g = extraInhalt(mitMaterial(newExtra('Englisch', 6, 'grammatik', 'simple past', '', 'en', 1), { material: 'Yesterday I played football.', anleitung: 'nur regelmäßige Verben' }));
    expect(g).toContain('Übe die Grammatik des Themas');
    expect(g).toContain('Nimm sie als Grundlage');
    expect(g).toContain('Yesterday I played football.');
    expect(g).toContain('nur regelmäßige Verben');
    // Ohne Material bleibt alles wie vorher.
    const ohne = extraInhalt(newExtra('Englisch', 6, 'grammatik', 'going to', '', 'en', 1));
    expect(ohne).not.toContain('Material');
    expect(ohne).not.toContain('Anleitung');
  });

  it('zeigt die Bilder als Seite mit Abbildungen, ohne eigene Übungen und Lernkarten', () => {
    const e = { ...geo(['ikarte', 'iseite2']), id: 'xg' };
    const { stunde } = extraAlsStunde(e);
    expect(stunde.doc.pages).toHaveLength(1);
    expect(stunde.doc.pages[0].blocks.map((b) => [b.type, b.props.image])).toEqual([
      ['image', 'ikarte'],
      ['image', 'iseite2'],
    ]);
    expect(bilderDerStunde(stunde)).toEqual([
      { id: 'ikarte', titel: 'Bild 1' },
      { id: 'iseite2', titel: 'Bild 2' },
    ]);
    expect(bilderFuerClaude(stunde).map((b) => b.id)).toEqual(['ikarte', 'iseite2']);
    // Das Paket nimmt nur freigegebene Übungen und Lernkarten aus dem Pool, nichts von der Bilder-Seite.
    const p = buildExtraPaket(e, [e], ['xg']);
    expect(p.uebungen).toEqual([]);
    expect(p.hilfe).toEqual([]);
    // Ohne Bilder: keine Seite.
    expect(extraAlsStunde(geo()).stunde.doc.pages).toEqual([]);
  });

  it('hängt die Bilder an die Anfrage und erlaubt sie in „Bild wählen“; im Chat hängt die Lehrkraft sie an', () => {
    const e = { ...geo(['ikarte']), id: 'xg' };
    const { modul, stunde } = extraAlsStunde(e);
    const auftrag = { modul, stunde, klasse: '', vorhanden: [], wuensche: '', inhalt: extraInhalt(e) };
    const api = poolPrompt(auftrag);
    expect(api).toContain('## Bilder des Materials');
    expect(api).toContain('Das Bild des Materials hängt an dieser Nachricht');
    expect(api).toContain('- img:ikarte: Bild 1');
    const chat = poolPrompt({ ...auftrag, chat: true });
    expect(chat).toContain('Die Lehrkraft hängt es oder das PDF an diese Nachricht an.');
    expect(chat).not.toContain('img:ikarte');
    const bild = { type: 'image/jpeg' as const, data: 'AAAA' };
    expect(poolAnfrage(auftrag, [bild]).images).toEqual([bild]);
    expect('images' in poolAnfrage(auftrag)).toBe(false);
    // Claudes „Bild wählen“ mit dem Bild des Materials hält, mit einem fremden Bild nicht.
    const antwort = {
      uebungen: [
        { art: 'bild', frage: 'Welches Bild zeigt die Karte?', wort: 'Klimakarte', bilder: ['img:ikarte', '🌧️'], richtig: 0 },
        { art: 'bild', frage: 'Welches Bild?', wort: 'x', bilder: ['img:fremd', '🌧️'], richtig: 0 },
      ],
    };
    const r = poolAusAntwort(antwort, [], false, bilderFuerClaude(stunde).map((b) => b.id));
    expect(r.neu).toHaveLength(1);
    expect(r.verworfen).toBe(1);
  });

  it('kennt die Bilder, die Aufgaben im Pool zeigen', () => {
    const pool = [
      { u: { art: 'punkt' as const, id: 'p1', frage: 'Tippe.', bild: 'karte:ikarte', punkte: [[10, 20, 'Äquator']] as [number, number, string][] }, frei: true },
      { u: { art: 'bild' as const, id: 'b1', frage: 'Welches?', wort: 'x', bilder: ['img:ifoto', '🌧️'], richtig: 0 }, frei: false },
      { u: rf('r1'), frei: true },
    ];
    expect([...bilderInAufgaben(pool)]).toEqual(['ikarte', 'ifoto']);
    expect(bilderInAufgaben(undefined).size).toBe(0);
  });

  it('hält Material, Anleitung und Bilder in ihren Grenzen und lässt Leeres weg', () => {
    const e = newExtra('Erdkunde', 7, 'thema', 'x', '', 'de', 1);
    const m = mitMaterial(e, { material: 'a'.repeat(EXTRA_MATERIAL_MAX + 50), anleitung: '   ', bilder: ['i1', 'i1', ...Array.from({ length: 12 }, (_, i) => `b${i}`)] });
    expect(m.material).toHaveLength(EXTRA_MATERIAL_MAX);
    expect('anleitung' in m).toBe(false);
    expect(m.bilder).toHaveLength(EXTRA_BILDER_MAX);
    expect(m.bilder?.[0]).toBe('i1');
    // Alles leer: das Paket hat die Felder nicht (wie ältere Pakete).
    const leer = mitMaterial(m, { material: '', anleitung: '', bilder: [] });
    expect(['material', 'anleitung', 'bilder'].some((k) => k in leer)).toBe(false);
  });

  it('liest ältere Pakete ohne die neuen Felder wie bisher und neue mit ihnen', () => {
    const alt = { id: 'xa', subject: 'Englisch', grade: 6, art: 'wortschatz', title: 'Wetter', words: 'rain = Regen', lang: 'en', createdAt: 1, updatedAt: 2 };
    const a = readExtra(alt);
    expect(a).toEqual(alt);
    expect(['material', 'anleitung', 'bilder'].some((k) => k in (a ?? {}))).toBe(false);
    const neu = geo(['ikarte', 'iseite']);
    expect(readExtra(JSON.parse(JSON.stringify(neu)))).toEqual(neu);
    // Kaputte Bild-Kennungen, doppelte und zu viele fallen weg; unbekannte Arten werden Grammatik wie bisher.
    const roh = { ...alt, art: 'thema', bilder: ['ok1', '../x', 'ok1', 7, ...Array.from({ length: 10 }, (_, i) => `n${i}`)], material: 'm'.repeat(EXTRA_MATERIAL_MAX + 1) };
    const r = readExtra(roh)!;
    expect(r.art).toBe('thema');
    expect(r.bilder?.[0]).toBe('ok1');
    expect(r.bilder).toHaveLength(EXTRA_BILDER_MAX);
    expect(r.bilder).not.toContain('../x');
    expect(r.material).toHaveLength(EXTRA_MATERIAL_MAX);
    expect(readExtra({ ...alt, art: 'neu-irgendwas' })?.art).toBe('grammatik');
  });

  it('gleicht die Bilder der Pakete mit ab wie die der Stunden', () => {
    const lib: Library = { ...seedLibrary(), extras: [geo(['ikarte']), newExtra('Englisch', 6, 'grammatik', 'x', '', 'en', 1)] };
    expect(extraBilder(lib.extras)).toEqual(['ikarte']);
    expect(libraryImages(lib)).toContain('ikarte');
    // Über den Abgleich kommen Material und Bilder mit.
    const remote = new Map(entriesOf(lib).map((x) => [x.key, JSON.parse(JSON.stringify(x.value))]));
    const r = mergeRemote({ ...seedLibrary(), extras: [] }, remote, { s: 1 });
    expect(r.library.extras?.find((x) => x.art === 'thema')).toMatchObject({ material: lib.extras![0].material, anleitung: lib.extras![0].anleitung, bilder: ['ikarte'] });
  });
});
