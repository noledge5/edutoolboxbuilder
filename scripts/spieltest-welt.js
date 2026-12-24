// A child in the middle of the year for `npm run spieltest` and the walkthrough: three subjects, regions with many stations
// in every state (three stars, faded, current, open, locked), a beaten guard, a waiting chest. Run after spieltest-daten.js.
(() => {
  const d = JSON.parse(localStorage.getItem('lernquest:daten'));
  const tag = Math.floor(Date.now() / 86400000);
  const vorlage = [...d.pakete.s1.uebungen.filter((u) => u.art !== 'punkt'), ...d.pakete.s2.uebungen];
  const englisch = d.pakete.e1.uebungen;
  const REGIONEN = [
    ['Geographie', 'm-e1', 1, 'Unser Planet Erde', ['Himmelsrichtungen', 'Kontinente und Ozeane', 'Das Gradnetz', 'Karten lesen', 'Arbeiten mit dem Atlas'], 5],
    ['Geographie', 'm-e2', 2, 'Wetter und Klima', ['Temperatur messen', 'Niederschlag', 'Klimadiagramme auswerten', 'Klimazonen der Erde', 'Wüsten', 'Leben am Polarkreis'], 3],
    ['Geographie', 'm-e3', 3, 'Landwirtschaft in Baden-Württemberg', ['Vom Acker auf den Teller', 'Viehhaltung', 'Sonderkulturen am Oberrhein'], 0],
    ['Englisch', 'm-en1', 1, 'Welcome to school', ['At school', 'My timetable', 'My friends'], 2],
    ['Englisch', 'm-en2', 2, 'My family', ['Family tree', 'At home'], 1],
    ['Mathematik', 'm-m1', 1, 'Natürliche Zahlen', ['Zahlenstrahl', 'Runden', 'Große Zahlen'], 1],
  ];
  const pakete = {}, bestwerte = {}, leitner = {};
  for (const [fach, id, nummer, titel, stationen, fertig] of REGIONEN) {
    const stunden = stationen.map((t, i) => ({ nummer: i + 1, titel: t }));
    // locked: the class has not had them yet, so the packet is not there
    const da = Math.min(stationen.length, fertig + 2 + (nummer === 3 ? -1 : 0));
    for (let i = 0; i < da; i++) {
      const stunde = `${id}-${i + 1}`;
      const n = [12, 10, 15][i % 3];
      const uebungen = Array.from({ length: n }, (_, k) => ({ ...(fach === 'Englisch' ? englisch[(k + i) % englisch.length] : vorlage[(k + i * 3) % vorlage.length]), id: `u${k}` }));
      pakete[stunde] = { format: 'lernquest-paket', v: 1, stunde, nummer: i + 1, titel: stationen[i], modul: { id, nummer, titel, icon: '', stunden }, fach, ...(fach === 'Englisch' ? { lang: 'en', bilder: d.pakete.e1.bilder } : {}), uebungen, kann: [`${stationen[i]}: das Wichtigste nennen`] };
      if (i < fertig) bestwerte[stunde] = i % 3 === 1 ? [100, 60, 80] : [100, 100, 100];
      if (i === fertig) bestwerte[stunde] = [80];
      if (i <= fertig) for (const u of uebungen) leitner[`${stunde}/${u.id}`] = [1 + ((i + u.id.length) % 4), tag + (i === 1 && nummer === 2 ? -1 : 3 + (i % 5))];
    }
  }
  d.stand = { ...d.stand, xp: 2400, muenzen: 640, truhen: 1, sterneRest: 2, bestwerte, leitner, waechter: ['m-e1'], ...(window.__stand || {}) };
  d.pakete = pakete;
  localStorage.setItem('lernquest:daten', JSON.stringify(d));
})();
