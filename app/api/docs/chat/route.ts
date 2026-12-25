import { openai } from '@ai-sdk/openai';
import {
  convertToModelMessages,
  stepCountIs,
  streamText,
  tool,
  type InferUITools,
  type UIDataTypes,
  type UIMessage,
} from 'ai';
import { z } from 'zod';
import {
  chatHistory,
  createRateLimiter,
  MAX_CHAT_BODY_BYTES,
  MAX_CHAT_QUESTION_LENGTH,
  readJsonWithin,
} from '../../../../lib/chat-limits.mjs';
import { searchDocs } from '@/lib/docs-search';

export const dynamic = 'force-dynamic';

const systemPrompt = [
  'You are an AI assistant for the XState documentation site (stately.ai/docs).',
  'XState is a JavaScript/TypeScript library for creating state machines, statecharts, and actors.',
  'Use the `search` tool to retrieve relevant docs context before answering when needed.',
  'The `search` tool returns raw JSON results from documentation. Use those results to ground your answer and cite sources as markdown links using the document `url` field when available.',
  'If you cannot find the answer in search results, say you do not know and suggest a better search query.',
].join('\n');

const takeRequest = createRateLimiter({
  windowMs: 10 * 60_000,
  perKey: 20,
  total: 400,
});

const allowedOrigins = [
  'https://stately.ai',
  'https://www.stately.ai',
  process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null,
  process.env.NEXT_PUBLIC_SITE_URL,
].filter(Boolean);

function getCorsHeaders(origin: string | null) {
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  };

  if (origin && isOriginAllowed(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }

  return headers;
}

function isOriginAllowed(origin: string | null) {
  if (!origin) return true;
  if (allowedOrigins.includes(origin) || origin.endsWith('.stately.ai')) {
    return true;
  }

  return (
    process.env.NODE_ENV !== 'production' &&
    /^https?:\/\/(?:[^.]+\.)?localhost(?::\d+)?$/.test(origin)
  );
}

export async function OPTIONS(req: Request) {
  return new Response(null, {
    status: isOriginAllowed(req.headers.get('origin')) ? 204 : 403,
    headers: getCorsHeaders(req.headers.get('origin')),
  });
}

export async function POST(req: Request) {
  const origin = req.headers.get('origin');

  if (!isOriginAllowed(origin)) {
    return Response.json(
      { error: 'Origin is not allowed.' },
      { status: 403, headers: getCorsHeaders(origin) },
    );
  }

  const refuse = (status: number, message: string, headers = {}) =>
    new Response(message, {
      status,
      headers: { ...getCorsHeaders(origin), ...headers },
    });

  const wait = takeRequest(req.headers.get('x-real-ip') ?? 'unknown');
  if (wait > 0) {
    return refuse(429, 'Too many questions. Try again in a few minutes.', {
      'Retry-After': String(wait),
    });
  }

  let body: { messages?: unknown } | null;
  try {
    body = await readJsonWithin(req, MAX_CHAT_BODY_BYTES);
  } catch {
    return refuse(400, 'Send the chat messages as JSON.');
  }
  if (!body) return refuse(413, 'This chat is too long. Start a new one.');

  const messages = chatHistory(body.messages);
  if (!messages) return refuse(400, 'Send a question.');
  if (messages.at(-1)!.parts[0].text.length > MAX_CHAT_QUESTION_LENGTH) {
    return refuse(413, 'This question is too long. Shorten it and try again.');
  }

  const result = streamText({
    model: openai('gpt-4o'),
    maxOutputTokens: 2_000,
    stopWhen: stepCountIs(5),
    tools: {
      search: searchTool,
    },
    instructions: systemPrompt,
    messages: await convertToModelMessages(messages),
    toolChoice: 'auto',
  });

  return result.toUIMessageStreamResponse({ headers: getCorsHeaders(origin) });
}

const searchTool = tool({
  description: 'Search the docs content and return raw JSON results.',
  inputSchema: z.object({
    query: z.string(),
    limit: z.number().int().min(1).max(20).default(10),
  }),
  async execute({ query, limit }) {
    return await searchDocs(query, { limit: Math.max(limit, 10) });
  },
});

export type DocsChatMessage = UIMessage<
  unknown,
  UIDataTypes,
  InferUITools<{ search: typeof searchTool }>
>;
