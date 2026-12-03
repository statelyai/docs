import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { after, test } from 'node:test';
import { chromium } from 'playwright';
import {
  inlineEmbedURL,
  inlineEmbedInit,
} from '../content/components/inlineEmbedURL.ts';

const sdkDir = dirname(
  fileURLToPath(import.meta.resolve('@statelyai/sdk/embed')),
);
const frameModule = ts.transpileModule(
  await readFile(
    new URL('../content/components/statelyVizFrame.ts', import.meta.url),
    'utf8',
  ),
  {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  },
).outputText;
const hostURL = 'https://stately.ai/__docs-layout/';
const hostHTML = `<!doctype html><html><head><style>body{margin:0}#frame{height:100vh}</style>
<script type="importmap">{"imports":{"@statelyai/sdk/embed":"${hostURL}sdk/embed.mjs"}}</script></head>
<body><div id="frame"></div><script type="module">
import { mountStatelyVizFrame } from './frame.js';
window.mountDocsFrame = (options) => {
  const mounted = mountStatelyVizFrame(document.getElementById('frame'), options);
  window.disposeDocsFrame = () => mounted.destroy();
  window.addEventListener('message', event => {
    if (event.origin === 'https://editor.stately.ai' && event.source === mounted.iframe.contentWindow && event.data?.type === '@statelyai.loaded') { window.docsLoaded = true; }
  });
};
</script></body></html>`;
const browser = await chromium.launch();
after(() => browser.close());
const artifactDir = process.env.VIZ_LAYOUT_ARTIFACT_DIR;
if (artifactDir) await mkdir(artifactDir, { recursive: true });

async function render(path, name, check, prepare = (fixture) => fixture, mode) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: 'reduce',
  });
  try {
    await context.route(
      /https:\/\/([^/]+\.)?(mixpanel\.com|mxpnl\.com|plausible\.io|google-analytics\.com|vercel-insights\.com)\//,
      (route) => route.abort(),
    );
    await context.route(`${hostURL}**`, async (route) => {
      const path = new URL(route.request().url()).pathname.slice(
        '/__docs-layout/'.length,
      );
      if (!path)
        return route.fulfill({ contentType: 'text/html', body: hostHTML });
      if (path === 'frame.js')
        return route.fulfill({
          contentType: 'text/javascript',
          body: frameModule,
        });
      if (/^sdk\/[\w.-]+\.mjs$/.test(path))
        return route.fulfill({
          contentType: 'text/javascript',
          body: await readFile(resolve(sdkDir, path.slice(4))),
        });
      return route.fulfill({ status: 404 });
    });
    const host = await context.newPage();
    const errors = [];
    host.on('pageerror', (error) => errors.push(error.message));
    const fixture = prepare(
      JSON.parse(await readFile(new URL(`../${path}`, import.meta.url))),
    );
    await host.goto(hostURL);
    await host.waitForFunction(
      () => typeof window.mountDocsFrame === 'function',
    );
    await host.evaluate((options) => window.mountDocsFrame(options), {
      src: inlineEmbedURL(fixture, 'dark', mode),
      init: inlineEmbedInit(fixture, 'dark', mode),
      title: name,
      colorScheme: 'dark',
    });
    await host.waitForFunction(() => window.docsLoaded, undefined, {
      timeout: 60000,
    });
    const page = host
      .frames()
      .find((frame) =>
        frame.url().startsWith('https://editor.stately.ai/embed'),
      );
    assert.ok(page, 'SDK embed frame must be mounted');
    await page.locator('[data-flow-node-kind="state"]').first().waitFor();
    await page
      .getByText('Loading machine...', { exact: true })
      .waitFor({ state: 'hidden' });
    await page.evaluate(() => document.fonts.ready);
    function countImages(node) {
      return (
        (node.data.assets ?? []).filter(
          (asset) => asset.template === '@stately.image',
        ).length +
        node.nodes.reduce((count, child) => count + countImages(child), 0)
      );
    }
    const imageCount = fixture.definition.rootNode
      ? countImages(fixture.definition.rootNode)
      : 0;
    if (imageCount) {
      await page.waitForFunction(
        (count) =>
          document.images.length >= count &&
          [...document.images].every(
            (image) => image.complete && image.naturalWidth > 0,
          ),
        imageCount,
      );
    }
    // Bring every image-backed state into view before reading DOM bounds.
    await host
      .getByRole('button', { name: 'Click to interact', exact: true })
      .click();
    await page
      .getByRole('button', { name: 'Fit to content', exact: true })
      .first()
      .click();
    // Compare relative geometry so viewport pan/zoom does not mask layout stability.
    const stable = await page.evaluate(async () => {
      let previous = '';
      let stable = 0;
      const deadline = performance.now() + 15000;
      while (stable < 60 && performance.now() < deadline) {
        await new Promise(requestAnimationFrame);
        const origin = document
          .querySelector('[data-flow-node-kind="state"]')
          .getBoundingClientRect();
        const scale = 100 / origin.width;
        const next = JSON.stringify(
          [
            ...document.querySelectorAll(
              '[data-flow-node-kind], [data-flow-edge-label-id]',
            ),
          ].map((element) => {
            const rect = element.getBoundingClientRect();
            return [
              rect.x - origin.x,
              rect.y - origin.y,
              rect.width,
              rect.height,
            ].map((value) => Math.round(value * scale * 10));
          }),
        );
        stable = next === previous ? stable + 1 : 0;
        previous = next;
      }
      return stable >= 60;
    });
    const entities = await page
      .locator('[data-flow-node-kind], [data-flow-edge-label-id]')
      .evaluateAll((elements) =>
        elements.map((element) => ({
          id: element.getAttribute('data-id'),
          parent: element.getAttribute('data-flow-parent-id'),
          kind: element.getAttribute('data-flow-node-kind') ?? 'transition',
          text: element.textContent,
          ...element.getBoundingClientRect().toJSON(),
        })),
      );
    assert.equal(errors.length, 0, errors.join('\n'));
    if (artifactDir)
      await host
        .locator('iframe')
        .screenshot({ path: resolve(artifactDir, `${name}.png`) });
    if (artifactDir)
      await writeFile(
        resolve(artifactDir, `${name}.json`),
        JSON.stringify(entities, null, 2),
      );
    await check(entities, page);
    await host.evaluate(() => window.disposeDocsFrame());
    assert.equal(
      await host.locator('iframe').count(),
      0,
      'Unmount must remove the SDK frame',
    );
    assert.ok(
      stable,
      `Diagram geometry did not settle: ${JSON.stringify(entities)}`,
    );
  } finally {
    await context.close();
  }
}

function overlaps(a, b) {
  return (
    Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
  );
}

function state(entities, label) {
  const entity = entities.find(
    (item) =>
      item.kind === 'state' &&
      (item.text === label ||
        item.text.startsWith(`${label}Child`) ||
        item.text.startsWith(`${label}Fullscreen`) ||
        item.text.endsWith(label)),
  );
  assert.ok(entity, `Missing state: ${label}`);
  assert.ok(
    entity.width > 0 && entity.height > 0,
    `Unmeasured state: ${label}`,
  );
  return entity;
}

function noStateLabelOverlap(entities) {
  const states = entities.filter(
    (item) =>
      item.kind === 'state' &&
      !entities.some(
        (child) => child.kind === 'state' && child.parent === item.id,
      ),
  );
  const labels = entities.filter((item) => item.kind === 'transition');
  assert.ok(labels.length > 0, 'Missing transition labels');
  for (const label of labels) {
    for (const node of states) {
      assert.ok(!overlaps(label, node), `${label.text} overlaps ${node.text}`);
    }
  }
}

test('Text: measured transition labels do not cover either state', () =>
  render(
    'public/viz-snapshots/fa84c2d4-7c42-4f67-8bde-66f972133703.json',
    'text',
    (entities) => {
      state(entities, 'reading');
      state(entities, 'editing');
      assert.equal(
        entities.filter((item) => item.kind === 'transition').length,
        4,
      );
      noStateLabelOverlap(entities);
    },
  ));

test('Video player: all three children fit inside Opened without overlap', () =>
  render(
    'content/machines/9ba5377c-aab3-4465-8909-4eea499622fa.json',
    'video',
    (entities) => {
      const parent = state(entities, 'Opened');
      const children = ['Playing', 'Paused', 'Stopped'].map((label) =>
        state(entities, label),
      );
      for (const child of children) {
        assert.equal(child.parent, parent.id);
        assert.ok(
          child.left >= parent.left &&
            child.right <= parent.right &&
            child.top >= parent.top &&
            child.bottom <= parent.bottom,
          `${child.text} outside Opened`,
        );
      }
      for (const [i, child] of children.entries()) {
        for (const sibling of children.slice(i + 1))
          assert.ok(!overlaps(child, sibling));
      }
      noStateLabelOverlap(entities);
    },
  ));

test('Dog walk: directional notes stay beside their intended states', () =>
  render(
    'content/machines/7879be19-d267-4e75-9a7d-6a870d540257.json',
    'notes',
    (entities) => {
      const notes = entities.filter((item) => item.kind === 'annotation');
      assert.equal(notes.length, 4);
      const initial = notes.find((item) =>
        item.text.startsWith('this is the initial state'),
      );
      const final = notes.find((item) =>
        item.text.startsWith('↑ the walk complete'),
      );
      assert.ok(initial && final);
      const waiting = state(entities, 'waiting');
      const complete = state(entities, 'walk complete');
      assert.ok(
        initial.right <= waiting.left,
        'Right-pointing note must be left of waiting',
      );
      assert.ok(
        initial.top < waiting.bottom && initial.bottom > waiting.top,
        'Right-pointing note must align vertically with waiting',
      );
      assert.ok(
        final.top >= complete.bottom,
        'Up-pointing note must be below walk complete',
      );
      assert.ok(
        final.left < complete.right && final.right > complete.left,
        'Up-pointing note must align horizontally with walk complete',
      );
      noStateLabelOverlap(entities);
    },
  ));

test('Text: coincident saved coordinates are replaced by automatic layout', () =>
  render(
    'public/viz-snapshots/fa84c2d4-7c42-4f67-8bde-66f972133703.json',
    'text-stale',
    (entities) => {
      const reading = state(entities, 'reading');
      const editing = state(entities, 'editing');
      assert.ok(
        !overlaps(reading, editing),
        'Saved state overlap must be removed',
      );
      noStateLabelOverlap(entities);
    },
    (fixture) => {
      function collapse(node) {
        node.position = { x: 0, y: 0 };
        node.nodes.forEach(collapse);
      }
      collapse(fixture.definition.rootNode);
      fixture.definition.edges.forEach((edge) => {
        edge.position = { x: 0, y: 0 };
      });
      return fixture;
    },
  ));

test('Simulation previews retain the simulation dock', () =>
  render(
    'public/viz-snapshots/fa84c2d4-7c42-4f67-8bde-66f972133703.json',
    'simulation',
    async (entities, page) => {
      noStateLabelOverlap(entities);
      await page.getByRole('group', { name: 'Simulation controls' }).waitFor();
      assert.ok(
        await page
          .getByRole('button', { name: 'Stop simulation' })
          .first()
          .isVisible(),
      );
    },
    undefined,
    'Simulate',
  ));
