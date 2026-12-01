import assert from 'node:assert/strict';
import { test } from 'node:test';
import { remark } from 'remark';
import { remarkMachinePreviews } from '../lib/remark-machine-previews.mjs';

test('a marked example supplies the exact displayed source to the simulator', async () => {
  const processor = remark().use(remarkMachinePreviews);
  const source = "import { createMachine } from 'xstate';\ncreateMachine({});";
  const markdown = [
    '```ts stately="Player"',
    source,
    '```',
    '',
    '```ts',
    'actor.start();',
    '```',
  ].join('\n');
  const { children } = await processor.run(processor.parse(markdown));
  assert.deepEqual(
    children.map((node) => node.type),
    ['code', 'mdxJsxFlowElement', 'code'],
  );
  const [code, preview] = children;
  assert.equal(code.value, source);
  assert.equal(preview.name, 'MachinePreview');
  assert.deepEqual(
    Object.fromEntries(
      preview.attributes.map(({ name, value }) => [name, value]),
    ),
    { source, title: 'Player' },
  );
});

test('marked examples render inside Markdown containers', async () => {
  const processor = remark().use(remarkMachinePreviews);
  const markdown = [
    '> ```ts stately="Quoted"',
    '> createMachine({});',
    '> ```',
    '',
    '- ```ts stately="Listed"',
    '  createMachine({});',
    '  ```',
  ].join('\n');
  const { children } = await processor.run(processor.parse(markdown));
  const blockquoteChildren = children[0].children;
  const listItemChildren = children[1].children[0].children;

  assert.deepEqual(
    blockquoteChildren.map((node) => node.type),
    ['code', 'mdxJsxFlowElement'],
  );
  assert.deepEqual(
    listItemChildren.map((node) => node.type),
    ['code', 'mdxJsxFlowElement'],
  );
});
