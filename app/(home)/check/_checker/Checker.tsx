'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTheme } from 'next-themes';
import { Check, CircleHelp, Link2, X } from 'lucide-react';
import { createStatelyEmbed, type StatelyEmbed } from '@statelyai/sdk/embed';
import { inlineEmbedInit } from '@/content/components/inlineEmbedURL';
import { EXAMPLE_MACHINE } from './example';
import {
  EDITOR_ORIGIN,
  MAX_SOURCE_BYTES,
  editorImportURL,
  githubRawURL,
  readShareHash,
  shareHash,
  SHARE_GLOBAL,
  type SharedInput,
} from './source';
import type { ProofCheck, ProofResult } from './types';

declare global {
  interface Window {
    plausible?: (event: string) => void;
  }
}

// Preview deployments can point the page at a local or preview editor.
const EDITOR = process.env.NEXT_PUBLIC_STATELY_EDITOR_ORIGIN || EDITOR_ORIGIN;

type Tab = 'code' | 'url';
type Status =
  | { kind: 'idle' }
  | { kind: 'loading'; message: string }
  | { kind: 'error'; message: string }
  | { kind: 'done'; result: ProofResult; source: string };

async function fetchGitHubFile(link: string) {
  const raw = githubRawURL(link);
  if (!raw)
    throw new Error(
      'Use a link to a file on GitHub, such as https://github.com/owner/repo/blob/main/src/machine.ts.',
    );
  let response: Response;
  try {
    response = await fetch(raw);
  } catch {
    throw new Error(
      'GitHub could not be reached. Try again, or paste the code instead.',
    );
  }
  if (response.status === 404)
    throw new Error(
      'That file was not found. Only files in public repositories can be loaded.',
    );
  if (!response.ok)
    throw new Error(`GitHub answered with HTTP ${response.status}.`);
  return response.text();
}

async function prove(source: string): Promise<ProofResult> {
  if (new TextEncoder().encode(source).byteLength > MAX_SOURCE_BYTES)
    throw new Error(
      'The code is larger than 64 KB. Paste just the file with the machine.',
    );
  let response: Response;
  try {
    response = await fetch(`${EDITOR}/api/proof`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ source }),
    });
  } catch {
    throw new Error('The checker could not be reached. Try again in a moment.');
  }
  const body = (await response.json().catch(() => null)) as
    | (ProofResult & { error?: undefined })
    | { error: string }
    | null;
  if (response.status === 429)
    throw new Error(
      'Too many checks from this network. Wait a minute and try again.',
    );
  if (!response.ok || !body || body.error !== undefined)
    throw new Error(
      (body && 'error' in body && body.error) ||
        'This machine could not be checked.',
    );
  return body as ProofResult;
}

export function Checker() {
  const [tab, setTab] = useState<Tab>('code');
  const [code, setCode] = useState(EXAMPLE_MACHINE);
  const [link, setLink] = useState('');
  const [status, setRunStatus] = useState<Status>({ kind: 'idle' });
  // Before hydration a submit would reload the page, so the button waits for it.
  // Also stays false while a shared machine is being restored, so the
  // restored input cannot overwrite what the visitor types.
  // Inputs stay read-only until a share link is restored, so restoring
  // can never replace something the visitor typed.
  const [hydrated, setHydrated] = useState(false);
  // Only the latest run may set the status.
  const latestRun = useRef(0);
  // Bumped on every edit, so a GitHub fetch never replaces typed code.
  const codeEdits = useRef(0);
  const editCode = (next: string) => {
    codeEdits.current++;
    setCode(next);
  };

  const run = useCallback(async (input: SharedInput) => {
    const id = ++latestRun.current;
    const edits = codeEdits.current;
    const setStatus = (next: Status) => {
      if (id === latestRun.current) setRunStatus(next);
    };
    try {
      let source = input.kind === 'code' ? input.code : '';
      if (input.kind === 'url') {
        setStatus({
          kind: 'loading',
          message: 'Loading the file from GitHub…',
        });
        source = await fetchGitHubFile(input.url);
        if (id === latestRun.current && edits === codeEdits.current)
          setCode(source);
      }
      if (!source.trim()) throw new Error('Paste an XState machine first.');
      setStatus({
        kind: 'loading',
        message: 'Checking every reachable state…',
      });
      const result = await prove(source);
      setStatus({ kind: 'done', result, source });
    } catch (error) {
      setStatus({
        kind: 'error',
        message:
          error instanceof Error ? error.message : 'Something went wrong.',
      });
    }
  }, []);

  // A share link carries the code in its hash. The page moves the hash into
  // SHARE_GLOBAL before analytics load, so the code never reaches them.
  // The ref keeps the hash so a Strict Mode effect replay still finds it.
  const sharedHash = useRef<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    if (sharedHash.current === null) {
      const holder = window as Window & { [SHARE_GLOBAL]?: string };
      sharedHash.current = holder[SHARE_GLOBAL] ?? window.location.hash;
      delete holder[SHARE_GLOBAL];
    }
    const hash = sharedHash.current;
    if (!/^#(code|url)=/.test(hash)) {
      setHydrated(true);
      return;
    }
    readShareHash(hash).then((shared) => {
      if (cancelled) return;
      setHydrated(true);
      if (!shared) {
        setRunStatus({
          kind: 'error',
          message:
            'This share link is damaged or holds more than 64 KB of code, so it could not be opened.',
        });
        return;
      }
      if (shared.kind === 'url') {
        setTab('url');
        setLink(shared.url);
      } else setCode(shared.code);
      run(shared);
    });
    return () => {
      cancelled = true;
    };
  }, [run]);

  const loading = status.kind === 'loading';
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    run(
      tab === 'code'
        ? { kind: 'code', code }
        : { kind: 'url', url: link.trim() },
    );
  };

  return (
    <>
      <form
        onSubmit={submit}
        className="rounded-[var(--sp-radius)] border border-[var(--sp-border)] bg-[var(--sp-surface)]"
      >
        <div
          role="tablist"
          aria-label="Machine source"
          className="flex gap-1 border-b border-[var(--sp-border)] px-2 pt-2"
        >
          {(
            [
              ['code', 'Paste code'],
              ['url', 'GitHub link'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              id={`check-tab-${value}`}
              aria-selected={tab === value}
              aria-controls={`check-panel-${value}`}
              onClick={() => setTab(value)}
              disabled={!hydrated}
              className="-mb-px border-b-2 border-transparent px-3 py-2 text-[14px] font-medium text-[var(--sp-muted)] transition-colors hover:text-[var(--sp-fg)] aria-selected:border-[var(--sp-primary)] aria-selected:text-[var(--sp-fg)]"
            >
              {label}
            </button>
          ))}
        </div>
        {tab === 'code' ? (
          <div
            role="tabpanel"
            id="check-panel-code"
            aria-labelledby="check-tab-code"
          >
            <label htmlFor="check-code" className="sr-only">
              XState machine code
            </label>
            <textarea
              id="check-code"
              value={code}
              onChange={(event) => editCode(event.target.value)}
              readOnly={!hydrated}
              spellCheck={false}
              wrap="off"
              autoCapitalize="off"
              autoCorrect="off"
              className="sp-mono block h-72 w-full resize-y bg-transparent px-4 py-3 text-[13px] leading-[1.55] text-[var(--sp-fg)] outline-none"
            />
          </div>
        ) : (
          <div
            role="tabpanel"
            id="check-panel-url"
            aria-labelledby="check-tab-url"
            className="px-4 py-5"
          >
            <label
              htmlFor="check-url"
              className="mb-2 block text-[14px] font-medium"
            >
              Link to a file in a public GitHub repository
            </label>
            <input
              id="check-url"
              type="url"
              inputMode="url"
              value={link}
              onChange={(event) => setLink(event.target.value)}
              readOnly={!hydrated}
              placeholder="https://github.com/owner/repo/blob/main/src/machine.ts"
              className="sp-mono block w-full rounded-[var(--sp-radius)] border border-[var(--sp-border-strong)] bg-transparent px-3 py-2.5 text-[13px] text-[var(--sp-fg)] outline-none focus:border-[var(--sp-primary)]"
            />
          </div>
        )}
        <div className="flex flex-wrap items-center gap-3 border-t border-[var(--sp-border)] px-4 py-3">
          <button
            type="submit"
            disabled={loading || !hydrated}
            className="sp-btn sp-btn-primary disabled:opacity-60"
          >
            {loading ? 'Checking…' : 'Check machine'}
          </button>
          {tab === 'code' && code !== EXAMPLE_MACHINE && (
            <button
              type="button"
              onClick={() => editCode(EXAMPLE_MACHINE)}
              className="text-[14px] font-medium text-[var(--sp-muted)] underline-offset-4 hover:text-[var(--sp-fg)] hover:underline"
            >
              Use the example
            </button>
          )}
          <p className="text-[13px] text-[var(--sp-muted)] sm:ml-auto">
            XState v5 and v6. No account needed.
          </p>
        </div>
      </form>

      <div aria-live="polite" className="mt-6">
        {status.kind === 'loading' && (
          <p role="status" className="text-[14px] text-[var(--sp-muted)]">
            {status.message}
          </p>
        )}
        {status.kind === 'error' && (
          <p
            role="alert"
            className="rounded-[var(--sp-radius)] border border-[color-mix(in_oklab,var(--sp-destructive)_40%,transparent)] px-4 py-3 text-[14px] text-[var(--sp-destructive)]"
          >
            {status.message}
          </p>
        )}
      </div>
      {status.kind === 'done' && (
        <Results result={status.result} source={status.source} />
      )}
    </>
  );
}

function Results({ result, source }: { result: ProofResult; source: string }) {
  const [embed, setEmbed] = useState<StatelyEmbed | null>(null);
  const [selected, setSelected] = useState<ProofCheck['id'] | null>(null);
  const [simulating, setSimulating] = useState(false);
  const broken = result.checks.filter(
    (check) => check.outcome === 'broken',
  ).length;
  const heading = useRef<HTMLHeadingElement>(null);

  // Move focus and the view to the new results.
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [result]);

  const highlight = (check: ProofCheck) => {
    const next = selected === check.id ? null : check.id;
    setSelected(next);
    const ids = next ? (check.highlight ?? []) : [];
    embed?.highlight(ids, { kind: 'divergence' });
  };

  return (
    <section aria-labelledby="check-results" className="mt-2">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2
          id="check-results"
          ref={heading}
          tabIndex={-1}
          className="scroll-mt-20 text-[20px] font-semibold tracking-tight outline-none"
        >
          <span className="sp-mono">{result.machine.id}</span>:{' '}
          {broken === 0
            ? 'no problems found'
            : `${broken} ${broken === 1 ? 'problem' : 'problems'} found`}
        </h2>
        <p className="text-[13px] text-[var(--sp-muted)]">
          {result.machine.states} states, {result.machine.transitions}{' '}
          transitions. Explored {result.explored.configurations} configurations
          {result.explored.complete ? '' : ' (stopped early)'} in{' '}
          {result.elapsedMs} ms.
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Diagram
          graph={result.graph}
          simulating={simulating}
          onSimulatingChange={(next) => {
            setSimulating(next);
            setSelected(null);
          }}
          onEmbed={setEmbed}
        />
        <ul className="flex flex-col gap-3" aria-label="Checks">
          {result.checks.map((check) => (
            <li key={check.id}>
              <CheckCard
                check={check}
                selected={selected === check.id}
                onSelect={
                  check.highlight?.length ? () => highlight(check) : undefined
                }
              />
            </li>
          ))}
        </ul>
      </div>
      {result.warnings.length > 0 && (
        <details className="mt-4 text-[13px] text-[var(--sp-muted)]">
          <summary className="cursor-pointer">
            {result.warnings.length} import{' '}
            {result.warnings.length === 1 ? 'note' : 'notes'}
          </summary>
          <ul className="mt-2 list-disc pl-5">
            {result.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </details>
      )}
      <NextSteps result={result} source={source} />
    </section>
  );
}

const outcomeStyle = {
  holds: { Icon: Check, label: 'Passes', color: 'var(--sp-success)' },
  broken: { Icon: X, label: 'Fails', color: 'var(--sp-destructive)' },
  'not-checked': {
    Icon: CircleHelp,
    label: 'Not decided',
    color: 'var(--sp-muted)',
  },
} as const;

function CheckCard({
  check,
  selected,
  onSelect,
}: {
  check: ProofCheck;
  selected: boolean;
  onSelect?: () => void;
}) {
  const { Icon, label, color } = outcomeStyle[check.outcome];
  return (
    <div
      className="rounded-[var(--sp-radius)] border bg-[var(--sp-surface)] p-4"
      style={{
        borderColor: selected ? color : 'var(--sp-border)',
      }}
    >
      <div className="flex items-start gap-3">
        <span
          className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full"
          style={{
            background: `color-mix(in oklab, ${color} 14%, transparent)`,
            color,
          }}
        >
          <Icon size={13} strokeWidth={2.5} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[15px] font-semibold leading-5">
            {check.title}
            <span className="sr-only">: {label}</span>
          </h3>
          <p className="mt-1 text-[14px] leading-5 text-[var(--sp-muted)]">
            {check.detail}
          </p>
          {check.states && (
            <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="States">
              {check.states.map((state) => (
                <li
                  key={state}
                  className="sp-mono rounded-[4px] bg-[var(--sp-muted-fill)] px-1.5 py-0.5 text-[12px]"
                >
                  {state}
                </li>
              ))}
            </ul>
          )}
          {check.trace && check.trace.length > 0 && (
            <Trace steps={check.trace} />
          )}
          {onSelect && (
            <button
              type="button"
              aria-pressed={selected}
              onClick={onSelect}
              className="mt-3 text-[13px] font-medium text-[var(--sp-primary)] hover:underline"
            >
              {selected ? 'Clear highlight' : 'Show in diagram'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function Trace({ steps }: { steps: NonNullable<ProofCheck['trace']> }) {
  return (
    <ol
      className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[12px]"
      aria-label="Shortest run"
    >
      {steps.map((step, index) => (
        <li key={index} className="flex items-center gap-1.5">
          {step.event && (
            <>
              <span aria-hidden className="text-[var(--sp-muted)]">
                →
              </span>
              <span className="sp-mono rounded-full border border-[var(--sp-border-strong)] px-1.5 py-px text-[11px] uppercase">
                {step.event}
              </span>
              <span aria-hidden className="text-[var(--sp-muted)]">
                →
              </span>
            </>
          )}
          <span className="sp-mono font-semibold">
            {step.states.join(', ')}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Diagram({
  graph,
  simulating,
  onSimulatingChange,
  onEmbed,
}: {
  graph: ProofResult['graph'];
  simulating: boolean;
  onSimulatingChange: (simulating: boolean) => void;
  onEmbed: (embed: StatelyEmbed | null) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const embedRef = useRef<StatelyEmbed | null>(null);
  const [ready, setReady] = useState(false);
  const { resolvedTheme } = useTheme();
  const theme = resolvedTheme === 'dark' ? 'dark' : 'light';
  const themeRef = useRef<'light' | 'dark'>(theme);
  themeRef.current = theme;
  // Viewing fits the whole machine; simulation follows the active state.
  const init = useMemo(
    () => inlineEmbedInit(graph, 'light', simulating ? 'simulate' : undefined),
    [graph, simulating],
  );

  useEffect(() => {
    if (!host.current || !init) return;
    setReady(false);
    const embed = createStatelyEmbed({
      ...init,
      theme: themeRef.current,
      baseUrl: EDITOR,
      clickToInteract: true,
      onLoaded: () => setReady(true),
    });
    const iframe = embed.mount(host.current);
    iframe.title = 'Machine diagram and simulation';
    iframe.style.cssText = 'width:100%;height:100%;display:block;border:0';
    embedRef.current = embed;
    onEmbed(embed);
    return () => {
      embed.destroy();
      embedRef.current = null;
      onEmbed(null);
    };
  }, [init, onEmbed]);

  useEffect(() => {
    embedRef.current?.setTheme(theme);
  }, [theme]);

  return (
    <div className="flex flex-col overflow-hidden rounded-[var(--sp-radius)] border border-[var(--sp-border)] bg-[var(--sp-surface)]">
      <div className="flex min-h-11 items-center justify-between gap-3 border-b border-[var(--sp-border)] px-3">
        <p className="text-[13px] text-[var(--sp-muted)]">
          {simulating ? 'Send events to step through the machine.' : 'Diagram'}
        </p>
        <button
          type="button"
          aria-pressed={simulating}
          disabled={!ready}
          onClick={() => onSimulatingChange(!simulating)}
          className="sp-btn sp-btn-outline !min-h-8 !px-3 disabled:opacity-60"
        >
          {simulating ? 'Stop simulating' : 'Simulate'}
        </button>
      </div>
      <div className="relative h-[400px] bg-[var(--sp-canvas)] sm:h-[520px]">
        <div ref={host} className="absolute inset-0" />
        {!ready && (
          <p
            role="status"
            className="pointer-events-none absolute inset-0 grid place-items-center text-[14px] text-[var(--sp-muted)]"
          >
            Loading diagram…
          </p>
        )}
      </div>
    </div>
  );
}

function NextSteps({
  result,
  source,
}: {
  result: ProofResult;
  source: string;
}) {
  const [copy, setCopy] = useState<'idle' | 'copied' | 'manual'>('idle');
  const [shareURL, setShareURL] = useState<string | null>(null);
  const [editHref, setEditHref] = useState<string | null>(null);

  // Both links are built ahead of the click: Safari only allows clipboard
  // writes that start inside the click, and compression is async. The share
  // link holds the exact checked source, so it shows the same result later.
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      shareHash({ kind: 'code', code: source }),
      editorImportURL(result.graph),
    ]).then(([hash, href]) => {
      if (cancelled) return;
      setShareURL(
        `${window.location.origin}${window.location.pathname}${hash}`,
      );
      setEditHref(href);
    });
    return () => {
      cancelled = true;
    };
  }, [result.graph, source]);

  const copyLink = () => {
    if (!shareURL) return;
    navigator.clipboard.writeText(shareURL).then(
      () => {
        setCopy('copied');
        window.setTimeout(() => setCopy('idle'), 2000);
      },
      () => setCopy('manual'),
    );
  };

  return (
    <div className="mt-8 grid gap-4 md:grid-cols-3">
      <div className="flex flex-col rounded-[var(--sp-radius)] border border-[var(--sp-border)] p-5">
        <h3 className="text-[15px] font-semibold">Share this result</h3>
        <p className="mt-1 flex-1 text-[14px] text-[var(--sp-muted)]">
          The link holds your code, so anyone who opens it sees the same diagram
          and checks.
        </p>
        <button
          type="button"
          onClick={copyLink}
          disabled={!shareURL}
          className="sp-btn sp-btn-outline mt-4 self-start disabled:opacity-60"
        >
          <Link2 size={16} aria-hidden />
          {copy === 'copied' ? 'Link copied' : 'Copy link'}
        </button>
        {copy === 'manual' && shareURL && (
          <label className="mt-3 block text-[13px] text-[var(--sp-muted)]">
            Copying was blocked. Copy the link from here:
            <input
              readOnly
              value={shareURL}
              onFocus={(event) => event.currentTarget.select()}
              className="sp-mono mt-1 block w-full rounded-[var(--sp-radius)] border border-[var(--sp-border-strong)] bg-transparent px-2 py-1.5 text-[12px] text-[var(--sp-fg)]"
            />
          </label>
        )}
      </div>
      <div className="flex flex-col rounded-[var(--sp-radius)] border border-[var(--sp-border)] p-5">
        <h3 className="text-[15px] font-semibold">Fix it in the editor</h3>
        <p className="mt-1 flex-1 text-[14px] text-[var(--sp-muted)]">
          Edit states and transitions visually, simulate every path and export
          the result back to XState code.
        </p>
        <a
          href={editHref ?? undefined}
          aria-disabled={!editHref}
          target="_blank"
          rel="noopener noreferrer"
          // Tracked without the link: its URL carries the machine.
          onClick={() => window.plausible?.('Check Editor CTA')}
          className="sp-btn sp-btn-outline mt-4 self-start"
        >
          Open in the editor
        </a>
      </div>
      <div className="flex flex-col rounded-[var(--sp-radius)] border border-[var(--sp-border)] p-5">
        <h3 className="text-[15px] font-semibold">Catch it in pull requests</h3>
        <p className="mt-1 flex-1 text-[14px] text-[var(--sp-muted)]">
          The StatelyAI GitHub App comments on pull requests with a diagram of
          how each change affects your machines&apos; behavior.
        </p>
        <a
          href="https://github.com/apps/statelyai"
          target="_blank"
          rel="noopener noreferrer"
          className="sp-btn sp-btn-primary plausible-event-name=Check+GitHub+App+CTA mt-4 self-start"
        >
          Install the GitHub App
        </a>
      </div>
    </div>
  );
}
