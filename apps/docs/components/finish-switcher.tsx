'use client';

import { Computer, HalfMoon, SunLight } from 'iconoir-react';
import { Tabs } from '@zao/react';
import { useFinish, type ModeSetting, type SealSetting } from './use-finish';

const modeIcon = 'h-4 w-4 md:hidden';

/**
 * The header's two preferences, at the small control size so they sit under the brand. On phones
 * each choice is its glyph or icon and keeps its name for assistive technology, so the header
 * stays one row.
 */
export function FinishSwitcher() {
  const { setting, setMode, seal, setSeal } = useFinish();
  return (
    <div className="docs-finish-switch flex min-w-0 items-center gap-2 md:gap-3">
      <Tabs.Root
        className="shrink-0 [&>.tabs-viewport]:max-w-none"
        value={seal}
        onValueChange={(value) => {
          if (value === 'ink' || value === 'azurite') setSeal(value satisfies SealSetting);
        }}
      >
        <Tabs.List variant="secondary" role="radiogroup" aria-label="Seal">
          <Tabs.Tab
            value="ink"
            role="radio"
            aria-checked={seal === 'ink'}
            aria-selected={undefined}
          >
            <span aria-hidden="true" className="font-display">
              墨
            </span>
            <span className="max-md:sr-only">Ink</span>
          </Tabs.Tab>
          <Tabs.Tab
            value="azurite"
            role="radio"
            aria-checked={seal === 'azurite'}
            aria-selected={undefined}
          >
            <span aria-hidden="true" className="font-display">
              青
            </span>
            <span className="max-md:sr-only">Azurite</span>
          </Tabs.Tab>
        </Tabs.List>
      </Tabs.Root>
      <Tabs.Root
        className="shrink-0 [&>.tabs-viewport]:max-w-none"
        value={setting}
        onValueChange={(value) => {
          if (value === 'system' || value === 'light' || value === 'dark') {
            setMode(value satisfies ModeSetting);
          }
        }}
      >
        <Tabs.List variant="secondary" role="radiogroup" aria-label="Mode">
          <Tabs.Tab
            value="system"
            role="radio"
            aria-checked={setting === 'system'}
            aria-selected={undefined}
          >
            <Computer className={modeIcon} aria-hidden="true" focusable="false" />
            <span className="max-md:sr-only">System</span>
          </Tabs.Tab>
          <Tabs.Tab
            value="light"
            role="radio"
            aria-checked={setting === 'light'}
            aria-selected={undefined}
          >
            <SunLight className={modeIcon} aria-hidden="true" focusable="false" />
            <span className="max-md:sr-only">Light</span>
          </Tabs.Tab>
          <Tabs.Tab
            value="dark"
            role="radio"
            aria-checked={setting === 'dark'}
            aria-selected={undefined}
          >
            <HalfMoon className={modeIcon} aria-hidden="true" focusable="false" />
            <span className="max-md:sr-only">Dark</span>
          </Tabs.Tab>
        </Tabs.List>
      </Tabs.Root>
    </div>
  );
}
