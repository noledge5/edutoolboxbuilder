---
name: figur
description: Draw or change a Lernquest figure, item (hat, weapon, hero part) or boss as vector code, pose and animate it, and check it in the figure workshop. Use for any drawing in src/lernquest/figuren/ - new hero parts, bosses, poses, moves - and before publishing the workshop artifact.
---

# Figuren zeichnen und bewegen

Everything drawn in Lernquest (fox, hero, parts, bosses) is vector code in `src/lernquest/figuren/`, built on one rig.
Read `typen.ts` (the model, 80 lines) first; it explains part, pose, move and item.

## The model in one paragraph
A figure is a tree of **parts** (`Teil`), each with a pivot (`drehpunkt`) and a drawing in figure coordinates of the
rest pose. A **pose** lists angles per part (clockwise degrees, children add up), a face, parts drawn in front
(`vorne`) and extras. A **move** (`animationen.ts`) lists keyframes per part or `ganz`: `drehen`, `schieben`,
`strecken` (squash), optional `zeiten`, `kurve` (`weich` = one smooth curve through all keys, `linear`, `feder`, `rein`, `raus`), `kurven` per segment (e.g. `rein` for falling), `versatz` per track (follow-through) and `gesichter`. A move may list `vorne` (top-level parts in front while it runs). A new pose or move blends in over `UEBERGANG` (0.2 s). To greet with a hero whose arms hang down use `hallo`; `winken` only wiggles an arm the pose already raised. Timing rules and Duolingo's published motion principles: `docs/design/lernquest/bewegung.md`. The engine
`bewegung.ts` (pure, tested) turns pose + move + time into a `Stellung`; `Figur.tsx` draws it with a
requestAnimationFrame clock (no SMIL: it did not run in every viewer). Figures blink by themselves (`augenZu`).
An **item** is drawn around (0, 0) on an anchor (`hut`, `hand-rechts`, `hand-links`) and follows that part;
`bewegt: true` items get the time (flame, sparkle; `Funkeln` in `items.tsx`). New figures go into `index.ts`
(`FIGUREN`), new items into `items.tsx` (`ITEMS`) or, for the hero's parts, `items-kopf.tsx`, `items-werkzeug.tsx`,
`begleiter.tsx` (anchor `begleiter`); backgrounds into `hintergruende.tsx`; skin, hair, mouth, eyes and clothes are drawn
inside `held.tsx`. The workshop and the tests pick them up (`held.test.tsx`: every part of `teile.ts` has a drawing).
Quick look without the workshop: `VORSCHAU=<ordner> VORSCHAU_TEIL=held|kopf|werkzeug|begleiter|hintergrund|boss|moebel|anbauten|panorama|kammer|esse|film npx vitest run src/lernquest/figuren/vorschau` (`VORSCHAU_NUR=<ids>`, `VORSCHAU_DPR=2`).

## Style rules (the look of the teacher's mockup, docs/design/lernquest/mockup-stufe-e.png)
- The rules above all: `docs/design/prinzipien.md` (goals, form rules, checklist; ADR 0001). Figures are flat and seen
  from the front, the world around them is isometric; both share palette, light and form rules.
- As few shapes as possible; the silhouette must read at 48 px. Expressions through lids, brows and mouth.
- Colours only from `stil.ts` (`P.*`); a test fails on any other hex. Need a new colour: add base, `hell` and `tief`.
- **No outline** anywhere (decided 19.11.2026, Stilprobe 2 in prinzipien.md; every set switched the same day,
  `UMRISS` deleted from `stil.ts`, a test in `figuren.test.tsx` keeps it out of every file in `figuren/`). Shapes:
  `{...flaeche(P.x)}` (fill and stroke 3 in its own colour; a shade on the edge takes it too), dark details only as
  `{...STRICH}` (mouth, flap); limbs `Glied` (19 in the colour); sleeves in front of the body one tone darker (`tief`,
  no own shadow); the head casts a hard shadow onto collar and body (`<Schlagschatten>` in `flaeche.tsx`); dark parts:
  draw them with `<Flaeche d farbe hell>`, which adds the `hell` edge top left by itself when `istDunkel(farbe)`.
- **Few shapes** (Duolingo, prinzipien.md): companion 11–15 with face, hat or held thing 3–7, outfit = torso plus 1–5
  big features, hair 1–3 shapes; no seams, rivets, grain lines, tiny buttons. White things in `wolke`, not `weiss`.
- Light from top left: one light stroke or spot (`hell`) top left, one shadow shape (`tief`, about 60 % opacity)
  bottom right. No gradients, no blur, no thin lines under 2 units (they vanish at 48 px).
- The village in 2.5D (`iso.tsx`, `dorf.tsx`, Skill `grafik`): no outline, flat tones only since 19.11.2026
  (`dorf.test.tsx` fails on any gradient); add no new gradients anywhere.
- Characters (Held 4, 27.11.2026): block head (rounded rectangle) about 45 % of the height, white eyes with a dark pupil and no shine, lids in the skin tone carry the expression, a bold nose shape, brows as thick bars, straight legs, pill feet. Hats on the hero are scaled by `ankerSkala` (1.15).
- Faces carry the emotion; a pose changes arms and face, never redraws the body.
- Rarity shows on the item itself too (standard in prinzipien.md „Seltenheit am Teil“, checked by `seltenheit.test.tsx`): 1 plain materials, no gold, no sparkle (lights excepted); 2 plain plus a colour accent; 3 metal, glass or a magic accent; 4 gold or a gem tone plus movement (`Funkeln`, `bewegt: true`); 5 gold plus movement. Companions from 4 on move. Held things at least 56 units (`rahmen`), no visible line under 2. `P.gelb` is a colour, `P.gold*` a material. The icon frame takes `SELTEN_FARBE`.
- Items: hats are drawn with the brim (or band) on (0, 0); held things put the grip on (0, 0). Set `rahmen` (x, y, w, h)
  tight around the drawing; the icon is cut from it. Every hat sets `weite`: the width of the part that rests on the
  head (band, the crown above a brim, a helmet's dome); the hero scales it to its head (`hutLage` in held.tsx: covering
  hats `haube` low on the brow, crowns at 85 % on the head, headbands `stirn` on the brow), so brims and feathers stick
  out. HeldBild grows its crop for tall hats, high hair (`FRISUR_OBEN`), companions and jumps (`heldRaum` in held.tsx,
  `mitPlatz` in app/heldVektor.tsx), so nothing is cut off; `hut.test.tsx` checks it. A new hairstyle that rises above
  21 needs its top in `FRISUR_OBEN`.
- Held things in the hero's hand (23.12.2026): check them on the hero, not only alone. The hand draws its closed fingers over
  the thing (`griff` on the hand part); an item with `offen: true` has none round it (a shield, a book on the palm).
  `imGriff` turns or moves it only in the hand (an SVG transform), so it leaves the face free; its icon stays as drawn.
- Still pictures (icons, tiles) pass `STILL` as the time (`zeichnen.tsx`): no sparkle frozen in mid-air.
- Readable at 48 px: check the size row in the workshop.

## Steps
1. **Read the teacher's review first**: `ArtifactData` `list` on the workshop artifact (URL in
   docs/design/lernquest/README.md), collection `pruefung`: one doc per figure / item (`figur--fuchs`,
   `item--krone`) with `status` (`passt`, `aendern`, `offen`) and `notiz`. Work the `aendern` ones.
   Then the teacher's **wishes** for own parts and hair (teacher page „Teile und Wünsche“, Supabase project
   „baukasten“, read-only): `select id, slot, name, seltenheit, wunsch from lq_teil where wunsch is not null`. Draw each
   one not yet in `EIGENE_ZEICHNUNGEN` (figuren/held.tsx) under its id (hair: the id without `frisur-`), add it there, and
   tell the teacher to set where it comes from (it stays out of the game until she does).
2. Draw or change the code. For a pose or a move, use the workshop instead of guessing numbers:
   `npm run spieltest` → `http://localhost:4174/lernquest/werkstatt.html#<figur-id>`. Tab „Pose“: sliders per part,
   face, extras, then „Pose als Code“. Tab „Bewegung“: edit the JSON live, scrub the time line, then „Bewegung als
   Code“. Tab „Übergang“ blends two poses. „Drehpunkte“ / „Anker“ show pivots and anchors; Prüfen lists the colours
   used (a red one is not from the palette). An arm hangs down in rest; rotate(θ) turns it to (−sin θ, cos θ).
3. Look at it: `npm run werkstatt && node scripts/werkstatt-fotos.mjs <scratchpad>/fotos` (bogen, teile, each figure,
   fox at phone width). Check every pose, the 32/48 px sizes and the night background.
4. `npx vitest run src/lernquest/figuren` (parts, faces, anchors, moves at rest, engine, colours), `npm run typecheck`.
5. For the teacher: `npm run werkstatt`, publish `dist-werkstatt/figuren-werkstatt.html` with the Artifact tool to the
   same URL (keeps the `db` capability and her reviews). Tell her what changed and what to check.

## Pitfalls
- Tracks for parts a figure lacks are skipped (one move can serve fox and boss), but a move listed in a figure's
  `animationen` must move at least one of its parts, and its faces must be in the figure's `gesichter` (tests).
- `vorne` works only for top-level parts (an arm, not a forearm).
- Raised arms behind the big head disappear: put the arm in `vorne` or keep the paw outside the head outline.
- „Bewegung reduzieren“ turns moves off in the app (not in the workshop); every pose must read on its own.
- A move that runs a fixed number of times must start and end at rest; an endless one must loop seamlessly (tests).
- Ids inside a drawing (clipPath, mask) must be unique per drawing: use `useId()` (see `tintenkrake.tsx`).
- The hero is drawn back to front: `umhang` (cape), `haar` (hair behind the head), `koerper`, arms, `kopf`. A layer
  that must sit elsewhere in the order but move with another part sets `wie: '<part id>'` and the same pivot (05.12.2026:
  back hair inside the head drawing lay over shoulders and arms). Hair `hinten` goes behind body and arms, `vorn` over
  the face.
