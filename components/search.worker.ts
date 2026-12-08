import { createClientSearch } from '@/lib/client-search.mjs';

export type SearchRequest = { id: number; query: string };

const search = fetch('/docs/search-index.json')
  .then((res) => {
    if (!res.ok) throw new Error(`Search index request failed: ${res.status}`);
    return res.json();
  })
  .then(createClientSearch);

self.onmessage = async ({ data }: MessageEvent<SearchRequest>) => {
  try {
    self.postMessage({ id: data.id, results: (await search)(data.query) });
  } catch (error) {
    self.postMessage({ id: data.id, error: String(error) });
  }
};
