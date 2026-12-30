import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { ComponentId } from '@/components/component-definitions';

/** When a part fits and when it doesn't, from its spec in `docs/components`. */
export interface SpecGuidance {
  name: string;
  useWhen: string[];
  avoidWhen: string[];
}

/** Pages that document more than one part. Every other page reads the spec that shares its name. */
const specsOnPage: Partial<Record<ComponentId, readonly string[]>> = {
  composer: ['composer', 'composer-context-chip'],
  conversation: ['conversation', 'message'],
};

/** The specs' front matter is flat: `key: text`, or `key:` over a list of `  - text` lines. */
export function parseSpecGuidance(markdown: string, file: string): SpecGuidance {
  const frontMatter = markdown.match(/^---\n([\s\S]*?)\n---/)?.[1];
  if (!frontMatter) throw new Error(`${file} has no front matter.`);

  const name = frontMatter.match(/^name: (.+)$/m)?.[1]?.trim();
  const list = (key: string) => {
    const block = frontMatter.match(new RegExp(`^${key}:\\n((?:  - .+(?:\\n|$))+)`, 'm'))?.[1];
    return block?.match(/^  - .+$/gm)?.map((line) => line.slice(4).trim()) ?? [];
  };
  const guidance = { name: name ?? '', useWhen: list('use-when'), avoidWhen: list('avoid-when') };

  if (!name || guidance.useWhen.length === 0 || guidance.avoidWhen.length === 0) {
    throw new Error(`${file} needs a name, use-when and avoid-when in its front matter.`);
  }
  return guidance;
}

export async function getSpecGuidance(component: ComponentId): Promise<SpecGuidance[]> {
  return Promise.all(
    (specsOnPage[component] ?? [component]).map(async (spec) => {
      const file = `docs/components/${spec}.md`;
      return parseSpecGuidance(await readFile(resolve(process.cwd(), '../..', file), 'utf8'), file);
    }),
  );
}
