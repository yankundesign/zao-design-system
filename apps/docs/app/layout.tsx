import type { Metadata } from 'next';
import { Github } from 'iconoir-react';
import type { ReactNode } from 'react';
import { FinishSwitcher } from '@/components/finish-switcher';
import { HomeLink } from '@/components/nav';
import { finishInitScript } from '@/lib/finish-script';
import './globals.css';

export const metadata: Metadata = {
  // Share images (app/opengraph-image.png, drawn by scripts/share-image.ts) need absolute URLs.
  metadataBase: new URL('https://zaoui.dev'),
  title: { default: 'ZAO', template: '%s · ZAO' },
  description:
    'ZAO is a design system for people and agents: tokens, components and charts built from shared parts, with a reason for every rule.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-zao-theme="su" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: finishInitScript }} />
      </head>
      <body className="flex min-h-dvh flex-col bg-canvas text-default">
        <header className="sticky top-0 z-10 border-b border-subtle bg-canvas">
          <div className="docs-shell flex w-full items-center justify-between gap-2 px-4 py-3 md:gap-3 md:px-8">
            <HomeLink className="flex items-baseline gap-2 md:ml-3">
              <span className="type-heading">ZAO</span>
              <span className="type-heading font-display text-muted">造</span>
            </HomeLink>
            <div className="ml-auto flex min-w-0 items-center gap-2 md:gap-3">
              <FinishSwitcher />
              <a
                href="https://github.com/yankundesign/zao-design-system"
                aria-label="ZAO on GitHub"
                title="ZAO on GitHub"
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-control w-control shrink-0 items-center justify-center text-muted outline-focus hover:text-default focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                <Github className="h-5 w-5" aria-hidden="true" focusable="false" />
              </a>
            </div>
          </div>
        </header>
        {/* The docs frame comes from app/(docs)/layout.tsx; the landing page renders its own. */}
        {children}
        <footer className="docs-shell mt-auto w-full px-4 py-4 type-caption text-muted md:px-8">
          Built by{' '}
          <a
            href="https://yankun.design/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-6 items-center text-default underline underline-offset-2 outline-focus focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            Yankun Wang
          </a>
        </footer>
      </body>
    </html>
  );
}
