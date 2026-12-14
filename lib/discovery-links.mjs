const SITE_URL = 'https://stately.ai';

export const DISCOVERY_LINKS = [
  `<${SITE_URL}/sitemap.xml>; rel="sitemap"; type="application/xml"`,
  `<${SITE_URL}/llms.txt>; rel="describedby"; type="text/plain"`,
].join(', ');

// Accept headers that mention a Markdown media type. Keep in sync with the
// matcher in proxy.ts, which Next.js requires to be a literal.
export const MARKDOWN_ACCEPT = '.*[tT][eE][xX][tT]/(?:[mMpP]|[xX]-[mM]).*';
