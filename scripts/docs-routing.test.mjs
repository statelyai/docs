import assert from 'node:assert/strict';
import test from 'node:test';
import 'next/dist/server/node-environment-baseline.js';
import { NextRequest } from 'next/server.js';
import {
  getRewrittenUrl,
  unstable_doesMiddlewareMatch as matches,
  unstable_getResponseFromNextConfig as route,
} from 'next/experimental/testing/server.js';
import { MARKDOWN_ACCEPT } from '../lib/discovery-links.mjs';
import nextConfig from '../next.config.mjs';
import { config, proxy } from '../proxy.ts';

const url = 'https://stately.ai/docs/statecharts';
const sitemapLink = /<https:\/\/stately\.ai\/sitemap\.xml>; rel="sitemap"/;
const llmsLink = /<https:\/\/stately\.ai\/llms\.txt>; rel="describedby"/;

test('ordinary page loads and route prefetches skip the proxy', () => {
  assert.equal(config.matcher[0].has[0].value, MARKDOWN_ACCEPT);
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

test('docs still negotiate Markdown using Accept quality values', async () => {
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
    // Markdown keeps its canonical Link. HTML gets the discovery links.
    const link = response.headers.get('link');
    if (markdown) {
      assert.equal(link, null, accept);
    } else {
      assert.match(link, sitemapLink, accept);
      assert.match(link, llmsLink, accept);
    }
    const page = await route({ url, headers, nextConfig });
    assert.equal(page.headers.has('link'), false, accept);
  }
});

test('static routing keeps discovery links on pages and rewrites .mdx', async () => {
  for (const [path, accept] of [
    ['/', undefined],
    ['/blog', undefined],
    ['/docs', undefined],
    ['/docs/statecharts', undefined],
    ['/docs/statecharts', 'text/html'],
    ['/', 'text/markdown'],
    ['/docs', 'text/markdown'],
  ]) {
    const response = await route({
      url: new URL(path, url).href,
      headers: accept && { accept },
      nextConfig,
    });
    const link = response.headers.get('link');
    assert.match(link, sitemapLink, `${path} ${accept}`);
    assert.match(link, llmsLink, `${path} ${accept}`);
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
