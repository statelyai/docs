// Pure helpers for scripts/build-spot-examples.mjs, kept separate for tests.

/** Dotted state names for an XState state value, e.g. `{a: 'b'}` → `a.b`. */
export function stateNames(value) {
  if (typeof value === 'string') return [value];
  if (!value || typeof value !== 'object') return [String(value)];
  return Object.entries(value).flatMap(([key, child]) =>
    child && (typeof child !== 'object' || Object.keys(child).length)
      ? stateNames(child).map((name) => `${key}.${name}`)
      : [key],
  );
}

function delayOf(type) {
  const match = /^xstate\.after\.(\d+)\./.exec(type);
  return match ? Number(match[1]) : null;
}

function observation(raw) {
  const value = JSON.parse(raw.state);
  return {
    value,
    states: stateNames(value),
    status: raw.status,
    highlights: raw.highlights,
  };
}

/** Keeps what the page shows from one behavior search path. */
export function trimPath(path) {
  return path.map((step, index) => {
    const type = step.event.type;
    return {
      event: index === 0 ? null : type,
      delay: delayOf(type),
      forcedGuard: step.event['@xstate.guard'] ?? null,
      left: observation(step.before),
      right: observation(step.after),
      changes: step.changes,
    };
  });
}

/** Line diff (longest common subsequence) grouped into hunks with context. */
export function lineDiff(before, after, context = 2) {
  const a = before.replace(/\n$/, '').split('\n');
  const b = after.replace(/\n$/, '').split('\n');
  const lcs = Array.from({ length: a.length + 1 }, () =>
    new Array(b.length + 1).fill(0),
  );
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lcs[i][j] =
        a[i] === b[j]
          ? lcs[i + 1][j + 1] + 1
          : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }
  const lines = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      lines.push({ kind: 'same', text: a[i], old: i + 1, new: j + 1 });
      i++;
      j++;
    } else if (
      i < a.length &&
      (j >= b.length || lcs[i + 1][j] >= lcs[i][j + 1])
    ) {
      lines.push({ kind: 'del', text: a[i], old: i + 1, new: null });
      i++;
    } else {
      lines.push({ kind: 'add', text: b[j], old: null, new: j + 1 });
      j++;
    }
  }
  const keep = lines.map((line, index) =>
    lines
      .slice(Math.max(0, index - context), index + context + 1)
      .some((near) => near.kind !== 'same'),
  );
  const hunks = [];
  let current = null;
  lines.forEach((line, index) => {
    if (!keep[index]) {
      current = null;
      return;
    }
    if (!current) {
      current = { oldStart: line.old ?? 0, newStart: line.new ?? 0, lines: [] };
      hunks.push(current);
    }
    current.lines.push(line);
  });
  return hunks;
}

/** A JavaScript literal for a state value, with single-quoted strings. */
export function literal(value) {
  if (typeof value === 'string') return `'${value.replace(/'/g, "\\'")}'`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value).map(
      ([key, child]) =>
        `${/^[A-Za-z_$][\w$]*$/.test(key) ? key : literal(key)}: ${literal(child)}`,
    );
    return `{ ${entries.join(', ')} }`;
  }
  return JSON.stringify(value);
}

/** Drops the copy of the source the converter keeps in each graph. */
export function slimGraph(graph) {
  const copy = structuredClone(graph);
  if (copy.data?.importMetadata) delete copy.data.importMetadata.sourceCode;
  return copy;
}

function exportName(source) {
  return /export const (\w+)/.exec(source)?.[1] ?? 'machine';
}

/** A Vitest test that replays a path and expects the requested outcome. */
export function testCase({ name, file, source, steps, side }) {
  const machine = exportName(source);
  const module = `./${file.replace(/\.ts$/, '')}`;
  const end = steps.at(-1)[side];
  const usesTimers = steps.some((step) => step.delay !== null);
  const body = steps
    .slice(1)
    .map((step) =>
      step.delay !== null
        ? `  vi.advanceTimersByTime(${step.delay});`
        : `  actor.send({ type: '${step.event}' });`,
    );
  return [
    `import { expect, test${usesTimers ? ', vi' : ''} } from 'vitest';`,
    `import { createActor } from 'xstate';`,
    `import { ${machine} } from '${module}';`,
    '',
    `test('${name}', () => {`,
    ...(usesTimers ? ['  vi.useFakeTimers();'] : []),
    `  const actor = createActor(${machine}).start();`,
    ...body,
    `  expect(actor.getSnapshot().value).toEqual(${literal(end.value)});`,
    '});',
    '',
  ].join('\n');
}

export function verdictOf(unexpectedPaths) {
  if (unexpectedPaths.length === 0) return 'matches';
  return unexpectedPaths.every((steps) =>
    steps.some((step) => step.forcedGuard),
  )
    ? 'unknown'
    : 'unexpected';
}

export function buildExample(entry, limits) {
  const changed = entry.changed.paths.map(trimPath);
  const requested = entry.requested.paths.map(trimPath);
  const unexpected = entry.unexpected.paths.map(trimPath);
  const verdict = verdictOf(unexpected);
  // The page leads with the most telling path: an unforced unexpected one,
  // then a forced one, then the requested change itself.
  const lead =
    unexpected.find((steps) => !steps.some((step) => step.forcedGuard)) ??
    unexpected[0];
  const test = lead
    ? { steps: lead, side: 'left' }
    : requested[0]
      ? { steps: requested[0], side: 'right' }
      : null;
  return {
    slug: entry.slug,
    file: entry.file,
    title: entry.title,
    request: entry.request,
    question: entry.question,
    answer: entry.answer,
    expected: entry.expected,
    headline: entry.headline,
    explanation: entry.explanation,
    decision: entry.decision ?? null,
    verdict,
    sources: entry.sources,
    diff: lineDiff(entry.sources.before, entry.sources.after),
    graphs: Object.fromEntries(
      Object.entries(entry.graphs).map(([key, graph]) => [
        key,
        slimGraph(graph),
      ]),
    ),
    inferredProfiles: entry.inferredProfiles,
    changed: {
      status: entry.changed.status,
      checked: entry.changed.checked,
      paths: changed,
    },
    requested: {
      status: entry.requested.status,
      checked: entry.requested.checked,
      paths: requested,
    },
    unexpected: {
      status: entry.unexpected.status,
      checked: entry.unexpected.checked,
      paths: unexpected,
    },
    // The pair of machines the page steps through together.
    walk: lead
      ? { left: 'requested', right: 'after', steps: lead }
      : changed[0]
        ? { left: 'before', right: 'after', steps: changed[0] }
        : null,
    testCase: test
      ? testCase({
          name: entry.testName,
          file: entry.file,
          source: entry.sources.after,
          ...test,
        })
      : null,
    limits,
  };
}
