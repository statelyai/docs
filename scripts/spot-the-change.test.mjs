import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import {
  buildExample,
  lineDiff,
  literal,
  stateNames,
  testCase,
  verdictOf,
} from './spot-examples.lib.mjs';

const examplesDir = new URL(
  '../app/(home)/spot-the-change/_examples/',
  import.meta.url,
);
const generatedFile = new URL(
  '../app/(home)/spot-the-change/_spot/examples.generated.json',
  import.meta.url,
);

test('state names flatten nested values', () => {
  assert.deepEqual(stateNames('idle'), ['idle']);
  assert.deepEqual(stateNames({ upload: 'sending' }), ['upload.sending']);
  assert.deepEqual(stateNames({ a: 'x', b: { c: 'y' } }), ['a.x', 'b.c.y']);
});

test('line diff lists removals before additions, with context', () => {
  const hunks = lineDiff('a\nb\nc\nd\ne\nf\ng\n', 'a\nb\nc\nD\ne\nf\ng\n', 1);
  assert.equal(hunks.length, 1);
  assert.deepEqual(
    hunks[0].lines.map((line) => `${line.kind}:${line.text}`),
    ['same:c', 'del:d', 'add:D', 'same:e'],
  );
});

test('test cases replay events and timers', () => {
  const observation = (value) => ({
    value,
    states: [],
    status: 'active',
    highlights: [],
  });
  const steps = [
    { event: null, delay: null, left: observation('idle') },
    { event: 'GO', delay: null, left: observation('waiting') },
    {
      event: 'xstate.after.2000.m.waiting',
      delay: 2000,
      left: observation({ m: 'done' }),
    },
  ];
  const code = testCase({
    name: 'goes',
    file: 'm.machine.ts',
    source: 'export const mMachine = createMachine({});',
    steps,
    side: 'left',
  });
  assert.match(code, /import \{ expect, test, vi \} from 'vitest';/);
  assert.match(code, /import \{ mMachine \} from '\.\/m\.machine';/);
  assert.match(
    code,
    /actor\.send\(\{ type: 'GO' \}\);\n {2}vi\.advanceTimersByTime\(2000\);/,
  );
  assert.match(code, /toEqual\(\{ m: 'done' \}\)/);
  assert.equal(literal("it's"), "'it\\'s'");
});

test('verdicts', () => {
  assert.equal(verdictOf([]), 'matches');
  assert.equal(verdictOf([[{ forcedGuard: 'g' }]]), 'unknown');
  assert.equal(
    verdictOf([[{ forcedGuard: null }], [{ forcedGuard: 'g' }]]),
    'unexpected',
  );
  assert.equal(typeof buildExample, 'function');
});

test('generated results match the example sources', async () => {
  const index = JSON.parse(
    await readFile(new URL('index.json', examplesDir), 'utf8'),
  );
  const { examples } = JSON.parse(await readFile(generatedFile, 'utf8'));
  assert.deepEqual(
    examples.map((example) => example.slug),
    index.map((entry) => entry.slug),
    'Run scripts/build-spot-examples.mjs after changing the examples.',
  );
  for (const [i, entry] of index.entries()) {
    const example = examples[i];
    for (const revision of ['before', 'requested', 'after']) {
      const source = await readFile(
        new URL(`${entry.dir}/${revision}.ts`, examplesDir),
        'utf8',
      );
      assert.equal(
        example.sources[revision],
        source,
        `${entry.slug} ${revision}.ts changed since its results were generated. Run scripts/build-spot-examples.mjs.`,
      );
    }
    for (const key of ['request', 'question', 'headline', 'explanation']) {
      assert.equal(example[key], entry[key], `${entry.slug} ${key} is stale`);
    }
    assert.equal(example.verdict, entry.expected);
    assert.ok(example.walk, `${entry.slug} has a path to walk`);
    assert.ok(example.testCase, `${entry.slug} has a test case`);
  }
});
