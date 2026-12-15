'use client';

import { useEffect, useRef, useState } from 'react';
import { Refresh } from 'iconoir-react';
import { IconButton } from '@zao/react';
import { PlateArmed } from './plates';
import type { PlateDefinition } from './plates';

declare global {
  interface Window {
    /** Recording hook: remounts the framed plate so its host timeline starts again. */
    __galleryReplay?: () => void;
  }
}

/**
 * One live part on a recessed plate, with its name, its one input and a note. Shared by the
 * gallery walls and the landing page's room (landing sequence, WP 3.1).
 */
export function Plate({
  plate,
  number,
  recording = false,
  bare = false,
  caption = 'full',
}: {
  plate: PlateDefinition;
  number: string;
  recording?: boolean;
  bare?: boolean;
  /**
   * `note` shows only the note under the plate, where the plate's head already prints the
   * number and name; the caption keeps them for assistive technology.
   */
  caption?: 'full' | 'note';
}) {
  const [run, setRun] = useState(0);
  const [armed, setArmed] = useState(recording || !plate.replayOnView);
  const stage = useRef<HTMLDivElement>(null);
  const Demo = plate.Demo;

  useEffect(() => {
    if (!recording) return;
    window.__galleryReplay = () => setRun((value) => value + 1);
    return () => {
      delete window.__galleryReplay;
    };
  }, [recording]);

  // An arrival seen off screen is no arrival: its timeline waits, and the plate plays it from the
  // start when it first comes into view.
  useEffect(() => {
    const element = stage.current;
    if (recording || !plate.replayOnView || !element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        setArmed(true);
        setRun((value) => value + 1);
      },
      { threshold: 0.6 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [plate.replayOnView, recording]);

  return (
    <figure className="gallery-plate" data-plate={plate.id}>
      <div ref={stage} className="gallery-stage">
        {bare ? null : (
          <div className="gallery-plate-head font-mono type-caption" aria-hidden={!recording}>
            <span>
              <span className="text-muted">{number}</span> {plate.name}
            </span>
            <span className="text-muted">{plate.verb}</span>
          </div>
        )}
        <div className="gallery-plate-body" data-align={plate.align ?? 'center'}>
          <PlateArmed.Provider value={armed}>
            <Demo key={run} />
          </PlateArmed.Provider>
        </div>
        {recording ? null : (
          <IconButton
            className="gallery-replay"
            size="small"
            variant="quiet"
            icon={Refresh}
            aria-label={`Replay ${plate.name}`}
            onClick={() => {
              setArmed(true);
              setRun((value) => value + 1);
            }}
          />
        )}
      </div>
      {recording ? null : (
        <figcaption className="gallery-note">
          <span className={caption === 'note' ? 'sr-only' : 'type-label font-medium'}>
            <span className="font-mono text-muted">{number}</span> {plate.name}
          </span>
          <span className="type-caption text-muted">{plate.note}</span>
        </figcaption>
      )}
    </figure>
  );
}
