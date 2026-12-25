export const MAX_CHAT_BODY_BYTES = 1_000_000;
export const MAX_CHAT_QUESTION_LENGTH = 4_000;
export const MAX_CHAT_HISTORY_LENGTH = 24_000;
export const MAX_CHAT_MESSAGES = 12;

/**
 * The latest messages as plain text, oldest first, or null when there is no
 * question. Earlier search results are left out: the model can search again.
 *
 * @param {unknown} messages
 * @returns {{ role: 'user' | 'assistant', parts: { type: 'text', text: string }[] }[] | null}
 */
export function chatHistory(messages) {
  if (!Array.isArray(messages)) return null;
  const history = [];
  let length = 0;
  for (const message of messages.slice(-MAX_CHAT_MESSAGES).reverse()) {
    if (message?.role !== 'user' && message?.role !== 'assistant') continue;
    const text = (Array.isArray(message.parts) ? message.parts : [])
      .flatMap((part) =>
        part?.type === 'text' && typeof part.text === 'string' ? [part.text] : [],
      )
      .join('\n');
    if (!text.trim()) continue;
    length += text.length;
    if (history.length > 0 && length > MAX_CHAT_HISTORY_LENGTH) break;
    history.unshift({ role: message.role, parts: [{ type: 'text', text }] });
  }
  return history.at(-1)?.role === 'user' ? history : null;
}

/** The request's JSON body, or null when it is larger than `maxBytes`. */
export async function readJsonWithin(request, maxBytes) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request.body ?? []) {
    size += chunk.byteLength;
    if (size > maxBytes) return null;
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

/**
 * Counts requests per key and in total over a fixed window. The counts live in
 * this server process, so each running copy of the site has its own.
 */
export function createRateLimiter({ windowMs, perKey, total, now = Date.now }) {
  let start = 0;
  let count = 0;
  const counts = new Map();
  /** Seconds to wait, or 0 when the request may go ahead. */
  return function take(key) {
    const time = now();
    if (time - start >= windowMs) {
      start = time;
      count = 0;
      counts.clear();
    }
    const used = counts.get(key) ?? 0;
    if (used >= perKey || count >= total)
      return Math.ceil((start + windowMs - time) / 1000);
    counts.set(key, used + 1);
    count++;
    return 0;
  };
}
