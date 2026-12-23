// The status row at the top (Oberfläche neu, 27.11.2026): hero, level with its bar, coins, offline and the menu.
import { useCallback, useState, type ReactNode } from 'react';
import { SymbolOffline, SymbolStufe, SymbolZahnrad } from '../figuren/symbole';
import { heldenstufe, titel } from '../rules';
import { AUSSCHNITT_KOPF, AvatarBild } from './avatar';
import { Muenzen } from './Held';
import { MenueBlatt } from './Menue';
import { ruhigAn, setzeRuhig, setzeTon, tonAn, type Daten } from './speicher';

export function Kopf({ daten, offline, onSignOut, extra }: { daten: Daten; offline: boolean; onSignOut: () => void; extra?: ReactNode }) {
  const [menu, setMenu] = useState(false);
  // The menu (decided in the Varianten-Labor 05.12.2026): a gear at the right of the top bar (the hero picture opens it
  // too) and a sheet from below with hero, level, switches and "Abmelden" – before, a small list behind the picture.
  const menuZu = useCallback(() => setMenu(false), []);
  const [tonOn, setTonOn] = useState(tonAn);
  const [ruhigOn, setRuhigOn] = useState(ruhigAn);
  const h = heldenstufe(daten.stand.xp);
  return (
    <header className="lq-kopf">
      <button type="button" className="lq-avatar" aria-label="Menü" aria-expanded={menu} aria-haspopup="dialog" onClick={() => setMenu(!menu)}>
        <AvatarBild avatar={daten.stand.avatar} ausschnitt={AUSSCHNITT_KOPF} className="lq-avatar-bild" />
      </button>
      {/* One status row (Oberfläche neu, 27.11.2026): level badge with its experience bar, coins, offline. */}
      <div className="lq-stats">
        <span
          className="lq-stat lq-stat-stufe"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={h.noetig}
          aria-valuenow={h.drin}
          aria-label={`Heldenstufe ${h.stufe}, ${titel(h.stufe)}: ${h.drin} von ${h.noetig} Erfahrung bis Stufe ${h.stufe + 1}`}
        >
          <span className="lq-stufe-abzeichen" aria-hidden>
            <SymbolStufe groesse={32} />
            <b>{h.stufe}</b>
          </span>
          <span className="lq-xp" aria-hidden>
            <span style={{ width: `${(100 * h.drin) / h.noetig}%` }} />
          </span>
        </span>
        <Muenzen n={daten.stand.muenzen} zaehlen />
        {extra}
        {offline && (
          <span className="lq-stat lq-stat-offline" role="status" title="Offline – deine Runden werden später gesendet.">
            <SymbolOffline groesse={28} />
            <span className="lq-unsichtbar">Offline – deine Runden werden später gesendet.</span>
          </span>
        )}
      </div>
      <button type="button" className="lq-zahnrad" aria-label="Menü und Einstellungen" aria-expanded={menu} aria-haspopup="dialog" onClick={() => setMenu(!menu)}>
        <SymbolZahnrad groesse={30} />
      </button>
      {menu && (
        <MenueBlatt
          daten={daten}
          tonAn={tonOn}
          setTon={(an) => {
            setzeTon(an);
            setTonOn(an);
          }}
          ruhigAn={ruhigOn}
          setRuhig={(an) => {
            setzeRuhig(an);
            setRuhigOn(an);
          }}
          onSignOut={onSignOut}
          onClose={menuZu}
        />
      )}
    </header>
  );
}
