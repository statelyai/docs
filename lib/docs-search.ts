import { flexsearch } from 'fumadocs-core/search/flexsearch';
import type { StructuredData } from 'fumadocs-core/mdx-plugins';
import searchIndex from './search-index.json' with { type: 'json' };
import { rerankResults } from './search-rerank.mjs';

type IndexEntry = {
  title: string;
  description: string;
  url: string;
  id: string;
  structuredData: StructuredData;
  tag: 'docs' | 'blog';
};

type SearchOptions = {
  tag?: string | string[];
  limit?: number;
};

const searchServer = flexsearch({ indexes: searchIndex as IndexEntry[] });

export async function searchDocs(query: string, options?: SearchOptions) {
  const results = await searchServer.search(query, options);
  return rerankResults(results, query);
}
