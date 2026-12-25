import MiniSearch from 'minisearch';
import { titleMatchScore } from './search-rerank.mjs';

const MAX_PAGES = 20;
const MAX_SECTIONS_PER_PAGE = 3;

/**
 * Builds the in-browser search used by the cmd-k dialog. Matches word
 * prefixes and tolerates typos: 1 edit for 4-letter words, 2 for longer ones.
 *
 * @param {Array<{ id: string; url: string; title: string; description: string; tag: string;
 *   structuredData: { headings: { id: string; content: string }[]; contents: { heading?: string; content: string }[] } }>} pages
 */
export function createClientSearch(pages) {
  const docs = [];
  for (const page of pages) {
    let n = 0;
    const add = (type, url, content) =>
      docs.push({ id: `${page.id}#${n++}`, page: page.id, type, url, content });
    add('page', page.url, page.title);
    const { headings, contents } = page.structuredData;
    if (page.description && !contents.some((c) => c.content === page.description)) {
      add('text', page.url, page.description);
    }
    for (const heading of headings) add('heading', `${page.url}#${heading.id}`, heading.content);
    for (const item of contents) {
      add('text', item.heading ? `${page.url}#${item.heading}` : page.url, item.content);
    }
  }

  const pageById = new Map(pages.map((page) => [page.id, page]));
  const index = new MiniSearch({
    fields: ['content'],
    storeFields: ['page', 'type', 'url', 'content'],
    searchOptions: {
      prefix: (term) => term.length >= 3,
      fuzzy: (term) => (term.length >= 5 ? 2 : term.length === 4 ? 1 : 0),
      combineWith: 'AND',
      boostDocument: (_id, _term, stored) => (stored?.type === 'page' ? 2 : 1),
    },
  });
  index.addAll(docs);

  /** @param {string} query */
  return function search(query) {
    const queryLower = query.trim().toLowerCase();
    if (!queryLower) return [];

    // Group hits by page. A page's score is its best hit.
    const groups = new Map();
    for (const hit of index.search(queryLower)) {
      let group = groups.get(hit.page);
      if (!group) {
        group = { page: pageById.get(hit.page), score: hit.score, sections: [] };
        groups.set(hit.page, group);
      }
      if (hit.type !== 'page' && group.sections.length < MAX_SECTIONS_PER_PAGE) {
        group.sections.push(hit);
      }
    }

    // Docs before blog, then pages whose title matches the query, then relevance.
    const ranked = [...groups.values()]
      .map((group) => ({
        ...group,
        docs: group.page.tag === 'blog' ? 0 : 1,
        title: titleMatchScore(queryLower, group.page.title.toLowerCase()),
      }))
      .sort((a, b) => b.docs - a.docs || b.title - a.title || b.score - a.score)
      .slice(0, MAX_PAGES);

    return ranked.flatMap(({ page, sections }) => [
      { id: page.id, type: 'page', url: page.url, content: page.title },
      ...sections.map((hit) => ({ id: hit.id, type: hit.type, url: hit.url, content: hit.content })),
    ]);
  };
}

/**
 * Loads the search index once and shares it between queries. A failed load is
 * not kept, so the next query tries again.
 *
 * @param {() => Promise<Parameters<typeof createClientSearch>[0]>} loadPages
 */
export function createSearchLoader(loadPages) {
  /** @type {Promise<ReturnType<typeof createClientSearch>> | undefined} */
  let search;
  return () => {
    search ??= loadPages()
      .then(createClientSearch)
      .catch((error) => {
        search = undefined;
        throw error;
      });
    return search;
  };
}
