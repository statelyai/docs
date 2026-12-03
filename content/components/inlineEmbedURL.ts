import type { MachineInitOptions } from '@statelyai/sdk/embed';

function inlineMachine(machine: unknown) {
  if (!machine || typeof machine !== 'object' || Array.isArray(machine))
    return null;
  const wrapper = machine;
  const definition =
    'definition' in wrapper ? (wrapper.definition ?? wrapper) : wrapper;
  const format =
    ('format' in wrapper ? wrapper.format : undefined) ??
    ('rootNode' in wrapper
      ? 'digraph'
      : 'nodes' in wrapper
        ? 'xgraph'
        : undefined);
  if (
    format !== 'digraph' &&
    format !== 'xgraph' &&
    format !== 'xstate' &&
    format !== 'xstate-json'
  )
    return null;
  return { definition, format };
}

export function inlineEmbedInit(
  machine: unknown,
  theme: 'light' | 'dark',
  mode?: string,
): MachineInitOptions | null {
  const source = inlineMachine(machine);
  if (!source) return null;
  const simulating =
    mode?.toLowerCase() === 'simulate' || mode?.toLowerCase() === 'simulating';
  return {
    machine: source.definition,
    format: source.format,
    theme,
    mode: simulating ? 'simulating' : 'viewing',
    readOnly: true,
    autoLayout: {},
    settings: { layout: { autopush: false } },
    panels: [],
    capabilities: {
      edit: false,
      ai: false,
      simulate: true,
      inspect: false,
      export: false,
    },
    chrome: {
      controls: 'minimal',
      ...(simulating
        ? {
            canvasSlots: [
              'viewportControls',
              'backToContent',
              'contextMenu',
              'dialogs',
              'toasts',
              'simulationControls',
            ],
          }
        : {}),
    },
    ...(source.format === 'xstate' || source.format === 'xstate-json'
      ? {
          presentation: {
            type: 'overlay',
            overlay: {},
            defaultChildStateDisplay: 'inline',
          },
        }
      : {}),
  };
}

function inlineMachineParams(machine: unknown): URLSearchParams | null {
  const normalized = inlineMachine(machine);
  if (!normalized) return null;
  const { definition, format } = normalized;
  const source =
    typeof definition === 'string' ? definition : JSON.stringify(definition);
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
