import { NextRequest, NextResponse } from 'next/server.js';
import { isMarkdownPreferred, rewritePath } from 'fumadocs-core/negotiation';

const { rewrite: rewriteLLM } = rewritePath('/docs/*path', '/llms.mdx/*path');

export function proxy(request: NextRequest) {
  if (isMarkdownPreferred(request)) {
    const result = rewriteLLM(request.nextUrl.pathname);
    if (result) {
      return NextResponse.rewrite(new URL(result, request.nextUrl));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    {
      source: '/docs/((?!.*\\.).+)',
      // Filter out HTML and RSC at the CDN. Fumadocs handles Accept weights.
      has: [
        {
          type: 'header',
          key: 'accept',
          value: '.*[tT][eE][xX][tT]/(?:[mMpP]|[xX]-[mM]).*',
        },
      ],
    },
  ],
};
