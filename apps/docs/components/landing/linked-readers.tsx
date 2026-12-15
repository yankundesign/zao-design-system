'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { ReaderCard } from './reader-card';
import type { ReaderMark } from './reader-card';

/** What each rule governs in the card, in the order the rules are shown. */
const governed: readonly { mark: ReaderMark; caption: string; description: string }[] = [
  {
    mark: 'button',
    caption: 'Rule 01 governs the primary Button.',
    description: 'Brackets the primary Button, Save changes, in the For people card.',
  },
  {
    mark: 'label',
    caption: 'Rule 02 governs the Button’s label.',
    description: 'Brackets the label of the Save changes Button in the For people card.',
  },
];

/**
 * Two readers, linked (Dec 14): pointing at, focusing or picking a rule brackets the part it
 * governs in the card beside it, with the focus-brackets drawing as a mark. One rule at a time;
 * Escape, leaving, or a press elsewhere clears it. Paint only: nothing in either column moves.
 */
export function LinkedReaders({ rules }: { rules: readonly string[] }) {
  const [pointed, setPointed] = useState<number | null>(null);
  const [focused, setFocused] = useState<number | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const list = useRef<HTMLOListElement>(null);
  const id = useId();
  const active = pointed ?? focused ?? picked;

  // A pick holds until a press lands outside the rules.
  useEffect(() => {
    if (picked === null) return;
    const release = (event: PointerEvent) => {
      if (!list.current?.contains(event.target as Node)) setPicked(null);
    };
    document.addEventListener('pointerdown', release);
    return () => document.removeEventListener('pointerdown', release);
  }, [picked]);

  return (
    <div className="landing-readers grid min-w-0 gap-8">
      <div className="flex min-w-0 flex-col gap-3">
        <h3 className="type-label text-muted">For people</h3>
        <ReaderCard marked={active === null ? null : (governed[active]?.mark ?? null)} />
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        <h3 className="type-label text-muted">For agents</h3>
        <div className="flex min-w-0 flex-col gap-2 border-t border-subtle pt-3">
          <p className="type-code text-default">Button · usage</p>
          <ol
            ref={list}
            className="flex flex-col"
            onKeyDown={(event) => {
              if (event.key !== 'Escape' || active === null) return;
              setPointed(null);
              setFocused(null);
              setPicked(null);
            }}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setPicked(null);
            }}
          >
            {rules.map((rule, index) => (
              <li key={rule}>
                <button
                  type="button"
                  aria-pressed={picked === index}
                  aria-describedby={governed[index] ? `${id}-${index}` : undefined}
                  data-active={active === index ? '' : undefined}
                  className="landing-reader-rule grid w-full grid-cols-[24px_minmax(0,1fr)] gap-2 py-1.5 text-start outline-focus focus-visible:outline-2 focus-visible:outline-offset-2"
                  onPointerEnter={(event) => {
                    if (event.pointerType !== 'touch') setPointed(index);
                  }}
                  onPointerLeave={() => setPointed(null)}
                  onFocus={() => setFocused(index)}
                  onBlur={() => setFocused(null)}
                  onClick={() => setPicked((current) => (current === index ? null : index))}
                >
                  <span className="type-code figures-tabular">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="type-code">{rule}</span>
                </button>
                {governed[index] ? (
                  <span id={`${id}-${index}`} className="sr-only">
                    {governed[index].description}
                  </span>
                ) : null}
              </li>
            ))}
          </ol>
        </div>
        <p className="min-h-6 type-caption text-muted" data-landing-reader-caption="">
          {active === null
            ? 'Pick a rule to bracket the part it governs.'
            : governed[active]?.caption}
        </p>
      </div>
    </div>
  );
}
