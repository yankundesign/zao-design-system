import type { Metadata } from 'next';
import Link from 'next/link';
import { DocsGrid } from '@/components/docs-grid';
import { Nav } from '@/components/nav';

export const metadata: Metadata = { title: 'No page at this address' };

/** An address with no page keeps the docs frame, so the nav is one step away. */
export default function NotFound() {
  return (
    <DocsGrid nav={<Nav />}>
      <div className="flex max-w-2xl flex-col items-start gap-3">
        <p className="type-code figures-tabular text-muted">404</p>
        <h1 className="type-display">No page at this address</h1>
        <p className="type-body text-muted">Check the address, or start from the overview.</p>
        <Link
          href="/"
          className="mt-3 inline-flex min-h-6 items-center type-body text-default underline underline-offset-2 outline-focus focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          Open the overview
        </Link>
      </div>
    </DocsGrid>
  );
}
