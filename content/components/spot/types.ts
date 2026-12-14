// Results of statelyai/viz's behavior search (packages/editor/src/
// behaviorSearch.ts), pre-computed by scripts/build-spot-examples.mjs.

export type Verdict = 'unexpected' | 'matches' | 'unknown';
export type Revision = 'before' | 'requested' | 'after';

export interface Observation {
  value: unknown;
  states: string[];
  status: string;
  highlights: string[];
}

export interface PathStep {
  /** `null` for the initial step. */
  event: string | null;
  delay: number | null;
  /** A guard the search forced to pass to take this step. */
  forcedGuard: string | null;
  left: Observation;
  right: Observation;
  /** What differs after this step: State, Context, Actions… */
  changes: string[];
}

export interface Comparison {
  status: 'finished' | 'limit' | 'error';
  checked: number;
  paths: PathStep[][];
}

export interface DiffLine {
  kind: 'same' | 'add' | 'del';
  text: string;
  old: number | null;
  new: number | null;
}

export interface SpotGraph {
  nodes: unknown[];
  edges: Array<{
    id: string;
    data: { guard?: { type: string; code?: string } | null };
  }>;
  [key: string]: unknown;
}

export interface SpotExample {
  slug: string;
  file: string;
  title: string;
  request: string;
  question: string;
  answer: 'yes' | 'no';
  expected: Verdict;
  headline: string;
  explanation: string;
  decision: string | null;
  verdict: Verdict;
  sources: Record<Revision, string>;
  diff: Array<{ oldStart: number; newStart: number; lines: DiffLine[] }>;
  graphs: Record<Revision, SpotGraph>;
  changed: Comparison;
  requested: Comparison;
  unexpected: Comparison;
  walk: { left: Revision; right: Revision; steps: PathStep[] } | null;
  testCase: string | null;
  limits: { depth: number; steps: number; examples: number };
}
