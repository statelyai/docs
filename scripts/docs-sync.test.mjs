import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { access, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';

const rootDir = process.cwd();

test('docs watcher includes workspace mounts and source subpaths', async () => {
  const { isDocsSourceWatchPath } = await import('../lib/docs-watch-path.mjs');
  const xstate = {
    source: 'xstate',
    mounts: [{ source: 'docs' }, { source: 'packages/xstate-react/docs' }],
  };

  assert.equal(
    isDocsSourceWatchPath(xstate, 'docs/start/quick-start.md'),
    true,
  );
  assert.equal(
    isDocsSourceWatchPath(
      xstate,
      'packages/xstate-react/docs/guides/use-machine.md',
    ),
    true,
  );
  assert.equal(
    isDocsSourceWatchPath(xstate, 'packages/core/src/index.ts'),
    false,
  );
  assert.equal(
    isDocsSourceWatchPath(
      { source: 'viz/packages/sdk' },
      'packages/sdk/docs/index.md',
    ),
    true,
  );
});

test('mounted navigation fallback includes nested pages', async () => {
  const { getWorkspaceDescendantEntries } = await import('../lib/docs-nav.mjs');
  const entries = [
    { workspacePath: 'packages/store/docs/index.md' },
    { workspacePath: 'packages/store/docs/extensions/undo-redo.md' },
    { workspacePath: 'packages/store/src/internal.md' },
  ];

  assert.deepEqual(
    getWorkspaceDescendantEntries(entries, 'packages/store/docs').map(
      (entry) => entry.workspacePath,
    ),
    [
      'packages/store/docs/extensions/undo-redo.md',
      'packages/store/docs/index.md',
    ],
  );
});

test('workspace route mapping collapses mounted README pages', async () => {
  const { resolveDocsSourceRoutePath } = await import(
    '../lib/docs-source-route.mjs'
  );
  const source = {
    mounts: [
      {
        source: 'packages/xstate-react/docs',
        route: 'react',
      },
    ],
  };

  assert.equal(
    resolveDocsSourceRoutePath(source, 'packages/xstate-react/docs/README.md'),
    'react/index.md',
  );
  assert.equal(
    resolveDocsSourceRoutePath(
      source,
      'packages/xstate-react/docs/guides/README.mdx',
    ),
    'react/guides/index.mdx',
  );
  assert.equal(resolveDocsSourceRoutePath(source, 'docs/start.md'), null);
  assert.equal(resolveDocsSourceRoutePath({}, 'README.md'), 'index.md');
  assert.equal(
    resolveDocsSourceRoutePath({}, 'docs/guides/README.md'),
    'guides/index.md',
  );
});

test('workspace title fallback only reads a leading heading', async () => {
  const { deriveMarkdownTitle, extractLeadingMarkdownTitle } = await import(
    '../lib/markdown-title.mjs'
  );

  assert.equal(
    extractLeadingMarkdownTitle(
      '---\ndescription: Test\n---\n# Actual title\n',
    ),
    'Actual title',
  );
  assert.equal(
    extractLeadingMarkdownTitle('<!-- note -->\n\nSetext title\n===\n'),
    'Setext title',
  );
  assert.equal(
    extractLeadingMarkdownTitle(
      '<p align="center"><img src="logo.svg" /></p>\n\n# Real title\n',
    ),
    'Real title',
  );
  assert.equal(
    extractLeadingMarkdownTitle('```bash\n# Install deps\n```\n'),
    undefined,
  );
  assert.equal(deriveMarkdownTitle('> Important\n', 'README.md'), 'Overview');
  assert.equal(
    deriveMarkdownTitle('No heading\n', 'guides/get_started.mdx'),
    'get started',
  );
  assert.equal(
    extractLeadingMarkdownTitle('Intro paragraph.\n\n# Later heading\n'),
    undefined,
  );
});

test('workspace links include bare relative targets', async () => {
  const { parseWorkspaceRelativeHref } = await import(
    '../lib/workspace-link.mjs'
  );

  assert.deepEqual(parseWorkspaceRelativeHref('docs/layout.md#usage'), {
    target: 'docs/layout.md',
    suffix: '#usage',
  });
  assert.deepEqual(parseWorkspaceRelativeHref('examples/foo.ts?raw=1'), {
    target: 'examples/foo.ts',
    suffix: '?raw=1',
  });
  assert.deepEqual(parseWorkspaceRelativeHref('../CONTRIBUTING.md'), {
    target: '../CONTRIBUTING.md',
    suffix: '',
  });
  assert.deepEqual(parseWorkspaceRelativeHref('./README.md'), {
    target: './README.md',
    suffix: '',
  });
  assert.equal(parseWorkspaceRelativeHref('/docs/layout'), undefined);
  assert.equal(
    parseWorkspaceRelativeHref('//cdn.example.com/file.js'),
    undefined,
  );
  assert.equal(parseWorkspaceRelativeHref('#usage'), undefined);
  assert.equal(parseWorkspaceRelativeHref('?raw=1'), undefined);
  assert.equal(parseWorkspaceRelativeHref('https://example.com'), undefined);
  assert.equal(
    parseWorkspaceRelativeHref('mailto:docs@example.com'),
    undefined,
  );
});

test('workspace docs use locked checkouts and available source-owned navigation', async () => {
  const output = execFileSync(process.execPath, ['scripts/docs-sync.mjs'], {
    cwd: rootDir,
    encoding: 'utf8',
  });
  assert.match(output, /agent \(workspace\)/u);
  assert.match(output, /graph \(workspace\)/u);
  assert.match(output, /xstate-v6 \(workspace\)/u);

  for (const source of ['agent', 'graph', 'xstate-v6']) {
    await assert.rejects(
      access(path.join(rootDir, 'external-docs', source, 'docs', 'index.md')),
    );
  }

  const locks = JSON.parse(
    await readFile(path.join(rootDir, 'docs-sources.lock.json'), 'utf8'),
  );
  const workspaceIndex = path.join(
    rootDir,
    '.cache',
    'docs-sources',
    'agent',
    locks.agent.commit,
    'docs',
    'index.md',
  );
  assert.match(await readFile(workspaceIndex, 'utf8'), /^# Stately Agent$/mu);

  const graphIndex = path.join(
    rootDir,
    '.cache',
    'docs-sources',
    'graph',
    locks.graph.commit,
    'README.md',
  );
  assert.match(await readFile(graphIndex, 'utf8'), /^# @statelyai\/graph$/mu);

  const xstateQuickStart = path.join(
    rootDir,
    '.cache',
    'docs-sources',
    'xstate',
    locks['xstate-v6'].commit,
    'docs',
    'quick-start.md',
  );
  assert.match(
    await readFile(xstateQuickStart, 'utf8'),
    /^title: Quick start$/mu,
  );

  const generatedNav = await readFile(
    path.join(rootDir, 'lib', 'external-docs-nav.generated.ts'),
    'utf8',
  );
  assert.match(generatedNav, /"route": "xstate\/v6"/u);
  assert.match(generatedNav, /\/docs\/xstate\/v6\/async-requests/u);
  assert.match(generatedNav, /\/docs\/xstate\/v6\/react\/use-machine/u);
  const quickStart = generatedNav.indexOf('/docs/xstate/v6/quick-start');
  assert.ok(quickStart >= 0);
  assert.ok(
    quickStart < generatedNav.indexOf('/docs/xstate/v6/why-state-machines'),
  );
});

test('snapshots of private sources do not link readers to private files', async () => {
  for (const source of ['cli', 'mcp', 'sdk']) {
    const page = await readFile(
      path.join(rootDir, 'external-docs', source, 'docs', 'index.md'),
      'utf8',
    );
    assert.doesNotMatch(page, /\]\(https:\/\/github\.com\/statelyai\/viz\//u);
  }
});

test('XState Effect docs appear in the mounted workspace navigation', async (t) => {
  const generatedModules = [
    path.join(rootDir, 'lib', 'external-docs-nav.generated.ts'),
    path.join(rootDir, 'lib', 'external-docs.generated.ts'),
  ];
  const originalModules = await Promise.all(
    generatedModules.map((file) => readFile(file, 'utf8')),
  );
  t.after(async () => {
    await Promise.all(
      generatedModules.map((file, index) =>
        writeFile(file, originalModules[index], 'utf8'),
      ),
    );
  });

  execFileSync(process.execPath, ['scripts/docs-sync.mjs'], {
    cwd: rootDir,
    encoding: 'utf8',
    env: { ...process.env, DOCS_SOURCE_IDS: 'xstate-v6' },
  });

  const generatedNav = await readFile(
    path.join(rootDir, 'lib', 'external-docs-nav.generated.ts'),
    'utf8',
  );
  assert.match(generatedNav, /"title": "Effect"/u);
  assert.match(generatedNav, /\/docs\/xstate\/v6\/effect\/quick-start/u);
  assert.match(generatedNav, /\/docs\/xstate\/v6\/effect\/testing-and-errors/u);
});

test('an unchanged sync preserves locked workspaces', async () => {
  const locks = JSON.parse(
    await readFile(path.join(rootDir, 'docs-sources.lock.json'), 'utf8'),
  );
  const workspacePages = [
    path.join(
      rootDir,
      '.cache',
      'docs-sources',
      'agent',
      locks.agent.commit,
      'docs',
      'index.md',
    ),
    path.join(
      rootDir,
      '.cache',
      'docs-sources',
      'graph',
      locks.graph.commit,
      'README.md',
    ),
    path.join(
      rootDir,
      '.cache',
      'docs-sources',
      'xstate',
      locks['xstate-v6'].commit,
      'docs',
      'quick-start.md',
    ),
  ];
  const before = await Promise.all(workspacePages.map((page) => stat(page)));
  const output = execFileSync(process.execPath, ['scripts/docs-sync.mjs'], {
    cwd: rootDir,
    encoding: 'utf8',
    env: {
      ...process.env,
      GIT_CONFIG_COUNT: '1',
      GIT_CONFIG_KEY_0: 'url.file:///definitely-missing/.insteadOf',
      GIT_CONFIG_VALUE_0: 'https://github.com/',
    },
  });
  const after = await Promise.all(workspacePages.map((page) => stat(page)));

  assert.deepEqual(
    after.map((entry) => entry.mtimeMs),
    before.map((entry) => entry.mtimeMs),
  );
  assert.doesNotMatch(output, / <= /u);
  assert.match(output, /up to date/u);
});

test('search indexing reads public workspaces once', async () => {
  const output = execFileSync(
    process.execPath,
    ['scripts/build-search-index.mjs'],
    {
      cwd: rootDir,
      encoding: 'utf8',
    },
  );
  assert.doesNotMatch(output, /duplicate URL \/docs\/packages\/agent/u);
  assert.doesNotMatch(output, /duplicate URL \/docs\/packages\/graph/u);
  assert.doesNotMatch(output, /duplicate URL \/docs\/xstate\/v6/u);

  const searchIndex = JSON.parse(
    await readFile(path.join(rootDir, 'lib', 'search-index.json'), 'utf8'),
  );
  assert.equal(searchIndex.filter((page) => page.title === '').length, 0);
  const agentIndexes = searchIndex.filter(
    (page) => page.url === '/docs/packages/agent',
  );
  assert.equal(agentIndexes.length, 1);
  assert.equal(agentIndexes[0].title, 'Stately Agent');

  const graphIndexes = searchIndex.filter(
    (page) => page.url === '/docs/packages/graph',
  );
  assert.equal(graphIndexes.length, 1);
  assert.equal(graphIndexes[0].title, '@statelyai/graph');

  const xstateQuickStarts = searchIndex.filter(
    (page) => page.url === '/docs/xstate/v6/quick-start',
  );
  assert.equal(xstateQuickStarts.length, 1);
  assert.equal(xstateQuickStarts[0].title, 'Quick start');

  assert.equal(
    searchIndex.filter((page) => page.url === '/docs/xstate/v6/async-requests')
      .length,
    1,
  );
});

test('lock pinning options are validated before anything is written', () => {
  const sha = 'a'.repeat(40);
  const cases = [
    [['--commit', sha], /only apply with --update-lock/u],
    [['--update-lock', '--commit', sha], /--commit requires --source/u],
    [
      ['--update-lock', '--source', 'xstate-v6', '--commit', 'abc'],
      /full 40-character commit SHA/u,
    ],
    [
      ['--update-lock', '--source', 'missing', '--commit', sha],
      /No workspace docs source named "missing"/u,
    ],
  ];

  for (const [args, message] of cases) {
    assert.throws(
      () =>
        execFileSync(process.execPath, ['scripts/docs-sync.mjs', ...args], {
          cwd: rootDir,
          encoding: 'utf8',
          stdio: 'pipe',
        }),
      (error) => message.test(String(error.stderr)),
    );
  }
});

test('a pinned commit that cannot be fetched leaves the lock unchanged', async () => {
  const lockFile = path.join(rootDir, 'docs-sources.lock.json');
  const before = await readFile(lockFile, 'utf8');

  assert.throws(() =>
    execFileSync(
      process.execPath,
      [
        'scripts/docs-sync.mjs',
        '--update-lock',
        '--source',
        'xstate-v6',
        '--commit',
        'b'.repeat(40),
      ],
      { cwd: rootDir, encoding: 'utf8', stdio: 'pipe' },
    ),
  );
  assert.equal(await readFile(lockFile, 'utf8'), before);
});

test('a pinned commit is verified even when its source is filtered out', async () => {
  const lockFile = path.join(rootDir, 'docs-sources.lock.json');
  const before = await readFile(lockFile, 'utf8');
  const args = [
    'scripts/docs-sync.mjs',
    '--update-lock',
    '--source',
    'xstate-v6',
    '--commit',
    'b'.repeat(40),
  ];

  for (const env of [
    { DOCS_SOURCE_IDS: 'sdk' },
    { DOCS_USE_LOCAL_WORKSPACES: '1' },
  ]) {
    assert.throws(() =>
      execFileSync(process.execPath, args, {
        cwd: rootDir,
        encoding: 'utf8',
        stdio: 'pipe',
        env: { ...process.env, ...env },
      }),
    );
    assert.equal(await readFile(lockFile, 'utf8'), before);
  }
});

test('a lock target outside DOCS_SOURCE_IDS is verified but not generated', async (t) => {
  const lockFile = path.join(rootDir, 'docs-sources.lock.json');
  const generatedModules = [
    lockFile,
    path.join(rootDir, 'lib', 'external-docs-nav.generated.ts'),
    path.join(rootDir, 'lib', 'external-docs.generated.ts'),
  ];
  const originalModules = await Promise.all(
    generatedModules.map((file) => readFile(file, 'utf8')),
  );
  t.after(async () => {
    await Promise.all(
      generatedModules.map((file, index) =>
        writeFile(file, originalModules[index], 'utf8'),
      ),
    );
  });
  const pinned = JSON.parse(originalModules[0])['xstate-v6'].commit;

  execFileSync(
    process.execPath,
    [
      'scripts/docs-sync.mjs',
      '--update-lock',
      '--source',
      'xstate-v6',
      '--commit',
      pinned,
    ],
    {
      cwd: rootDir,
      encoding: 'utf8',
      stdio: 'pipe',
      env: { ...process.env, DOCS_SOURCE_IDS: 'sdk' },
    },
  );

  const [, generatedNav, generatedModule] = await Promise.all(
    generatedModules.map((file) => readFile(file, 'utf8')),
  );
  assert.doesNotMatch(generatedModule, /xstate-v6/u);
  assert.doesNotMatch(generatedNav, /"route": "xstate\/v6"/u);
});
