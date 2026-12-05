/** The round back button (decided in the Varianten-Labor 05.12.2026, „Runder Knopf“): beside the title of a page one step
 *  away from a tab (shop, vouchers, station) and on the „So geht’s“ page. `wohin` names the way for screen readers. */
export function ZurueckKnopf({ wohin, onClick }: { wohin: string; onClick: () => void }) {
  return (
    <button type="button" className="lq-zurueck-rund" aria-label={`Zurück: ${wohin}`} onClick={onClick}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M14.5 5 7.5 12l7 7" />
      </svg>
    </button>
  );
}
