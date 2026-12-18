'use client';

import { Tabs as BaseTabs } from '@base-ui/react/tabs';
import type {
  TabsListProps as BaseTabsListProps,
  TabsPanelProps as BaseTabsPanelProps,
  TabsRootProps as BaseTabsRootProps,
  TabsTabProps as BaseTabsTabProps,
} from '@base-ui/react/tabs';
import { forwardRef, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PointerEvent, ReactNode } from 'react';

type StyledPartProps<T> = Omit<T, 'className' | 'render' | 'style'> & {
  /** Layout classes for this part. */
  className?: string;
};

export type TabsRootProps = StyledPartProps<BaseTabsRootProps>;
export type TabsVariant = 'primary' | 'secondary';
export type TabsListProps = StyledPartProps<BaseTabsListProps> & {
  /** A ruler rail for primary views, or a recessed selector for secondary views. */
  variant?: TabsVariant;
};
export type TabsTabProps = StyledPartProps<Omit<BaseTabsTabProps, 'nativeButton'>> & {
  /**
   * How many items the tab's view holds, shown after the label in tabular figures and read as
   * part of the tab's name. Format it yourself ("1,204"); omit it when there is nothing to count.
   */
  count?: ReactNode;
};
export type TabsPanelProps = StyledPartProps<BaseTabsPanelProps>;

const Root = forwardRef<HTMLDivElement, TabsRootProps>(function TabsRoot(
  { className, ...props },
  ref,
) {
  return (
    <BaseTabs.Root
      {...props}
      ref={ref}
      data-zao-component="tabs"
      data-zao-slot="root"
      className={[
        'min-w-0 data-[orientation=vertical]:flex data-[orientation=vertical]:gap-4',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    />
  );
});

function PrimaryRail() {
  const ref = useRef<HTMLSpanElement>(null);
  // Gap midpoints between adjacent tabs: down a vertical rail (Oct 9, B), and along a horizontal
  // one, where each marks a tab boundary (Oct 15, top nav A).
  const [graduations, setGraduations] = useState<{ axis: 'block' | 'inline'; at: number[] }>({
    axis: 'inline',
    at: [],
  });

  useLayoutEffect(() => {
    const rail = ref.current;
    const list = rail?.parentElement;
    if (!rail || !list) return;
    let tabs: HTMLElement[] = [];

    const measure = () => {
      const positions: number[] = [];
      const vertical = list.dataset.orientation === 'vertical';
      const railBounds = rail.getBoundingClientRect();
      // Skip a tab hidden on its own; a list hidden as a whole (such as a still drawing's live
      // copy) still measures, so its marks are in place when it is shown.
      const listVisibility = getComputedStyle(list).visibility;
      const visible = tabs
        .filter((tab) => getComputedStyle(tab).visibility === listVisibility)
        .map((tab) => tab.getBoundingClientRect())
        .filter((box) => box.width > 0 && box.height > 0);
      if (vertical) {
        const railHeight = Number.parseFloat(getComputedStyle(rail).height);
        const scale = railBounds.height / railHeight || 1;
        const bounds = visible.sort((a, b) => a.top - b.top);
        for (let index = 1; index < bounds.length; index++) {
          positions.push(
            ((bounds[index - 1]!.bottom + bounds[index]!.top) / 2 - railBounds.top) / scale,
          );
        }
      } else {
        const railWidth = Number.parseFloat(getComputedStyle(rail).width);
        const scale = railBounds.width / railWidth || 1;
        const rtl = getComputedStyle(list).direction === 'rtl';
        const bounds = visible.sort((a, b) => a.left - b.left);
        for (let index = 1; index < bounds.length; index++) {
          const middle = (bounds[index - 1]!.right + bounds[index]!.left) / 2;
          positions.push((rtl ? railBounds.right - middle : middle - railBounds.left) / scale);
        }
        positions.sort((a, b) => a - b);
      }
      const axis = vertical ? 'block' : 'inline';
      setGraduations((current) =>
        current.axis === axis &&
        current.at.length === positions.length &&
        current.at.every((position, index) => position === positions[index])
          ? current
          : { axis, at: positions },
      );
    };

    const resize = new ResizeObserver(measure);
    const refresh = () => {
      tabs = Array.from(list.children).filter(
        (node): node is HTMLElement =>
          node instanceof HTMLElement && node.dataset.zaoSlot === 'tab',
      );
      resize.disconnect();
      resize.observe(list);
      resize.observe(rail);
      for (const tab of tabs) resize.observe(tab);
      measure();
    };
    const mutations = new MutationObserver((records) => {
      // Ignore our own decorative spans and interaction-state attributes.
      if (
        records.some(
          ({ target }) =>
            target === list ||
            tabs.some((tab) => tab === target || tab.contains(target)) ||
            (target instanceof Element && target.contains(list)),
        )
      ) {
        refresh();
      }
    });
    const attributes = ['class', 'style', 'hidden', 'dir', 'data-orientation'];
    mutations.observe(list, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: attributes,
    });
    for (let ancestor = list.parentElement; ancestor; ancestor = ancestor.parentElement) {
      mutations.observe(ancestor, { attributes: true, attributeFilter: attributes });
    }
    refresh();
    window.addEventListener('resize', measure);
    return () => {
      resize.disconnect();
      mutations.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  return (
    <span ref={ref} aria-hidden="true" data-zao-slot="rail">
      {graduations.at.map((position, index) => (
        <span
          key={index}
          data-zao-slot="graduation"
          style={
            graduations.axis === 'block'
              ? { insetBlockStart: position }
              : { insetInlineStart: position }
          }
        />
      ))}
    </span>
  );
}

const List = forwardRef<HTMLDivElement, TabsListProps>(function TabsList(
  { className, children, variant = 'primary', activateOnFocus = true, ...props },
  ref,
) {
  return (
    <div data-zao-slot="viewport" className="tabs-viewport">
      <BaseTabs.List
        {...props}
        ref={ref}
        activateOnFocus={activateOnFocus}
        data-zao-slot="list"
        data-zao-variant={variant}
        className={['tabs-list', variant === 'secondary' ? 'construction-well' : null, className]
          .filter(Boolean)
          .join(' ')}
      >
        {variant === 'primary' && <PrimaryRail />}
        {children}
        <BaseTabs.Indicator
          data-zao-slot="indicator"
          className={
            variant === 'secondary'
              ? 'tabs-indicator construction-shading construction-planes'
              : 'tabs-indicator'
          }
        >
          {variant === 'primary' && (
            <span data-zao-slot="selection-line" className="tabs-selection-line" />
          )}
        </BaseTabs.Indicator>
      </BaseTabs.List>
    </div>
  );
});

const Tab = forwardRef<HTMLElement, TabsTabProps>(function TabsTab(
  {
    className,
    children,
    count,
    disabled,
    onKeyDown,
    onKeyUp,
    onBlur,
    onPointerDown,
    onPointerUp,
    onPointerCancel,
    onPointerMove,
    onPointerLeave,
    onLostPointerCapture,
    ...props
  },
  ref,
) {
  // Base UI owns selection. Held-input state changes only the decorative marker or face.
  const [keyboardPressed, setKeyboardPressed] = useState(false);
  const [pressedPointerId, setPressedPointerId] = useState<number | null>(null);

  function releasePointer(event: PointerEvent<HTMLElement>) {
    setPressedPointerId((current) => (current === event.pointerId ? null : current));
  }

  useEffect(() => {
    if (disabled) {
      setKeyboardPressed(false);
      setPressedPointerId(null);
      return;
    }
    if (!keyboardPressed && pressedPointerId === null) return;
    const release = () => {
      setKeyboardPressed(false);
      setPressedPointerId(null);
    };
    window.addEventListener('blur', release);
    return () => window.removeEventListener('blur', release);
  }, [disabled, keyboardPressed, pressedPointerId]);

  return (
    <BaseTabs.Tab
      {...props}
      ref={ref}
      disabled={disabled}
      data-zao-slot="tab"
      data-zao-pressed={
        !disabled && (keyboardPressed || pressedPointerId !== null) ? '' : undefined
      }
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (
          !disabled &&
          !event.defaultPrevented &&
          event.target === event.currentTarget &&
          (event.key === ' ' || event.key === 'Enter')
        ) {
          setKeyboardPressed(true);
        }
      }}
      onKeyUp={(event) => {
        if (event.key === ' ' || event.key === 'Enter') setKeyboardPressed(false);
        onKeyUp?.(event);
      }}
      onBlur={(event) => {
        setKeyboardPressed(false);
        setPressedPointerId(null);
        onBlur?.(event);
      }}
      onPointerDown={(event) => {
        onPointerDown?.(event);
        if (
          !disabled &&
          !event.defaultPrevented &&
          event.isPrimary &&
          event.button === 0 &&
          event.pointerType !== 'mouse'
        ) {
          setPressedPointerId(event.pointerId);
        }
      }}
      onPointerUp={(event) => {
        releasePointer(event);
        onPointerUp?.(event);
      }}
      onPointerCancel={(event) => {
        releasePointer(event);
        onPointerCancel?.(event);
      }}
      onPointerMove={(event) => {
        onPointerMove?.(event);
        if (pressedPointerId !== event.pointerId) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (
          event.clientX < bounds.left ||
          event.clientX > bounds.right ||
          event.clientY < bounds.top ||
          event.clientY > bounds.bottom
        ) {
          releasePointer(event);
        }
      }}
      onPointerLeave={(event) => {
        releasePointer(event);
        onPointerLeave?.(event);
      }}
      onLostPointerCapture={(event) => {
        releasePointer(event);
        onLostPointerCapture?.(event);
      }}
      className={[
        'tabs-tab inline-flex h-control min-w-7 shrink-0 items-center gap-2 whitespace-nowrap rounded-none px-3 type-label trim-label font-medium',
        'text-muted outline-focus transition-colors duration-fast hover:text-default data-active:text-default',
        'data-disabled:cursor-not-allowed data-disabled:text-disabled',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <span aria-hidden="true" data-zao-slot="tick" />
      {children}
      {count === undefined || count === null || count === false ? null : (
        <span data-zao-slot="count" className="tabs-count font-mono type-caption figures-tabular">
          {count}
        </span>
      )}
    </BaseTabs.Tab>
  );
});

const Panel = forwardRef<HTMLDivElement, TabsPanelProps>(function TabsPanel(
  { className, ...props },
  ref,
) {
  return (
    <BaseTabs.Panel
      {...props}
      ref={ref}
      data-zao-slot="panel"
      className={[
        'min-w-0 pt-4 type-body text-default outline-focus data-[orientation=vertical]:pt-0',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    />
  );
});

/** Keyboard-accessible tab navigation with one shared structure in every finish. */
export const Tabs = { Root, List, Tab, Panel };
