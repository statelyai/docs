import assert from 'node:assert/strict';
import test from 'node:test';
import 'next/dist/server/node-environment-baseline.js';
import { NextRequest } from 'next/server.js';
import {
  getRewrittenUrl,
  unstable_doesMiddlewareMatch as matches,
  unstable_getResponseFromNextConfig as route,
} from 'next/experimental/testing/server.js';
import nextConfig from '../next.config.mjs';
import { config, proxy } from '../proxy.ts';

const url = 'https://stately.ai/docs/statecharts';

test('ordinary page loads and route prefetches skip the proxy', () => {
  for (const accept of [
    'text/html',
    'text/x-component',
    '*/*',
    'application/json',
  ]) {
    assert.equal(matches({ config, url, headers: { accept } }), false, accept);
  }
  assert.equal(matches({ config, url }), false);
  for (const path of [
    '/',
    '/blog/post',
    '/docs',
    '/docs/statecharts.mdx',
    '/docs/og/test/image.png',
  ]) {
    assert.equal(
      matches({ config, url: path, headers: { accept: 'text/markdown' } }),
      false,
      path,
    );
  }
});

test('docs still negotiate Markdown using Accept quality values', () => {
  for (const [accept, markdown] of [
    ['text/markdown', true],
    ['text/plain', true],
    ['TeXt/X-Markdown', true],
    ['text/html;q=0.5, text/markdown', true],
    ['text/html, text/markdown;q=0.1', false],
    ['text/markdown;q=0', false],
  ]) {
    const headers = { accept };
    assert.ok(matches({ config, url, headers }), accept);
    const response = proxy(new NextRequest(url, { headers }));
    assert.equal(
      getRewrittenUrl(response),
      markdown ? 'https://stately.ai/llms.mdx/statecharts' : null,
      accept,
    );
  }
});

test('static routing keeps discovery links on pages and rewrites .mdx', async () => {
  for (const path of ['/', '/blog', '/docs/statecharts']) {
    const response = await route({ url: new URL(path, url).href, nextConfig });
    const link = response.headers.get('link');
    assert.match(link, /<https:\/\/stately\.ai\/sitemap\.xml>; rel="sitemap"/);
    assert.match(link, /<https:\/\/stately\.ai\/llms\.txt>; rel="describedby"/);
  }
  const mdx = await route({ url: url + '.mdx', nextConfig });
  assert.equal(getRewrittenUrl(mdx), 'https://stately.ai/llms.mdx/statecharts');
  assert.equal(mdx.headers.has('link'), false);
  for (const path of [
    '/api/docs/chat',
    '/_next/static/chunk.js',
    '/assets/image.svg',
  ]) {
    const response = await route({ url: new URL(path, url).href, nextConfig });
    assert.equal(response.headers.has('link'), false, path);
  }
});
