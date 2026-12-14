'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useTheme } from 'next-themes';
import { Check, CircleHelp, X } from 'lucide-react';
import '@/app/(home)/_landing/landing.css';
import { createStatelyEmbed, type StatelyEmbed } from '@statelyai/sdk/embed';
import { inlineEmbedInit } from '@/content/components/inlineEmbedURL';
import generated from './examples.generated.json';
import { EDITOR_ORIGIN, editorImportURL, exampleSlugInHash } from './source';
import type { CheckExample, ProofCheck, ProofResult } from './types';

declare global {
  interface Window {
    plausible?: (event: string) => void;
  }
}

// Preview deployments can point the page at a local or preview editor.
const EDITOR = process.env.NEXT_PUBLIC_STATELY_EDITOR_ORIGIN || EDITOR_ORIGIN;

// Checked ahead of time by scripts/build-check-examples.mjs: the page never
// checks code itself.
const EXAMPLES = generated as unknown as CheckExample[];
const SLUGS = EXAMPLES.map((example) => example.slug);

function problemCount(result: ProofResult) {
  return result.checks.filter((check) => check.outcome === 'broken').length;
}

export function CheckExamples() {
  const [slug, setSlug] = useState(SLUGS[0]);
  const example = EXAMPLES.find((entry) => entry.slug === slug) ?? EXAMPLES[0];

  // A link such as /docs/check-machines#login opens that example.
  useEffect(() => {
    // Heading links on the same page leave the selection alone.
    const sync = () => {
      const next = exampleSlugInHash(window.location.hash, SLUGS);
      if (next) setSlug(next);
    };
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  const select = (next: string) => {
    setSlug(next);
    history.replaceState(history.state, '', `#${next}`);
  };

  // Arrow keys, Home and End move between tabs (roving tabIndex).
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const onTabKey = (event: React.KeyboardEvent) => {
    const i = SLUGS.indexOf(example.slug);
    const n =
      event.key === 'ArrowRight'
        ? (i + 1) % SLUGS.length
        : event.key === 'ArrowLeft'
          ? (i - 1 + SLUGS.length) % SLUGS.length
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? SLUGS.length - 1
              : -1;
    if (n < 0) return;
    event.preventDefault();
    select(SLUGS[n]);
    tabRefs.current[SLUGS[n]]?.focus();
  };

  return (
    // Uses the site's landing tokens; `not-prose` keeps docs typography out.
    <div className="sp not-prose">
      <div
        role="tablist"
        onKeyDown={onTabKey}
        aria-label="Example machines"
        className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
      >
        {EXAMPLES.map((entry) => {
          const problems = problemCount(entry.result);
          const active = entry.slug === example.slug;
          return (
            <button
              key={entry.slug}
              type="button"
              role="tab"
              id={`example-tab-${entry.slug}`}
              ref={(el) => {
                tabRefs.current[entry.slug] = el;
              }}
              tabIndex={entry.slug === example.slug ? 0 : -1}
              aria-selected={active}
              aria-controls="example-panel"
              onClick={() => select(entry.slug)}
              className="flex shrink-0 items-center gap-2 rounded-[var(--sp-radius)] border border-[var(--sp-border)] bg-[var(--sp-surface)] px-3 py-2 text-[14px] font-medium transition-colors hover:border-[var(--sp-border-strong)] aria-selected:border-[var(--sp-primary)] aria-selected:text-[var(--sp-fg)]"
            >
              {entry.title}
              <span
                className="rounded-full px-1.5 text-[12px] font-semibold"
                style={{
                  color: problems
                    ? 'var(--sp-destructive)'
                    : 'var(--sp-success)',
                  background: `color-mix(in oklab, ${problems ? 'var(--sp-destructive)' : 'var(--sp-success)'} 12%, transparent)`,
                }}
              >
                {problems
                  ? `${problems} ${problems === 1 ? 'problem' : 'problems'}`
                  : 'passes'}
              </span>
            </button>
          );
        })}
      </div>
      <div
        role="tabpanel"
        id="example-panel"
        aria-labelledby={`example-tab-${example.slug}`}
        className="mt-6"
      >
        <Results key={example.slug} example={example} />
      </div>
    </div>
  );
}

function Results({ example }: { example: CheckExample }) {
  const { result, source } = example;
  const [embed, setEmbed] = useState<StatelyEmbed | null>(null);
  const [selected, setSelected] = useState<ProofCheck['id'] | null>(null);
  const [simulating, setSimulating] = useState(false);
  const broken = problemCount(result);

  const highlight = (check: ProofCheck) => {
    const next = selected === check.id ? null : check.id;
    setSelected(next);
    const ids = next ? (check.highlight ?? []) : [];
    embed?.highlight(ids, { kind: 'divergence' });
  };

  return (
    <section aria-labelledby="check-results" className="mt-2">
      <h2
        id="check-results"
        className="mb-4 text-[20px] font-semibold tracking-tight"
      >
        <span className="sp-mono">{result.machine.id}</span>:{' '}
        {broken === 0
          ? 'no problems found'
          : `${broken} ${broken === 1 ? 'problem' : 'problems'} found`}
      </h2>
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
      <details className="mt-4 rounded-[var(--sp-radius)] border border-[var(--sp-border)] bg-[var(--sp-surface)]">
        <summary className="cursor-pointer px-4 py-3 text-[14px] font-medium">
          Show the code
        </summary>
        <pre className="sp-mono overflow-x-auto border-t border-[var(--sp-border)] px-4 py-3 text-[13px] leading-[1.55]">
          {source}
        </pre>
      </details>
      <NextSteps result={result} />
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

function NextSteps({ result }: { result: ProofResult }) {
  const [editHref, setEditHref] = useState<string | null>(null);

  // Built ahead of the click because compression is async.
  useEffect(() => {
    let cancelled = false;
    editorImportURL(result.graph, EDITOR).then((href) => {
      if (!cancelled) setEditHref(href);
    });
    return () => {
      cancelled = true;
    };
  }, [result.graph]);

  return (
    <div className="mt-8 grid gap-4 md:grid-cols-3">
      <div className="flex flex-col rounded-[var(--sp-radius)] border border-[var(--sp-border)] p-5">
        <h3 className="text-[15px] font-semibold">Check your own machines</h3>
        <p className="mt-1 flex-1 text-[14px] text-[var(--sp-muted)]">
          Sign in to run these checks on your machines in the editor, or from
          your coding agent with the Stately MCP server.
        </p>
        <a
          href={EDITOR}
          className="sp-btn sp-btn-primary plausible-event-name=Check+Own+Machines+CTA mt-4 self-start"
        >
          Check your machines
        </a>
      </div>
      <div className="flex flex-col rounded-[var(--sp-radius)] border border-[var(--sp-border)] p-5">
        <h3 className="text-[15px] font-semibold">Open this example</h3>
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
          className="sp-btn sp-btn-outline plausible-event-name=Check+GitHub+App+CTA mt-4 self-start"
        >
          Install the GitHub App
        </a>
      </div>
    </div>
  );
}
