// The Materialpool of a module (CONTEXT.md): files and links to the topic (pictures, audio, PDFs) and the lessons taken
// out of the order. Files come by „Datei ablegen …“ or by dropping them here; a picture, an audio file or a link goes
// into a lesson as a block („In eine Stunde …“).
import { useRef, useState, type DragEvent, type ReactNode } from 'react';
import { BetweenHorizontalStart, Download, ExternalLink, FileText, Headphones, Image as ImageIcon, Link2, MoreHorizontal, Plus, Trash2 } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Icon } from '../icons';
import { Menu } from '../editor/TopBar';
import { useDialog } from '../ui/useDialog';
import { AudioPlayer } from '../ui/AudioPlayer';
import { getImage } from '../storage/db';
import { useImageUrl } from '../storage/images';
import { linkMaterial, storeMaterialFile } from '../storage/files';
import { safeFileName } from '../storage/backup';
import { blockFor, KIND_LABELS, MAX_FILE_BYTES, materialMeta, materialOf, sizeLabel } from './material';
import type { Lesson, Material, MaterialKind, Module } from './types';

const ICONS: Record<MaterialKind, LucideIcon> = { bild: ImageIcon, audio: Headphones, pdf: FileText, link: Link2 };
const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));
/** What the file input takes (Safari needs the endings for some audio files). */
const ACCEPT = 'image/*,audio/*,application/pdf,.pdf,.mp3,.m4a,.aac,.wav,.ogg';

interface MaterialPoolProps {
  module: Module;
  /** The module's lessons in order, for „In eine Stunde …“. */
  lessons: Lesson[];
  /** Lessons taken out of the order (they lie in the pool too) and their list. */
  takenOut: number;
  children?: ReactNode;
  /** Changes the material as one step of „Rückgängig“ (`update` gets the material as it is then). */
  onChange(update: (material: Material[]) => Material[], text: string, key?: string): void;
  /** Puts the block of a picture, an audio file or a link at the end of a lesson and opens it. */
  onInsert(x: Material, lesson: Lesson): void;
}

export function MaterialPool({ module, lessons, takenOut, children, onChange, onInsert }: MaterialPoolProps) {
  const material = materialOf(module);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState('');
  const [over, setOver] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [inserting, setInserting] = useState<Material | null>(null);
  const total = material.length + takenOut;

  const addFiles = async (files: File[]) => {
    if (!files.length) return;
    setBusy(files.length === 1 ? `„${files[0].name}“ wird abgelegt …` : `${files.length} Dateien werden abgelegt …`);
    const added: Material[] = [];
    const failed: string[] = [];
    for (const f of files) {
      try {
        added.push(await storeMaterialFile(f));
      } catch (e) {
        failed.push(errorText(e));
      }
    }
    setBusy('');
    if (added.length) onChange((m) => [...m, ...added], added.length === 1 ? `„${added[0].name}“ abgelegt` : `${added.length} Dateien abgelegt`);
    if (failed.length) window.alert(failed.join('\n'));
  };
  const hasFiles = (e: DragEvent) => [...e.dataTransfer.types].includes('Files');

  return (
    <section
      className={'mod-pool' + (over ? ' is-over' : '')}
      aria-labelledby="mod-pool-h"
      onDragOver={(e) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        setOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
      }}
      onDrop={(e) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        setOver(false);
        void addFiles([...e.dataTransfer.files]);
      }}
    >
      <div className="mod-pool-head">
        <h2 id="mod-pool-h" className="mod-h3">
          Materialpool {total > 0 && <span className="mod-tab-count">{total}</span>}
        </h2>
        <div className="mod-pool-tools">
          <button type="button" className="btn btn-secondary ui-btn" onClick={() => input.current?.click()} disabled={!!busy}>
            <Icon icon={Plus} />
            Datei ablegen …
          </button>
          <button type="button" className="btn btn-secondary ui-btn" onClick={() => setLinkOpen(true)}>
            <Icon icon={Link2} />
            Link ablegen …
          </button>
        </div>
      </div>
      <p className="mod-hint">
        {total
          ? 'Was zum Thema gehört, aber (noch) keine Stunde ist. Bilder, Audio und Links kommen mit „In eine Stunde …“ als Baustein in eine Stunde; Audio spielt dort und auf den Folien.'
          : `Bilder, Audio (z. B. die Hörtexte des Lehrwerks), PDFs und Links zum Thema, bis ${sizeLabel(MAX_FILE_BYTES)} je Datei. Hierher ziehen oder „Datei ablegen …“. Herausgenommene Stunden liegen auch hier.`}
      </p>
      {busy && (
        <p className="mod-pool-busy" role="status">
          {busy}
        </p>
      )}
      {material.length > 0 && (
        <ul className="mod-pool-list" aria-label="Dateien und Links">
          {material.map((x) => (
            <MaterialRow
              key={x.id}
              x={x}
              onRename={(name) => onChange((m) => m.map((y) => (y.id === x.id ? { ...y, name } : y)), `„${name || KIND_LABELS[x.kind]}“ umbenannt`, `name:${x.id}`)}
              onInsert={blockFor(x) && lessons.length ? () => setInserting(x) : undefined}
              onRemove={() => onChange((m) => m.filter((y) => y.id !== x.id), `„${x.name}“ aus dem Materialpool genommen`)}
            />
          ))}
        </ul>
      )}
      {children}
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        multiple
        hidden
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = '';
          void addFiles(files);
        }}
      />
      {linkOpen && (
        <LinkDialog
          onAdd={(x) => {
            onChange((m) => [...m, x], `Link „${x.name}“ abgelegt`);
            setLinkOpen(false);
          }}
          onClose={() => setLinkOpen(false)}
        />
      )}
      {inserting && (
        <InsertDialog
          x={inserting}
          lessons={lessons}
          onInsert={(l) => {
            setInserting(null);
            onInsert(inserting, l);
          }}
          onClose={() => setInserting(null)}
        />
      )}
    </section>
  );
}

function MaterialRow({ x, onRename, onInsert, onRemove }: { x: Material; onRename(name: string): void; onInsert?(): void; onRemove(): void }) {
  const file = useImageUrl(x.file);
  const url = x.kind === 'link' ? x.url : file.status === 'ready' ? file.url : '';
  const missing = x.kind !== 'link' && file.status === 'missing';
  const download = async () => {
    const blob = await getImage(x.file).catch(() => undefined);
    if (!blob) return window.alert('Die Datei ist nicht auf diesem Gerät.');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    const ending = /\/(mpeg)$/.test(x.type) ? 'mp3' : x.type.split('/')[1]?.replace(/^x-/, '') || 'bin';
    a.download = `${safeFileName(x.name) || 'Datei'}.${x.kind === 'pdf' ? 'pdf' : ending}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
  };
  return (
    <li className={`prow mrow is-${x.kind}`}>
      <span className="mrow-icon" aria-hidden="true">
        {x.kind === 'bild' && url ? <img src={url} alt="" /> : <Icon icon={ICONS[x.kind]} size={20} />}
      </span>
      <div className="prow-main">
        <input className="input is-quiet mrow-name" aria-label={`Name: ${KIND_LABELS[x.kind]}`} value={x.name} onChange={(e) => onRename(e.target.value)} />
        <span className="prow-meta">{missing ? `${materialMeta(x)} · noch nicht auf diesem Gerät` : materialMeta(x)}</span>
        {x.kind === 'audio' && !missing && <AudioPlayer id={x.file} size="bar" className="mrow-audio" />}
      </div>
      <div className="prow-actions">
        {x.kind !== 'audio' && url && (
          <a className="btn btn-secondary ui-btn" href={url} target="_blank" rel="noopener noreferrer">
            <Icon icon={ExternalLink} />
            Öffnen
          </a>
        )}
        {onInsert && (
          <button type="button" className="btn btn-secondary ui-btn" onClick={onInsert}>
            <Icon icon={BetweenHorizontalStart} />
            In eine Stunde …
          </button>
        )}
        <Menu
          label="Mehr"
          icon={MoreHorizontal}
          className="lrow-more"
          items={[
            ...(x.kind !== 'link' && !missing ? [{ label: 'Herunterladen', icon: Download, onClick: () => void download() }] : []),
            { label: 'Aus dem Materialpool nehmen', icon: Trash2, onClick: onRemove },
          ]}
        />
      </div>
    </li>
  );
}

function LinkDialog({ onAdd, onClose }: { onAdd(x: Material): void; onClose(): void }) {
  useDialog(() => onClose());
  const [url, setUrl] = useState('');
  const [name, setName] = useState('');
  const x = linkMaterial(url, name);
  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <form
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="link-h"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (x) onAdd(x);
        }}
      >
        <div id="link-h" className="dialog-title">
          Link ablegen
        </div>
        <p className="dialog-body">Eine Seite zum Thema, ein Video oder eine Audiodatei im Netz. In einer Stunde wird der Link zum QR-Code.</p>
        <div className="field">
          <label htmlFor="link-url">Adresse</label>
          <input id="link-url" className="input" type="url" inputMode="url" placeholder="https://" value={url} autoFocus onChange={(e) => setUrl(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="link-name">Name (leer: die Adresse)</label>
          <input id="link-name" className="input" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="dialog-actions">
          <button type="button" className="btn btn-secondary ui-btn" onClick={onClose}>
            Abbrechen
          </button>
          <button type="submit" className="btn btn-primary ui-btn" disabled={!x}>
            <Icon icon={Link2} />
            Ablegen
          </button>
        </div>
      </form>
    </div>
  );
}

const INSERT_TEXT: Record<MaterialKind, string> = {
  bild: 'Das Bild kommt als Abbildung',
  audio: 'Die Audiodatei kommt als „Hörverstehen“',
  link: 'Der Link kommt als QR-Code',
  pdf: '',
};

function InsertDialog({ x, lessons, onInsert, onClose }: { x: Material; lessons: Lesson[]; onInsert(l: Lesson): void; onClose(): void }) {
  useDialog(() => onClose());
  // The lesson worked on last is the likeliest one.
  const [id, setId] = useState(() => [...lessons].sort((a, b) => b.updatedAt - a.updatedAt)[0]?.id ?? '');
  const lesson = lessons.find((l) => l.id === id);
  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="insert-h" onClick={(e) => e.stopPropagation()}>
        <div id="insert-h" className="dialog-title">
          „{x.name}“ in eine Stunde
        </div>
        <p className="dialog-body">{INSERT_TEXT[x.kind]} ans Ende der letzten Seite. Die Stunde öffnet sich mit dem neuen Baustein; dort lässt er sich verschieben. Im Materialpool bleibt die Datei.</p>
        <div className="field">
          <label htmlFor="insert-lesson">Stunde</label>
          <select id="insert-lesson" className="input" value={id} onChange={(e) => setId(e.target.value)}>
            {lessons.map((l) => (
              <option key={l.id} value={l.id}>
                Stunde {l.number} · {l.title || 'Ohne Thema'}
              </option>
            ))}
          </select>
        </div>
        <div className="dialog-actions">
          <button type="button" className="btn btn-secondary ui-btn" onClick={onClose}>
            Abbrechen
          </button>
          <button type="button" className="btn btn-primary ui-btn" disabled={!lesson} onClick={() => lesson && onInsert(lesson)}>
            <Icon icon={BetweenHorizontalStart} />
            Einfügen und öffnen
          </button>
        </div>
      </div>
    </div>
  );
}
