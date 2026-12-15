'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { docsSections } from '@/lib/docs-sections';
import { NavSectionFigure } from './nav-section-figure';

const sections = docsSections;

interface NetworkInformation extends EventTarget {
  saveData?: boolean;
  effectiveType?: string;
}

const connection = () =>
  (navigator as Navigator & { connection?: NetworkInformation }).connection ?? null;

function subscribeToConnection(callback: () => void) {
  const network = connection();
  network?.addEventListener('change', callback);
  return () => network?.removeEventListener('change', callback);
}

/** The reader asked for less data, or the browser reports a 2G or 3G connection. */
const isConstrained = () => {
  const network = connection();
  return network?.saveData === true || /(^|-)2g$|^3g$/.test(network?.effectiveType ?? '');
};

/**
 * Next fetches a linked page once its link is in view, so a switch never waits. With every nav
 * link in view that is about 350 KB and 90 requests behind each page view. A reader who asked for
 * less data, or is on a 2G or 3G connection, gets a page only when they point at, focus or press
 * its link: this returns the fetch for those readers, and nothing for everyone else.
 */
function useIntentPrefetch() {
  const router = useRouter();
  const constrained = useSyncExternalStore(subscribeToConnection, isConstrained, () => false);
  return constrained ? (href: string) => router.prefetch(href) : undefined;
}

/** The header's link home, fetched ahead with the same care as the nav's links. */
export function HomeLink({ className, children }: { className?: string; children: ReactNode }) {
  const onIntent = useIntentPrefetch();
  return (
    <Link
      href="/"
      className={className}
      prefetch={onIntent ? false : undefined}
      onPointerEnter={onIntent && (() => onIntent('/'))}
      onFocus={onIntent && (() => onIntent('/'))}
      onPointerDown={onIntent && (() => onIntent('/'))}
    >
      {children}
    </Link>
  );
}

function NavItemLink({
  href,
  label,
  current,
  onIntent,
}: {
  href: string;
  label: string;
  current: boolean;
  /** Set when pages are fetched on intent rather than as soon as their link is in view. */
  onIntent?: (href: string) => void;
}) {
  const [pressedPointer, setPressedPointer] = useState<number | null>(null);

  return (
    <Link
      href={href}
      prefetch={onIntent ? false : undefined}
      aria-current={current ? 'page' : undefined}
      data-pressed={pressedPointer !== null ? '' : undefined}
      onPointerEnter={onIntent && (() => onIntent(href))}
      onFocus={onIntent && (() => onIntent(href))}
      onPointerDown={(event) => {
        onIntent?.(href);
        if (event.isPrimary && event.button === 0 && event.pointerType === 'touch') {
          setPressedPointer(event.pointerId);
        }
      }}
      onPointerUp={(event) => {
        setPressedPointer((pointer) => (pointer === event.pointerId ? null : pointer));
      }}
      onPointerCancel={(event) => {
        setPressedPointer((pointer) => (pointer === event.pointerId ? null : pointer));
      }}
      className={[
        'docs-nav-link rounded-none px-2 py-1.5 type-body outline-focus transition-colors duration-fast ease-standard focus-visible:outline-2 focus-visible:outline-offset-2',
        current ? 'text-default font-medium' : 'text-muted',
      ].join(' ')}
    >
      <span aria-hidden="true" className="docs-nav-paper" />
      <span className="docs-nav-label">{label}</span>
    </Link>
  );
}

/**
 * The docs nav. Its links are plain paths. A link that carried the study's `?style=` suffix
 * could not use the page Next had already prefetched, so every switch to a component page
 * waited on the network; the preview adds the suffix to the address once the page is shown.
 */
export function Nav() {
  const pathname = usePathname();
  const onIntent = useIntentPrefetch();
  const currentSection = sections.find((section) =>
    section.links.some((link) => link.href === pathname),
  );
  const currentPage = currentSection?.links.find((link) => link.href === pathname)?.label;

  const links = sections.map((section) => (
    <div
      key={section.id}
      data-nav-section={section.id}
      className="docs-nav-section flex shrink-0 flex-col gap-2"
    >
      <div className="docs-nav-section-heading flex items-end justify-between gap-3 px-2">
        <p className="type-body font-medium text-default">{section.title}</p>
        <NavSectionFigure kind={section.id} />
      </div>
      <div className="flex flex-col gap-1">
        {section.links.map((link) => {
          const current = pathname === link.href;
          return (
            <NavItemLink
              key={link.href}
              href={link.href}
              label={link.label}
              current={current}
              onIntent={onIntent}
            />
          );
        })}
      </div>
    </div>
  ));

  return (
    <>
      <details key={pathname} className="md:hidden">
        <summary className="min-h-control cursor-pointer rounded-control border border-default bg-surface px-3 py-2 type-label text-default outline-focus focus-visible:outline-2 focus-visible:outline-offset-2">
          Browse docs · {currentSection?.title ?? 'Start'} / {currentPage ?? 'Overview'}
        </summary>
        <nav aria-label="Docs" className="mt-3 flex flex-col gap-6 p-1">
          {links}
        </nav>
      </details>
      <nav
        aria-label="Docs"
        className="docs-nav-desktop docs-scroll-region hidden flex-col gap-6 p-1 md:flex"
      >
        {links}
      </nav>
    </>
  );
}
