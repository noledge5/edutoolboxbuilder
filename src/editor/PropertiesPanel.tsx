import { memo, useDeferredValue, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Archive, ChevronDown, ClipboardCopy, Copy, File, ListChecks, RefreshCw, Send, Trash2, X } from 'lucide-react';
import { BLOCK_ICONS, Icon } from '../icons';
import { BLOCK_TYPES, SPAN_OPTIONS, type FieldDef } from '../model/blockTypes';
import type { Make } from '../model/daraus';
import { blocksOf, frontOf, getBlock, pageLabel } from '../model/ops';
import { num, str } from '../model/text';
import { SHEET_TYPES, THEMES, VARIANT_OPTIONS, WORK_FORMS } from '../model/themes';
import type { Block, Lang, NameField, SheetType, WorkForm } from '../model/types';
import type { EditorActions, EditorState } from './api';
import { AreaField, AudioField, CompetenceField, IconPickerField, ImageField, IpaAreaField, MoreButton, NumberField, PicsField, PresetField, SegField, TextField } from './fields';
import { GapField } from './GapField';
import { ImageSearchDialog, queryFromCaption } from './ImageSearchDialog';
import type { ImageAspect } from '../ai/images';
import type { LucideIcon } from 'lucide-react';
import { detectSymbol, isSymKey, SYMBOLS, symbolLabel, type SymKey } from '../sheet/symbols';
import { SYMBOL_ICONS } from '../sheet/symbolIcons';

/** What the panel needs of the editor. */
export type PanelApi = EditorActions & Pick<EditorState, 'doc' | 'sel' | 'codeLocked' | 'competences' | 'audios'>;

interface PanelProps {
  api: PanelApi;
  open: boolean;
  compact: boolean;
  onClose(): void;
}

export const PropertiesPanel = memo(function PropertiesPanel({ api: now, open, compact, onClose }: PanelProps) {
  // Choosing a block or writing on the page shows there first, the panel follows a moment later. Not while its own
  // fields are written in: a field that gets its text late loses the cursor.
  const later = useDeferredValue(now);
  const box = useRef<HTMLElement>(null);
  const api = box.current?.contains(document.activeElement) ? now : later;
  const { sel, doc } = api;
  const block = sel?.kind === 'block' ? getBlock(doc, sel.id) : null;
  const page = sel?.kind === 'page' ? doc.pages[sel.p] : null;
  const close = compact && (
    <button type="button" className="iconbtn panel-close" onClick={onClose} title="Schließen" aria-label="Eigenschaften schließen">
      <Icon icon={X} />
    </button>
  );

  return (
    <aside ref={box} className={'panel ed-panel' + (open ? ' is-open' : '')} data-noprint="1" aria-label="Eigenschaften">
      {block ? (
        <BlockProperties api={api} block={block} close={close} />
      ) : page && sel?.kind === 'page' ? (
        <PageProperties api={api} p={sel.p} close={close} />
      ) : sel?.kind === 'blocks' ? (
        <div className="panel-section">
          <PanelHead icon={<Icon icon={ListChecks} />} title={`${sel.ids.length} Bausteine ausgewählt`} close={close} />
          <ul className="panel-list">
            {blocksOf(doc, sel.ids).map((b) => (
              <li key={b.id}>
                <Icon icon={BLOCK_ICONS[b.type]} size={16} />
                {BLOCK_TYPES[b.type].label}
              </li>
            ))}
          </ul>
          <p className="panel-help">In die Ablage, in den Materialpool, Ausschneiden, Duplizieren und Löschen gelten für alle; die Leiste dafür steht oben über der Seite.</p>
          <p className="panel-help">⌘-Klick nimmt einen Baustein dazu oder heraus, ⇧-Klick wählt alle bis dorthin. Esc hebt die Auswahl auf.</p>
        </div>
      ) : (
        <div className="panel-intro">
          <div className="panel-title">Eigenschaften</div>
          <p className="panel-help">Wähle ein Element auf der Seite aus, um Inhalt und Breite zu ändern. Ein Klick auf den Kopf der Seite öffnet Titel, Blatt-Typ und Fußzeile.</p>
          <p className="panel-help">Texte lassen sich auch direkt auf der Seite ändern: Doppelklick, oder ein ausgewähltes Element noch einmal antippen.</p>
          <dl className="ed-keys" aria-label="Tastenkürzel">
            {KEY_HINTS.map(([k, what]) => (
              <div key={k}>
                <dt>
                  {/* "⌘-Klick, ⇧-Klick": one key each, so a narrow panel can break between them. */}
                  {k.split(', ').map((x) => (
                    <kbd key={x}>{x}</kbd>
                  ))}
                </dt>
                <dd>{what}</dd>
              </div>
            ))}
          </dl>
          <p className="panel-help">Auf dem iPad: „Mehrere auswählen“ an einem Baustein. Alle Tastenkürzel: ?</p>
        </div>
      )}
    </aside>
  );
});

/** The shortcuts of the editor, as the panel shows them while nothing is selected. */
const KEY_HINTS: [string, string][] = [
  ['Entf', 'löscht das ausgewählte Element'],
  ['Esc', 'hebt die Auswahl auf'],
  ['⌘D', 'dupliziert'],
  ['Pfeiltasten', 'wählen das nächste Element'],
  ['Alt+Pfeile', 'verschieben es'],
  ['/', 'fügt einen Baustein ein'],
  ['↵', 'bearbeitet den Text auf der Seite; in Listen macht es die nächste Zeile'],
  ['Tab', 'springt beim Schreiben zum nächsten Text'],
  ['1, 2, 3', 'setzt das Niveau'],
  ['⌘-Klick, ⇧-Klick', 'mehrere Bausteine; ⌘A wählt alle'],
  ['⌘C, ⌘V', 'in die Ablage (in der Toolbox), einfügen hinter der Auswahl, auch in einer anderen Stunde'],
];

/** The action symbol of a task: picked from its operator, chosen, or none. Keys with the picture and its word. */
function SymbolField({ label, value, auto, onPick }: { label: string; value: string; auto: SymKey | null; onPick(v: string): void }) {
  const id = useId();
  const key = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const current = value === 'none' || isSymKey(value) ? value : '';
  const options: { v: string; l: string; icon?: LucideIcon }[] = [
    { v: '', l: auto ? `Automatisch: ${symbolLabel(auto, 'de')}` : 'Automatisch', icon: auto ? SYMBOL_ICONS[auto] : undefined },
    ...SYMBOLS.map((s) => ({ v: s.key, l: s.de, icon: SYMBOL_ICONS[s.key] })),
    { v: 'none', l: 'Ohne' },
  ];
  const now = options.find((o) => o.v === current)!;
  // One row while it is as it should be; the fourteen pictures only when another one is wanted.
  return (
    <div className="field">
      <label id={id}>{label}</label>
      <button ref={key} type="button" className={'seg-pill ed-sym-now' + (open ? ' is-open' : '')} aria-expanded={open} aria-describedby={id} onClick={() => setOpen((o) => !o)}>
        {now.icon && <Icon icon={now.icon} size={16} />}
        <span>{now.l}</span>
        <Icon icon={ChevronDown} size={14} />
      </button>
      {open && (
        <div className="ed-sym-grid" role="radiogroup" aria-labelledby={id}>
          {options.map((o) => (
            <button
              key={o.v || 'auto'}
              type="button"
              role="radio"
              aria-checked={current === o.v}
              className={'seg-pill ed-sym-key' + (current === o.v ? ' is-on' : '') + (o.v === '' ? ' is-auto' : '')}
              onClick={() => {
                onPick(o.v);
                setOpen(false);
                key.current?.focus();
              }}
            >
              {o.icon && <Icon icon={o.icon} size={16} />}
              <span>{o.l}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** „Weißt du noch?“: questions from the lessons before, others with every press. */
function RecallField({ recall, current, onPick }: { recall(n: number): string; current: string; onPick(items: string): void }) {
  const [n, setN] = useState(0);
  const found = useMemo(() => recall(0), []); // eslint-disable-line react-hooks/exhaustive-deps -- the lessons before do not change here
  if (!found) return <p className="panel-note">Keine frühere Stunde hat Abruffragen, einen Merksatz oder kurze Aufgaben mit Lösung. Schreib die Fragen selbst.</p>;
  // The next choice that is not what stands there already (a small pool repeats itself).
  const next = () => {
    for (let k = n + 1; k < n + 13; k++) {
      const items = recall(k);
      if (items !== current) {
        setN(k);
        return onPick(items);
      }
    }
  };
  return (
    <div className="field">
      <button type="button" className="btn btn-secondary ui-btn" onClick={next}>
        <Icon icon={RefreshCw} />
        Andere Fragen holen
      </button>
      <p className="panel-note">Aus der letzten Stunde, einer Stunde davor und einem früheren Modul. Was schon einmal dran war, kommt später.</p>
    </div>
  );
}

/** „Daraus machen“: tasks out of this block in one press. */
function MakeField({ api, block }: { api: PanelApi; block: Block }) {
  const all = api.makes(block);
  if (!all.length) return null;
  const row = (label: string, list: Make[]) =>
    list.length > 0 && (
      <div className="field" role="group" aria-label={label}>
        <label>{label}</label>
        <div className="ed-makes">
          {list.map((m) => (
            <button key={m.id} type="button" className="seg-pill" onClick={() => api.make(block.id, m)}>
              <Icon icon={BLOCK_ICONS[m.type]} size={16} />
              {m.label}
            </button>
          ))}
        </div>
      </div>
    );
  return (
    <div className="panel-section">
      {row('Daraus machen, steht dann darunter', all.filter((m) => !m.instead))}
      {row('Umwandeln in', all.filter((m) => m.instead))}
    </div>
  );
}

function PanelHead({ icon, title, close }: { icon: ReactNode; title: string; close: ReactNode }) {
  return (
    <div className="panel-head">
      <div className="panel-head-icon">{icon}</div>
      <div className="panel-title">{title}</div>
      {close}
    </div>
  );
}

interface ImageSearch {
  query: string;
  free: boolean;
  /** Open on "Mit KI erzeugen", with this description. */
  ai?: boolean;
  describe?: string;
  aspect?: ImageAspect;
  pick(file: File, credit: string): void;
}

/** What few tasks need, closed until it is asked for. */
const RARE: Record<string, string> = { sym: 'Symbol', form: 'Sozialform', points: 'Punkte', langPoints: 'Punkte Sprache', competence: 'Kompetenz', tip: 'Tipp' };
/** Opened once, it stays open for the next task. */
let moreOpen = false;

function BlockProperties({ api, block, close }: { api: PanelApi; block: Block; close: ReactNode }) {
  const T = BLOCK_TYPES[block.type];
  const set = (key: string) => (v: string | number) => api.setProp(block.id, key, v);
  const [search, setSearch] = useState<ImageSearch | null>(null);
  const [more, setMore] = useState(moreOpen);
  /** What is set in the closed part, so nothing on the sheet is a riddle. */
  const given = T.fields.flatMap((f) => (RARE[f.key] && str(block.props[f.key]).trim() && str(block.props[f.key]) !== '0' ? [RARE[f.key]] : []));
  const hasSource = T.fields.some((f) => f.key === 'source');
  /** The picture dialog for the block's image: search words, or Claude's description for a picture made with KI. */
  const imageSearch = (ai: boolean): ImageSearch => ({
    query: str(block.props.search).trim() || queryFromCaption(str(block.props.caption)),
    free: false,
    ai,
    describe: str(block.props.describe).trim() || str(block.props.impulse).trim() || queryFromCaption(str(block.props.caption)),
    // The author and licence go into the source line, in the same step as the picture.
    pick: (file, credit) => api.setImage(block.id, file, hasSource ? { source: credit } : {}),
  });
  const field = (f: FieldDef) => {
    if (f.when === 'en' && api.doc.lang !== 'en') return null;
    const v = block.props[f.key];
    switch (f.kind) {
      case 'text':
        return <TextField key={f.key} label={f.label} value={str(v)} onChange={set(f.key)} />;
      case 'area':
        // The text of a cloze: its gaps are made by tapping the words.
        if (f.key === 'text' && (block.type === 'gap' || block.type === 'merksatz'))
          return <GapField key={f.key} value={str(v)} lang={api.doc.lang} onChange={set(f.key)} onWordBank={block.type === 'gap' ? (words) => api.setWordBank(block.id, words) : undefined} />;
        return <AreaField key={f.key} label={f.label} value={str(v)} onChange={set(f.key)} />;
      case 'number':
        return <NumberField key={f.key} label={f.label} value={num(v, f.min)} min={f.min} max={f.max} onChange={set(f.key)} />;
      case 'variant':
        return <SegField key={f.key} label={f.label} value={str(v)} options={VARIANT_OPTIONS} onPick={set(f.key)} />;
      case 'seg':
        return <SegField key={f.key} label={f.label} value={str(v)} options={f.options} onPick={set(f.key)} />;
      case 'image':
        return (
          <ImageField
            key={f.key}
            label={f.label}
            hasImage={!!str(v)}
            onFile={(file) => api.setImage(block.id, file)}
            onRemove={() => set(f.key)('')}
            onSearch={() => setSearch(imageSearch(false))}
            onGenerate={() => setSearch(imageSearch(true))}
          />
        );
      case 'audio':
        return (
          <AudioField
            key={f.key}
            label={f.label}
            value={str(v)}
            options={api.audios}
            note="Spielt im Editor und auf der Folie dazu; die Datei liegt im Materialpool des Moduls. Gedruckt steht der QR-Code des Links unten, falls es einen gibt."
            onPick={(id) => api.setProps(block.id, { audio: id, ...(id && str(block.props.track) === BLOCK_TYPES.listening.defaults.track ? { track: api.audios.find((a) => a.id === id)?.name ?? '' } : {}) })}
            onFile={(file) => api.setAudio(block.id, file)}
          />
        );
      case 'competence':
        return api.codeLocked ? <CompetenceField key={f.key} label={f.label} value={str(v)} competences={api.competences} onChange={set(f.key)} /> : null;
      case 'ipa':
        return <IpaAreaField key={f.key} label={f.label} value={str(v)} onChange={set(f.key)} />;
      case 'symbol':
        return <SymbolField key={f.key} label={f.label} value={str(v)} auto={detectSymbol(str(block.props.prompt), block.type)} onPick={set(f.key)} />;
      case 'pics': {
        const ids = str(v).split('\n');
        const vocab = block.type === 'vocab';
        const names = str(block.props[f.of])
          .split('\n')
          .filter((l) => l.trim())
          .map((l) =>
            vocab
              ? l.split('|')[0].trim()
              : l
                  .split('|')
                  .map((x) => x.trim())
                  .filter(Boolean)
                  .join(' · '),
          );
        // A vocabulary list searches with the word's search words for the picture, else with the English word.
        const queryOf = (i: number) => (vocab ? str(block.props.picwords).split('\n')[i]?.trim() || names[i] : names[i]?.split(' · ').pop()) ?? '';
        return (
          <PicsField
            key={f.key}
            label={f.label}
            names={names}
            ids={ids}
            onFile={(i, file) => api.setPic(block.id, i, file)}
            onRemove={(i) => set(f.key)(ids.map((x, k) => (k === i ? '' : x)).join('\n'))}
            // Picture cards have no room for a source line: public domain pictures first.
            onSearch={(i) => setSearch({ query: queryOf(i), free: true, pick: (file) => api.setPic(block.id, i, file) })}
            onGenerate={(i) => setSearch({ query: queryOf(i), free: true, ai: true, aspect: '1:1', pick: (file) => api.setPic(block.id, i, file) })}
          />
        );
      }
      case 'preset':
        return <PresetField key={f.key} label={f.label} presets={f.presets} onPick={(i) => api.setProps(block.id, f.presets[i].props)} />;
    }
  };

  return (
    <>
      <PanelHead icon={<Icon icon={BLOCK_ICONS[block.type]} size={18} />} title={T.label} close={close} />
      {search && (
        <ImageSearchDialog
          initialQuery={search.query}
          freeOnly={search.free}
          startAi={search.ai}
          describe={search.describe}
          aspect={search.aspect}
          onPick={(file, credit) => {
            search.pick(file, credit);
            setSearch(null);
          }}
          onClose={() => setSearch(null)}
        />
      )}
      <MakeField api={api} block={block} />
      <div className="panel-section">
        <SegField label="Breite im 12er-Raster" value={block.span} options={SPAN_OPTIONS} onPick={(v) => api.setSpan(block.id, v)} />
        {block.type === 'warmup' && api.recall && <RecallField key={block.id} recall={api.recall} current={str(block.props.items)} onPick={set('items')} />}
        {T.fields.filter((f) => !RARE[f.key]).map(field)}
        {T.task && (
          <>
            <MoreButton open={more} onClick={() => setMore((moreOpen = !more))}>
              Mehr zur Aufgabe
              <small>{given.length ? given.join(', ') : 'Symbol, Sozialform, Punkte, Tipp'}</small>
            </MoreButton>
            {more && T.fields.filter((f) => RARE[f.key]).map(field)}
          </>
        )}
      </div>
      <div className="panel-row ed-block-actions">
        <button type="button" className="btn btn-secondary ui-btn" onClick={() => api.duplicateBlock(block.id)}>
          <Icon icon={Copy} />
          Duplizieren
        </button>
        <button type="button" className="btn btn-secondary ui-btn" onClick={() => api.toAblage([block.id])} title="Zum Einfügen hier oder in einer anderen Stunde (⌘C)">
          <Icon icon={ClipboardCopy} />
          In die Ablage
        </button>
        {api.toPool && (
          <button type="button" className="btn btn-secondary ui-btn" onClick={() => api.toPool!([block.id])} title="Vom Blatt in den Materialpool des Moduls, für eine andere Stunde oder später">
            <Icon icon={Archive} />
            In den Materialpool
          </button>
        )}
        <button type="button" className="btn btn-secondary ui-btn" onClick={() => api.startPicking(block.id)} title="Weitere Bausteine antippen (⌘-Klick, ⇧-Klick)">
          <Icon icon={ListChecks} />
          Mehrere auswählen
        </button>
        {api.share && (
          <button type="button" className="btn btn-secondary ui-btn" onClick={() => api.share!([block.id])} title="Per Link und QR-Code an die Klasse, am Tablet zu lösen">
            <Icon icon={Send} />
            Digital austeilen
          </button>
        )}
        <button type="button" className="btn btn-secondary ui-btn is-danger" onClick={() => api.deleteBlock(block.id)}>
          <Icon icon={Trash2} />
          Löschen
        </button>
      </div>
    </>
  );
}

function PageProperties({ api, p, close }: { api: PanelApi; p: number; close: ReactNode }) {
  const { doc } = api;
  const pg = doc.pages[p];
  // The page this one would be the back of.
  const f = frontOf(
    doc.pages.map((x, k) => (k === p ? { ...x, back: true } : x)),
    p,
  );
  const front = f === null ? null : doc.pages[f];
  const setBack = (back: boolean) => {
    if (back && front)
      // The back takes over the front's sheet type and work form; the name is already on the front.
      api.setPage(p, { back: true, type: front.type, form: front.form, nameField: 'aus', ...(pg.title === 'Neues Arbeitsblatt' ? { title: front.title } : {}) });
    else api.setPage(p, { back: false, ...(pg.nameField === 'aus' && pg.type !== 'lehrkraft' ? { nameField: 'name' as const } : {}) });
  };
  return (
    <>
      <PanelHead icon={<Icon icon={File} size={18} />} title={pageLabel(doc, p)} close={close} />
      <div className="panel-section">
        <div className="panel-section-label">Kopfband</div>
        {front && f !== null && (
          <SegField<boolean>
            label="Doppelseitiges Blatt"
            value={!!pg.back}
            options={[
              { v: false, l: 'Eigenes Blatt' },
              { v: true, l: `Rückseite von ${pageLabel(doc, f).replace(' · Rückseite', '')}` },
            ]}
            onPick={setBack}
          />
        )}
        {pg.back ? (
          <p className="panel-note">
            Die Rückseite hat nur eine schmale Kopfzeile mit Symbol und Titel der Vorderseite. So bleibt mehr Platz, und es ist klar, wozu sie gehört. Beim Drucken „beidseitig“ wählen.
          </p>
        ) : (
          <>
            <TextField label="Titel" value={pg.title} onChange={(title) => api.setPage(p, { title })} />
            <TextField label="Zeile über dem Titel" value={pg.kicker} onChange={(kicker) => api.setPage(p, { kicker })} />
          </>
        )}
        <SegField<SheetType> label="Blatt-Typ" value={pg.type} options={SHEET_TYPES.map((k) => ({ v: k, l: THEMES[k].label }))} onPick={(type) => api.setPage(p, { type })} />
        {pg.type === 'lehrkraft' && <p className="panel-note">Seiten für die Lehrkraft haben keine Seitenzahl und werden nur mit der Lösungsfassung gedruckt.</p>}
        <SegField<WorkForm> label="Sozialform" value={pg.form} options={WORK_FORMS.map((v) => ({ v, l: v }))} onPick={(form) => api.setPage(p, { form })} />
        <SegField<NameField>
          label="Namensfeld"
          value={pg.nameField}
          options={[
            { v: 'name', l: 'Name' },
            { v: 'namen', l: 'Namen' },
            { v: 'klasse', l: 'Name + Klasse' },
            { v: 'aus', l: 'Ausblenden' },
          ]}
          onPick={(nameField) => api.setPage(p, { nameField })}
        />
      </div>
      <div className="panel-section">
        <div className="panel-section-label">{api.codeLocked ? 'Sprache (ganzes Modul)' : 'Sprache (alle Seiten)'}</div>
        <SegField<Lang>
          label="Sprache der Arbeitsblätter"
          value={doc.lang}
          options={[
            { v: 'de', l: 'Deutsch' },
            { v: 'en', l: 'Englisch' },
          ]}
          onPick={(lang) => api.setMeta({ lang })}
        />
        {doc.lang === 'en' && (
          <SegField<boolean>
            label="Deutsche Hilfe unter den Arbeitsaufträgen"
            value={doc.help}
            options={[
              { v: true, l: 'Zeigen' },
              { v: false, l: 'Ausblenden' },
            ]}
            onPick={(help) => api.setMeta({ help })}
          />
        )}
        <p className="panel-note">Englisch: Kopfzeile mit „Name“ und „Date“, englische Anführungszeichen, Rechtschreibprüfung und Silbentrennung auf Englisch.</p>
      </div>
      <div className="panel-section">
        <div className="panel-section-label">{api.codeLocked ? 'Symbol (ganzes Modul)' : 'Symbol (alle Seiten)'}</div>
        <IconPickerField label="Themen-Symbol im Kopfband" value={doc.icon} onPick={(icon) => api.setMeta({ icon })} />
      </div>
      <div className="panel-section">
        <div className="panel-section-label">Fußband (alle Seiten)</div>
        <TextField label="Fußzeile" value={doc.footer} onChange={(footer) => api.setMeta({ footer })} />
        {api.codeLocked ? (
          <div className="field">
            <label>Kürzel</label>
            <div className="panel-readonly">{doc.code}</div>
            <p className="panel-note">Kommt automatisch aus Klasse, Modul und Stunde.</p>
          </div>
        ) : (
          <TextField label="Kürzel" value={doc.code} onChange={(code) => api.setMeta({ code })} />
        )}
      </div>
      {doc.pages.length > 1 && (
        <div className="panel-row">
          <button type="button" className="btn btn-secondary ui-btn is-danger" onClick={() => api.deletePage(p)}>
            <Icon icon={Trash2} />
            Seite löschen
          </button>
        </div>
      )}
    </>
  );
}
