// Parts of the app that load when they are needed, not at the start: `spaet(() => import(…))` gives a component that
// fetches itself. Loaded once, it renders at once from then on. After the start the app fetches the rest in the
// background (`vorladen`), so opening a view does not wait and an update in between cannot take a part away.
import { Component, lazy, Suspense, useState, type ComponentType, type ReactNode } from 'react';

class NichtGeladen extends Error {}

/** Shows what to do when a part could not be fetched; any other error goes on to where it went before. */
class Fangnetz extends Component<{ children: ReactNode }, { error: unknown }> {
  state = { error: null as unknown };
  static getDerivedStateFromError(error: unknown) {
    return { error };
  }
  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    if (!(error instanceof NichtGeladen)) throw error;
    return (
      <div className="dialog-backdrop">
        <div className="dialog" role="alertdialog" aria-modal="true" aria-labelledby="spaet-h">
          <div id="spaet-h" className="dialog-title">
            Dieser Teil ließ sich nicht laden
          </div>
          <p className="dialog-body">Entweder fehlt gerade das Internet, oder es gibt eine neue Version des Baukastens. Deine Stunden sind gespeichert.</p>
          <div className="dialog-actions">
            <button type="button" className="btn btn-primary ui-btn" autoFocus onClick={() => location.reload()}>
              Neu laden
            </button>
          </div>
        </div>
      </div>
    );
  }
}

export interface Spaet<P> {
  (props: P): ReactNode;
  /** Fetches the part without showing it. */
  laden(): Promise<unknown>;
}

/** `warten`: what stands there meanwhile (a dialog: nothing). */
export function spaet<P extends object>(holen: () => Promise<ComponentType<P>>, warten: ReactNode = null): Spaet<P> {
  let da: ComponentType<P> | null = null;
  let weg: Promise<ComponentType<P>> | null = null;
  const laden = () =>
    (weg ??= holen().then(
      (c) => (da = c),
      (e: unknown) => {
        // The next attempt asks the network again.
        weg = null;
        throw new NichtGeladen(e instanceof Error ? e.message : String(e));
      },
    ));
  // A failed attempt stays in a lazy component, so every mounting gets its own.
  const neu = () => lazy(async () => ({ default: await laden() })) as unknown as ComponentType<P>;
  function Teil(props: P) {
    const [Fertig] = useState<ComponentType<P>>(() => da ?? neu());
    return (
      <Fangnetz>
        <Suspense fallback={warten}>
          <Fertig {...props} />
        </Suspense>
      </Fangnetz>
    );
  }
  return Object.assign(Teil, { laden });
}

/** Fetches the parts one after the other while the app has nothing to do. Returns a function that stops it. */
export function vorladen(teile: { laden(): Promise<unknown> }[]): () => void {
  let stop = false;
  const wenn = (f: () => void) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(f, { timeout: 4000 }) : setTimeout(f, 200));
  const next = (i: number) => {
    if (stop || i >= teile.length) return;
    wenn(() => {
      if (stop) return;
      // Best effort: without internet the part is asked for again when it is opened.
      teile[i].laden().then(
        () => next(i + 1),
        () => {},
      );
    });
  };
  next(0);
  return () => {
    stop = true;
  };
}
