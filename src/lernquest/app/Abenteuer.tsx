// The map's cards for the story and the hero's path (23.12.2026): only when there is something to do, and never both the
// same nudge twice a day – a chapter that has to wait shows nothing.
import { pfadOffen } from '../pfad';
import { questLage, QUESTS, type Quest } from '../quests';
import { heldenstufe, mitZahl } from '../rules';
import type { Stand } from '../types';
import { Nebelgeist } from '../figuren/dorfneu';
import { SymbolStufe } from '../figuren/symbole';
import './dorfzwei.css';

export function AbenteuerKarten({ stand, tag, onQuest, onPfad }: { stand: Stand; tag: string; onQuest: (q: Quest) => void; onPfad: () => void }) {
  const stufe = heldenstufe(stand.xp).stufe;
  const lage = questLage(stand, stufe, tag);
  const offen = pfadOffen(stand.pfad ?? 1, stufe).stufen.length;
  return (
    <>
      {lage.art === 'bereit' && (
        <button type="button" className="lqd-abenteuer lqd-abenteuer-quest" onClick={() => onQuest(lage.quest)}>
          <span className="lqd-abenteuer-bild" aria-hidden>
            <Nebelgeist laune={QUESTS.indexOf(lage.quest) < 6 ? 'duester' : 'unsicher'} />
          </span>
          <span>
            <small>Geschichte · Kapitel {QUESTS.indexOf(lage.quest) + 1}</small>
            <b>{lage.quest.titel}</b>
          </span>
          <i>Los</i>
        </button>
      )}
      {stand.pfad !== undefined && offen > 0 && (
        <button type="button" className="lqd-abenteuer" onClick={onPfad}>
          <SymbolStufe groesse={40} />
          <span>
            <small>Heldenpfad · Stufe {stufe}</small>
            <b>{mitZahl(offen, 'Belohnung wartet', 'Belohnungen warten')}</b>
          </span>
          <i>Holen</i>
        </button>
      )}
    </>
  );
}
