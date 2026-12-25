import assert from 'node:assert/strict';
import test from 'node:test';
import { createSearchLoader } from '../lib/client-search.mjs';

const page = {
  id: 'final-states',
  url: '/docs/final-states',
  title: 'Final states',
  description: '',
  tag: 'docs',
  structuredData: { headings: [], contents: [] },
};

test('search works again after the index fails to load once', async () => {
  let loads = 0;
  const loadSearch = createSearchLoader(async () => {
    loads++;
    if (loads === 1) throw new Error('offline');
    return [page];
  });

  await assert.rejects(loadSearch(), /offline/);
  const search = await loadSearch();
  await loadSearch();

  assert.equal(search('final')[0].url, '/docs/final-states');
  assert.equal(loads, 2);
});
