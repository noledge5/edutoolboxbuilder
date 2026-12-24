// The magnifier in every top bar and what it opens; the search itself loads later (SearchDialog.tsx).
import { createContext, useContext } from 'react';
import { Search } from 'lucide-react';
import { Icon } from '../icons';

/** Opens the search; provided by the App, used by the magnifier buttons. */
export const SearchContext = createContext<(() => void) | null>(null);

/** The magnifier in a top bar. */
export function SearchButton() {
  const open = useContext(SearchContext);
  if (!open) return null;
  return (
    <button type="button" className="btn btn-secondary ui-btn search-btn" onClick={open} title="Suchen (⌘K)" aria-label="Suchen">
      <Icon icon={Search} />
      <span className="btn-label">Suchen</span>
    </button>
  );
}
