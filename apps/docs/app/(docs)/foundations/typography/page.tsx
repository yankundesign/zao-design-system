import type { Metadata } from 'next';
import { TypeRoles } from './type-roles';

export const metadata: Metadata = { title: 'Typography' };

export default function TypographyPage() {
  return (
    <div className="flex flex-col gap-10">
      <header className="flex max-w-2xl flex-col gap-3">
        <h1 className="type-display">Typography</h1>
        <p className="type-body text-muted">
          Set type by role with <code className="type-code">type-*</code>, never by size or weight.
          Geist carries the interface. Newsreader carries Su’s display and title roles. Geist Mono
          carries code and IDs. Sizes and line heights are the same in light and dark.
        </p>
      </header>
      <TypeRoles />
    </div>
  );
}
