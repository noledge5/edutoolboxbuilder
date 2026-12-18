// „KI-Schlüssel für die Kolleg:innen“ in „Gemeinsam planen“ (plan step B4): share a key with a limit per teacher and
// month, change the limit, lock it; on a colleague's device, whose key it is and what this device spent with it.
import { useEffect, useState } from 'react';
import { KeyRound, Lock } from 'lucide-react';
import { Icon } from '../icons';
import { thisDevice } from '../library/mitschrift';
import { dollars } from './prices';
import { lockKey, sharedKeyOf, shareKey, useSharedKeys } from './shared';
import { useOwnAiSettings } from './useAi';

interface Props {
  subject: string;
  grade: number;
  /** The teacher's name ('' = not set: sharing needs it, so the colleagues know whose key it is). */
  name: string;
  /** After sharing or locking: sync now, so it reaches the colleagues soon. */
  onChanged(): void;
}

export function SharedKeyCard(p: Props) {
  useSharedKeys();
  const own = useOwnAiSettings();
  const here = sharedKeyOf(p.subject, p.grade);
  const mine = !!here && here.shared.from === thisDevice();
  const live = !!here?.shared.key;
  const [key, setKey] = useState('');
  const savedLimit = here?.shared.limit ?? 10;
  const [limit, setLimit] = useState(savedLimit);
  // The saved limit once it is loaded or changed (also by the sync).
  useEffect(() => setLimit(savedLimit), [savedLimit]);
  const [busy, setBusy] = useState(false);
  const act = async (f: () => Promise<void>) => {
    setBusy(true);
    try {
      await f();
      p.onChanged();
    } finally {
      setBusy(false);
    }
  };
  const limitField = (
    <div className="field gm-key-limit">
      <label htmlFor="gm-key-limit">Grenze je Lehrkraft und Monat (Dollar)</label>
      <input id="gm-key-limit" className="input" type="number" min={1} step={1} value={limit} onChange={(e) => setLimit(Math.max(1, Number(e.target.value) || 1))} />
    </div>
  );

  if (live && !mine)
    return (
      <details className="gm-key" open={live}>
        <summary className="gm-key-h">KI-Schlüssel</summary>
        <p className="dialog-body">
          {here!.shared.by || 'Eine Kollegin'} hat einen KI-Schlüssel geteilt, bis {dollars(here!.shared.limit)} je Lehrkraft und Monat.{' '}
          {own ? 'Dieses Gerät nutzt seinen eigenen Schlüssel.' : `Auf diesem Gerät diesen Monat: ${dollars(here!.spent)}.`}
        </p>
      </details>
    );

  if (live && mine)
    return (
      <details className="gm-key" open={live}>
        <summary className="gm-key-h">KI-Schlüssel für die Kolleg:innen</summary>
        <p className="dialog-body">
          Dein Schlüssel ist geteilt, bis {dollars(here!.shared.limit)} je Lehrkraft und Monat. Die Grenze zählt jedes Gerät im Baukasten; eine feste Grenze gibt es nur beim Anbieter.
        </p>
        {limitField}
        <div className="gm-key-actions">
          <button type="button" className="btn btn-secondary ui-btn" disabled={busy || limit === here!.shared.limit} onClick={() => void act(() => shareKey(p.subject, p.grade, here!.shared.key, limit, p.name, thisDevice()))}>
            Grenze speichern
          </button>
          <button
            type="button"
            className="btn btn-secondary ui-btn is-danger"
            disabled={busy}
            onClick={() =>
              window.confirm('Den geteilten Schlüssel sperren? Er verschwindet von den Geräten der Kolleg:innen, sobald sie abgleichen. Ganz sicher ist er erst, wenn du ihn auch beim Anbieter löschst.') &&
              void act(() => lockKey(p.subject, p.grade))
            }
          >
            <Icon icon={Lock} />
            Schlüssel sperren
          </button>
        </div>
      </details>
    );

  const ok = key.trim().length > 20 && p.name.trim().length > 0;
  return (
    <details className="gm-key" open={live}>
      <summary className="gm-key-h">KI-Schlüssel für die Kolleg:innen</summary>
      <p className="dialog-body">
        {here ? 'Der geteilte Schlüssel ist gesperrt. ' : ''}Mit einem geteilten Schlüssel nutzen die Kolleg:innen Claude im Baukasten (Stunde prüfen, Folien, Bilder mit OpenRouter). Am besten ein eigener
        Schlüssel nur dafür, mit Ausgabengrenze beim Anbieter: Dann sperrst du ihn, ohne deinen zu verlieren.
      </p>
      <div className="field">
        <label htmlFor="gm-key">Schlüssel zum Teilen</label>
        <input id="gm-key" className="input" type="password" autoComplete="off" value={key} placeholder="sk-ant-… oder sk-or-…" onChange={(e) => setKey(e.target.value)} />
      </div>
      {limitField}
      <div className="gm-key-actions">
        {own && (
          <button type="button" className="btn btn-secondary ui-btn" onClick={() => setKey(own.key)}>
            Schlüssel dieses Geräts nehmen
          </button>
        )}
        <button type="button" className="btn btn-primary ui-btn" disabled={busy || !ok} title={p.name.trim() ? undefined : 'Erst deinen Namen eintragen'} onClick={() => void act(() => shareKey(p.subject, p.grade, key, limit, p.name, thisDevice()).then(() => setKey('')))}>
          <Icon icon={KeyRound} />
          Schlüssel teilen
        </button>
      </div>
    </details>
  );
}
