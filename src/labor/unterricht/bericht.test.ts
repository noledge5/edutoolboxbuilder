import { describe, expect, it } from 'vitest';
import { berichtText, bytes, zahl, type BerichtDaten } from './bericht';
import { fliesstext, fliesstextText, Messung, perzentil } from './messung';
import { antwortenLesen, beantwortet, PRUEFLISTE } from './pruefliste';
import { bereinigt, STANDARD, wahlText } from './varianten';
import { STIFT_STANDARD } from './speicher';

const daten = (extra: Partial<BerichtDaten> = {}): BerichtDaten => ({
  datum: new Date(2026, 11, 14, 17, 5),
  stand: { sha: 'a6e2169', date: '2026-12-14T15:20:00+01:00' },
  blatt: 'eigenes',
  wahl: { anordnung: 'buehne', leiste: 'seitenleiste' },
  finger: false,
  antworten: { 33: { antwort: 'ja' }, 34: { antwort: 'teils', notiz: 'Dreieck gut.\nDas Quadrat wurde ein Rechteck.' } },
  geraet: {
    ua: 'Mozilla/5.0 (iPad; CPU OS 18_2 like Mac OS X)',
    bildschirm: { b: 1180, h: 820 },
    dpr: 2,
    fenster: { b: 1180, h: 820 },
    quer: true,
    homeBildschirm: true,
    speicher: { dauerhaft: true, belegt: 3_200_000, gesamt: 2_100_000_000 },
  },
  stift: { stiftGesehen: true, druck: { min: 0.04, max: 0.97 }, neigung: true, hoehenwinkel: { min: 24.2, max: 88 }, gebuendelt: 2.14, vorhersage: true, bildzeit: { p50: 8.33, p95: 16.7 }, kontakt: { p50: 41.6, max: 58 }, verworfen: { anzahl: 2, p50: 140.4, min: 125 }, zweiFinger: 3 },
  fliesstext: fliesstext(1.456, 820),
  striche: 42,
  pdfSeiten: 12,
  tippen: { tastatur: 398, hardware: 14, scribble: 3 },
  eingaben: 5,
  textfelder: 3,
  bilder: 2,
  fotoseiten: 1,
  tafeln: 3,
  leiste: { formen: { linie: 4, ellipse: 2, rechteck: 1, vieleck: 3, pfeil: 5 }, baender: 3, bandAuf: 6, alleBaender: 1, geleert: 2, textfelder: 4, bilder: 5, menue: 9, lasso: { auswahlen: 7, bewegt: 4, eingefuegt: 2 }, bildtools: { zuschnitt: 3, spiegeln: 1, deckkraft: 2, rahmen: 4, ebene: 1, ersetzt: 1 } },
  einstellung: { ...STIFT_STANDARD, stiftFarbe: 'tuerkis', stiftBreite: 2.4, glaettung: 70, stabil: 25, markerFarbe: 'pink', markerGlaettung: 0, bandFarbe: 'schwarz', bandMuster: 'karo', bandBreite: 52, textFarbe: 'rot', textGroesse: 130, textSchrift: 'hand', textFett: true, textMitte: true, laserFarbe: 'gruen', laserSpur: 1500 },
  baender: 2,
  ...extra,
});

describe('Bericht', () => {
  it('enthält Datum, Stand, Wahl, jede Frage mit Plannummer und Notiz und die Gerätedaten', () => {
    const t = berichtText(daten());
    expect(t).toContain('Datum: 14.12.2026, 17:05');
    expect(t).toContain('Laborstand: a6e2169 vom 14.12.2026');
    expect(t).toContain('Labor Unterricht, Etappe 9: Bericht');
    expect(t).toContain('Blatt: eigenes');
    expect(t).toContain('Gewählt: Anordnung Bühne, Leiste Seitenleiste, Werkzeuge Alle in der Leiste, Stabilisierung Schnur, Tippen Im Blatt');
    expect(t).toContain('Mit dem Finger schreiben: aus');
    expect(t).toMatch(/^1\. Bild wählen, ein Bild antippen und „Zuschneiden“.* \(Plan 33\): ja$/m);
    expect(t).toMatch(/^2\. Am Bild „Mehr“.* \(Plan 34\): teils$/m);
    expect(t).toMatch(/^3\. Ein Bild verschieben.* \(Plan 35\): offen$/m);
    // each stage asks only its new items (21.12.: "die alten Auswahlmöglichkeiten aus dem Labor löschen")
    expect(t).not.toMatch(/Plan (2\d|3[0-2])\b/);
    expect(t).toContain('   Notiz: Dreieck gut.\n   Das Quadrat wurde ein Rechteck.');
    // the items confirmed on 21.12. are no longer asked
    expect(t).not.toContain('Verzögerung beim Schreiben an wie in GoodNotes?');
    for (const zeile of [
      'Browser: Mozilla/5.0 (iPad; CPU OS 18_2 like Mac OS X)',
      'Bildschirm: 1180 × 820, Pixeldichte 2',
      'Fenster: 1180 × 820, quer',
      'Home-Bildschirm-App: ja',
      'Fließtext jetzt: 22 px = 1/38 der Bildschirmhöhe (Ziel: mindestens 1/38)',
      'Stift gesehen: ja',
      'Druck: 0,04 bis 0,97',
      'Neigung gesehen: ja (Höhenwinkel 24° bis 88°)',
      'Punkte je Bewegung (gebündelt): 2,1 im Schnitt',
      'Vorhergesagte Punkte: ja',
      'Bildzeit beim Schreiben: 8,3 ms im Median, 16,7 ms bei 95 %',
      'Fingerkontakt: 42 px im Median, höchstens 58 px',
      'Als Handballen übergangen: 2 (140 px im Median, ab 125 px)',
      'Zoomen mit zwei Fingern begonnen: 3 Mal',
      'Bildschirmtastatur: bis 398 px hoch',
      'Tasten ohne Bildschirmtastatur (Hardware-Tastatur): 14',
      'Mit dem Pencil in Felder geschrieben (Scribble): 3 Mal',
      'Felder mit getipptem Text: 5',
      'Textfelder: 3 auf den Seiten, 4 angelegt, neue Mittel',
      'Bilder: 2 auf den Seiten, 5 eingefügt, 1 Fotoseiten',
      'Lasso: 7 Auswahlen, 4 verschoben oder skaliert, 2 eingefügt; Tafeln: 3',
      'Bildtools: 3 zugeschnitten, 1 gespiegelt, Deckkraft 2, Rahmen 4, Ebene 1, 1 ersetzt',
      'Stift jetzt: Türkis, 0,63 mm, Glättung 70 %, Stabilisierung 25 %, Formen gerade ziehen an',
      'Marker jetzt: Pink, 4,50 mm, Glättung aus, Stabilisierung aus',
      'Band jetzt: Streifen 13,75 mm, einrasten an, Schwarz, Karo',
      'Text jetzt: Rot, 130 %, Schrift Handschrift, fett, zentriert, Autokorrektur aus',
      'Laser jetzt: Punkt, Spur 1,5 s, Grün, Größe 100 %',
      'Radierer jetzt: 22 px, alles, Bänder mit, 2 Mal Seite geleert',
      'Formen gerade gezogen: 4 Linien, 2 Kreise oder Ellipsen, 1 Rechtecke, 3 Dreiecke, schräge Rechtecke oder Vielecke, 5 Pfeile',
      'Abdeckband: 3 gelegt, 2 auf den Seiten, 6 Mal auf- oder zugedeckt, 1 Mal alle auf einmal',
      'Menüs der Leiste geöffnet: 9 Mal',
      'Striche: 42',
      'PDF-Seiten geöffnet: 12',
      'Speicher dauerhaft: ja',
      'Speicher belegt: 3,2 MB von 2,1 GB',
    ])
      expect(t).toContain(zeile);
    expect(t.split('\n').filter((z) => /^\d+\. /.test(z))).toHaveLength(PRUEFLISTE.length);
  });

  it('sagt ehrlich, was nicht gemessen wurde', () => {
    const t = berichtText(
      daten({
        stift: { stiftGesehen: false, druck: null, neigung: false, hoehenwinkel: null, gebuendelt: null, vorhersage: false, bildzeit: null, kontakt: null, verworfen: null, zweiFinger: 0 },
        geraet: { ...daten().geraet, speicher: null, dpr: 1.5 },
        stand: { sha: '', date: '' },
        tippen: { tastatur: null, hardware: 0, scribble: 0 },
      }),
    );
    expect(t).toContain('Bildschirmtastatur: nicht gesehen');
    expect(berichtText(daten({ einstellung: { ...STIFT_STANDARD, stiftFarbe: '#12ab34', glaettung: 0, formen: false, bandForm: 'flaeche', bandFarbe: '#abcdef' } }))).toContain('Stift jetzt: eigene Farbe #12ab34, 0,63 mm, Glättung aus, Stabilisierung aus, Formen gerade ziehen aus');
    expect(berichtText(daten({ einstellung: { ...STIFT_STANDARD, bandForm: 'flaeche', bandFarbe: '#abcdef' } }))).toContain('Band jetzt: Fläche, eigene Farbe #abcdef, Streifen');
    expect(berichtText(daten({ einstellung: { ...STIFT_STANDARD, laserArt: 'spot', radiererNur: 'marker', textKursiv: true, textKorrektur: true } }))).toMatch(/Laser jetzt: Spotlight, Rot, Größe 100 %[\s\S]*Radierer jetzt: 22 px, nur Marker/);
    expect(berichtText(daten({ einstellung: { ...STIFT_STANDARD, textKursiv: true, textKorrektur: true } }))).toContain('Text jetzt: Blau, 100 %, Schrift Blatt, kursiv, linksbündig, Autokorrektur an');
    expect(berichtText(daten({ einstellung: { ...STIFT_STANDARD, laserSpur: 0 } }))).toContain('Laser jetzt: Punkt, Spur aus, Rot');
    expect(t).toContain('Laborstand: unbekannt\n');
    expect(t).toContain('Pixeldichte 1,50');
    expect(t).toContain('Druck: nicht gemessen');
    expect(t).toContain('Bildzeit beim Schreiben: nicht gemessen');
    expect(t).toContain('Fingerkontakt: nicht gemessen');
    expect(t).toContain('Speicher dauerhaft: unbekannt');
    expect(t).toContain('Speicher belegt: unbekannt');
  });

  it('schreibt Zahlen und Größen deutsch', () => {
    expect(zahl(2.25, 1)).toBe('2,3');
    expect(bytes(512)).toBe('512 Byte');
    expect(bytes(4_500)).toBe('5 KB');
    expect(bytes(12_345_678)).toBe('12,3 MB');
  });
});

describe('Messung', () => {
  it('bildet Perzentile nach Rang', () => {
    expect(perzentil([], 0.5)).toBeNull();
    expect(perzentil([5, 1, 3, 2, 4], 0.5)).toBe(3);
    expect(perzentil(Array.from({ length: 100 }, (_, i) => i + 1), 0.95)).toBe(95);
  });

  it('sammelt Druck, Neigung, gebündelte Punkte und Bildzeiten', () => {
    const m = new Messung(true);
    expect(m.daten().stiftGesehen).toBe(false);
    m.stift({ pressure: 0.2, tiltX: 0, tiltY: 0, altitudeAngle: Math.PI / 4 });
    m.stift({ pressure: 0.8 });
    m.bewegung(2);
    m.bewegung(3);
    for (const ms of [8, 8, 9, 16, 8]) m.bild(ms);
    m.bild(5000);
    const d = m.daten();
    expect(d.druck).toEqual({ min: 0.2, max: 0.8 });
    expect(d.neigung).toBe(true);
    expect(d.hoehenwinkel?.min).toBeCloseTo(45);
    expect(d.gebuendelt).toBe(2.5);
    expect(d.bildzeit).toEqual({ p50: 8, p95: 16 });
    expect(d.kontakt).toBeNull();
  });

  it('zählt Formen, Bänder und Menüs der Leiste', () => {
    const m = new Messung(false);
    m.form('linie');
    m.form('linie');
    m.form('rechteck');
    m.form('vieleck');
    m.form('pfeil');
    m.lassoAuswahl();
    m.lassoAuswahl();
    m.lassoBewegt();
    m.lassoEingefuegt();
    m.bildtool('zuschnitt');
    m.band();
    m.bandAuf();
    m.bandAuf();
    m.menue();
    m.alleBaender();
    m.geleert();
    m.textfeld();
    m.bildEingefuegt();
    m.bildEingefuegt();
    expect(m.leistendaten()).toEqual({ formen: { linie: 2, ellipse: 0, rechteck: 1, vieleck: 1, pfeil: 1 }, baender: 1, bandAuf: 2, alleBaender: 1, geleert: 1, textfelder: 1, bilder: 2, menue: 1, lasso: { auswahlen: 2, bewegt: 1, eingefuegt: 1 }, bildtools: { zuschnitt: 1, spiegeln: 0, deckkraft: 0, rahmen: 0, ebene: 0, ersetzt: 0 } });
  });

  it('sammelt die Größe der Fingerkontakte', () => {
    const m = new Messung(false);
    for (const g of [0, 38, 44, 41, 57]) m.beruehrung(g);
    expect(m.daten().kontakt).toEqual({ p50: 41, max: 57 });
  });

  it('misst den Fließtext am Bildschirm gegen das Ziel 1/38', () => {
    expect(fliesstext(1, 820)).toMatchObject({ px: 15, ok: false });
    expect(fliesstext(1.5, 820).ok).toBe(true);
    // 21,55 px is 1/38,05: shown as 1/38, so it counts as reached
    expect(fliesstext(21.55 / 15, 820)).toMatchObject({ ok: true });
    expect(fliesstextText(fliesstext(21.55 / 15, 820))).toContain('= 1/38 ');
    expect(fliesstext(20.9 / 15, 820).ok).toBe(false);
  });
});

describe('Prüfliste und Wahl', () => {
  it('liest gespeicherte Antworten nachsichtig', () => {
    // answers to items taken out of the lab (1 to 29) and unknown ones are left out
    const a = antwortenLesen({ 1: { antwort: 'ja' }, 24: { antwort: 'ja' }, 30: { antwort: 'ja' }, 32: { antwort: 'nein' }, 33: { antwort: 'vielleicht', notiz: '  ' }, 34: { antwort: 'nein', notiz: 'eckig' }, 99: { antwort: 'ja' } });
    expect(a).toEqual({ 34: { antwort: 'nein', notiz: 'eckig' } });
    expect(beantwortet(a)).toBe(1);
    expect(antwortenLesen({ 35: { notiz: 'gut' } })).toEqual({ 35: { notiz: 'gut' } });
    expect(beantwortet({ 35: { notiz: 'gut' } })).toBe(0);
    expect(PRUEFLISTE.map((p) => p.plan)).toEqual([33, 34, 35, 36, 37, 38]);
    expect(antwortenLesen('x')).toEqual({});
  });

  it('ergänzt eine unvollständige Wahl mit dem Standard', () => {
    expect(bereinigt({ anordnung: 'buehne', leiste: 'quer', werkzeuge: 'mehr', stabil: 'nachlauf', fremd: 'x' })).toEqual({ anordnung: 'buehne', leiste: 'schwebend', werkzeuge: 'mehr', stabil: 'nachlauf', tippen: 'im-blatt' });
    expect(bereinigt(null)).toEqual(STANDARD);
    expect(wahlText(STANDARD)).toBe('Anordnung Reihe, Leiste Schwebend, Werkzeuge Alle in der Leiste, Stabilisierung Schnur, Tippen Im Blatt');
  });
});
