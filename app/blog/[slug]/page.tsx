import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from '@/components/SiteLink';
import {
  DocsBody,
  DocsDescription,
  DocsPage,
  DocsTitle,
} from 'fumadocs-ui/page';
import { blog, getBlogImage } from '@/lib/source';
import { getMDXComponents } from '@/mdx-components';
import path from 'node:path';
import { pageMetadata, SITE_URL } from '@/lib/seo';

export default async function Page(props: PageProps<'/blog/[slug]'>) {
  const params = await props.params;
  const page = blog.getPage([params.slug]);

  if (!page) notFound();
  const data = (
    'load' in page.data ? { ...page.data, ...(await page.data.load()) } : page.data
  ) as any;
  const { body: Mdx, toc } = data;

  return (
    <DocsPage toc={toc}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'BlogPosting',
            headline: page.data.title,
            description: page.data.description,
            url: `${SITE_URL}${page.url}`,
            mainEntityOfPage: `${SITE_URL}${page.url}`,
            image: `${SITE_URL}${page.data.ogImage ?? getBlogImage(page).url}`,
            datePublished: new Date(page.data.date).toISOString(),
            author: page.data.authors.map((name) => ({
              '@type': 'Person',
              name,
            })),
          }).replace(/</g, '\\u003c'),
        }}
      />
      <Link
        href="/blog"
        className="text-sm text-fd-muted-foreground hover:text-fd-foreground mb-4 inline-block"
      >
        ← Back to Blog
      </Link>
      <DocsTitle>{data.title}</DocsTitle>
      <DocsDescription>{data.description}</DocsDescription>
      <div className="flex items-center gap-4 text-sm text-fd-muted-foreground border-b pb-4 mb-6">
        <span>{data.authors?.join(', ')}</span>
        <span>•</span>
        <span>
          {new Date(
            data.date ?? path.basename(page.path, path.extname(page.path)),
          ).toDateString()}
        </span>
      </div>
      <DocsBody>
        <Mdx components={getMDXComponents()} />
      </DocsBody>
    </DocsPage>
  );
}

export async function generateMetadata(
  props: PageProps<'/blog/[slug]'>,
): Promise<Metadata> {
  const params = await props.params;
  const page = blog.getPage([params.slug]);

  if (!page) notFound();

  const metadata = pageMetadata({
    title: page.data.title,
    description: page.data.description,
    path: page.url,
    image: page.data.ogImage ?? getBlogImage(page).url,
  });

  return {
    ...metadata,
    openGraph: {
      ...metadata.openGraph,
      type: 'article',
      publishedTime: new Date(page.data.date).toISOString(),
      authors: page.data.authors,
    },
  };
}

export function generateStaticParams(): { slug: string }[] {
  if (process.env.NODE_ENV === 'development') {
    return [];
  }

  return blog.getPages().map((page) => ({
    slug: page.slugs[0],
  }));
}
