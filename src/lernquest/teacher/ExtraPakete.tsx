// Lernquest Extra-Pakete on the teacher page: packages that belong to no lesson. Grammatik and Wortschatz: the teacher
// types a topic (or takes the words of a vocabulary list). Eigenes Material (06.12.2026, any subject): she brings a
// worksheet, a text, photos or a PDF and tells Claude what she wants. Claude writes the exercises in the KI-Fragenpool
// dialog, the teacher checks them and unlocks the package for the class; it becomes a station in „Grammatik-Turm“,
// „Wortschatz-Wald“ or „Entdecker-Insel“ behind the modules of the map. Material, instructions and pictures can be
// changed later („Bearbeiten“); every kind may have them.
import { useMemo, useRef, useState } from 'react';
import { ArrowRightLeft, Check, ImagePlus, Pencil, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { Icon } from '../../icons';
import { EXTRA_ANLEITUNG_MAX, EXTRA_BILDER_MAX, EXTRA_MATERIAL_MAX, type ExtraArt, type ExtraPaket, type Library } from '../../library/types';
import { fieldsOf } from '../../library/wordfields';
import { putImage } from '../../storage/db';
import { storeImageFile, useImageUrl } from '../../storage/images';
import { pdfPageImages } from '../../storage/pdf';
import { bilderInAufgaben, buildExtraPaket, EXTRA_ARTEN, extraAlsStunde, extraInhalt, extraStunde, extraVerschieben, extraZiele, gleicheRegion, istExtraStunde, mitMaterial, newExtra } from '../extra';
import { freigegeben, POOL_ZIEL } from '../fragenpool';
import { mitBildern } from '../paket';
import { rundenZahl } from '../rules';
import { freischalten, LqError, sperren, type KlasseInfo } from '../server';
import { FragenpoolDialog } from './Fragenpool';
import { bildVorschau, PAKET_MAX } from './senden';
import { toeneErzeugen } from './stimme';

/** The Extra-Pakete unlocked for a class (from its unlocked „stunden“). */
export const freiFuer = (stunden: readonly string[]) => stunden.filter(istExtraStunde).map((s) => s.slice('extra-'.length));

/** Sends one Extra-Paket to a class; `frei`: ids of the Extra-Pakete unlocked there (for the region's stations). */
export async function extraEinzelnSenden(keys: string[], klasse: string, e: ExtraPaket, alle: ExtraPaket[], frei: readonly string[]): Promise<void> {
  const paket = await mitBildern(buildExtraPaket(e, alle, frei), bildVorschau);
  if (new TextEncoder().encode(JSON.stringify(paket)).length > PAKET_MAX) throw new LqError('gross');
  await freischalten(keys, klasse, extraStunde(e), paket);
  await toeneErzeugen(keys, paket);
}

/** Sends again every Extra-Paket unlocked for a class (after changes, with „Freigeschaltete neu senden“). */
export async function extraSenden(keys: string[], klasse: string, alle: ExtraPaket[], stunden: readonly string[]): Promise<void> {
  const frei = freiFuer(stunden);
  for (const e of alle.filter((x) => frei.includes(x.id))) await extraEinzelnSenden(keys, klasse, e, alle, frei);
}

/**
 * Words of a subject and grade to start a package from, module by module: its word fields, then the vocabulary lists
 * of its lessons. One entry each, its words as „englisch = deutsch“.
 */
export function vokabelListen(lib: Library, subject: string, grade: number): { id: string; name: string; words: string }[] {
  const out: { id: string; name: string; words: string }[] = [];
  const modules = lib.modules.filter((m) => m.subject === subject && m.grade === grade).sort((a, b) => a.number - b.number);
  for (const m of modules) {
    for (const f of fieldsOf(m)) {
      const words = f.words
        .filter((w) => w.en.trim())
        .map((w) => (w.de.trim() ? `${w.en.trim()} = ${w.de.trim()}` : w.en.trim()))
        .join('\n');
      if (words) out.push({ id: `wf-${f.id}`, name: `M${m.number} Wortfeld: ${f.name.trim() || 'ohne Namen'}`, words });
    }
    for (const l of lib.lessons.filter((x) => x.moduleId === m.id).sort((a, b) => a.number - b.number))
      for (const p of l.doc.pages)
        for (const b of p.blocks) {
          if (b.type !== 'vocab') continue;
          const words = String(b.props.rows ?? '')
            .split('\n')
            .map((r) => r.split('|').map((c) => c.trim()))
            .filter((c) => c[0])
            .map((c) => (c[2] ? `${c[0]} = ${c[2]}` : c[0]))
            .join('\n');
          if (words) out.push({ id: b.id, name: `M${m.number} S${l.number}: ${String(b.props.title ?? '') || l.title}`, words });
        }
  }
  return out;
}

/** Pages of one PDF taken as pictures (each about 150–300 KB; the package holds at most EXTRA_BILDER_MAX pictures). */
const PDF_SEITEN_MAX = 6;

/** What the teacher brings to a package: text, instructions for Claude, pictures (ids of the image store). */
interface Material {
  material: string;
  anleitung: string;
  bilder: string[];
}
const OHNE_MATERIAL: Material = { material: '', anleitung: '', bilder: [] };
const materialVon = (e: ExtraPaket): Material => ({ material: e.material ?? '', anleitung: e.anleitung ?? '', bilder: e.bilder ?? [] });

/**
 * Pictures and PDFs to the image store (like a lesson's pictures, so they sync): JPEG and PNG as they are (made
 * smaller), a PDF as pictures of its first pages. `platz`: pictures the package can still take. Ids of what was
 * stored, and what did not go in, in German.
 */
async function bilderSpeichern(files: File[], platz: number, melden: (text: string) => void): Promise<{ ids: string[]; hinweise: string[] }> {
  const ids: string[] = [];
  const hinweise: string[] = [];
  for (const f of files) {
    const frei = platz - ids.length;
    if (frei <= 0) {
      hinweise.push(`Ein Paket hat höchstens ${EXTRA_BILDER_MAX} Bilder; „${f.name}“ und was danach kam, sind nicht dabei.`);
      break;
    }
    try {
      if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) {
        melden(`„${f.name}“ wird gelesen …`);
        const { images, pageCount } = await pdfPageImages(f, Math.min(PDF_SEITEN_MAX, frei));
        for (const b of images) ids.push(await putImage(b));
        if (pageCount > images.length) hinweise.push(`Von „${f.name}“ sind die ersten ${images.length} von ${pageCount} Seiten dabei.`);
      } else if (f.type === 'image/jpeg' || f.type === 'image/png') {
        melden(`„${f.name}“ wird gespeichert …`);
        ids.push(await storeImageFile(f));
      } else hinweise.push(`„${f.name}“ ist weder ein Foto (JPEG, PNG) noch ein PDF.`);
    } catch (e) {
      hinweise.push(`„${f.name}“: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  return { ids, hinweise };
}

/** One picture of the material: small, with its number and a button to take it out (not while an exercise shows it). */
function MaterialBild({ id, nr, genutzt, onWeg }: { id: string; nr: number; genutzt: boolean; onWeg(): void }) {
  const img = useImageUrl(id);
  return (
    <li className="lqt-extra-bild">
      {img.status === 'ready' ? <img src={img.url} alt={`Bild ${nr}`} /> : <span className="lqt-hint">{img.status === 'loading' ? '…' : 'fehlt hier'}</span>}
      <small>Bild {nr}</small>
      <button
        type="button"
        className="iconbtn"
        disabled={genutzt}
        aria-label={`Bild ${nr} entfernen`}
        title={genutzt ? 'Eine Aufgabe im Fragenpool zeigt dieses Bild. Lösche sie zuerst.' : 'Entfernen'}
        onClick={onWeg}
      >
        <Icon icon={X} size={16} />
      </button>
    </li>
  );
}

/** Material, Anleitung für Claude and pictures of a package, for „Neues Paket“ and „Bearbeiten“. */
function MaterialFelder({ id, art, wert, genutzt, onChange }: { id: string; art: ExtraArt; wert: Material; genutzt: ReadonlySet<string>; onChange(m: Material): void }) {
  const [laedt, setLaedt] = useState('');
  const [hinweis, setHinweis] = useState('');
  const datei = useRef<HTMLInputElement>(null);
  const aktuell = useRef(wert);
  aktuell.current = wert;
  const voll = wert.bilder.length >= EXTRA_BILDER_MAX;

  const hinzu = async (files: File[]) => {
    if (!files.length) return;
    setHinweis('');
    const { ids, hinweise } = await bilderSpeichern(files, EXTRA_BILDER_MAX - aktuell.current.bilder.length, setLaedt);
    setLaedt('');
    if (ids.length) onChange({ ...aktuell.current, bilder: [...aktuell.current.bilder, ...ids] });
    setHinweis(hinweise.join(' '));
  };

  return (
    <>
      <div className="field">
        <label htmlFor={`${id}-material`}>{art === 'thema' ? 'Material' : 'Material (freiwillig)'}</label>
        <textarea
          id={`${id}-material`}
          className="input"
          rows={6}
          maxLength={EXTRA_MATERIAL_MAX}
          value={wert.material}
          placeholder={art === 'thema' ? 'Text vom Arbeitsblatt, aus dem Buch oder eigene Notizen hier einfügen. Oder unten Fotos oder ein PDF hochladen.' : 'z. B. Beispielsätze oder ein Text, aus dem Claude üben soll'}
          onChange={(e) => onChange({ ...wert, material: e.target.value })}
        />
      </div>
      <div className="field">
        <label htmlFor={`${id}-anleitung`}>Anleitung für Claude (freiwillig)</label>
        <textarea
          id={`${id}-anleitung`}
          className="input lqt-extra-anleitung"
          rows={3}
          maxLength={EXTRA_ANLEITUNG_MAX}
          value={wert.anleitung}
          placeholder="z. B. Fragen zu den Klimazonen, Karte lesen üben, keine Paare, eher leicht"
          onChange={(e) => onChange({ ...wert, anleitung: e.target.value })}
        />
      </div>
      <div className="field">
        <span className="lqt-extra-label">Bilder oder PDF (freiwillig)</span>
        {wert.bilder.length > 0 && (
          <ul className="lqt-extra-bilder">
            {wert.bilder.map((b, i) => (
              <MaterialBild key={b} id={b} nr={i + 1} genutzt={genutzt.has(b)} onWeg={() => onChange({ ...wert, bilder: wert.bilder.filter((x) => x !== b) })} />
            ))}
          </ul>
        )}
        <div className="lqt-actions">
          <button type="button" className="btn btn-secondary ui-btn" disabled={!!laedt || voll} onClick={() => datei.current?.click()} title={voll ? `Höchstens ${EXTRA_BILDER_MAX} Bilder je Paket` : undefined}>
            <Icon icon={ImagePlus} /> Bilder oder PDF hochladen
          </button>
          <input
            ref={datei}
            type="file"
            hidden
            multiple
            accept="image/jpeg,image/png,application/pdf,.pdf"
            onChange={(e) => {
              const files = [...(e.target.files ?? [])];
              e.target.value = '';
              void hinzu(files);
            }}
          />
          {laedt && <span className="lqt-hint">{laedt}</span>}
        </div>
        {hinweis && <p className="lqt-hint">{hinweis}</p>}
        <p className="lqt-hint">
          Fotos (JPEG, PNG) oder ein PDF, von dem die ersten {PDF_SEITEN_MAX} Seiten als Bilder dazukommen; höchstens {EXTRA_BILDER_MAX} Bilder. Claude liest sie mit, wenn es direkt im Baukasten arbeitet; über den Chat hängst du sie dort selbst an. Für „Punkte im Bild“ (Orte auf einer Karte antippen) lade die Karte am besten als eigenes Bild hoch.
        </p>
      </div>
    </>
  );
}

interface Props {
  lib: Library;
  klasse: KlasseInfo;
  subject: string;
  grade: number;
  busy: boolean;
  act(f: (keys: string[]) => Promise<unknown>): Promise<void>;
  onChange(e: ExtraPaket): void;
  onDelete(id: string): void;
}

export function ExtraPakete({ lib, klasse, subject, grade, busy, act, onChange, onDelete }: Props) {
  const alle = useMemo(() => lib.extras ?? [], [lib.extras]);
  const hier = alle.filter((e) => e.subject === subject && e.grade === grade).sort((a, b) => a.art.localeCompare(b.art) || a.createdAt - b.createdAt);
  const frei = freiFuer(klasse.stunden);
  const listen = useMemo(() => vokabelListen(lib, subject, grade), [lib, subject, grade]);
  const [neu, setNeu] = useState(false);
  const [art, setArt] = useState<ExtraArt>('thema');
  const [thema, setThema] = useState('');
  const [liste, setListe] = useState('');
  const [material, setMaterial] = useState<Material>(OHNE_MATERIAL);
  /** The package being edited („Bearbeiten“) and its draft. */
  const [bearbeiten, setBearbeiten] = useState<string | null>(null);
  const [entwurf, setEntwurf] = useState<{ titel: string } & Material>({ titel: '', ...OHNE_MATERIAL });
  const [poolOf, setPoolOf] = useState<string | null>(null);
  /** The package being moved to another subject and grade, and the chosen target („Fach|Klassenstufe“). */
  const [ziehen, setZiehen] = useState<string | null>(null);
  const [ziel, setZiel] = useState('');
  const ziele = useMemo(() => extraZiele(lib).filter((z) => z.subject !== subject || z.grade !== grade), [lib, subject, grade]);
  const freiVorher = useRef('');
  const en = lib.modules.some((m) => m.subject === subject && m.grade === grade && m.lang === 'en');

  /** Unlocks or locks; the other unlocked packages of the region go again (their list of stations changes). */
  const schalten = (e: ExtraPaket, an: boolean) =>
    void act(async (keys) => {
      const nachher = an ? [...frei, e.id] : frei.filter((id) => id !== e.id);
      if (an) await extraEinzelnSenden(keys, klasse.id, e, alle, nachher);
      else await sperren(keys, klasse.id, extraStunde(e));
      for (const x of gleicheRegion(alle, e).filter((x) => x.id !== e.id && nachher.includes(x.id))) await extraEinzelnSenden(keys, klasse.id, x, alle, nachher);
    });

  // Own material needs something to write from: text or pictures.
  const ohneMaterial = art === 'thema' && !material.material.trim() && !material.bilder.length;
  const anlegen = () => {
    const vonListe = art === 'thema' ? undefined : listen.find((x) => x.id === liste);
    const titel = thema.trim() || vonListe?.name.replace(/^M\d+ (?:S\d+|Wortfeld): /, '') || '';
    if (!titel || ohneMaterial) return;
    const e = mitMaterial(newExtra(subject, grade, art, titel, vonListe?.words ?? '', en ? 'en' : 'de'), material);
    onChange(e);
    setNeu(false);
    setThema('');
    setListe('');
    setMaterial(OHNE_MATERIAL);
    freiVorher.current = '[]';
    setPoolOf(e.id);
  };

  /** Saves the edited package; a new title changes the station's name, so the region's unlocked stations go again. */
  const speichern = (e: ExtraPaket) => {
    const next = mitMaterial({ ...e, title: entwurf.titel.trim() || e.title }, entwurf);
    onChange(next);
    setBearbeiten(null);
    if (next.title === e.title || !frei.includes(e.id)) return;
    const neuAlle = alle.map((x) => (x.id === e.id ? next : x));
    void act(async (keys) => {
      for (const x of gleicheRegion(neuAlle, next).filter((x) => frei.includes(x.id))) await extraEinzelnSenden(keys, klasse.id, x, neuAlle, frei);
    });
  };

  const offen = alle.find((e) => e.id === poolOf);
  const schliessen = () => {
    const e = offen;
    setPoolOf(null);
    if (e && frei.includes(e.id) && JSON.stringify(freigegeben(e.pool)) !== freiVorher.current) void act((keys) => extraEinzelnSenden(keys, klasse.id, e, alle, frei));
  };

  return (
    <section className="lqt-card lqt-extras" aria-label="Extra-Pakete">
      <div className="lqt-head">
        <div>
          <h2>Extra-Pakete</h2>
          <p className="lqt-hint">
            Übungen ohne Stunde. Mit „Eigenes Material“ wird in jedem Fach aus einem Arbeitsblatt, einem Text, Fotos oder einem PDF ein Paket; Grammatik und Wortschatz gehen auch nur mit einem Thema, z. B. „simple past“ oder
            „Wortfeld Wetter“. Claude schreibt die Übungen, du prüfst sie und gibst sie frei; die Klasse sieht nur, was du freigibst. Jede Art ist eine Region hinter den Modulen der Karte: {EXTRA_ARTEN.thema.region},{' '}
            {EXTRA_ARTEN.grammatik.region}, {EXTRA_ARTEN.wortschatz.region}.
          </p>
        </div>
        <div className="lqt-actions">
          <button type="button" className="btn btn-secondary ui-btn" disabled={!subject || !grade} onClick={() => setNeu((x) => !x)}>
            <Icon icon={Plus} /> Neues Paket
          </button>
        </div>
      </div>
      {neu && (
        <div className="lqt-extra-neu">
          <div className="field">
            <label htmlFor="lqt-extra-art">Art</label>
            <select id="lqt-extra-art" className="input" value={art} onChange={(e) => setArt(e.target.value as ExtraArt)}>
              <option value="thema">Eigenes Material ({EXTRA_ARTEN.thema.region})</option>
              <option value="grammatik">Grammatik ({EXTRA_ARTEN.grammatik.region})</option>
              <option value="wortschatz">Wortschatz ({EXTRA_ARTEN.wortschatz.region})</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="lqt-extra-thema">Thema</label>
            <input
              id="lqt-extra-thema"
              className="input"
              maxLength={80}
              value={thema}
              placeholder={art === 'thema' ? 'z. B. Klimazonen der Erde' : art === 'grammatik' ? 'z. B. simple past' : 'z. B. Wortfeld Wetter'}
              onChange={(e) => setThema(e.target.value)}
            />
          </div>
          {art !== 'thema' && listen.length > 0 && (
            <div className="field">
              <label htmlFor="lqt-extra-liste">Wörter aus einem Wortfeld oder einer Vokabelliste (freiwillig)</label>
              <select id="lqt-extra-liste" className="input" value={liste} onChange={(e) => setListe(e.target.value)}>
                <option value="">– keine –</option>
                {listen.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <MaterialFelder id="lqt-extra-neu" art={art} wert={material} genutzt={new Set()} onChange={setMaterial} />
          <p className="lqt-hint">
            Claude schreibt daraus etwa {POOL_ZIEL} Fragen in drei Stufen und Lernkarten „So geht’s“. Du prüfst sie und gibst sie frei; nur freigegebene Fragen kommen zur Klasse. Material, Anleitung und Bilder kannst du später mit „Bearbeiten“ ändern.
          </p>
          <button
            type="button"
            className="btn btn-primary ui-btn"
            disabled={(!thema.trim() && !(art !== 'thema' && liste)) || ohneMaterial}
            title={ohneMaterial ? 'Füge Material ein oder lade Bilder hoch.' : undefined}
            onClick={anlegen}
          >
            <Icon icon={Sparkles} /> Anlegen und Fragen erzeugen
          </button>
        </div>
      )}
      {!hier.length && !neu && <p className="lib-empty">Noch keine Extra-Pakete in diesem Fach und dieser Klassenstufe.</p>}
      {hier.length > 0 && (
        <ul className="lqt-module">
          {hier.map((e) => {
            const n = freigegeben(e.pool).length;
            const imPool = e.pool?.length ?? 0;
            const an = frei.includes(e.id);
            return (
              <li key={e.id}>
                <label className={`lqt-lesson ${!n && !an ? 'is-empty' : ''}`}>
                  <input type="checkbox" checked={an} disabled={busy || (!n && !an)} onChange={(x) => schalten(e, x.target.checked)} aria-label={`${e.title} freischalten`} />
                  <span>
                    {EXTRA_ARTEN[e.art].name}: {e.title}
                  </span>
                  <small>{n ? `${n} ${n === 1 ? 'Übung' : 'Übungen'} · ${rundenZahl(n)} ${rundenZahl(n) === 1 ? 'Runde' : 'Runden'}` : 'noch keine freigegebenen Übungen'}</small>
                </label>
                <button
                  type="button"
                  className="btn btn-secondary ui-btn lqt-pool-knopf"
                  onClick={() => {
                    freiVorher.current = JSON.stringify(freigegeben(e.pool));
                    setPoolOf(e.id);
                  }}
                >
                  <Icon icon={Sparkles} />
                  {imPool > 0 ? 'Fragen prüfen' : 'Fragen erzeugen'}
                  {imPool > 0 && <small className="lqt-pool-zahl">{imPool - n > 0 ? `${imPool - n} zu prüfen` : `${imPool} frei`}</small>}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary ui-btn"
                  title="Thema, Material, Anleitung und Bilder ändern"
                  aria-label={`${e.title} bearbeiten`}
                  aria-expanded={bearbeiten === e.id}
                  onClick={() => {
                    setBearbeiten(bearbeiten === e.id ? null : e.id);
                    setEntwurf({ titel: e.title, ...materialVon(e) });
                    setZiehen(null);
                  }}
                >
                  <Icon icon={Pencil} />
                </button>
                <button
                  type="button"
                  className="btn btn-secondary ui-btn"
                  disabled={busy || an || !ziele.length}
                  title={an ? 'Erst für die Klasse sperren' : 'In ein anderes Fach oder eine andere Klassenstufe verschieben'}
                  aria-label={`${e.title} verschieben`}
                  aria-expanded={ziehen === e.id}
                  onClick={() => {
                    setZiehen(ziehen === e.id ? null : e.id);
                    setZiel('');
                    setBearbeiten(null);
                  }}
                >
                  <Icon icon={ArrowRightLeft} />
                </button>
                <button
                  type="button"
                  className="btn btn-secondary ui-btn"
                  disabled={busy || an}
                  title={an ? 'Erst für die Klasse sperren' : 'Paket löschen'}
                  aria-label={`${e.title} löschen`}
                  onClick={() => window.confirm(`Extra-Paket „${e.title}“ mit allen Übungen löschen?\n\nIst es in einer anderen Klasse freigeschaltet, sperre es dort vorher; sonst bleibt es dort auf der Karte.`) && onDelete(e.id)}
                >
                  <Icon icon={Trash2} />
                </button>
                {bearbeiten === e.id && (
                  <div className="lqt-extra-bearbeiten">
                    <div className="field">
                      <label htmlFor={`lqt-titel-${e.id}`}>Thema</label>
                      <input id={`lqt-titel-${e.id}`} className="input" maxLength={80} value={entwurf.titel} onChange={(x) => setEntwurf({ ...entwurf, titel: x.target.value })} />
                    </div>
                    <MaterialFelder id={`lqt-extra-${e.id}`} art={e.art} wert={entwurf} genutzt={bilderInAufgaben(e.pool)} onChange={(m) => setEntwurf((d) => ({ ...d, ...m }))} />
                    <p className="lqt-hint">
                      Was schon im Fragenpool ist, bleibt. Neue Fragen aus dem geänderten Material schreibt Claude mit „{e.pool?.length ? 'Fragen prüfen' : 'Fragen erzeugen'}“{e.pool?.length ? ' und dort „Weitere Fragen erzeugen“' : ''}.
                    </p>
                    <div className="lqt-actions">
                      <button type="button" className="btn btn-secondary ui-btn" onClick={() => setBearbeiten(null)}>
                        Abbrechen
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary ui-btn"
                        disabled={busy || (e.art === 'thema' && !entwurf.material.trim() && !entwurf.bilder.length)}
                        title={e.art === 'thema' && !entwurf.material.trim() && !entwurf.bilder.length ? 'Füge Material ein oder lade Bilder hoch.' : undefined}
                        onClick={() => speichern(e)}
                      >
                        <Icon icon={Check} /> Speichern
                      </button>
                    </div>
                  </div>
                )}
                {ziehen === e.id && (
                  <div className="lqt-extra-verschieben">
                    <label htmlFor={`lqt-ziel-${e.id}`}>Verschieben nach</label>
                    <select id={`lqt-ziel-${e.id}`} className="input" value={ziel} onChange={(x) => setZiel(x.target.value)}>
                      <option value="">– Fach und Klassenstufe wählen –</option>
                      {ziele.map((z) => (
                        <option key={`${z.subject}|${z.grade}`} value={`${z.subject}|${z.grade}`}>
                          {z.subject} {z.grade}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="btn btn-primary ui-btn"
                      disabled={!ziel}
                      onClick={() => {
                        const z = ziele.find((x) => `${x.subject}|${x.grade}` === ziel);
                        if (!z) return;
                        onChange(extraVerschieben(e, z));
                        setZiehen(null);
                      }}
                    >
                      Verschieben
                    </button>
                    <small>Alle Übungen kommen mit. Dort wieder freischalten; ist es in einer anderen Klasse freigeschaltet, dort vorher sperren.</small>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {offen && (
        <FragenpoolDialog
          {...extraAlsStunde(offen, alle)}
          settings={lib.settings}
          inhalt={extraInhalt(offen)}
          onChange={(pool, hilfe) => onChange({ ...offen, pool, ...(hilfe ? { poolHilfe: hilfe } : {}) })}
          onClose={schliessen}
        />
      )}
    </section>
  );
}
