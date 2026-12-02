import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  inlineEmbedInit,
  inlineEmbedEditURL,
  inlineEmbedURL,
} from '../content/components/inlineEmbedURL.ts';

function decode(url, edit = false) {
  const parsed = new URL(url);
  const params = edit
    ? parsed.searchParams
    : new URLSearchParams(parsed.hash.slice(1));
  return JSON.parse(Buffer.from(params.get('machine'), 'base64url').toString());
}

test('viewing and simulation embeds initially expand authored machines', () => {
  for (const format of ['xstate', 'xstate-json']) {
    const definition = format === 'xstate' ? 'createMachine({})' : {};
    for (const mode of [undefined, 'simulate']) {
      const url = new URL(
        inlineEmbedURL({ format, definition }, 'light', mode),
      );
      assert.equal(new URLSearchParams(url.hash.slice(1)).get('expanded'), '1');
    }
  }
});

for (const path of [
  'public/viz-snapshots/89e9d8f1-73d6-4dee-92bc-1796270e2f50.json',
  'public/viz-snapshots/fa84c2d4-7c42-4f67-8bde-66f972133703.json',
  'content/machines/7879be19-d267-4e75-9a7d-6a870d540257.json',
  'content/machines/9ba5377c-aab3-4465-8909-4eea499622fa.json',
]) {
  test(`${path}: preserve the exact snapshot for SDK initialization and links`, () => {
    const snapshot = JSON.parse(
      readFileSync(new URL(`../${path}`, import.meta.url)),
    );
    const before = structuredClone(snapshot);
    const url = new URL(inlineEmbedURL(snapshot, 'dark'));
    assert.equal(new URLSearchParams(url.hash.slice(1)).has('expanded'), false);
    const view = decode(url);
    const edit = decode(
      inlineEmbedEditURL(snapshot, 'docs-xstate-overview'),
      true,
    );
    assert.deepEqual(view, edit);
    assert.deepEqual(snapshot, before);

    assert.deepEqual(view, before.definition);
    const init = inlineEmbedInit(snapshot, 'dark');
    assert.deepEqual(init.machine, before.definition);
    assert.deepEqual(init.autoLayout, {});
    assert.equal(init.format, snapshot.format);
    assert.equal(init.readOnly, true);
  });
}

test('XGraph keeps saved layout while SDK initialization requests its replacement', () => {
  const graph = {
    nodes: [
      {
        id: 'parent',
        data: {
          layout: {
            status: 'complete',
            direction: 'UP',
            children: { display: 'inline' },
          },
        },
      },
    ],
    edges: [],
    layout: { status: 'complete', direction: 'RIGHT' },
    data: { context: { position: { x: 5, y: 8 }, size: 3 } },
  };
  const before = structuredClone(graph);
  const decoded = decode(inlineEmbedURL(graph, 'light'));
  assert.deepEqual(decoded, before);
  assert.deepEqual(inlineEmbedInit(graph, 'light').machine, before);
  assert.deepEqual(inlineEmbedInit(graph, 'light').autoLayout, {});
  assert.deepEqual(graph, before);
});

test('XGraph nodes without optional data still serialize for viewer normalization', () => {
  const graph = { nodes: [{ id: 'state' }], edges: [] };
  const decoded = decode(inlineEmbedURL(graph, 'light'));
  assert.deepEqual(decoded.nodes, graph.nodes);
  assert.equal(decoded.layout, undefined);
  assert.deepEqual(inlineEmbedInit(graph, 'light').machine, graph);
});

test('Dog walk notes use explicit sibling anchors and images use attachment sizing', () => {
  const snapshot = JSON.parse(
    readFileSync(
      new URL(
        '../content/machines/7879be19-d267-4e75-9a7d-6a870d540257.json',
        import.meta.url,
      ),
    ),
  );
  let annotations = 0;
  let images = 0;
  function visit(parent) {
    for (const child of parent.nodes) {
      if (child.data.type === 'annotation') {
        annotations++;
        const [target] = child.data.data.referenceIds;
        assert.ok(parent.nodes.some((node) => node.uniqueId === target));
        assert.ok(
          ['left', 'top', 'bottom'].includes(child.data.data.placement),
        );
        assert.deepEqual(child.position, { x: 0, y: 0 });
      }
      images += child.data.assets.filter(
        (asset) => asset.template === '@stately.image',
      ).length;
      visit(child);
    }
  }
  visit(snapshot.definition.rootNode);
  assert.equal(annotations, 4);
  assert.equal(images, 4);
});

test('SDK previews retain simulation controls and expanded authored states', () => {
  const machine = { format: 'xstate-json', definition: { id: 'authored' } };
  for (const mode of ['Simulate', 'simulating']) {
    const init = inlineEmbedInit(machine, 'light', mode);
    assert.equal(init.mode, 'simulating');
    assert.ok(init.chrome.canvasSlots.includes('simulationControls'));
    assert.equal(init.capabilities.simulate, true);
  }
  const init = inlineEmbedInit(machine, 'dark');
  assert.equal(init.mode, 'viewing');
  assert.equal(init.theme, 'dark');
  assert.equal(init.presentation.defaultChildStateDisplay, 'inline');
  assert.equal(init.capabilities.export, false);
  assert.equal(init.settings.layout.autopush, false);
});

test('SDK previews and links reject unsupported inputs', () => {
  for (const value of [
    null,
    [],
    'source',
    { format: 'unknown', definition: {} },
  ]) {
    assert.equal(inlineEmbedInit(value, 'dark'), null);
    assert.equal(inlineEmbedURL(value, 'dark'), null);
  }
});
