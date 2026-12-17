import { createMDX } from 'fumadocs-mdx/next';
import { blogAliases } from './lib/blog-aliases.mjs';
import { DISCOVERY_LINKS, MARKDOWN_ACCEPT } from './lib/discovery-links.mjs';
import { getXStateV5Path, xstateV5Slugs } from './lib/xstate-v5-routes.mjs';

const withMDX = createMDX();

/** @type {import('next').NextConfig} */
const config = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'stately.ai',
      },
      {
        protocol: 'https',
        hostname: 'cloudinary.com',
      },
      {
        protocol: 'https',
        hostname: '*.amazonaws.com',
      },
    ],
  },
  serverExternalPackages: ['typescript', 'twoslash'],
  async headers() {
    const headers = [{ key: 'Link', value: DISCOVERY_LINKS }];
    return [
      {
        source:
          '/((?!api|_next/static|_next/image|favicon.ico|assets|docs/|.*\\..*).*)',
        headers,
      },
      {
        // Docs pages that may negotiate Markdown get these links from the proxy
        // instead, so the Markdown route can set its canonical link.
        source: '/docs/((?!.*\\.).+)',
        missing: [{ type: 'header', key: 'accept', value: MARKDOWN_ACCEPT }],
        headers,
      },
    ];
  },
  async redirects() {
    return [
      {
        source: '/docs/xstate/basics/what-is-a-statechart',
        destination: '/docs/statecharts',
        permanent: true,
      },
      ...xstateV5Slugs.flatMap((slug) => {
        const destination = getXStateV5Path(slug);
        return [
          { source: `/docs/${slug}`, destination, permanent: true },
          {
            source: `/docs/${slug}.mdx`,
            destination: `${destination}.mdx`,
            permanent: true,
          },
          {
            source: `/llms.mdx/${slug}`,
            destination: `/llms.mdx/${destination.slice('/docs/'.length)}`,
            permanent: true,
          },
        ];
      }),
      ...blogAliases.map((alias) => ({ ...alias, permanent: true })),
      {
        source: '/docs/privacy',
        destination: '/privacy',
        permanent: true,
      },
      {
        source: '/docs/xstate-graph',
        destination: '/docs/xstate/v5/graph',
        permanent: true,
      },
      {
        source: '/skills',
        destination: '/docs/skills',
        permanent: false,
      },
      {
        source: '/docs/mcp',
        destination: '/docs/packages/mcp',
        permanent: true,
      },
      {
        source: '/check',
        destination: '/docs/check-machines',
        permanent: true,
      },
      {
        source: '/mermaid',
        destination: 'https://editor.stately.ai/mermaid',
        permanent: false,
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: '/docs/:path*.mdx',
        destination: '/llms.mdx/:path*',
      },
    ];
  },
};

export default withMDX(config);
