// Hash routes, so the browser's back button works and GitHub Pages needs no server rules:
//   #/?fach=Geographie&klasse=9   overview
//   #/modul/<id>                   module (content overview, competence grid)
//   #/stunde/<id>                  worksheet editor
//   #/folien/<id>                  slides of a lesson
//   #/jahresplan?fach=…&klasse=…   year plan of a subject and grade
//   #/figuren?fach=…&klasse=…[&figur=<id>]  Figurenrunde of a curriculum, or the Figurenbogen of one Figur
//   #/auswertung/<id>              results of a task handed out digitally
//   #/lernquest                    Lernquest: classes, unlocking lessons, progress
//   #/koppeln/<code>               pairing link of the automatic sync (opens the overview with the sync dialog)
//   #/gemeinsam/<code>?fach=…&klasse=…  link to join a gemeinsames Curriculum (opens its year plan with the dialog)
import { useSyncExternalStore } from 'react';

export type Route =
  | { view: 'overview'; subject?: string; grade?: number; pair?: string }
  | { view: 'module'; id: string }
  | { view: 'lesson'; id: string }
  | { view: 'slides'; id: string }
  | { view: 'results'; id: string }
  | { view: 'lernquest' }
  | { view: 'plan'; subject: string; grade: number; join?: string }
  | { view: 'figuren'; subject: string; grade: number; figur?: string };

export function parseRoute(hash: string): Route {
  const [path, query = ''] = hash.replace(/^#/, '').split('?');
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  if (parts[0] === 'modul' && parts[1]) return { view: 'module', id: parts[1] };
  if (parts[0] === 'stunde' && parts[1]) return { view: 'lesson', id: parts[1] };
  if (parts[0] === 'folien' && parts[1]) return { view: 'slides', id: parts[1] };
  if (parts[0] === 'auswertung' && parts[1]) return { view: 'results', id: parts[1] };
  if (parts[0] === 'lernquest') return { view: 'lernquest' };
  if (parts[0] === 'koppeln' && parts[1]) return { view: 'overview', pair: parts[1] };
  const q = new URLSearchParams(query);
  const grade = Number(q.get('klasse'));
  if (parts[0] === 'jahresplan' && q.get('fach') && grade > 0) return { view: 'plan', subject: q.get('fach')!, grade };
  if (parts[0] === 'figuren' && q.get('fach') && Number.isInteger(grade) && grade > 0) return { view: 'figuren', subject: q.get('fach')!, grade, ...(q.get('figur') ? { figur: q.get('figur')! } : {}) };
  if (parts[0] === 'gemeinsam' && parts[1] && q.get('fach') && grade > 0) return { view: 'plan', subject: q.get('fach')!, grade, join: parts[1] };
  return { view: 'overview', subject: q.get('fach') ?? undefined, grade: Number.isFinite(grade) && grade > 0 ? grade : undefined };
}

export function routeHash(r: Route): string {
  if (r.view === 'module') return `#/modul/${encodeURIComponent(r.id)}`;
  if (r.view === 'lesson') return `#/stunde/${encodeURIComponent(r.id)}`;
  if (r.view === 'slides') return `#/folien/${encodeURIComponent(r.id)}`;
  if (r.view === 'results') return `#/auswertung/${encodeURIComponent(r.id)}`;
  if (r.view === 'lernquest') return '#/lernquest';
  const q = new URLSearchParams();
  if (r.subject) q.set('fach', r.subject);
  if (r.grade) q.set('klasse', String(r.grade));
  const s = q.toString();
  if (r.view === 'plan') return `#/jahresplan?${s}`;
  if (r.view === 'figuren') {
    if (r.figur) q.set('figur', r.figur);
    return `#/figuren?${q.toString()}`;
  }
  return s ? `#/?${s}` : '#/';
}

export function go(r: Route, replace = false) {
  const hash = routeHash(r);
  if (replace) history.replaceState(null, '', hash);
  else if (location.hash !== hash) location.hash = hash;
  if (replace) window.dispatchEvent(new HashChangeEvent('hashchange'));
}

const subscribe = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => location.hash);
  return parseRoute(hash);
}
