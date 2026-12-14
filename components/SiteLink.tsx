'use client';

import Link from 'next/link';
import type { ComponentProps } from 'react';

// A single sidebar can prefetch dozens of route segments on every page load.
export default function SiteLink({
  href,
  prefetch = false,
  ...props
}: ComponentProps<'a'> & { prefetch?: boolean }) {
  if (href === undefined) return <a {...props} />;
  return <Link href={href} prefetch={prefetch} {...props} />;
}
