// Working with Claude: download the instructions, then open (or paste) the Stundenpaket Claude made.
import { useMemo, useRef, useState } from 'react';
import { Check, ClipboardCopy, ClipboardPaste, Download, FolderOpen, RotateCcw } from 'lucide-react';
import { Icon } from '../icons';
import { claudeInstructions, INSTRUCTIONS_FILE_NAME } from '../claude/instructions';
import { downloadBlob } from '../storage/backup';
import { extractJson } from '../ai/json';
import { useDialog } from '../ui/useDialog';

interface ClaudeDialogProps {
  onOpenFile(file: File): void;
  onClose(): void;
}

/** Claude's answer copied from the chat may carry a ```json fence, text or a second block around the object (json.ts). */
export function jsonFromPaste(text: string): string {
  const r = extractJson(text);
  if (r.ok) return JSON.stringify(r.value);
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  return start >= 0 && end > start ? text.slice(start, end + 1) : text;
}

export function ClaudeDialog({ onOpenFile, onClose }: ClaudeDialogProps) {
  const input = useRef<HTMLInputElement>(null);
  const [pasted, setPasted] = useState('');
  // The Anleitung as text to read, change and copy for an agent outside the Baukasten; a change holds until the
  // dialog closes, so the next time it is the current Anleitung again.
  const original = useMemo(() => claudeInstructions(), []);
  const [text, setText] = useState(original);
  const [copied, setCopied] = useState<'' | 'kopiert' | 'markiert'>('');
  const area = useRef<HTMLTextAreaElement>(null);

  useDialog(() => onClose());

  const download = () => downloadBlob(new Blob([text], { type: 'text/markdown;charset=utf-8' }), INSTRUCTIONS_FILE_NAME);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied('kopiert');
    } catch {
      // Without access to the clipboard: the whole text marked, ready for ⌘C.
      area.current?.focus();
      area.current?.select();
      setCopied('markiert');
    }
    window.setTimeout(() => setCopied(''), 3000);
  };

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div className="dialog sync-dialog claude-dialog" role="dialog" aria-modal="true" aria-label="Mit KI bauen" onClick={(e) => e.stopPropagation()}>
        <div className="dialog-title">Mit KI bauen</div>

        <div className="sync-step">
          <div className="sync-step-num">1</div>
          <div className="sync-step-text">
            <b>Anleitung für die KI.</b> Sie beschreibt der KI das Dateiformat, alle Bausteine, wie eine Stunde aufgebaut sein soll, und vollständige Beispiele. Du
            kannst sie hier lesen und ändern, dann kopieren (für einen Agenten oder Chat) oder als Datei laden.
          </div>
          <div className="claude-text">
            <textarea ref={area} className="input" aria-label="Anleitung für die KI" rows={10} spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} />
            <div className="claude-text-actions">
              <button type="button" className="btn btn-secondary ui-btn" onClick={copy}>
                <Icon icon={copied === 'kopiert' ? Check : ClipboardCopy} />
                {copied === 'kopiert' ? 'Kopiert' : 'Kopieren'}
              </button>
              <button type="button" className="btn btn-secondary ui-btn" onClick={download}>
                <Icon icon={Download} />
                Als Datei laden
              </button>
              {text !== original && (
                <button type="button" className="btn btn-ghost ui-btn" onClick={() => setText(original)}>
                  <Icon icon={RotateCcw} />
                  Zurücksetzen
                </button>
              )}
              <span className="claude-text-note" role="status">
                {copied === 'markiert'
                  ? 'Der Text ist markiert: mit ⌘C kopieren.'
                  : text !== original
                    ? 'Geändert. Gilt für Kopie und Datei, bis du den Dialog schließt.'
                    : `${text.length.toLocaleString('de-DE')} Zeichen`}
              </span>
            </div>
          </div>
        </div>

        <div className="sync-step">
          <div className="sync-step-num">2</div>
          <div className="sync-step-text">
            <b>Bei Claude oder ChatGPT einrichten.</b> Lege auf claude.ai (oder in ChatGPT) ein Projekt „Arbeitsblätter“ an und lade die Anleitung dort als Projektwissen bzw. Projektdatei hoch. Dann im Projekt z. B. schreiben: „Erstelle ein
            Stundenpaket für Englisch Klasse 5 zum Thema My family, drei Stunden mit Folien, ohne Lehrwerk.“ oder „Erstelle den Jahresplan für Englisch Klasse 5.“ Du kannst PDFs, Fotos alter Arbeitsblätter oder
            ein Stundenpaket aus dem Baukasten anhängen. Hast du die Anleitung früher schon hochgeladen, ersetze sie durch die neue.
          </div>
        </div>

        <div className="sync-step">
          <div className="sync-step-num">3</div>
          <div className="sync-step-text">
            <b>Paket öffnen.</b> Die Datei, die die KI erstellt, hier öffnen oder auf die Übersicht ziehen. Daraus wird ein neues Modul.
          </div>
          <button type="button" className="btn btn-primary ui-btn" onClick={() => input.current?.click()}>
            <Icon icon={FolderOpen} />
            Stundenpaket öffnen …
          </button>
          <input
            ref={input}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) onOpenFile(f);
            }}
          />
        </div>

        <div className="field claude-paste">
          <label htmlFor="claude-paste">Oder den JSON-Text aus dem Chat hier einfügen</label>
          <textarea id="claude-paste" className="input" rows={4} value={pasted} placeholder='{ "format": "arbeitsblatt-baukasten-paket", … }' onChange={(e) => setPasted(e.target.value)} />
          <button
            type="button"
            className="btn btn-secondary ui-btn"
            disabled={!pasted.trim()}
            onClick={() => onOpenFile(new File([jsonFromPaste(pasted)], 'Eingefügt.json', { type: 'application/json' }))}
          >
            <Icon icon={ClipboardPaste} />
            Eingefügtes Paket importieren
          </button>
        </div>

        <p className="sync-tip">
          Aufträge mit dem Zusammenhang aus deinem Jahresplan kopierst du dort, wo du arbeitest: im Jahresplan und im Modul „Mit KI bauen“, im Arbeitsblatt oben „KI“ → „Mit KI bauen“, die Folien danach dort mit „Folien“ (oder im Folien-Editor „Mit KI bauen“).
        </p>
        <p className="sync-tip">
          Ein vorhandenes Modul gibst du der KI zum Überarbeiten über „Modul“ → „Als Stundenpaket sichern“, einen ganzen Jahrgang über „Jahresplan“ → „Als Stundenpaket sichern“.
        </p>
        <div className="dialog-actions">
          <button type="button" className="btn btn-secondary ui-btn" onClick={onClose}>
            Schließen
          </button>
        </div>
      </div>
    </div>
  );
}
