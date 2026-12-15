'use client';

import { useLayoutEffect, useState } from 'react';
import type { RefObject } from 'react';

export interface DepthAxis {
  /** Screen x multiplier toward the viewer: positive points right. */
  x: number;
  /** Screen y multiplier toward the viewer: negative points up. */
  y: number;
}

/** Su's published axis, drawn until the element's own finish is read. */
const publishedAxis: DepthAxis = { x: 1, y: -1 };

/**
 * The finish's depth axis where a chart stands, read from `--zao-depth-axis-x` and `-y`. A
 * chart draws its depth in SVG coordinates, so it reads the axis components and their
 * planes share once instead of restating a direction.
 */
export function useDepthAxis(ref: RefObject<Element | null>): DepthAxis {
  const [axis, setAxis] = useState(publishedAxis);

  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const style = getComputedStyle(node);
    const read = (name: string, fallback: number) => {
      const value = Number.parseFloat(style.getPropertyValue(name));
      return Number.isFinite(value) ? Math.sign(value) : fallback;
    };
    const x = read('--zao-depth-axis-x', publishedAxis.x);
    const y = read('--zao-depth-axis-y', publishedAxis.y);
    setAxis((current) => (current.x === x && current.y === y ? current : { x, y }));
  }, [ref]);

  return axis;
}
