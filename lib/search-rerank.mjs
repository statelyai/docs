export function titleMatchScore(query, title) {
  if (title === query) return 4;
  if (title.startsWith(query)) return 3;
  const words = title.split(/[^a-z0-9]+/i).filter(Boolean);
  if (words.some((word) => word === query)) return 2;
  if (title.includes(query)) return 1;
  return 0;
}

/**
 * Orders page groups: docs before blog, then by how well the page title
 * matches the query, then shorter titles first. A page result's `content` is
 * its title, and blog pages are the ones under `/blog`.
 *
 * @template {{ type: string; url: string; content: string }} T
 * @param {T[]} results
 * @param {string} query
 * @returns {T[]}
 */
export function rerankResults(results, query) {
  /** @type {T[][]} */
  const groups = [];
  for (const item of results) {
    if (item.type === 'page') {
      groups.push([item]);
    } else if (groups.length > 0) {
      groups.at(-1)?.push(item);
    }
  }

  const queryLower = query.toLowerCase();
  /** @param {T[]} group */
  const rank = (group) => {
    const title = group[0].content.toLowerCase();
    return {
      title,
      docs: group[0].url.startsWith('/blog') ? 0 : 1,
      score: titleMatchScore(queryLower, title),
    };
  };
  groups.sort((a, b) => {
    const A = rank(a);
    const B = rank(b);
    return B.docs - A.docs || B.score - A.score || A.title.length - B.title.length;
  });

  return groups.flat();
}
