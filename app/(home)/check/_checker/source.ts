// Pure helpers for the /check page: GitHub links, share links and editor handoff.

export const EDITOR_ORIGIN = 'https://editor.stately.ai';
export const MAX_SOURCE_BYTES = 64_000;
/** Window property the page's inline script moves a share hash into. */
export const SHARE_GLOBAL = '__statelyCheckShare';

/**
 * Runs before analytics: moves a share hash out of the address bar, so the
 * pageview URL never carries the shared code.
 */
export const STASH_SHARE_HASH_SCRIPT = `(function(){var h=location.hash;if(/^#(code|url)=/.test(h)){window.${SHARE_GLOBAL}=h;history.replaceState(history.state,'',location.pathname+location.search)}})()`;

/** Turns a public GitHub file link into its raw.githubusercontent.com URL. */
export function githubRawURL(input: string): string | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:') return null;
  const parts = url.pathname.split('/').filter(Boolean);
  if (url.hostname === 'raw.githubusercontent.com') {
    return parts.length >= 4
      ? `https://raw.githubusercontent.com/${parts.join('/')}`
      : null;
  }
  if (url.hostname !== 'github.com' && url.hostname !== 'www.github.com')
    return null;
  // /owner/repo/blob/ref/path/to/file.ts
  const [owner, repo, kind, ...rest] = parts;
  if (!owner || !repo || (kind !== 'blob' && kind !== 'raw') || rest.length < 2)
    return null;
  return `https://raw.githubusercontent.com/${owner}/${repo}/${rest.join('/')}`;
}

function toBase64URL(bytes: Uint8Array) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
}

function fromBase64URL(value: string) {
  const binary = atob(value.replaceAll('-', '+').replaceAll('_', '/'));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function pipeBytes(
  bytes: Uint8Array,
  stream: CompressionStream | DecompressionStream,
) {
  const output = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(output).arrayBuffer());
}

export async function deflate(text: string) {
  return toBase64URL(
    await pipeBytes(
      new TextEncoder().encode(text),
      new CompressionStream('deflate-raw'),
    ),
  );
}

/** Inflates at most `maxBytes`, so a crafted link cannot exhaust memory. */
export async function inflate(encoded: string, maxBytes = Infinity) {
  const reader = new Blob([fromBase64URL(encoded) as BlobPart])
    .stream()
    .pipeThrough(new DecompressionStream('deflate-raw'))
    .getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw new Error('The shared code is too large.');
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

export type SharedInput =
  | { kind: 'code'; code: string }
  | { kind: 'url'; url: string };

/** The hash part of a share link: a GitHub link stays readable, code is compressed. */
export async function shareHash(input: SharedInput) {
  return input.kind === 'url'
    ? `#${new URLSearchParams({ url: input.url })}`
    : `#${new URLSearchParams({ code: await deflate(input.code) })}`;
}

export async function readShareHash(hash: string): Promise<SharedInput | null> {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const url = params.get('url');
  if (url && githubRawURL(url)) return { kind: 'url', url };
  const code = params.get('code');
  if (!code) return null;
  try {
    return { kind: 'code', code: await inflate(code, MAX_SOURCE_BYTES) };
  } catch {
    return null;
  }
}

/** Opens the checked graph in the editor's local import, which needs no account. */
export async function editorImportURL(graph: unknown) {
  const params = new URLSearchParams({
    machine: await deflate(JSON.stringify(graph)),
    format: 'xgraph',
    encoding: 'deflate',
  });
  return `${EDITOR_ORIGIN}/local/import#${params}`;
}
