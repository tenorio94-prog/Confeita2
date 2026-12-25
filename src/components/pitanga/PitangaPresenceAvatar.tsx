import { useId } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { PitangaPresencePhase } from '../../utils/pitangaUi';
import type { PitangaState } from './Pitanga3D';

interface PitangaPresenceAvatarProps {
  phase: PitangaPresencePhase;
  expression?: PitangaState;
  collarColor?: string;
  size?: number;
  className?: string;
}

const HALO_EXIT = {
  opacity: 0,
  scale: 0.92,
  transition: { duration: 0.24, ease: [0.16, 1, 0.3, 1] as const },
};

/**
 * Living presence avatar for the Pitanga agent with nuanced 2D expressions,
 * natural eye blink, artisanal meringue flutes, and cross-fading phase halos:
 * - idle / curious / alert / celebrating / sleeping
 * - thinking: organic pulse + reflective gaze shift (zero bouncing dots)
 * - responding: luminous cadence synchronized with fluid text streaming
 */
export function PitangaPresenceAvatar({
  phase,
  expression = 'idle',
  collarColor = '#E24A24',
  size = 38,
  className = '',
}: PitangaPresenceAvatarProps) {
  const prefersReducedMotion = useReducedMotion();
  const gradientId = useId();

  const isSleeping = expression === 'sleeping';
  const isCelebrating = expression === 'celebrating';
  const isCurious = expression === 'curious' && phase === 'idle';
  const isAlert = expression === 'alert' && phase === 'idle';
  const isThinkingState = phase === 'thinking' || expression === 'thinking';

  const bodyAnimate = prefersReducedMotion
    ? undefined
    : phase === 'thinking'
      ? {
          scaleX: [0.97, 1.055, 0.97],
          scaleY: [0.97, 1.055, 0.97],
          rotate: [-2.8, 2.8, -2.8],
          y: [0, -1.5, 0],
        }
      : phase === 'responding'
        ? {
            scaleX: [1, 1.04, 1],
            scaleY: [1, 1.04, 1],
            rotate: [0, 0, 0],
            y: [0, -1.0, 0],
          }
        : isAlert
          ? {
              scaleX: [1, 1.045, 1],
              scaleY: [1, 1.045, 1],
              rotate: [0, 0, 0],
              y: [0, -1.6, 0],
            }
          : isCurious
            ? {
                scaleX: [1, 0.99, 1],
                scaleY: [1, 1.028, 1],
                rotate: [3.5, 5.2, 3.5],
                y: [0, -0.8, 0],
              }
            : isSleeping
              ? {
                  scaleX: [1, 1, 1],
                  scaleY: [1, 1.018, 1],
                  rotate: [0, 0, 0],
                  y: [0.4, 0.2, 0.4],
                }
              : {
                  // Repouso: respiração orgânica leve
                  scaleX: [1, 0.988, 1],
                  scaleY: [1, 1.034, 1],
                  rotate: [0, 0, 0],
                  y: [0, -0.7, 0],
                };

  const bodyTransition =
    phase === 'thinking'
      ? { duration: 1.75, repeat: Infinity, ease: 'easeInOut' as const }
      : phase === 'responding'
        ? { duration: 1.05, repeat: Infinity, ease: 'easeInOut' as const }
        : isAlert
          ? { duration: 1.6, repeat: Infinity, ease: 'easeInOut' as const }
          : { duration: 3.6, repeat: Infinity, ease: 'easeInOut' as const };

  return (
    <span
      data-testid="pitanga-presence-avatar"
      data-presence-phase={phase}
      data-presence-expression={expression}
      aria-hidden="true"
      style={{ width: size, height: size }}
      className={`relative inline-flex items-center justify-center rounded-full shrink-0 select-none ${className}`}
    >
      {/* Smooth cross-fading halos for each presence state */}
      <AnimatePresence initial={false}>
        {!prefersReducedMotion && phase === 'thinking' && (
          <motion.span
            key="halo-thinking"
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={HALO_EXIT}
            transition={{ duration: 0.22 }}
            className="absolute inset-0 rounded-full pointer-events-none"
          >
            <motion.span
              className="absolute inset-0 rounded-full pointer-events-none"
              style={{ border: `1.5px solid ${collarColor}` }}
              initial={{ scale: 0.9, opacity: 0.42 }}
              animate={{ scale: 1.38, opacity: 0 }}
              transition={{
                duration: 1.8,
                repeat: Infinity,
                ease: [0.16, 1, 0.3, 1],
              }}
            />
            <motion.span
              className="absolute inset-0 rounded-full pointer-events-none"
              style={{ backgroundColor: collarColor }}
              animate={{ scale: [0.92, 1.14, 0.92], opacity: [0.12, 0.24, 0.12] }}
              transition={{
                duration: 1.5,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            />
          </motion.span>
        )}

        {!prefersReducedMotion && phase === 'responding' && (
          <motion.span
            key="halo-responding"
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={HALO_EXIT}
            transition={{ duration: 0.22 }}
            className="absolute -inset-[2px] rounded-full pointer-events-none"
          >
            <motion.span
              className="absolute inset-0 rounded-full pointer-events-none"
              style={{
                boxShadow: `0 0 0 1.5px ${collarColor}40, 0 0 16px -2px ${collarColor}45`,
              }}
              animate={{
                scale: [1, 1.08, 1.01, 1.06, 1],
                opacity: [0.45, 0.85, 0.45],
              }}
              transition={{ duration: 1.3, repeat: Infinity, ease: 'easeInOut' }}
            />
          </motion.span>
        )}

        {!prefersReducedMotion && isAlert && (
          <motion.span
            key="halo-alert"
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={HALO_EXIT}
            transition={{ duration: 0.22 }}
            className="absolute -inset-[2px] rounded-full pointer-events-none"
          >
            <motion.span
              className="absolute inset-0 rounded-full pointer-events-none"
              style={{
                boxShadow:
                  '0 0 0 1.5px rgba(201,42,79,0.42), 0 0 16px -3px rgba(201,42,79,0.34)',
              }}
              animate={{ scale: [1, 1.07, 1], opacity: [0.48, 0.9, 0.48] }}
              transition={{ duration: 1.65, repeat: Infinity, ease: 'easeInOut' }}
            />
          </motion.span>
        )}

        {!prefersReducedMotion && phase === 'idle' && !isSleeping && !isAlert && (
          <motion.span
            key="halo-idle"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={HALO_EXIT}
            transition={{ duration: 0.22 }}
            className="absolute inset-0 rounded-full pointer-events-none"
          >
            <motion.span
              className="absolute inset-0 rounded-full pointer-events-none"
              style={{
                boxShadow: `0 0 0 1px rgba(31,23,20,0.08), 0 0 14px -4px ${collarColor}33`,
              }}
              animate={{ scale: [1, 1.05, 1], opacity: [0.35, 0.72, 0.35] }}
              transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
            />
          </motion.span>
        )}
      </AnimatePresence>

      {/* Tactile porcelain medallion */}
      <span className="relative w-full h-full rounded-full bg-[radial-gradient(circle_at_44%_34%,#FFFEFC_0%,#F2EAE0_100%)] border border-[#1F1714]/[0.11] flex items-center justify-center overflow-hidden shadow-[inset_0_1px_1px_rgba(255,255,255,0.85)]">
        <motion.span
          animate={bodyAnimate}
          transition={bodyTransition}
          style={{ transformOrigin: '50% 84%' }}
          className="flex items-center justify-center w-[86%] h-[86%]"
        >
          <svg
            viewBox="0 0 100 100"
            width={Math.round(size * 0.86)}
            height={Math.round(size * 0.86)}
            fill="none"
          >
            <defs>
              <radialGradient id={gradientId} cx="40%" cy="32%" r="68%">
                <stop offset="0%" stopColor="#FFFDF9" />
                <stop offset="68%" stopColor="#F3ECE3" />
                <stop offset="100%" stopColor="#DDD4C7" />
              </radialGradient>
            </defs>

            {/* Contact shadow */}
            <ellipse cx="50" cy="89" rx="22" ry="4.5" fill="#1F1714" fillOpacity="0.14" />

            {/* Piped meringue body silhouette */}
            <path
              d="M67 14C56 17 47 24 41 32C30 37 21 48 21 63C21 77 33 86 50 86C67 86 79 77 79 63C79 51 72 41 64 35C69 28 74 19 67 14Z"
              fill={`url(#${gradientId})`}
              stroke="#CFC6B8"
              strokeWidth="1.5"
            />

            {/* Specular highlight on left shoulder */}
            <path
              d="M36 42C30 50 28 58 29 66"
              stroke="#FFFFFF"
              strokeOpacity="0.78"
              strokeWidth="2.5"
              strokeLinecap="round"
            />

            {/* Subtle artisanal meringue flute grooves */}
            <path
              d="M46 31C42.5 39 40.5 48 40.8 61"
              stroke="#D5CBBF"
              strokeOpacity="0.48"
              strokeWidth="1.35"
              strokeLinecap="round"
            />
            <path
              d="M58 34C63 42 66.5 51 66.2 62"
              stroke="#D5CBBF"
              strokeOpacity="0.44"
              strokeWidth="1.35"
              strokeLinecap="round"
            />

            {/* Soft inner shadow seam right above the collar */}
            <path
              d="M23.5 63.4C32 68.2 40.8 70.1 50 70.1C59.2 70.1 68 68.2 76.5 63.4"
              stroke="#1F1714"
              strokeOpacity="0.1"
              strokeWidth="2.2"
              strokeLinecap="round"
            />

            {/* Signature Pitanga collar band */}
            <path
              d="M22.5 64.5C31.5 69.5 40.5 71.5 50 71.5C59.5 71.5 68.5 69.5 77.5 64.5L75.8 74.2C67.2 79 58.6 81 50 81C41.4 81 32.8 79 24.2 74.2L22.5 64.5Z"
              fill={collarColor}
            />

            {isCelebrating ? (
              <>
                <path
                  d="M36.5 56C38.2 51.2 43.2 51.2 44.8 56"
                  stroke="#14100E"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
                <path
                  d="M55.2 56C56.8 51.2 61.8 51.2 63.5 56"
                  stroke="#14100E"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
              </>
            ) : isSleeping ? (
              <>
                <path
                  d="M36.5 54C38.2 58.2 43.2 58.2 44.8 54"
                  stroke="#14100E"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <path
                  d="M55.2 54C56.8 58.2 61.8 58.2 63.5 54"
                  stroke="#14100E"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              </>
            ) : (
              /* Outer group handles reflective gaze shift when thinking */
              <motion.g
                animate={
                  prefersReducedMotion
                    ? undefined
                    : isThinkingState
                      ? { x: [0, 1.35, 1.35, 0], y: [0, -1.15, -1.15, 0] }
                      : { x: 0, y: 0 }
                }
                transition={
                  isThinkingState
                    ? { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }
                    : { duration: 0.25 }
                }
              >
                {/* Inner group handles natural 4.2s periodic blink */}
                <motion.g
                  style={{ transformOrigin: '50px 54px' }}
                  animate={
                    prefersReducedMotion
                      ? undefined
                      : { scaleY: [1, 1, 0.08, 1, 1] }
                  }
                  transition={{
                    duration: 4.2,
                    times: [0, 0.88, 0.93, 0.97, 1],
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }}
                >
                  {/* Left eye */}
                  <rect x="37" y="47.5" width="6.4" height="13.5" rx="3.2" fill="#14100E" />
                  <rect x="38.6" y="50.5" width="1.7" height="6.2" rx="0.85" fill="#FFFFFF" />

                  {/* Right eye — subtle widening when curious */}
                  <motion.g
                    style={{ transformOrigin: '59.8px 54.2px' }}
                    animate={
                      prefersReducedMotion
                        ? undefined
                        : isCurious
                          ? { scaleY: 1.09 }
                          : { scaleY: 1 }
                    }
                    transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <rect x="56.6" y="47.5" width="6.4" height="13.5" rx="3.2" fill="#14100E" />
                    <rect x="58.2" y="50.5" width="1.7" height="6.2" rx="0.85" fill="#FFFFFF" />
                  </motion.g>
                </motion.g>
              </motion.g>
            )}
          </svg>
        </motion.span>
      </span>
    </span>
  );
}
