// Helpers for the expense and payment lists.

// Rows asked for per request. The server may send fewer than this.
export const LIST_PAGE_SIZE = 200;

// A first page shorter than this is the whole list: no need to ask for more.
const SMALLEST_PAGE = 10;

// Stops a misbehaving server from keeping us asking forever.
const MAX_PAGES = 500;

/**
 * Every row of a paged list. fetchPage(page, pageSize) resolves to an array.
 *
 * The server may cap the page size, so a page shorter than we asked for does
 * not mean "the end". We stop at an empty page, a page with nothing new, or a
 * page shorter than the first one. If any page fails, the whole load fails,
 * so a partly loaded list is never shown as if it were complete.
 */
export const fetchAllPages = async (fetchPage, pageSize = LIST_PAGE_SIZE) => {
  const rows = [];
  const seen = new Set();
  let firstPageLength = 0;
  for (let page = 1; page <= MAX_PAGES; page++) {
    const batch = await fetchPage(page, pageSize);
    const fresh = batch.filter(row => !seen.has(row.Id));
    fresh.forEach(row => seen.add(row.Id));
    rows.push(...fresh);
    if (page === 1) firstPageLength = batch.length;
    if (
      fresh.length === 0 ||
      batch.length < SMALLEST_PAGE ||
      batch.length < firstPageLength
    ) {
      return rows;
    }
  }
  throw new Error('Too many pages');
};

/** True when any of the texts contains the search words. Blanks are fine. */
export const matchesSearch = (search, ...texts) => {
  const wanted = search.trim().toLowerCase();
  return (
    !wanted ||
    texts.some(text =>
      String(text ?? '')
        .toLowerCase()
        .includes(wanted),
    )
  );
};

/**
 * The first `limit` rows of [{ date, children, ...totals }] groups. A day cut
 * in the middle keeps its full total, because that is what the day added up to.
 */
export const firstRows = (groups, limit) => {
  const visible = [];
  let left = limit;
  for (const group of groups) {
    if (left <= 0) break;
    visible.push(
      group.children.length > left
        ? { ...group, children: group.children.slice(0, left) }
        : group,
    );
    left -= group.children.length;
  }
  return visible;
};
