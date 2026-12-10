// Response of POST editor.stately.ai/api/proof (statelyai/viz
// packages/editor/src/app/api/proof/proof.ts).

export type ProofOutcome = 'holds' | 'broken' | 'not-checked';

export interface ProofStep {
  event?: string;
  states: string[];
}

export interface ProofCheck {
  id: 'no-dead-ends' | 'all-states-reachable' | 'can-finish';
  title: string;
  outcome: ProofOutcome;
  detail: string;
  states?: string[];
  trace?: ProofStep[];
  highlight?: string[];
}

export interface ProofResult {
  machine: {
    id: string;
    states: number;
    transitions: number;
    events: string[];
  };
  graph: { nodes: unknown[]; edges: unknown[] } & Record<string, unknown>;
  checks: ProofCheck[];
  explored: { configurations: number; steps: number; complete: boolean };
  assumptions: string[];
  warnings: string[];
  elapsedMs: number;
}
