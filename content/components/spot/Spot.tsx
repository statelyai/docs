'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useTheme } from 'next-themes';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Copy,
  RotateCcw,
  TriangleAlert,
} from 'lucide-react';
import '@/app/(home)/_landing/landing.css';
import { createStatelyEmbed, type StatelyEmbed } from '@statelyai/sdk/embed';
import { inlineEmbedInit } from '@/content/components/inlineEmbedURL';
import { EDITOR_ORIGIN, exampleSlugInHash } from '../check/source';
import generated from './examples.generated.json';
import type {
  PathStep,
  Revision,
  SpotExample,
  SpotGraph,
  Verdict,
} from './types';

// Preview deployments can point the page at a local or preview editor.
const EDITOR = process.env.NEXT_PUBLIC_STATELY_EDITOR_ORIGIN || EDITOR_ORIGIN;

// Compared ahead of time by scripts/build-spot-examples.mjs: the page never
// compares code itself.
const EXAMPLES = (generated as unknown as { examples: SpotExample[] }).examples;
const SLUGS = EXAMPLES.map((example) => example.slug);

type Guess = 'yes' | 'no' | 'unsure';

const verdictStyle: Record<
  Verdict,
  { label: string; color: string; Icon: typeof Check }
> = {
  unexpected: {
    label: 'Unexpected change',
    color: 'var(--sp-destructive)',
    Icon: TriangleAlert,
  },
  matches: {
    label: 'Matches the request',
    color: 'var(--sp-success)',
    Icon: Check,
  },
  unknown: {
    label: 'Not proven',
    color: 'var(--sp-warn)',
    Icon: CircleHelp,
  },
};

const revisionLabel: Record<Revision, string> = {
  before: 'Before',
  requested: 'As requested',
  after: 'As changed',
};

type Plausible = (event: string, options?: { props?: object }) => void;

function track(event: string, slug: string) {
  const plausible = (window as { plausible?: Plausible }).plausible;
  plausible?.(event, { props: { example: slug } });
}

export function SpotExamples() {
  const [slug, setSlug] = useState(SLUGS[0]);
  const example = EXAMPLES.find((entry) => entry.slug === slug) ?? EXAMPLES[0];

  // A link such as /docs/review-behavior-changes#shared-helper opens that example.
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
        aria-label="Examples"
        className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
      >
        {EXAMPLES.map((entry, index) => (
          <button
            key={entry.slug}
            type="button"
            role="tab"
            id={`spot-tab-${entry.slug}`}
            ref={(el) => {
              tabRefs.current[entry.slug] = el;
            }}
            tabIndex={entry.slug === example.slug ? 0 : -1}
            aria-selected={entry.slug === example.slug}
            aria-controls="spot-panel"
            onClick={() => select(entry.slug)}
            className="flex shrink-0 items-center gap-2 rounded-[var(--sp-radius)] border border-[var(--sp-border)] bg-[var(--sp-surface)] px-3 py-2 text-[14px] font-medium transition-colors hover:border-[var(--sp-border-strong)] aria-selected:border-[var(--sp-primary)]"
          >
            <span className="sp-mono text-[12px] text-[var(--sp-muted)]">
              {index + 1}
            </span>
            {entry.title}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id="spot-panel"
        aria-labelledby={`spot-tab-${example.slug}`}
        className="mt-6"
      >
        <Example key={example.slug} example={example} />
      </div>
    </div>
  );
}

function Example({ example }: { example: SpotExample }) {
  const [guess, setGuess] = useState<Guess | null>(null);
  const diffRef = useRef<HTMLDivElement>(null);
  const walkRef = useRef<HTMLDivElement>(null);

  const answer = (next: Guess) => {
    setGuess(next);
    track('Spot Guess', example.slug);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="flex min-w-0 flex-col gap-4">
          <RequestCard request={example.request} />
          <SourceDiff ref={diffRef} example={example} />
        </div>
        <div className="flex flex-col gap-4">
          {guess === null ? (
            <Prediction question={example.question} onGuess={answer} />
          ) : (
            <Review
              example={example}
              guess={guess}
              onWalk={() => {
                walkRef.current?.scrollIntoView({
                  behavior: 'smooth',
                  block: 'start',
                });
                track('Spot Walk', example.slug);
              }}
              onSource={() => {
                diffRef.current?.scrollIntoView({
                  behavior: 'smooth',
                  block: 'start',
                });
                diffRef.current?.focus({ preventScroll: true });
              }}
            />
          )}
        </div>
      </div>
      {guess !== null && example.walk && (
        <div ref={walkRef} className="scroll-mt-20">
          <Walkthrough example={example} walk={example.walk} />
        </div>
      )}
    </div>
  );
}

function RequestCard({ request }: { request: string }) {
  return (
    <figure className="rounded-[var(--sp-radius)] border border-[var(--sp-border)] bg-[var(--sp-surface)] p-4">
      <figcaption className="text-[12px] font-semibold uppercase tracking-wide text-[var(--sp-muted)]">
        The request
      </figcaption>
      <blockquote className="mt-2 text-[17px] font-medium leading-snug">
        “{request}”
      </blockquote>
      <p className="mt-2 text-[13px] text-[var(--sp-muted)]">
        A developer asked their coding agent for this change. The agent opened
        the pull request below.
      </p>
    </figure>
  );
}

const lineStyle = {
  add: {
    sign: '+',
    background: 'color-mix(in oklab, var(--sp-success) 14%, transparent)',
  },
  del: {
    sign: '−',
    background: 'color-mix(in oklab, var(--sp-destructive) 14%, transparent)',
  },
  same: { sign: ' ', background: 'transparent' },
} as const;

function SourceDiff({
  example,
  ref,
}: {
  example: SpotExample;
  ref: React.Ref<HTMLDivElement>;
}) {
  const added = example.diff.flatMap((hunk) =>
    hunk.lines.filter((line) => line.kind === 'add'),
  ).length;
  const removed = example.diff.flatMap((hunk) =>
    hunk.lines.filter((line) => line.kind === 'del'),
  ).length;
  return (
    <div
      ref={ref}
      tabIndex={-1}
      className="scroll-mt-20 overflow-hidden rounded-[var(--sp-radius)] border border-[var(--sp-border)] bg-[var(--sp-surface)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--sp-ring)]"
    >
      <div className="flex items-center justify-between gap-3 border-b border-[var(--sp-border)] px-4 py-2.5">
        <p className="sp-mono text-[13px] font-medium">{example.file}</p>
        <p className="sp-mono text-[12px]">
          <span style={{ color: 'var(--sp-success)' }}>+{added}</span>{' '}
          <span style={{ color: 'var(--sp-destructive)' }}>−{removed}</span>
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="sp-mono w-full border-collapse text-[12.5px] leading-[1.6]">
          <tbody>
            {example.diff.map((hunk, index) => (
              <HunkRows key={index} hunk={hunk} first={index === 0} />
            ))}
          </tbody>
        </table>
      </div>
      <details className="border-t border-[var(--sp-border)]">
        <summary className="cursor-pointer px-4 py-2.5 text-[13px] font-medium">
          Show the whole file after the change
        </summary>
        <pre className="sp-mono overflow-x-auto border-t border-[var(--sp-border)] px-4 py-3 text-[12.5px] leading-[1.6]">
          {example.sources.after}
        </pre>
      </details>
    </div>
  );
}

function HunkRows({
  hunk,
  first,
}: {
  hunk: SpotExample['diff'][number];
  first: boolean;
}) {
  return (
    <>
      {!first && (
        <tr aria-hidden>
          <td
            colSpan={4}
            className="bg-[var(--sp-muted-fill)] px-4 py-0.5 text-[var(--sp-muted)]"
          >
            ⋯
          </td>
        </tr>
      )}
      {hunk.lines.map((line, index) => {
        const style = lineStyle[line.kind];
        return (
          <tr key={index} style={{ background: style.background }}>
            <td className="w-9 select-none pl-3 pr-1 text-right align-top text-[var(--sp-muted)]">
              {line.old}
            </td>
            <td className="w-9 select-none pr-1 text-right align-top text-[var(--sp-muted)]">
              {line.new}
            </td>
            <td
              className="w-5 select-none text-center align-top text-[var(--sp-muted)]"
              aria-label={
                line.kind === 'add'
                  ? 'added'
                  : line.kind === 'del'
                    ? 'removed'
                    : undefined
              }
            >
              {style.sign}
            </td>
            <td className="whitespace-pre pr-4">{line.text}</td>
          </tr>
        );
      })}
    </>
  );
}

function Prediction({
  question,
  onGuess,
}: {
  question: string;
  onGuess: (guess: Guess) => void;
}) {
  return (
    <section
      aria-labelledby="spot-question"
      className="flex flex-col rounded-[var(--sp-radius)] border border-[var(--sp-primary)] bg-[var(--sp-surface)] p-5"
    >
      <p className="text-[12px] font-semibold uppercase tracking-wide text-[var(--sp-primary)]">
        Can you spot it?
      </p>
      <h2
        id="spot-question"
        className="mt-2 text-[19px] font-semibold leading-snug tracking-tight"
      >
        {question}
      </h2>
      <p className="mt-2 text-[14px] text-[var(--sp-muted)]">
        Read the diff, then make your call.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          className="sp-btn sp-btn-outline"
          onClick={() => onGuess('yes')}
        >
          Yes
        </button>
        <button
          type="button"
          className="sp-btn sp-btn-outline"
          onClick={() => onGuess('no')}
        >
          No
        </button>
        <button
          type="button"
          className="sp-btn sp-btn-outline"
          onClick={() => onGuess('unsure')}
        >
          Can&apos;t tell
        </button>
      </div>
    </section>
  );
}

function EventChips({ steps }: { steps: PathStep[] }) {
  return (
    <ol
      className="flex flex-wrap items-center gap-1.5 text-[12px]"
      aria-label="Events"
    >
      {steps.slice(1).map((step, index) => (
        <li key={index} className="flex items-center gap-1.5">
          {index > 0 && (
            <span aria-hidden className="text-[var(--sp-muted)]">
              →
            </span>
          )}
          <EventChip step={step} />
        </li>
      ))}
    </ol>
  );
}

function eventLabel(step: PathStep) {
  return step.delay !== null ? `after ${step.delay / 1000}s` : step.event;
}

function EventChip({ step }: { step: PathStep }) {
  return (
    <span
      className="sp-mono rounded-full border px-1.5 py-px text-[11px] uppercase"
      style={{
        borderColor: step.forcedGuard
          ? 'var(--sp-warn)'
          : 'var(--sp-border-strong)',
      }}
      title={
        step.forcedGuard
          ? 'Takes a branch whose guard was forced to pass'
          : undefined
      }
    >
      {eventLabel(step)}
      {step.forcedGuard && <span className="normal-case"> · guard forced</span>}
    </span>
  );
}

function outcome(observation: PathStep['left']) {
  const states = observation.states.join(', ');
  return observation.status === 'done' ? `${states} (final)` : states;
}

function guardCode(graph: SpotGraph, type: string) {
  return graph.edges.find((edge) => edge.data.guard?.type === type)?.data.guard
    ?.code;
}

function answerText(example: SpotExample) {
  const word = example.answer === 'yes' ? 'Yes' : 'No';
  return example.verdict === 'unknown'
    ? `${word}, almost certainly.`
    : `${word}.`;
}

function Review({
  example,
  guess,
  onWalk,
  onSource,
}: {
  example: SpotExample;
  guess: Guess;
  onWalk: () => void;
  onSource: () => void;
}) {
  const { label, color, Icon } = verdictStyle[example.verdict];
  const requested = example.requested.paths[0];
  const lead =
    example.verdict === 'matches' ? null : (example.walk?.steps ?? null);
  const forced = lead?.find((step) => step.forcedGuard)?.forcedGuard;
  const code = forced ? guardCode(example.graphs.after, forced) : undefined;
  const right = guess === example.answer;
  // The guess buttons are gone once this renders, so keep keyboard focus here.
  const sectionRef = useRef<HTMLElement>(null);
  useEffect(() => {
    sectionRef.current?.focus({ preventScroll: true });
  }, []);
  // Evidence describes the requested-versus-changed comparison.
  const comparison = example.unexpected;

  return (
    <section
      ref={sectionRef}
      tabIndex={-1}
      aria-labelledby="spot-review"
      className="flex flex-col gap-4 rounded-[var(--sp-radius)] border bg-[var(--sp-surface)] p-5 outline-none"
      style={{ borderColor: color }}
    >
      <p className="text-[13px] text-[var(--sp-muted)]">
        {guess === 'unsure'
          ? 'You couldn’t tell from the diff.'
          : right
            ? 'You called it.'
            : 'Not quite.'}{' '}
        The answer:{' '}
        <strong className="text-[var(--sp-fg)]">{answerText(example)}</strong>
      </p>
      <div>
        <p
          className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wide"
          style={{ color }}
        >
          <Icon size={14} strokeWidth={2.5} aria-hidden />
          {label}
        </p>
        <h2
          id="spot-review"
          className="mt-1.5 text-[19px] font-semibold leading-snug tracking-tight"
        >
          {example.headline}
        </h2>
        <p className="mt-2 text-[14px] leading-6 text-[var(--sp-muted)]">
          {example.explanation}
        </p>
      </div>

      <dl className="flex flex-col gap-3 text-[14px]">
        <Row term="Requested">
          {requested ? (
            <>
              <p>{example.request}</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <EventChips steps={requested} />
                <span className="text-[13px] text-[var(--sp-muted)]">
                  now reaches{' '}
                  <span className="sp-mono text-[var(--sp-fg)]">
                    {outcome(requested.at(-1)!.right)}
                  </span>
                </span>
              </div>
            </>
          ) : (
            <>
              <p>{example.request}</p>
              <p className="mt-1 text-[13px] text-[var(--sp-muted)]">
                No behavior change was asked for.
              </p>
            </>
          )}
        </Row>

        {lead ? (
          <Row
            term={
              example.verdict === 'unknown' ? 'Possible change' : 'Unexpected'
            }
          >
            <EventChips steps={lead} />
            <table className="mt-2 w-full text-left text-[13px]">
              <thead className="text-[var(--sp-muted)]">
                <tr>
                  <th className="pb-1 font-medium">As requested</th>
                  <th className="pb-1 font-medium">As changed</th>
                </tr>
              </thead>
              <tbody>
                <tr className="sp-mono">
                  <td className="pr-2">{outcome(lead.at(-1)!.left)}</td>
                  <td style={{ color }}>{outcome(lead.at(-1)!.right)}</td>
                </tr>
              </tbody>
            </table>
          </Row>
        ) : (
          <Row term="Everything else">
            <p>Behaves the same as requested.</p>
          </Row>
        )}

        {example.decision && (
          <Row term="Needs a decision">
            <p>{example.decision}</p>
          </Row>
        )}

        <Row term="Evidence">
          {example.verdict === 'unknown' ? (
            <p>
              <strong>Unknown.</strong> The different outcome needs a guard to
              pass that came from a helper
              {code ? (
                <>
                  : <code className="sp-mono text-[12.5px]">{code}</code>
                </>
              ) : null}
              . No application test ran.
            </p>
          ) : (
            <p>
              <strong>Model result.</strong> Simulated the requested and the
              changed machine from their code: {comparison.checked} steps, up to{' '}
              {example.limits.depth} events deep
              {comparison.status === 'limit' ? ', stopped at the limit' : ''}.
              No application test ran.
            </p>
          )}
        </Row>
      </dl>

      <div className="flex flex-wrap gap-2">
        {example.walk && (
          <button
            type="button"
            className="sp-btn sp-btn-primary"
            onClick={onWalk}
          >
            Walk both paths
          </button>
        )}
        <button
          type="button"
          className="sp-btn sp-btn-outline"
          onClick={onSource}
        >
          View changed source
        </button>
        {example.testCase && (
          <CopyTest slug={example.slug} code={example.testCase} />
        )}
      </div>
      {example.testCase && (
        <details className="rounded-[var(--sp-radius)] border border-[var(--sp-border)]">
          <summary className="cursor-pointer px-3 py-2 text-[13px] font-medium">
            Test case
          </summary>
          <pre className="sp-mono overflow-x-auto border-t border-[var(--sp-border)] px-3 py-2 text-[12px] leading-[1.55]">
            {example.testCase}
          </pre>
        </details>
      )}
    </section>
  );
}

function Row({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 border-t border-[var(--sp-border)] pt-3">
      <dt className="text-[12px] font-semibold uppercase tracking-wide text-[var(--sp-muted)]">
        {term}
      </dt>
      <dd>{children}</dd>
    </div>
  );
}

function CopyTest({ slug, code }: { slug: string; code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="sp-btn sp-btn-outline"
      onClick={async () => {
        await navigator.clipboard.writeText(code);
        setCopied(true);
        track('Spot Copy Test', slug);
        setTimeout(() => setCopied(false), 2000);
      }}
    >
      <Copy size={14} aria-hidden />
      {copied ? 'Copied' : 'Copy test case'}
    </button>
  );
}

function Walkthrough({
  example,
  walk,
}: {
  example: SpotExample;
  walk: NonNullable<SpotExample['walk']>;
}) {
  const { steps } = walk;
  const [index, setIndex] = useState(0);
  const [left, setLeft] = useState<StatelyEmbed | null>(null);
  const [right, setRight] = useState<StatelyEmbed | null>(null);
  const step = steps[index];
  const last = steps.length - 1;
  const diverged = step.changes.length > 0;
  // A difference the request asked for is expected, not a warning.
  const tone =
    example.verdict === 'matches'
      ? 'var(--sp-success)'
      : verdictStyle[example.verdict].color;

  useEffect(() => {
    // The whole machine stays in view; only the active states light up.
    left?.highlight(step.left.highlights, { kind: 'active' });
    right?.highlight(step.right.highlights, {
      kind: diverged ? 'divergence' : 'active',
    });
  }, [left, right, step, diverged]);

  return (
    <section aria-labelledby="spot-walk">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2
            id="spot-walk"
            className="text-[20px] font-semibold tracking-tight"
          >
            Walk both paths
          </h2>
          <p className="mt-1 text-[14px] text-[var(--sp-muted)]">
            Send the same events to both machines and watch where they part.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="sp-btn sp-btn-outline !px-2.5"
            onClick={() => setIndex(0)}
            disabled={index === 0}
            aria-label="Start over"
          >
            <RotateCcw size={15} aria-hidden />
          </button>
          <button
            type="button"
            className="sp-btn sp-btn-outline"
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
            disabled={index === 0}
          >
            <ChevronLeft size={15} aria-hidden />
            Back
          </button>
          <button
            type="button"
            className="sp-btn sp-btn-primary"
            onClick={() => setIndex((i) => Math.min(last, i + 1))}
            disabled={index === last}
          >
            {index === 0 ? 'Start' : 'Next event'}
            <ChevronRight size={15} aria-hidden />
          </button>
        </div>
      </div>

      <ol
        className="mb-3 flex flex-wrap items-center gap-1.5 text-[12px]"
        aria-label="Events to send"
      >
        <li>
          <button
            type="button"
            onClick={() => setIndex(0)}
            aria-current={index === 0 ? 'step' : undefined}
            className="sp-mono rounded-full border border-[var(--sp-border-strong)] px-2 py-0.5 text-[11px] aria-[current=step]:border-[var(--sp-primary)] aria-[current=step]:bg-[var(--sp-primary)] aria-[current=step]:text-white"
          >
            start
          </button>
        </li>
        {steps.slice(1).map((entry, i) => (
          <li key={i} className="flex items-center gap-1.5">
            <span aria-hidden className="text-[var(--sp-muted)]">
              →
            </span>
            <button
              type="button"
              onClick={() => setIndex(i + 1)}
              aria-current={index === i + 1 ? 'step' : undefined}
              className="sp-mono rounded-full border px-2 py-0.5 text-[11px] uppercase aria-[current=step]:border-[var(--sp-primary)] aria-[current=step]:bg-[var(--sp-primary)] aria-[current=step]:text-white"
              style={{
                borderColor:
                  index > i
                    ? undefined
                    : entry.forcedGuard
                      ? 'var(--sp-warn)'
                      : 'var(--sp-border-strong)',
              }}
            >
              {eventLabel(entry)}
              {entry.forcedGuard && (
                <span className="normal-case"> · guard forced</span>
              )}
            </button>
          </li>
        ))}
      </ol>

      <div className="grid gap-4 md:grid-cols-2">
        <WalkPane
          title={revisionLabel[walk.left]}
          graph={example.graphs[walk.left]}
          observation={step.left}
          onEmbed={setLeft}
        />
        <WalkPane
          title={revisionLabel[walk.right]}
          graph={example.graphs[walk.right]}
          observation={step.right}
          tone={diverged ? tone : undefined}
          onEmbed={setRight}
        />
      </div>
      <p className="mt-3 text-[14px]" role="status">
        {index === 0
          ? 'Both machines start in the same state.'
          : diverged
            ? `After ${eventLabel(step)}, they differ: ${outcome(step.left)} versus ${outcome(step.right)}.`
            : `After ${eventLabel(step)}, both are in ${outcome(step.right)}.`}
      </p>
    </section>
  );
}

function WalkPane({
  title,
  graph,
  observation,
  tone,
  onEmbed,
}: {
  title: string;
  graph: SpotGraph;
  observation: PathStep['left'];
  /** Border and label color once this side differs from the other. */
  tone?: string;
  onEmbed: (embed: StatelyEmbed | null) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const { resolvedTheme } = useTheme();
  const theme = resolvedTheme === 'dark' ? 'dark' : 'light';
  const themeRef = useRef<'light' | 'dark'>(theme);
  themeRef.current = theme;
  const embedRef = useRef<StatelyEmbed | null>(null);
  const init = useMemo(() => inlineEmbedInit(graph, 'light'), [graph]);

  useEffect(() => {
    if (!host.current || !init) return;
    setReady(false);
    const embed = createStatelyEmbed({
      ...init,
      theme: themeRef.current,
      baseUrl: EDITOR,
      onLoaded: () => {
        setReady(true);
        onEmbed(embed);
      },
    });
    const iframe = embed.mount(host.current);
    iframe.title = `${title} machine diagram`;
    iframe.style.cssText = 'width:100%;height:100%;display:block;border:0';
    embedRef.current = embed;
    return () => {
      embed.destroy();
      embedRef.current = null;
      onEmbed(null);
    };
  }, [init, onEmbed, title]);

  useEffect(() => {
    embedRef.current?.setTheme(theme);
  }, [theme]);

  return (
    <div
      className="flex flex-col overflow-hidden rounded-[var(--sp-radius)] border bg-[var(--sp-surface)]"
      style={{
        borderColor: tone ?? 'var(--sp-border)',
      }}
    >
      <div className="flex min-h-11 items-center justify-between gap-3 border-b border-[var(--sp-border)] px-3">
        <p className="text-[13px] font-semibold">{title}</p>
        <p
          className="sp-mono text-[12px]"
          style={{
            color: tone ?? 'var(--sp-muted)',
          }}
        >
          {outcome(observation)}
        </p>
      </div>
      <div className="relative h-[340px] bg-[var(--sp-canvas)] sm:h-[420px]">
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
