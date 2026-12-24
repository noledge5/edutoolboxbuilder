// A quick look at drawings without the workshop: writes a page and a screenshot (Playwright) of one group.
// Runs only when asked:  VORSCHAU=<ordner> VORSCHAU_TEIL=<kopf|werkzeug|begleiter|hintergrund|held|fuchs|eigen|dorf|karte|alles> [VORSCHAU_ITEM=<hut-id>] npx vitest run src/lernquest/figuren/vorschau
// Film strips of moves: VORSCHAU_TEIL=film VORSCHAU_NUR=<move>,<move> [VORSCHAU_ITEM=<id>,<id> worn] [VORSCHAU_KLEID=<id>]
// VORSCHAU_NUR=<id>,<id> keeps only these items, backgrounds, figures (all poses) and, with VORSCHAU_TEIL=held, parts.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { ANIMATIONEN, AUGEN_ARTEN, FIGUREN, FigurBild, FRISUR_ARTEN, held, ITEMS, ItemBild, KLEID_RAHMEN, KleidBild, KLEIDUNG, MUND_ARTEN, WAECHTER } from '.';
import { MoebelBild, hatBild, RaumBild } from './moebel';
import { MOEBEL, START_RAUM } from '../moebel';
import { DORF_GEBAEUDE } from '../dorf';
import { Landkarte } from '../app/Landkarte';
import { Landschaft } from '../app/Landschaft';
import { DorfKarte, GEBAEUDE_BILD } from './dorf';
import { HAUS_GESTALTET, HAUS_TEILE, HausEinzeln } from './haeuser';
import { GELAENDE } from './gelaende';
import { BODEN, HIMMEL, himmelVon, PanoramaStreifen } from './panorama';
import { MODUL_WELTEN, WELT_TEILE, WELTEN } from './welten';
import { HINTERGRUENDE } from './hintergruende';
import type { ReactNode } from 'react';
import { EsseAmboss, EsseBoden, EsseFeuer, EsseWand, Glutklumpen } from './esse';
import { LadenBild } from './laden';
import { KammerBoden, KammerSaeulen, KammerVorn, KammerWand } from './schatzkammer';
import { LICHT, MuenzBerg, TruheZeichnung, truhenLage, truhenTransform, type TruhenLage } from './truhe';
import { P } from './stil';
import type { Figur, Item, Teil } from './typen';

const ziel = process.env.VORSCHAU;
const teil = process.env.VORSCHAU_TEIL ?? 'alles';
const nur = process.env.VORSCHAU_NUR?.split(',');
const gewaehlt = (id: string) => !nur || nur.includes(id);
const PLATZ: Record<string, string[]> = { kopf: ['hut'], werkzeug: ['hand-rechts', 'hand-links'], begleiter: ['begleiter'] };

const alle = (t: Teil[]): Teil[] => t.flatMap((x) => [x, ...alle(x.kinder ?? [])]);
const traeger = (i: Item): Figur | undefined => [...FIGUREN].reverse().find((f) => alle(f.teile).some((t) => Object.keys(t.anker ?? {}).includes(i.platz)));

it.skipIf(!ziel)(
  'writes a preview page and screenshot',
  async () => {
    const teile: string[] = [];
    const items = ITEMS.filter((i) => (teil === 'alles' || PLATZ[teil]?.includes(i.platz)) && gewaehlt(i.id));
    if (teil === 'dorf') {
      // Richtung A: the map at phone size (330 wide, 1:1) for each village stage, evening, winter, the teacher's view and
      // a city of 30; then every house stage, every look and the buildings alone.
      const ids = DORF_GEBAEUDE.map((g) => g.id);
      const namen = ['Ali', 'Bea', 'Can', 'Dana', 'Emil', 'Fiona', 'Gül', 'Hannes', 'Ida', 'Jonas', 'Kim', 'Maximilian-Alexander'];
      const haeuser = (n: number) => Array.from({ length: n }, (_, i) => ({ stufe: i % 7 === 6 ? null : i % 5, name: namen[i % namen.length], aussehen: null }));
      const karte = (titel: string, p: Parameters<typeof DorfKarte>[0], hoch = 900) =>
        teile.push(
          `<figure style="width:330px"><div class="karte" style="height:${hoch}px;overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end">${renderToStaticMarkup(<DorfKarte {...p} />)}</div><figcaption>${titel}</figcaption></figure>`,
        );
      const kind = (fertig: number, extra: Partial<Parameters<typeof DorfKarte>[0]> = {}) => ({
        fertig: ids.slice(0, fertig),
        baustelle: ids[fertig] ?? null,
        plaetze: 14,
        haeuser: haeuser(14).map(({ stufe, aussehen }) => ({ stufe, aussehen })),
        ich: 3,
        titel: 'Dorf',
        held: <FigurBild figur={held({ kleidung: 'kapuzenpulli', frisur: 'locken', haut: 2 })} zeit={0} lebendig={false} breite={240} />,
        ...extra,
      });
      karte('Weiler (0 Gebäude)', kind(0));
      karte('Dorf (2)', kind(2));
      karte('Marktflecken (4)', kind(4));
      karte('Stadt (6)', kind(6));
      karte('Stadt am Abend', kind(6, { abend: true }));
      karte('Dorf im Winter', kind(3, { winter: true }));
      karte('Winterabend', kind(5, { winter: true, abend: true }));
      karte('Lehrkraft (Namen)', { fertig: ids.slice(0, 3), plaetze: 14, haeuser: haeuser(14), titel: 'Dorf' });
      karte('Häuser noch aus', { fertig: ids.slice(0, 1), baustelle: ids[1], plaetze: 6, hinweis: 'Bald: eure Häuser', titel: 'Dorf' });
      karte(
        'Stadt mit 30 Häusern',
        { fertig: ids, plaetze: 30, haeuser: haeuser(30).map(({ stufe }, i) => ({ stufe: stufe ?? 2, aussehen: null, ...(i === 20 ? {} : {}) })), ich: 20, titel: 'Dorf' },
        2400,
      );
      for (const t of [...HAUS_TEILE, ...HAUS_GESTALTET])
        teile.push(
          `<figure><div class="reihe"><svg width="160" height="${(160 * t.rahmen[3]) / t.rahmen[2]}" viewBox="${t.rahmen.join(' ')}">${renderToStaticMarkup(<>{t.zeichnung()}</>)}</svg><svg width="48" height="48" viewBox="${t.rahmen.join(' ')}">${renderToStaticMarkup(<>{t.zeichnung()}</>)}</svg></div><figcaption>${t.id}</figcaption></figure>`,
        );
      for (const [id, bild] of Object.entries(GEBAEUDE_BILD).filter(([id]) => gewaehlt(id)))
        teile.push(`<figure><svg width="220" height="220" viewBox="-110 -160 220 220">${renderToStaticMarkup(<>{bild()}</>)}</svg><figcaption>${id}</figcaption></figure>`);
    }
    if (teil === 'karte') {
      // One region per world (modules in turn, then the two Extra-Pakete regions), then every piece alone.
      if (gewaehlt('landschaft')) teile.push(`<figure style="width:400px">${renderToStaticMarkup(<Landschaft />)}<figcaption>Landschaft (Start)</figcaption></figure>`);
      const regionen: [string, number][] = [...MODUL_WELTEN.map((_, i): [string, number] => [`m${i + 1}`, i + 1]), ['extra-wortschatz-5', 1], ['extra-grammatik-5', 1]];
      for (const [id, n] of regionen.filter(([id]) => gewaehlt(id)))
        teile.push(
          `<figure style="width:400px">${renderToStaticMarkup(<Landkarte raum={400} id={id} nummer={n} kopf={id} punkte={[1, 2, 3, 4].map((k) => ({ key: `${k}`, inhalt: k }))} mitBoss />)}<figcaption>${id}</figcaption></figure>`,
        );
      for (const t of [...GELAENDE, ...WELT_TEILE].filter((x) => gewaehlt(x.id))) {
        const [x, y, w, h] = t.rahmen;
        teile.push(
          `<figure><div class="reihe"><svg width="${Math.max(120, w)}" height="${Math.max(120, w) * (h / w)}" viewBox="${x} ${y} ${w} ${h}">${renderToStaticMarkup(<>{t.zeichnung()}</>)}</svg><svg width="48" height="48" viewBox="${x} ${y} ${w} ${h}">${renderToStaticMarkup(<>{t.zeichnung()}</>)}</svg></div><figcaption>${t.id}</figcaption></figure>`,
        );
      }
    }
    if (teil !== 'hintergrund' && teil !== 'held' && teil !== 'dorf' && teil !== 'karte' && teil !== 'film')
      for (const i of items) {
        const f = traeger(i);
        teile.push(
          `<figure><div class="reihe">${renderToStaticMarkup(<ItemBild item={i} groesse={120} zeit={0.4} />)}${renderToStaticMarkup(<ItemBild item={i} groesse={48} zeit={0.4} />)}${
            f ? renderToStaticMarkup(<FigurBild figur={f} items={[i]} zeit={0} lebendig={false} breite={160} />) : ''
          }</div><figcaption>${i.id} · ${i.seltenheit}</figcaption></figure>`,
        );
      }
    if (teil === 'hintergrund' || teil === 'alles')
      for (const h of HINTERGRUENDE.filter((x) => gewaehlt(x.id)))
        teile.push(
          `<figure><div class="reihe"><svg width="240" height="240" viewBox="0 0 240 240">${renderToStaticMarkup(<>{h.zeichnung(0.4)}</>)}</svg><svg width="64" height="64" viewBox="0 0 240 240">${renderToStaticMarkup(<>{h.zeichnung(0)}</>)}</svg></div><figcaption>${h.id} · ${h.seltenheit}</figcaption></figure>`,
        );
    if (teil === 'held' || teil === 'fuchs' || teil === 'alles')
      for (const f of FIGUREN.filter((x) => (nur ? nur.includes(x.id) : teil === 'fuchs' ? x.id === 'fuchs' : x.art === 'held')))
        for (const p of Object.keys(f.posen))
          teile.push(`<figure>${renderToStaticMarkup(<FigurBild figur={f} pose={p} zeit={0} lebendig={false} breite={200} items={ITEMS.filter((i) => process.env.VORSCHAU_ITEM?.split(',').includes(i.id))} />)}<figcaption>${f.id} · ${p}</figcaption></figure>`);
    if (teil === 'film') {
      const an = (process.env.VORSCHAU_ITEM ?? 'zauberhut,sternenschwert,katze').split(',');
      const kleid = process.env.VORSCHAU_KLEID ?? 'tshirt';
      const f = FIGUREN.find((x) => x.id === process.env.VORSCHAU_FIGUR) ?? held({ kleidung: kleid, frisur: process.env.VORSCHAU_HAAR ?? 'lang' });
      const n = Number(process.env.VORSCHAU_BILDER ?? 12);
      for (const id of nur ?? ['rennen']) {
        const a = ANIMATIONEN[id];
        const dauer = a.dauer * (a.wiederholen === 'immer' ? 1 : a.wiederholen) + (a.wiederholen === 'immer' ? 0 : 0.3);
        const vor = a.wiederholen === 'immer' ? a.dauer * 4 : 0;
        const bilder = Array.from({ length: n }, (_, i) => {
          const zeit = vor + (dauer * i) / (a.wiederholen === 'immer' ? n : n - 1);
          return `<div style="padding:26px 18px 6px;border-right:1px solid #eee">${renderToStaticMarkup(<FigurBild figur={f} animation={id} zeit={zeit} lebendig={false} items={ITEMS.filter((i) => an.includes(i.id))} breite={Number(process.env.VORSCHAU_BREITE ?? 150)} />)}<small>${(zeit - vor).toFixed(2)}</small></div>`;
        });
        teile.push(`<figure><div style="display:flex;flex-wrap:wrap">${bilder.join('')}</div><figcaption>${id} · ${a.dauer} s</figcaption></figure>`);
      }
    }
    if (teil === 'kleid') {
      // Clothes alone on a hanger (chest, shop), on light and on dark ground.
      for (const id of Object.keys(KLEIDUNG).filter(gewaehlt))
        teile.push(
          `<figure><div class="reihe">${[P.weiss, P.dunkel].map((f) => `<svg width="130" height="130" viewBox="${KLEID_RAHMEN.join(' ')}" style="background:${f};overflow:visible">${renderToStaticMarkup(<KleidBild id={id} />)}</svg>`).join('')}</div><figcaption>${id}</figcaption></figure>`,
        );
    }
    if (teil === 'kammer') {
      // The treasure chamber with a chest on phone, iPad, landscape phone and projector.
      for (const [w, h] of [[390, 520], [820, 860], [500, 390], [1280, 560]]) {
        const svg = (kind: ReactNode) => `<svg viewBox="0 0 360 460" preserveAspectRatio="xMidYMax meet" style="position:absolute;inset:0;width:100%;height:100%;overflow:visible">${renderToStaticMarkup(<>{kind}</>)}</svg>`;
        const truhe = (
          <g transform="translate(103 219) scale(0.86)">
            <TruheZeichnung {...truhenLage(w === 820 ? 'auf' : 'warten', 3)} licht={LICHT[3]} />
          </g>
        );
        const figur = (
          <g transform="translate(-8 281) scale(0.65)">
            <FigurBild figur={held({ kleidung: 'kapuzenpulli', frisur: 'locken' })} zeit={0} lebendig={false} breite={240} blick={[0.9, 0.1]} items={ITEMS.filter((i) => i.id === 'katze')} />
          </g>
        );
        teile.push(`<figure><div style="position:relative;width:${w}px;height:${h}px;overflow:hidden;background:${P.dunkelTief}">${[<KammerWand key="w" />, <KammerSaeulen key="s" />, <KammerBoden key="b" />, truhe, figur, <KammerVorn key="v" />].map(svg).join('')}</div><figcaption>${w} × ${h}</figcaption></figure>`);
      }
    }
    if (teil === 'esse') {
      // The smithy on phone, iPad portrait and landscape phone.
      for (const [w, h] of [[390, 292], [290, 362], [303, 210], [560, 420]]) {
        const svg = (kind: ReactNode) => `<svg viewBox="0 0 360 270" preserveAspectRatio="xMidYMax meet" style="position:absolute;inset:0;width:100%;height:100%;overflow:visible">${renderToStaticMarkup(<>{kind}</>)}</svg>`;
        teile.push(`<figure><div style="position:relative;width:${w}px;height:${h}px;overflow:hidden">${[<EsseWand key="w" />, <EsseBoden key="b" />, <EsseFeuer key="f" />, <EsseAmboss key="a" />].map(svg).join('')}</div><figcaption>${w} × ${h}</figcaption></figure>`);
      }
      for (const n of [0, 1, 2, 3]) teile.push(`<figure><div style="width:120px">${renderToStaticMarkup(<Glutklumpen schlaege={n} />)}</div></figure>`);
    }
    if (teil === 'laden') {
      // The shop behind the hero on phone, iPad portrait and landscape phone.
      for (const [w, h] of [[390, 287], [290, 362], [260, 210], [480, 480]]) teile.push(`<figure><svg viewBox="0 0 240 240" preserveAspectRatio="xMidYMax slice" style="width:${w}px;height:${h}px">${renderToStaticMarkup(<LadenBild zeit={0} />)}</svg><figcaption>${w} × ${h}</figcaption></figure>`);
    }
    if (teil === 'truhe') {
      // The chest: big, as an icon, and film strips of its phases on the chamber's dark ground.
      const bild = (b: number, l: Partial<TruhenLage> & { licht?: (typeof LICHT)[number] }, vb = '0 -60 240 270') => {
        const lage = { auf: 0, glut: 0, schloss: 0, y: 0, sx: 1, sy: 1, dreh: 0, ...l };
        return `<svg width="${b}" height="${(b * 270) / 240}" viewBox="${vb}" style="background:${P.dunkel}">${renderToStaticMarkup(<g transform={truhenTransform(lage)}><TruheZeichnung {...lage} /></g>)}</svg>`;
      };
      teile.push(`<figure><div class="reihe">${bild(330, {})}${bild(330, truhenLage('auf', 3))}</div><figcaption>zu · offen</figcaption></figure>`);
      teile.push(`<figure><div class="reihe">${[96, 48, 32].map((b) => `<svg width="${b}" height="${b}" viewBox="8 26 224 184">${renderToStaticMarkup(<TruheZeichnung />)}</svg>`).join('')}<svg width="200" height="160" viewBox="-90 -80 180 110">${renderToStaticMarkup(<MuenzBerg />)}</svg></div><figcaption>klein · Münzberg</figcaption></figure>`);
      const n = Number(process.env.VORSCHAU_BILDER ?? 14);
      for (const [phase, von, bis] of [['klopfen', 0, 1.5], ['auf', 0, 0.9]] as const)
        teile.push(`<figure><div style="display:flex;flex-wrap:wrap">${Array.from({ length: n }, (_, i) => von + ((bis - von) * i) / (n - 1)).map((t) => `<div>${bild(150, { ...truhenLage(phase, t), licht: LICHT[3] })}<small>${t.toFixed(2)}</small></div>`).join('')}</div><figcaption>${phase}</figcaption></figure>`);
    }
    if (teil === 'anbauten') {
      // Every annex and roof piece on every house; VORSCHAU_NUR picks some.
      const an = MOEBEL.filter((m) => m.platz === 'anbau' && gewaehlt(m.id));
      const dach = MOEBEL.filter((m) => m.platz === 'dach' && gewaehlt(m.id));
      for (let i = 0; i < Math.max(an.length, dach.length); i++)
        for (let st = 1; st < 5; st++) {
          const [a, d] = [an[i % (an.length || 1)]?.id ?? null, dach[i % (dach.length || 1)]?.id ?? null];
          teile.push(`<figure style="width:300px"><svg width="300" height="380" viewBox="-70 -140 140 178">${renderToStaticMarkup(<HausEinzeln stufe={st} platz={i + 2} aussen={['m-steindrache', 'm-bienenkorb', a, d]} />)}</svg><figcaption>${st} ${a} ${d}</figcaption></figure>`);
        }
    }
    if (teil === 'panorama') {
      // Every world from the side, all strips at their place at the start, with the landmark at the end of the road.
      for (const w of Object.values(WELTEN).filter((x) => gewaehlt(x.id)))
        teile.push(
          `<figure style="width:760px"><svg width="760" height="276" viewBox="0 -${HIMMEL - BODEN + 20} 760 ${HIMMEL + 20}" style="background:${himmelVon(w.id)}">${renderToStaticMarkup(
            <>
              {(['wolken', 'fern', 'mitte'] as const).map((art) => (
                <PanoramaStreifen key={art} welt={w.id} art={art} b={760} ab={160} />
              ))}
              <g transform="translate(590 -16) scale(0.8)">{w.wahrzeichen()}</g>
              {(['weg', 'davor'] as const).map((art) => (
                <PanoramaStreifen key={art} welt={w.id} art={art} b={760} ab={160} />
              ))}
            </>,
          )}</svg><figcaption>${w.name}</figcaption></figure>`,
        );
    }
    if (teil === 'moebel') {
      teile.push(`<figure style="width:420px">${renderToStaticMarkup(<RaumBild innen={START_RAUM} n={5} />)}<figcaption>Zimmer am Anfang</figcaption></figure>`);
      for (const id of MOEBEL.map((m) => m.id).filter((x) => hatBild(x) && gewaehlt(x)))
        teile.push(`<figure style="width:130px"><div style="display:grid;height:120px;place-items:center">${renderToStaticMarkup(<MoebelBild id={id} />).replace('<svg', '<svg width="120" height="120"')}</div><figcaption>${id}</figcaption></figure>`);
    }
    if (teil === 'boss')
      for (const f of [...FIGUREN.filter((x) => x.art === 'boss' && x.id !== WAECHTER.wiese.id), ...Object.values(WAECHTER)].filter((x) => gewaehlt(x.id)))
        for (const p of Object.keys(f.posen).slice(0, nur ? 9 : 2))
          teile.push(`<figure>${renderToStaticMarkup(<FigurBild figur={f} pose={p} zeit={0} lebendig={false} breite={210} />)}<figcaption>${f.id} · ${p}</figcaption></figure>`);
    if (teil === 'eigen') {
      const HELM = process.env.VORSCHAU_ITEM ?? 'e97c799d057';
      const bg = HINTERGRUENDE.find((h) => h.id === 'e57ef47f771')!;
      teile.push(
        `<figure><svg width="300" height="300" viewBox="0 0 240 240">${renderToStaticMarkup(
          <>
            {bg.zeichnung(0.4)}
            <FigurBild figur={held({ kleidung: 'e0a70ed2238', frisur: 'f25e0e76346', haut: 2 })} items={ITEMS.filter((i) => i.id === HELM)} zeit={0} lebendig={false} breite={240} />
          </>,
        )}</svg><figcaption>alle vier</figcaption></figure>`,
      );
      teile.push(
        `<figure>${renderToStaticMarkup(<FigurBild figur={held({ kleidung: 'e0a70ed2238', frisur: 'f25e0e76346', haarfarbe: 3 })} zeit={0} lebendig={false} breite={200} />)}<figcaption>ohne Helm</figcaption></figure>`,
      );
      teile.push(
        `<figure>${renderToStaticMarkup(<ItemBild item={ITEMS.find((i) => i.id === HELM)!} groesse={120} zeit={0} />)}${renderToStaticMarkup(<ItemBild item={ITEMS.find((i) => i.id === HELM)!} groesse={48} zeit={0} />)}<figcaption>Helm</figcaption></figure>`,
      );
    }
    if (teil === 'held') {
      const zeige = (name: string, a: Parameters<typeof held>[0]) =>
        gewaehlt(name) && teile.push(`<figure>${renderToStaticMarkup(<FigurBild figur={held(a)} zeit={0} lebendig={false} breite={nur ? 280 : 140} />)}<figcaption>${name}</figcaption></figure>`);
      [0, 1, 2, 3, 4, 5].forEach((h) => zeige(`haut ${h}`, { haut: h, frisur: FRISUR_ARTEN[h], haarfarbe: h % 5 }));
      FRISUR_ARTEN.forEach((fr, i) => zeige(fr, { frisur: fr, haarfarbe: (i + 2) % 5, haut: (i + 3) % 6 }));
      AUGEN_ARTEN.forEach((au, i) => zeige(au, { augen: au, haut: i % 6, frisur: FRISUR_ARTEN[(i + 4) % 9] }));
      MUND_ARTEN.forEach((m, i) => zeige(m, { mund: m, haut: (i + 2) % 6 }));
      Object.keys(KLEIDUNG).forEach((k, i) => zeige(k, { kleidung: k, haut: i % 6, frisur: FRISUR_ARTEN[i % 9], haarfarbe: i % 5 }));
      const kombi = (hut: string, wz: string, bg: string) => ITEMS.filter((x) => [hut, wz, bg].includes(x.id));
      if (!nur)
        [
          ['krone', 'sternenschwert', 'drache', 'goldruestung'],
          ['piratenhut', 'angel', 'papagei', 'weste'],
          ['raumhelm', 'kompass', 'roboter', 'raumanzug'],
          ['zauberhut', 'zauberstab', 'eule', 'zauberrobe'],
          ['wollmuetze', 'lupe', 'katze', 'pulli'],
        ].forEach(([h, w, b, k], i) =>
          teile.push(
            `<figure>${renderToStaticMarkup(<FigurBild figur={held({ kleidung: k, haut: i + 1, frisur: FRISUR_ARTEN[i + 2], haarfarbe: i })} items={kombi(h, w, b)} zeit={0} lebendig={false} breite={200} />)}<figcaption>${h}+${w}+${b}</figcaption></figure>`,
          ),
        );
    }
    const html = `<!doctype html><meta charset="utf-8"><style>body{font:14px system-ui;background:#f3efe6;display:flex;flex-wrap:wrap;gap:12px;margin:12px}figure{margin:0;background:#fff;padding:8px;border-radius:12px}.reihe{display:flex;gap:8px;align-items:end}figcaption{text-align:center}.karte svg{display:block;width:100%;height:auto;flex:none}.lq-landkarte{position:relative;overflow:hidden}.lq-landkarte-bild{position:absolute;inset:0;width:100%;height:100%}.lq-landkarte-kopf{position:absolute;left:12px}.lq-wegpunkte{margin:0;padding:0}.lq-wegpunkt{position:absolute;list-style:none;transform:translate(-50%,-50%);width:36px;height:36px;border-radius:50%;background:#fff;display:grid;place-items:center;box-shadow:0 3px 0 #0003}</style>${teile.join('')}`;
    mkdirSync(ziel!, { recursive: true });
    const datei = join(ziel!, `vorschau-${teil}.html`);
    writeFileSync(datei, html);
    // The preinstalled Playwright (global, not a dependency of the project).
    const { chromium } = createRequire(import.meta.url)('playwright') as { chromium: { launch: (o?: object) => Promise<any> } };
    const b = await chromium.launch(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {});
    const s = await b.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: Number(process.env.VORSCHAU_DPR ?? 1) });
    await s.goto(`file://${datei}`);
    await s.screenshot({ path: join(ziel!, `vorschau-${teil}.png`), fullPage: true });
    await b.close();
    expect(teile.length).toBeGreaterThan(0);
  },
  60_000,
);
