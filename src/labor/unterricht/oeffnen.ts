// Labor Unterricht, stage 9: opening a sheet, the example or one of the teacher's own, with everything that lies on it.
import type { Doc } from '../../model/types';
import { blattDoc, festhalten, ladeBlatt, neuerImBaukasten, type Blatt } from './blaetter';
import { demoDoc } from './seiten';
import { ansichtLesen, bilderAufraeumen, blattBeschrieben, gespeicherteBilder, gespeichertePdfs, ladeFestes, ladeStand, LEERER_STAND, ohneFehlendeBilder, ohneFehlendePdfs, speichereFestes, type Stand } from './speicher';

/** What belongs to the device and the hand, not to a sheet: it goes along from one sheet to the next. */
export type Geraet = Pick<Stand, 'stift' | 'finger' | 'stiftGesehen'>;

export interface Offen {
  /** The lesson; null: the example sheet. */
  id: string | null;
  blatt: Blatt | null;
  doc: Doc;
  /** The lesson as it is in the Baukasten now, when it prints differently than the sheet shown. */
  neuer: Blatt | null;
  stand: Stand;
  /** Something was kept from before. */
  weiter: boolean;
}

/**
 * Opens a sheet; null when it is neither in the Baukasten nor kept here. One that was written on shows as it was then,
 * any other as it is now.
 */
export async function oeffne(id: string | null, geraet?: Geraet): Promise<Offen | null> {
  // a database that cannot be opened (private mode) starts empty
  const [geladen, pdfDa, bildDa] = await Promise.all([ladeStand(id).catch(() => null), gespeichertePdfs().catch(() => null), gespeicherteBilder().catch(() => null)]);
  // a PDF or a picture the device had no room for comes back without its pages, not as pages that cannot be shown
  const ohnePdfs = geladen && pdfDa ? ohneFehlendePdfs(geladen, pdfDa) : geladen;
  const stand = ohnePdfs && bildDa ? ohneFehlendeBilder(ohnePdfs, bildDa) : ohnePdfs;

  let blatt: Blatt | null = null;
  let neuer: Blatt | null = null;
  if (id !== null) {
    const [fest, jetzt] = await Promise.all([ladeFestes(id).catch(() => null), ladeBlatt(id).catch(() => null)]);
    if (fest && ((stand && blattBeschrieben(stand)) || !jetzt)) {
      blatt = fest;
      neuer = neuerImBaukasten(fest, jetzt) ? jetzt : null;
    } else if (jetzt) {
      blatt = festhalten(jetzt.modul, jetzt.stunde);
      // kept before the first stroke, so what is written always has its sheet
      await speichereFestes(id, blatt).catch(() => {});
    } else return null;
  }
  // bytes of pictures deleted before are given back (nothing uses them any more)
  if (bildDa?.size) void bilderAufraeumen(bildDa).catch(() => {});
  // the view from localStorage is never older than the stored one (written at once, the other after a pause)
  const ansicht = stand ? (ansichtLesen(id) ?? stand.ansicht) : null;
  return { id, blatt, doc: blatt ? blattDoc(blatt) : demoDoc(), neuer, stand: { ...(stand ?? LEERER_STAND), ansicht, ...geraet }, weiter: stand !== null };
}

/** The sheet as it is in the Baukasten now takes the place of the kept one; what is written stays where it lies. */
export const nimmNeueFassung = (id: string, neuer: Blatt) => speichereFestes(id, festhalten(neuer.modul, neuer.stunde));
