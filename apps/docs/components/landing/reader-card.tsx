'use client';

import { useState } from 'react';
import { Button, Card } from '@zao/react';

/** The part a picked rule governs: the primary Button, or its label. */
export type ReaderMark = 'button' | 'label';

/**
 * The card a person sees: one main action, one supporting action, labels that name results.
 * `marked` draws the focus brackets around the governed part as a mark, without moving focus.
 */
export function ReaderCard({ marked = null }: { marked?: ReaderMark | null }) {
  const [result, setResult] = useState('');

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Card className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h4 className="type-heading">Workspace settings</h4>
          <p className="type-body text-muted">Email updates are on for 12 members.</p>
        </div>
        <div className="flex flex-wrap justify-end gap-3 border-t border-subtle pt-3">
          <Button variant="secondary" onClick={() => setResult('Reset changes.')}>
            Reset changes
          </Button>
          <Button
            data-zao-focus-visible={marked === 'button' ? '' : undefined}
            data-landing-reader-mark={marked === 'button' ? '' : undefined}
            onClick={() => setResult('Saved changes.')}
          >
            <span
              className="landing-reader-label focus-brackets"
              data-zao-focus-visible={marked === 'label' ? '' : undefined}
              data-landing-reader-mark={marked === 'label' ? '' : undefined}
            >
              Save changes
            </span>
          </Button>
        </div>
      </Card>
      <p role="status" className="min-h-6 type-caption text-muted">
        {result}
      </p>
    </div>
  );
}
