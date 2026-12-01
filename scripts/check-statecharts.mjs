import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const base = process.argv[2];
assert(base, 'Usage: node scripts/check-statecharts.mjs <base-url>');
const route = '/docs/statecharts';
const canonical = `https://stately.ai${route}`;
const get = (path, options) => fetch(new URL(path, base), options);

const response = await get(route);
assert.equal(response.status, 200);
const html = await response.text();
assert.match(
  html,
  /<title>What are statecharts\? Examples and notation \| Stately<\/title>/,
);
assert.match(
  html,
  /rel="canonical" href="https:\/\/stately.ai\/docs\/statecharts"/,
);
assert.match(
  html,
  /Learn what statecharts are, how they extend state machines/,
);
assert.match(html, /name="twitter:card" content="summary_large_image"/);
assert(!/<meta[^>]*name="robots"[^>]*noindex/.test(html));
assert.equal((html.match(/<h1\b/g) ?? []).length, 1);
assert.equal(
  (html.match(/<iframe\b/g) ?? []).length,
  0,
  'Embeds wait for interaction',
);
assert.equal((html.match(/<summary\b/g) ?? []).length, 3);
for (const file of ['coffee-order', 'coffee-nested', 'coffee-donut-parallel']) {
  assert.match(
    html,
    new RegExp(`<img[^>]+src="/assets/statecharts/${file}\\.jpg"`),
  );
  const image = await get(`/assets/statecharts/${file}.jpg`);
  assert.equal(image.status, 200);
  assert.match(image.headers.get('content-type'), /image\/jpeg/);
}
assert.match(html, /data-statechart-actions/);
assert.match(
  html.replaceAll('<!-- -->', ''),
  /Try the sample simulation<\/a> without an account\. Sign in/,
);
const sourceModels = {};
for (const id of ['coffee-order', 'coffee-nested', 'coffee-donut-parallel']) {
  const source = await get(`/assets/statecharts/examples/${id}.json`);
  assert.equal(source.status, 200);
  const model = await source.json();
  assert(model.states);
  assert.deepEqual(
    model,
    JSON.parse(
      await readFile(
        new URL(
          `../public/assets/statecharts/examples/${id}.json`,
          import.meta.url,
        ),
        'utf8',
      ),
    ),
    `${id} downloads the checked-in definition`,
  );
  sourceModels[id] = model;
}
const handoffs = [
  ...html.matchAll(
    /<div data-statechart-handoff="([^"]+)"[^>]*>(.*?)<\/div>/gs,
  ),
];
assert.equal(
  handoffs.length,
  3,
  'All examples expose an edit and download handoff in initial HTML',
);
assert.deepEqual(
  handoffs.map(([, id]) => id).sort(),
  Object.keys(sourceModels).sort(),
  'Each distinct example has a handoff',
);
for (const [, id, content] of handoffs) {
  assert(sourceModels[id], `Known handoff: ${id}`);
  assert(
    !content.includes('<details'),
    'Edit links do not require opening a disclosure',
  );
  assert.match(
    content,
    new RegExp(`href="/assets/statecharts/examples/${id}\\.json" download`),
  );
  assert.match(content, /Changes in this view are not saved to/);
  assert.match(content, /plausible-event-name=Editor\+CTA/);
  const href = content.match(
    /href="(https:\/\/editor\.stately\.ai\/embed[^"]+)"/,
  )[1];
  const edit = new URL(href.replaceAll('&amp;', '&'));
  assert.equal(edit.searchParams.get('mode'), 'editing');
  assert.equal(edit.searchParams.get('format'), 'xstate-json');
  assert.equal(edit.searchParams.get('source'), 'docs-statecharts');
  const editModel = JSON.parse(
    Buffer.from(edit.searchParams.get('machine'), 'base64url').toString('utf8'),
  );
  assert.deepEqual(
    editModel,
    sourceModels[id],
    `${id} edits the downloaded model`,
  );
  const vizHref = [
    ...html.matchAll(/href="(https:\/\/editor\.stately\.ai\/viz[^"]+)"/g),
  ]
    .map((match) => new URL(match[1].replaceAll('&amp;', '&')))
    .find((url) => {
      const fragment = new URLSearchParams(url.hash.slice(1));
      return fragment.get('machine') === edit.searchParams.get('machine');
    });
  assert(vizHref, `${id} read-only and editable links carry identical models`);
}
const parallelResponse = await get('/docs/xstate/v5/parallel-states');
assert.equal(parallelResponse.status, 200);
const parallelHTML = await parallelResponse.text();
assert.match(parallelHTML, /id="try-a-parallel-state"/);
assert.match(parallelHTML, /COFFEE_READY/);
assert.match(parallelHTML, /DONUT_READY/);
assert.doesNotMatch(parallelHTML, /data-embed-handoff/);
const parallelEditHref = parallelHTML.match(
  /href="(https:\/\/editor\.stately\.ai\/embed[^"]+)"/,
)[1];
const parallelEdit = new URL(parallelEditHref.replaceAll('&amp;', '&'));
assert.equal(parallelEdit.searchParams.get('source'), 'docs-parallel-states');
assert.equal(parallelEdit.searchParams.get('mode'), 'editing');
assert.deepEqual(
  JSON.parse(
    Buffer.from(parallelEdit.searchParams.get('machine'), 'base64url'),
  ),
  sourceModels['coffee-donut-parallel'],
  'The parallel guide edits the downloadable parallel model',
);
const parallelViewHref = parallelHTML.match(
  /href="(https:\/\/editor\.stately\.ai\/viz\?source=docs-parallel-states[^"]+)"/,
)[1];
const parallelView = new URL(parallelViewHref.replaceAll('&amp;', '&'));
assert.equal(parallelView.searchParams.get('source'), 'docs-parallel-states');
assert.equal(
  new URLSearchParams(parallelView.hash.slice(1)).get('machine'),
  parallelEdit.searchParams.get('machine'),
  'The parallel guide views and edits the same model',
);
const xstateOverviewResponse = await get('/docs/xstate/v5');
assert.equal(xstateOverviewResponse.status, 200);
const xstateOverview = await xstateOverviewResponse.text();
assert.match(xstateOverview, /href="\/docs\/statecharts"/);
assert.equal(
  (xstateOverview.match(/<div data-embed="waiting"/g) ?? []).length,
  2,
);
assert.doesNotMatch(xstateOverview, /<iframe\b/);
const overviewHandoffs = [
  ...xstateOverview.matchAll(
    /<div data-embed-handoff="([^"]+)"[^>]*>(.*?)<\/div>/gs,
  ),
];
const overviewSnapshots = {
  'Count machine': '89e9d8f1-73d6-4dee-92bc-1796270e2f50',
  'Text machine': 'fa84c2d4-7c42-4f67-8bde-66f972133703',
};
assert.deepEqual(
  overviewHandoffs.map(([, label]) => label),
  Object.keys(overviewSnapshots),
  'Both overview examples have an edit link in the initial HTML',
);
for (const [, label, content] of overviewHandoffs) {
  const href = content.match(/href="([^"]+)"/)?.[1];
  assert(href, `Edit URL for ${label}`);
  assert.match(content, /target="_blank" rel="noopener noreferrer"/);
  assert.match(content, /plausible-event-name=Editor\+CTA/);
  assert.match(
    content.replaceAll('<!-- -->', ''),
    new RegExp(`Edit ${label} in Stately`),
  );
  assert.match(
    content,
    /Sign in to edit\. Export your changes before leaving\./,
  );
  const edit = new URL(href.replaceAll('&amp;', '&'));
  assert.equal(edit.origin, 'https://editor.stately.ai');
  assert.equal(edit.pathname, '/embed');
  assert.equal(edit.searchParams.get('mode'), 'editing');
  assert.equal(edit.searchParams.get('source'), 'docs-xstate-overview');
  const snapshot = JSON.parse(
    await readFile(
      new URL(
        `../public/viz-snapshots/${overviewSnapshots[label]}.json`,
        import.meta.url,
      ),
      'utf8',
    ),
  );
  assert.equal(edit.searchParams.get('format'), snapshot.format);
  const definition = JSON.parse(
    Buffer.from(edit.searchParams.get('machine'), 'base64url').toString('utf8'),
  );
  const expected = structuredClone(snapshot.definition);
  function clearMeasurements(node) {
    if (node.data?.type === 'annotation') return;
    delete node.size;
    node.nodes?.forEach(clearMeasurements);
  }
  clearMeasurements(expected.rootNode);
  expected.edges.forEach(clearMeasurements);
  assert.deepEqual(
    definition,
    expected,
    `${label} retains its machine without saved state measurements`,
  );
}
const overview = await (
  await get('/docs/state-machines-and-statecharts')
).text();
assert.match(
  overview,
  /<title>What are state machines\? States, events, and transitions \| Stately<\/title>/,
);
assert.match(
  overview,
  /name="description" content="Learn state machine basics/,
);
assert.match(
  overview,
  /rel="canonical" href="https:\/\/stately.ai\/docs\/state-machines-and-statecharts"/,
);
assert.doesNotMatch(overview, /data-embed-handoff/);
const harel = await (await get('/docs/harel-statecharts')).text();
assert.match(
  harel,
  /rel="canonical" href="https:\/\/stately.ai\/docs\/harel-statecharts"/,
);
assert.match(
  harel,
  /practical introduction with editable coffee and donut examples/,
);
assert(
  !harel.includes('data-statechart-handoff'),
  'Paper adaptations retain their existing read-only role',
);
const imports = await (await get('/docs/import-from-code')).text();
assert.match(imports, /id="import-an-example-in-the-stately-editor"/);

for (const path of [
  '/docs',
  '/docs/state-machines-and-statecharts',
  '/docs/glossary',
  '/',
]) {
  const page = await get(path);
  assert.equal(page.status, 200);
  assert.match(
    await page.text(),
    /href="\/docs\/statecharts"/,
    `${path} links to the guide`,
  );
}
for (const suffix of ['', '?source=historical-link']) {
  const redirect = await get(
    `/docs/xstate/basics/what-is-a-statechart${suffix}`,
    { redirect: 'manual' },
  );
  assert.equal(redirect.status, 308);
  const destination = new URL(redirect.headers.get('location'), base);
  assert.equal(destination.pathname, route);
  assert.equal(destination.search, suffix);
}
const sitemap = await (await get('/sitemap.xml')).text();
assert.equal(
  (sitemap.match(new RegExp(`<loc>${canonical}</loc>`, 'g')) ?? []).length,
  1,
);
assert(!sitemap.includes('/docs/xstate/basics/what-is-a-statechart'));
const markdown = await get(`${route}.mdx`);
assert.equal(markdown.status, 200);
assert.match(
  markdown.headers.get('link'),
  /https:\/\/stately.ai\/docs\/statecharts/,
);
assert.match(await markdown.text(), /Nested states/);
const announcement = await get('/blog/2023-01-19-introducing-the-stately-docs');
assert.equal(announcement.status, 200);
assert.match(
  await announcement.text(),
  /href="https:\/\/stately.ai\/docs\/xstate"[^>]*>jump straight into XState/,
  'The coding invitation still links to XState documentation',
);
console.log(
  'Statecharts guide, XState overview, exact-model handoffs, static diagrams, deferred embeds, page roles, discovery links, 308 redirect, sitemap, and Markdown: PASS',
);
