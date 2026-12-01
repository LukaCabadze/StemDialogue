/**
 * Keeps two horizontally scrolling rows in step: whichever row the visitor swipes (or wheels) leads and the
 * other follows proportionally, so both reach their ends together. While following, the row's scroll
 * snapping is paused so it glides instead of jumping card to card; snapping returns when the swipe settles.
 * Rows that do not scroll (e.g. a grid on larger screens) are left alone. Returns a function that unlinks them.
 */
export function linkScrollRows(first: HTMLElement, second: HTMLElement): () => void {
  let leader: HTMLElement | null = null;
  let settle = 0;
  const listeners: [HTMLElement, string, EventListener][] = [];

  const listen = (row: HTMLElement, type: string, handler: EventListener) => {
    row.addEventListener(type, handler, { passive: true });
    listeners.push([row, type, handler]);
  };

  for (const row of [first, second]) {
    const follower = row === first ? second : first;
    const lead = () => (leader = row);
    for (const type of ['pointerdown', 'touchstart', 'wheel']) {
      listen(row, type, lead);
    }
    listen(row, 'scroll', () => {
      if (leader !== row) {
        return; // Scrolled by its partner (or by code), not by the visitor.
      }
      const range = row.scrollWidth - row.clientWidth;
      const followerRange = follower.scrollWidth - follower.clientWidth;
      if (range <= 0 || followerRange <= 0) {
        return;
      }
      follower.style.scrollSnapType = 'none';
      follower.scrollLeft = (row.scrollLeft / range) * followerRange;
      clearTimeout(settle);
      settle = window.setTimeout(() => (follower.style.scrollSnapType = ''), 200);
    });
  }

  return () => {
    clearTimeout(settle);
    for (const [row, type, handler] of listeners) {
      row.removeEventListener(type, handler);
    }
  };
}
