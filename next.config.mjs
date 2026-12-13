import { createMDX } from 'fumadocs-mdx/next';
import { blogAliases } from './lib/blog-aliases.mjs';
import { getXStateV5Path, xstateV5Slugs } from './lib/xstate-v5-routes.mjs';

const withMDX = createMDX();

const SITE_URL = 'https://stately.ai';

const LINK_HEADER = [
  `<${SITE_URL}/sitemap.xml>; rel="sitemap"; type="application/xml"`,
  `<${SITE_URL}/llms.txt>; rel="describedby"; type="text/plain"`,
].join(', ');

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
    return [
      {
        source: '/((?!api|_next/static|_next/image|favicon.ico|assets|.*\\..*).*)',
        headers: [{ key: 'Link', value: LINK_HEADER }],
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
