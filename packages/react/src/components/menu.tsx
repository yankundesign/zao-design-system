'use client';

import { Menu as BaseMenu } from '@base-ui/react/menu';
import { useRef, useState } from 'react';
import { Button } from './button.js';
import type { ButtonSize } from './button.js';

export type MenuSize = ButtonSize;

export type MenuAction =
  | {
      label: string;
      onSelect?: () => void;
      disabled?: boolean;
      /** The keyboard shortcut as people read it, such as "⌘K". The host binds the key. */
      shortcut?: string;
      /**
       * The same shortcut in ARIA's form, such as "Meta+K", exposed as `aria-keyshortcuts`.
       * When set, the visible shortcut is hidden from assistive technology so it is read once.
       */
      keyShortcuts?: string;
    }
  | { separator: true };

export interface MenuProps {
  /** Visible text that names and opens the actions menu. */
  trigger: string;
  items: readonly MenuAction[];
  disabled?: boolean;
  /** Uses Button's shared 28px, 34px, or 40px trigger height. */
  size?: MenuSize;
  /** Layout classes for the outer wrapper. */
  className?: string;
}

/**
 * A shortcut reads as its keys. "Ctrl+K" and "⌘ K" name their keys with a separator. Inside a
 * run with none, a word is one key and every other character is its own: "⌘⇧P" is three keys,
 * "⌘Enter" two, "F12" one. A lone "+" is the plus key.
 */
function shortcutKeys(shortcut: string): string[] {
  const text = shortcut.trim();
  if (text === '+') return [text];
  return text.split(/\s*\+\s*|\s+/u).flatMap((run) => run.match(/[\p{L}\p{N}]{2,}|./gu) ?? []);
}

/** A constructed floating action panel anchored to a stationary Button trigger. */
export function Menu({ trigger, items, disabled, size = 'default', className }: MenuProps) {
  const portalContainer = useRef<HTMLDivElement>(null);
  const [exitHighlight, setExitHighlight] = useState<number | null>(null);

  return (
    <div
      ref={portalContainer}
      data-zao-component="menu"
      data-zao-slot="root"
      data-zao-size={size}
      className={['inline-block', className].filter(Boolean).join(' ')}
    >
      <BaseMenu.Root
        disabled={disabled}
        onOpenChange={(open) => {
          if (open) return;
          const highlighted = portalContainer.current?.querySelector<HTMLElement>(
            '[data-zao-slot="item"][data-highlighted]',
          );
          // Preserve the last selection's paint while Base UI completes dismissal.
          setExitHighlight(highlighted ? Number(highlighted.dataset.zaoItemIndex) : null);
        }}
        onOpenChangeComplete={() => setExitHighlight(null)}
      >
        <BaseMenu.Trigger
          disabled={disabled}
          data-zao-slot="trigger"
          render={<Button variant="secondary" size={size} />}
          className="menu-trigger-construction"
        >
          {trigger}
          <svg
            data-zao-slot="menu-indicator"
            className="size-4 shrink-0"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
            focusable="false"
          >
            <path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </BaseMenu.Trigger>
        <BaseMenu.Portal container={portalContainer} data-zao-slot="portal">
          <BaseMenu.Positioner
            side="bottom"
            align="start"
            sideOffset={4}
            collisionAvoidance={{ side: 'flip', align: 'shift' }}
            className="z-30"
          >
            <BaseMenu.Popup
              data-zao-slot="popup"
              className="construction-shading material-overlay popup-construction construction-planes menu-construction text-default outline-focus"
            >
              <div data-zao-slot="items" className="menu-content-construction overflow-y-auto p-1">
                {items.map((item, index) =>
                  'separator' in item ? (
                    <BaseMenu.Separator
                      key={`separator-${index}`}
                      data-zao-slot="separator"
                      className="my-1 border-t border-subtle"
                    />
                  ) : (
                    <BaseMenu.Item
                      key={`${item.label}-${index}`}
                      onClick={item.onSelect}
                      disabled={item.disabled}
                      data-zao-slot="item"
                      data-zao-item-index={index}
                      data-zao-exit-highlighted={exitHighlight === index ? '' : undefined}
                      aria-keyshortcuts={item.keyShortcuts}
                      className="menu-item-construction flex min-h-control cursor-default items-center gap-4 rounded-none px-3 py-1.5 type-body text-default outline-focus data-disabled:text-muted"
                    >
                      {item.label}
                      {item.shortcut ? (
                        <span
                          data-zao-slot="shortcut"
                          aria-hidden={item.keyShortcuts ? true : undefined}
                          className="menu-shortcut ms-auto font-mono type-caption whitespace-nowrap"
                        >
                          {/* Keys read in one order everywhere: "⌘Z" must not become "Z⌘" in
                              RTL. The direction sits on an inner element, because the outer
                              one's own direction would also flip its trailing margin. */}
                          <bdi dir="ltr" className="menu-shortcut-keys">
                            {shortcutKeys(item.shortcut).map((key, keyIndex) => (
                              <kbd key={keyIndex} data-zao-slot="key" className="keycap">
                                {key}
                              </kbd>
                            ))}
                          </bdi>
                        </span>
                      ) : null}
                    </BaseMenu.Item>
                  ),
                )}
              </div>
              <span data-zao-slot="reveal-edge" className="menu-reveal-edge" aria-hidden="true" />
            </BaseMenu.Popup>
          </BaseMenu.Positioner>
        </BaseMenu.Portal>
      </BaseMenu.Root>
    </div>
  );
}
