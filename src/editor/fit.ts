// Pages that are too full: what runs past the bottom of a page is cut off in print, so the editor moves it on.

/**
 * Index of the first block that does not fit on the page, moved back to the start of its row,
 * so side-by-side blocks stay together. Null when everything fits or only the first row is too tall.
 */
export function firstCutBlock(body: HTMLElement): number | null {
  const blocks = Array.from(body.querySelectorAll<HTMLElement>(':scope > [data-block-id]'));
  let k = blocks.findIndex((b) => b.offsetTop + b.offsetHeight > body.clientHeight + 1);
  if (k < 0) return null;
  while (k > 0 && blocks[k - 1].offsetTop === blocks[k].offsetTop) k--;
  return k > 0 ? k : null;
}

/**
 * Whether a page's content runs past its bottom (2 px of slack for rounding). While blocks glide to their place
 * (Glide.tsx), scrollHeight goes by where they are on the way; then only the place they are laid out at counts.
 */
export const overflows = (body: HTMLElement) => {
  const room = body.clientHeight + 2;
  const blocks = Array.from(body.children) as HTMLElement[];
  if (blocks.some((b) => b.getAnimations?.().length)) return blocks.some((b) => b.offsetTop + b.offsetHeight > room);
  return body.scrollHeight > room;
};

/**
 * The first page on the desk that is too full and can be split (`p`, cut before block `i`), and the pages that are too
 * full but cannot be (their first row alone is too tall).
 */
export function nextCut(root: ParentNode): { cut: { p: number; i: number } | null; stuck: number[] } {
  const stuck: number[] = [];
  for (const body of Array.from(root.querySelectorAll<HTMLElement>('.page-frame [data-page-body]'))) {
    if (!overflows(body)) continue;
    const p = Number(body.dataset.pageBody);
    const i = firstCutBlock(body);
    if (i === null) stuck.push(p);
    else return { cut: { p, i }, stuck };
  }
  return { cut: null, stuck };
}
