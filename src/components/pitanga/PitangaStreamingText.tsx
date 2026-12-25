import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { tokenizeStreamUnits } from '../../utils/pitangaUi';

interface PitangaStreamingTextProps {
  text: string;
  stream?: boolean;
  onChunk?: () => void;
  onComplete?: () => void;
}

/**
 * Renders Pitanga response copy with fluid, chunk-by-chunk opacity/blur fade
 * streaming when `stream` is active. Immediately settles when reduced motion
 * is preferred or for historical messages.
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

    const intervalId = window.setInterval(() => {
      setVisibleCount((prev) => {
        const next = Math.min(units.length, prev + 1);
        onChunkRef.current?.();
        if (next >= units.length) {
          window.clearInterval(intervalId);
          if (!completedRef.current) {
            completedRef.current = true;
            window.setTimeout(() => onCompleteRef.current?.(), 140);
          }
        }
        return next;
      });
    }, 36);

    return () => window.clearInterval(intervalId);
  }, [shouldStream, units.length, text]);

  if (!shouldStream) {
    return <span className="whitespace-pre-line">{text}</span>;
  }

  return (
    <span className="whitespace-pre-line" data-streaming={visibleCount < units.length ? 'true' : 'false'}>
      {units.slice(0, visibleCount).map((unit, idx) => (
        <motion.span
          key={`${idx}-${unit.length}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        >
          {unit}
        </motion.span>
      ))}
    </span>
  );
}
