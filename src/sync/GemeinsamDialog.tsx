// „Gemeinsam planen“ for a curriculum (subject + grade, ADR 0002): make a code for the colleagues or join with
// theirs, the teacher's name as the others see it, how far the sync of the room got (plan step B3), and leaving again.
import { useState } from 'react';
import { Camera, Check, CloudOff, Copy, LoaderCircle, LogOut, RefreshCw, TriangleAlert, Users } from 'lucide-react';
import { Icon } from '../icons';
import { qrCode } from '../sheet/parts';
import { useDialog } from '../ui/useDialog';
import { SharedKeyCard } from '../ai/SharedKeyCard';
import { statusText } from './AutoSyncPanel';
import type { SyncStatus } from './engine';
import type { Gemeinsam } from './gemeinsam';
import { newCode, readCode, sharedLink } from './keys';
import { QrScanner } from './QrScanner';

interface Props {
  subject: string;
  grade: number;
  /** The name in the settings ('' = not set yet). */
  name: string;
  shared?: Gemeinsam;
  /** The sync of the room (absent until it has started). */
  status?: SyncStatus;
  onRunNow?(): void;
  /** A code from a link (`#/gemeinsam/<code>`). */
  joinCode?: string;
  /** The pairing code of the teacher's own devices, never taken as a shared code. */
  ownCode: string;
  onName(name: string): void;
  /** Joins or makes the room; `name` is the name typed here (saved with it in one step). */
  onShare(code: string, name: string): void;
  onLeave(): void;
  onClose(): void;
}

export function GemeinsamDialog(p: Props) {
  useDialog(() => p.onClose());
  const [name, setName] = useState(p.name);
  const [mode, setMode] = useState<'start' | 'join' | 'scan'>(p.joinCode ? 'join' : 'start');
  const [typed, setTyped] = useState(p.joinCode ?? '');
  const [error, setError] = useState('');
  const what = `${p.subject} ${p.grade}`;
  const nameOk = name.trim().length > 0;
  const keepName = () => {
    if (name.trim() !== p.name) p.onName(name.trim());
  };

  const join = async (text: string) => {
    setError('');
    const code = await readCode(text, 'gemeinsam');
    if (!code) {
      const own = await readCode(text, 'eigen');
      setError(
        own
          ? 'Das ist ein Code für den Abgleich deiner eigenen Geräte (Mac/iPad), nicht für ein gemeinsames Curriculum. Er bleibt bei dir.'
          : 'Der Code stimmt nicht. Prüfe ihn noch einmal (24 Zeichen, Bindestriche sind egal).',
      );
      setMode('join');
      return;
    }
    if (p.ownCode && code.replace(/-/g, '') === p.ownCode.replace(/-/g, '')) return setError('Das ist der Code deiner eigenen Geräte.');
    p.onShare(code, name.trim());
  };

  return (
    <div className="dialog-backdrop" onClick={p.onClose}>
      <div className="dialog gm-dialog" role="dialog" aria-modal="true" aria-labelledby="gm-h" onClick={(e) => e.stopPropagation()}>
        <div id="gm-h" className="dialog-title">
          Gemeinsam planen: {what}
        </div>
        {p.shared ? (
          <>
            <p className="dialog-body">
              Du planst {what} gemeinsam mit Kolleg:innen. Jede Änderung an Jahresplan, Modulen und Stunden gilt für alle; wer für die eigene Klasse abweicht, legt Meine Fassung an.
              Nachbereitung, Meine Fassung, Klassenprofile und Aufträge bleiben bei dir.
            </p>
            <SharedCode code={p.shared.code} subject={p.subject} grade={p.grade} />
            {p.status && p.status.kind !== 'aus' && <RoomStatus status={p.status} onRunNow={p.onRunNow} />}
            <SharedKeyCard subject={p.subject} grade={p.grade} name={p.name} onChanged={() => p.onRunNow?.()} />
          </>
        ) : (
          <p className="dialog-body">
            Mit einem gemeinsamen Code planen Kolleg:innen {what} zusammen: Jahresplan, Module, Stunden und Lernquest-Fragen. Jede Änderung gilt für alle, frühere Fassungen bleiben. Wer für
            die eigene Klasse abweicht, legt Meine Fassung an. Nachbereitung, Meine Fassung, Klassenprofile und Aufträge bleiben privat.
          </p>
        )}
        <div className="field">
          <label htmlFor="gm-name">Dein Name (so sehen dich die Kolleg:innen bei „geändert von“)</label>
          <input id="gm-name" className="input" value={name} placeholder="z. B. Frau Weber" maxLength={40} onChange={(e) => setName(e.target.value)} onBlur={() => p.shared && nameOk && keepName()} />
        </div>
        {!p.shared && mode === 'join' && (
          <div className="field">
            <label htmlFor="gm-code">Code der Kolleg:innen</label>
            <input id="gm-code" className="input pair-input" value={typed} autoFocus={!p.joinCode} placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX" onChange={(e) => setTyped(e.target.value)} />
          </div>
        )}
        {!p.shared && mode === 'scan' && (
          <QrScanner
            onText={(t) => void join(t)}
            onError={(m) => {
              setError(m);
              setMode('join');
            }}
          />
        )}
        {error && (
          <p className="dialog-body gm-error" role="alert">
            {error}
          </p>
        )}
        <div className="dialog-actions">
          {p.shared ? (
            <>
              <button
                type="button"
                className="btn btn-secondary ui-btn is-danger gm-leave"
                onClick={() => window.confirm(`Auf diesem Gerät nicht mehr gemeinsam planen? Module und Stunden von ${what} bleiben hier; Änderungen der Kolleg:innen kommen nicht mehr an.`) && p.onLeave()}
              >
                <Icon icon={LogOut} />
                Nicht mehr gemeinsam
              </button>
              <button
                type="button"
                className="btn btn-primary ui-btn"
                onClick={() => {
                  if (nameOk) keepName();
                  p.onClose();
                }}
              >
                Fertig
              </button>
            </>
          ) : mode === 'start' ? (
            <>
              <button type="button" className="btn btn-secondary ui-btn" disabled={!nameOk} onClick={() => setMode('join')}>
                Ich habe einen Code
              </button>
              <button
                type="button"
                className="btn btn-primary ui-btn"
                disabled={!nameOk}
                onClick={async () => p.onShare(await newCode('gemeinsam'), name.trim())}
              >
                <Icon icon={Users} />
                Code für die Kolleg:innen
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn-secondary ui-btn" onClick={() => setMode(mode === 'scan' ? 'join' : 'scan')}>
                <Icon icon={Camera} />
                {mode === 'scan' ? 'Abtippen' : 'Code scannen'}
              </button>
              <button type="button" className="btn btn-secondary ui-btn" onClick={p.onClose}>
                Abbrechen
              </button>
              <button type="button" className="btn btn-primary ui-btn" disabled={!nameOk || !typed.trim()} onClick={() => void join(typed)}>
                Beitreten
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** How far the sync of the room got, with „Jetzt abgleichen“. */
function RoomStatus({ status, onRunNow }: { status: SyncStatus; onRunNow?(): void }) {
  const icon = status.kind === 'laeuft' ? LoaderCircle : status.kind === 'offline' ? CloudOff : status.kind === 'fehler' ? TriangleAlert : Check;
  return (
    <div className="gm-sync">
      <p className={`auto-sync-status is-${status.kind}`} role="status">
        <span className={status.kind === 'laeuft' ? 'is-spinning' : undefined}>
          <Icon icon={icon} />
        </span>
        {statusText(status)}
      </p>
      {onRunNow && (
        <button type="button" className="btn btn-secondary ui-btn" onClick={onRunNow} disabled={status.kind === 'laeuft'}>
          <Icon icon={RefreshCw} />
          Jetzt abgleichen
        </button>
      )}
    </div>
  );
}

/** The code of the room with its QR code (the link opens the year plan with the code on the colleague's device). */
function SharedCode({ code, subject, grade }: { code: string; subject: string; grade: number }) {
  const link = sharedLink(code, subject, grade);
  const qr = qrCode(link);
  const [copied, setCopied] = useState(false);
  return (
    <div className="pair-card">
      {qr && qr !== 'error' && (
        <svg className="pair-qr" viewBox={`-2 -2 ${qr.size + 4} ${qr.size + 4}`} role="img" aria-label="QR-Code für die Kolleg:innen">
          <rect x={-2} y={-2} width={qr.size + 4} height={qr.size + 4} fill="#fff" />
          <path d={qr.d} fill="#000" />
        </svg>
      )}
      <div className="pair-text">
        <div className="pair-code">{code}</div>
        <p>Die Kolleg:innen scannen den QR-Code mit dem iPad oder öffnen den Link; sonst „Gemeinsam planen“ → „Ich habe einen Code“. Wer den Code hat, sieht und ändert alles in diesem Curriculum.</p>
        <button
          type="button"
          className="btn btn-secondary ui-btn"
          onClick={() =>
            void navigator.clipboard?.writeText(link).then(
              () => setCopied(true),
              () => setCopied(false),
            )
          }
        >
          <Icon icon={Copy} />
          {copied ? 'Link kopiert' : 'Link kopieren'}
        </button>
      </div>
    </div>
  );
}
