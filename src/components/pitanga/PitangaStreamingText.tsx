import { useEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import {
  computeStreamUnitDelayMs,
  tokenizeStreamUnits,
} from '../../utils/pitangaUi';

interface PitangaStreamingTextProps {
  text: string;
  stream?: boolean;
  onChunk?: () => void;
  onComplete?: () => void;
}

/**
 * Renders Pitanga response copy with organic punctuation-paced streaming
 * using lightweight CSS keyframes (opacity + soft deblur + 2px settle).
 * Immediately settles when reduced motion is preferred or for historical messages.
 */
export function PitangaStreamingText({
  text,
  stream = false,
  onChunk,
  onComplete,
}: PitangaStreamingTextProps) {
  const prefersReducedMotion = useReducedMotion();
  const units = useMemo(() => tokenizeStreamUnits(text), [text]);
  const shouldStream = stream && !prefersReducedMotion && units.length > 1;

  const [visibleCount, setVisibleCount] = useState<number>(() =>
    shouldStream ? 1 : units.length
  );

  const onChunkRef = useRef(onChunk);
  const onCompleteRef = useRef(onComplete);
  const completedRef = useRef(!shouldStream);

  onChunkRef.current = onChunk;
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!shouldStream) {
      setVisibleCount(units.length);
      if (!completedRef.current) {
        completedRef.current = true;
        onCompleteRef.current?.();
      }
      return;
    }

    completedRef.current = false;
    setVisibleCount(1);

    let cancelled = false;
    let current = 1;
    let timerId = 0;

    const scheduleNext = () => {
      const prevUnit = units[current - 1] ?? '';
      const delay = computeStreamUnitDelayMs(prevUnit, current);

      timerId = window.setTimeout(() => {
        if (cancelled) return;
        current = Math.min(units.length, current + 1);
        setVisibleCount(current);
        onChunkRef.current?.();

        if (current >= units.length) {
          if (!completedRef.current) {
            completedRef.current = true;
            timerId = window.setTimeout(() => {
              if (!cancelled) onCompleteRef.current?.();
            }, 140);
          }
          return;
        }

        scheduleNext();
      }, delay);
    };

    scheduleNext();

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, [shouldStream, units, text]);

  if (!shouldStream) {
    return <span className="whitespace-pre-line">{text}</span>;
  }

  return (
    <span
      className="whitespace-pre-line"
      data-streaming={visibleCount < units.length ? 'true' : 'false'}
    >
      {units.slice(0, visibleCount).map((unit, idx) => (
        <span key={`${idx}-${unit.length}`} className="pitanga-stream-unit">
          {unit}
        </span>
      ))}
    </span>
  );
}
