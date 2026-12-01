type DigraphNode = Record<string, unknown> & {
  data: { type?: string };
  nodes: DigraphNode[];
};

function withoutSavedMeasurements<T extends Record<string, unknown>>(
  entity: T,
) {
  const result = { ...entity };
  delete result.size;
  return result;
}

function autoLayoutNode(node: DigraphNode): DigraphNode {
  if (node.data.type === 'annotation') return node;
  return {
    ...withoutSavedMeasurements(node),
    nodes: node.nodes.map(autoLayoutNode),
  };
}

function autoLayoutDefinition(definition: unknown, format: string): unknown {
  if (typeof definition !== 'object' || definition === null) return definition;
  const graph = definition as Record<string, unknown>;
  if (format === 'digraph') {
    return {
      ...graph,
      rootNode: autoLayoutNode(graph.rootNode as DigraphNode),
      edges: (graph.edges as Record<string, unknown>[]).map(
        withoutSavedMeasurements,
      ),
    };
  }
  if (format === 'xgraph') {
    return {
      ...graph,
      layout: {
        ...(graph.layout as object),
        status: 'pending',
        mode: 'automatic',
      },
      nodes: (graph.nodes as Record<string, unknown>[]).map((node) => {
        if (!node.data) return node;
        const data = node.data as Record<string, unknown>;
        return {
          ...node,
          data: {
            ...data,
            layout: { ...(data.layout as object), status: 'pending' },
          },
        };
      }),
    };
  }
  return definition;
}

function inlineMachineParams(machine: unknown): URLSearchParams | null {
  if (!machine || typeof machine !== 'object' || Array.isArray(machine))
    return null;
  const wrapper = machine as Record<string, unknown>;
  const definition = wrapper.definition ?? wrapper;
  const format =
    wrapper.format ??
    (wrapper.rootNode ? 'digraph' : wrapper.nodes ? 'xgraph' : undefined);
  if (
    format !== 'digraph' &&
    format !== 'xgraph' &&
    format !== 'xstate' &&
    format !== 'xstate-json'
  )
    return null;
  const source =
    typeof definition === 'string'
      ? definition
      : JSON.stringify(autoLayoutDefinition(definition, format));
  const bytes = new TextEncoder().encode(source);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  const encoded = btoa(binary)
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
  return new URLSearchParams({ machine: encoded, format });
}

export function inlineEmbedURL(
  machine: unknown,
  theme: 'light' | 'dark',
  mode?: string,
): string | null {
  const params = inlineMachineParams(machine);
  if (!params) return null;
  params.set('theme', theme);
  const format = params.get('format');
  if (format === 'xstate' || format === 'xstate-json') {
    params.set('expanded', '1');
  }
  if (mode) params.set('mode', mode);
  const normalizedMode = mode?.toLowerCase();
  if (normalizedMode === 'simulate' || normalizedMode === 'simulating') {
    // Keep the minimal iframe controls and add the simulation dock.
    params.set(
      'canvasSlots',
      'viewportControls,backToContent,contextMenu,dialogs,toasts,simulationControls',
    );
  }
  return `https://editor.stately.ai/viz#${params.toString()}`;
}

export function inlineEmbedEditURL(
  machine: unknown,
  source: string,
): string | null {
  const params = inlineMachineParams(machine);
  if (!params) return null;
  params.set('mode', 'editing');
  params.set('source', source);
  return `https://editor.stately.ai/embed?${params.toString()}`;
}
