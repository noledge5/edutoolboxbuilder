// A made-up class for the Varianten-Labor (05.12.2026): the lab build has no server, so the class page (lq_klasse_ansicht)
// and the village (lq_dorf) would only say „Keine Verbindung“. Invented first names, like the walkthrough's class.
import type { Avatar } from '../teile';

const kind = (name: string, avatar: Avatar, ich = false) => ({ name, avatar, ich });

export const KLASSE_BEISPIEL: Record<string, unknown> = {
  lq_klasse_ansicht: {
    klasse: '5b',
    tage: 9,
    kinder: [
      kind('Mia K.', {}, true),
      kind('Ali', { frisur: 'locken', haut: 3, kleidung: 'kapuzenpulli', kopf: 'kappe' }),
      kind('Bea', { frisur: 'zoepfe', haut: 0, kleidung: 'latzhose' }),
      kind('Can', { frisur: 'kurz', haut: 4, kleidung: 'trikot', kopf: 'wollmuetze' }),
      kind('Dana', { frisur: 'bob', haut: 1, kleidung: 'regenjacke' }),
      kind('Emil', { frisur: 'stacheln', haut: 2, kleidung: 'trikot' }),
      kind('Fiona', { frisur: 'pferdeschwanz', haut: 1, kleidung: 'kapuzenpulli', kopf: 'blumenkranz' }),
      kind('Gül', { frisur: 'lang', haut: 2, kleidung: 'regenjacke' }),
      kind('Hugo', { frisur: 'buerste', haut: 0, kleidung: 'latzhose', kopf: 'stirnband' }),
      kind('Ida', { frisur: 'dutt', haut: 4, kleidung: 'tshirt' }),
      kind('Jona', { frisur: 'afro', haut: 4, kleidung: 'kapuzenpulli' }),
      kind('Kim', { frisur: 'zopf', haut: 3, kleidung: 'trikot', kopf: 'kappe' }),
    ],
  },
  lq_dorf: {
    an: true,
    projekt: { id: 'p1', gebaeude: 'baeckerei', ziel: 1000, stand: 420, belohnung: null, helfer: 5 },
    fertig: [
      { gebaeude: 'brunnen', belohnung: null, fertig: '2026-11-20', stifter: [] },
      { gebaeude: 'bruecke', belohnung: null, fertig: '2026-11-24', stifter: [] },
    ],
    woche: 30,
    haeuser: { an: true, ich: 2, plaetze: [{ stufe: 1 }, { stufe: 2 }, { stufe: 3 }, { stufe: null }, { stufe: 0 }, { stufe: 2 }] },
  },
};

/** In the lab build: answers these server calls with the made-up class, everything else goes on (and fails, no server). */
export function klasseErfinden() {
  const echt = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const antwort = KLASSE_BEISPIEL[url.split('/rpc/')[1] ?? ''];
    if (!antwort) return echt(input, init);
    return Promise.resolve(new Response(JSON.stringify(antwort), { status: 200, headers: { 'Content-Type': 'application/json' } }));
  };
}
