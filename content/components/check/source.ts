// Pure helpers for the checker examples (/docs/check-machines): example selection and editor handoff.

export const EDITOR_ORIGIN = 'https://editor.stately.ai';

/** The example a URL hash names, or `null` when it names none (e.g. a heading). */
export function exampleSlugInHash(hash: string, slugs: readonly string[]) {
  try {
    const slug = decodeURIComponent(hash.replace(/^#/, ''));
    return slugs.includes(slug) ? slug : null;
  } catch {
    return null;
  }
}

function toBase64URL(bytes: Uint8Array) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
}

export async function deflate(text: string) {
  const output = new Blob([new TextEncoder().encode(text) as BlobPart])
    .stream()
    .pipeThrough(new CompressionStream('deflate-raw'));
  return toBase64URL(new Uint8Array(await new Response(output).arrayBuffer()));
}

/** Opens an example's graph in the editor's local import. */
export async function editorImportURL(graph: unknown, origin = EDITOR_ORIGIN) {
  const params = new URLSearchParams({
    machine: await deflate(JSON.stringify(graph)),
    format: 'xgraph',
    encoding: 'deflate',
  });
  return `${origin}/local/import#${params}`;
}
