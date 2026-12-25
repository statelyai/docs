import { createSearchLoader } from '@/lib/client-search.mjs';

export type SearchRequest = { id: number; query: string };

const loadSearch = createSearchLoader(async () => {
  const res = await fetch('/docs/search-index.json');
  if (!res.ok) throw new Error(`Search index request failed: ${res.status}`);
  return res.json();
});

// Start downloading as soon as the worker starts. Queries report failures.
loadSearch().catch(() => {});

self.onmessage = async ({ data }: MessageEvent<SearchRequest>) => {
  try {
    const search = await loadSearch();
    self.postMessage({ id: data.id, results: search(data.query) });
  } catch (error) {
    self.postMessage({ id: data.id, error: String(error) });
  }
};
