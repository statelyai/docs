import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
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

for (const id of [
  '89e9d8f1-73d6-4dee-92bc-1796270e2f50',
  'fa84c2d4-7c42-4f67-8bde-66f972133703',
]) {
  test(`${id}: discard saved geometry without changing machine behavior`, () => {
    const snapshot = JSON.parse(
      readFileSync(
        new URL(`../public/viz-snapshots/${id}.json`, import.meta.url),
      ),
    );
    const before = structuredClone(snapshot);
    const view = decode(inlineEmbedURL(snapshot, 'dark'));
    const edit = decode(
      inlineEmbedEditURL(snapshot, 'docs-xstate-overview'),
      true,
    );
    assert.deepEqual(view, edit);
    assert.deepEqual(snapshot, before);

    function restoreGeometry(actual, original) {
      for (const key of ['position', 'size']) {
        assert.equal(Object.hasOwn(actual, key), false);
        if (Object.hasOwn(original, key)) actual[key] = original[key];
      }
      actual.nodes?.forEach((node, i) =>
        restoreGeometry(node, original.nodes[i]),
      );
    }
    restoreGeometry(view.rootNode, before.definition.rootNode);
    view.edges.forEach((edge, i) =>
      restoreGeometry(edge, before.definition.edges[i]),
    );
    assert.deepEqual(view, before.definition);
  });
}

test('XGraph requests fresh layout at every level and retains presentation preferences', () => {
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
  assert.deepEqual(decoded.layout, {
    status: 'pending',
    direction: 'RIGHT',
    mode: 'automatic',
  });
  assert.deepEqual(decoded.nodes[0].data.layout, {
    status: 'pending',
    direction: 'UP',
    children: { display: 'inline' },
  });
  assert.deepEqual(decoded.data, graph.data);
  assert.deepEqual(graph, before);
});
