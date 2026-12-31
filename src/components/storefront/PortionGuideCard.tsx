import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { analyzePortionSize, type PortionKind } from '../../utils/portionGuide';

interface PortionGuideCardProps {
  sizeLabel: string;
  productName?: string;
  productCategory?: string;
}

const CAKE_DIMENSIONS: Record<1 | 2 | 3 | 4, { width: number; height: number }> = {
  1: { width: 26, height: 17 },
  2: { width: 36, height: 22 },
  3: { width: 46, height: 27 },
  4: { width: 56, height: 32 },
};

function PortionVisualSvg({
  kind,
  scale,
  reducedMotion,
}: {
  kind: PortionKind;
  scale: 1 | 2 | 3 | 4;
  reducedMotion: boolean;
}) {
  const spring = reducedMotion
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 320, damping: 28 };

  const dim = CAKE_DIMENSIONS[scale];
  const baselineY = 46;
  const cakeX = (80 - dim.width) / 2;
  const cakeY = baselineY - dim.height;

  return (
    <svg
      viewBox="0 0 80 54"
      className="w-[74px] h-[50px] shrink-0 overflow-visible"
      aria-hidden="true"
    >
      {/* Fixed reference plate / baseline so size jump is immediately perceptible */}
      <line
        x1="6"
        y1={baselineY + 3}
        x2="74"
        y2={baselineY + 3}
        stroke="#1F1714"
        strokeOpacity="0.16"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <ellipse
        cx="40"
        cy={baselineY + 1}
        rx="32"
        ry="2.6"
        fill="#EAE1D3"
      />

      {kind === 'sweets' ? (
        <motion.g
          initial={false}
          animate={{ scale: 0.78 + scale * 0.08 }}
          transition={spring}
          style={{ originX: '40px', originY: `${baselineY}px` }}
        >
          {/* Confectionery box */}
          <rect
            x="17"
            y={baselineY - 17}
            width="46"
            height="17"
            rx="4"
            fill="#FFFFFF"
            stroke="#1F1714"
            strokeOpacity="0.22"
            strokeWidth="1.3"
          />
          <rect
            x="17"
            y={baselineY - 17}
            width="46"
            height="4"
            rx="2"
            fill="var(--store-soft, #FBECEF)"
          />
          {/* Truffles inside */}
          {Array.from({ length: Math.min(4, scale + 1) }).map((_, idx, arr) => {
            const spacing = 36 / Math.max(1, arr.length);
            const cx = 22 + spacing * (idx + 0.5);
            return (
              <circle
                key={idx}
                cx={cx}
                cy={baselineY - 7.5}
                r="3.8"
                fill={idx % 2 === 0 ? '#5C3B2E' : 'var(--store-accent, #C92A4F)'}
                fillOpacity={idx % 2 === 0 ? 0.9 : 0.85}
              />
            );
          })}
        </motion.g>
      ) : kind === 'bento' ? (
        <motion.g
          initial={false}
          animate={{ scale: scale === 1 ? 0.92 : 1.04 }}
          transition={spring}
          style={{ originX: '40px', originY: `${baselineY}px` }}
        >
          {/* Clamshell base */}
          <path
            d="M17 45 L21 37 H59 L63 45 Z"
            fill="#EFE6D8"
            stroke="#1F1714"
            strokeOpacity="0.2"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          {/* Mini round bento cake */}
          <rect
            x="25"
            y="24"
            width="30"
            height="14"
            rx="6"
            fill="#FFF8EE"
            stroke="#1F1714"
            strokeOpacity="0.22"
            strokeWidth="1.3"
          />
          <path
            d="M27 28 Q33 32 40 28 T53 28"
            fill="none"
            stroke="var(--store-accent, #C92A4F)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          {scale >= 2 && (
            <>
              <circle cx="63" cy="42" r="2.7" fill="#5C3B2E" />
              <circle cx="68.5" cy="42.5" r="2.4" fill="var(--store-accent, #C92A4F)" />
            </>
          )}
        </motion.g>
      ) : kind === 'fallback' ? (
        <g>
          <path
            d="M23 45 C23 30, 57 30, 57 45 Z"
            fill="#FFFFFF"
            stroke="#1F1714"
            strokeOpacity="0.22"
            strokeWidth="1.3"
          />
          <circle cx="40" cy="28" r="2.3" fill="var(--store-accent, #C92A4F)" />
        </g>
      ) : (
        <motion.g initial={false} transition={spring}>
          {/* Animated proportional party cake */}
          <motion.rect
            initial={false}
            animate={{
              x: cakeX,
              y: cakeY,
              width: dim.width,
              height: dim.height,
            }}
            transition={spring}
            rx="4.5"
            fill="#FFFFFF"
            stroke="#1F1714"
            strokeOpacity="0.22"
            strokeWidth="1.3"
          />
          {/* Frosting top band */}
          <motion.rect
            initial={false}
            animate={{
              x: cakeX + 1,
              y: cakeY + 1,
              width: Math.max(8, dim.width - 2),
              height: Math.min(8, Math.round(dim.height * 0.3)),
            }}
            transition={spring}
            rx="3.5"
            fill="var(--store-soft, #FBECEF)"
          />
          {/* Center filling hairline */}
          <motion.line
            initial={false}
            animate={{
              x1: cakeX + 2,
              x2: cakeX + dim.width - 2,
              y1: cakeY + dim.height * 0.56,
              y2: cakeY + dim.height * 0.56,
            }}
            transition={spring}
            stroke="var(--store-accent, #C92A4F)"
            strokeOpacity="0.38"
            strokeWidth="1.4"
            strokeDasharray="2.5 2"
          />
          {/* Top accent fruit/rosette */}
          <motion.circle
            initial={false}
            animate={{ cx: 40, cy: cakeY - 2 }}
            transition={spring}
            r="3"
            fill="var(--store-accent, #C92A4F)"
          />
        </motion.g>
      )}
    </svg>
  );
}

export function PortionGuideCard({
  sizeLabel,
  productName,
  productCategory,
}: PortionGuideCardProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const guide = analyzePortionSize(sizeLabel, {
    name: productName,
    category: productCategory,
  });

  return (
    <div
      data-testid="portion-guide-card"
      className="rounded-[14px] bg-[#F6F1E9]/90 border border-[#1F1714]/[0.08] px-3.5 py-2.5 flex items-center gap-3.5"
    >
      <PortionVisualSvg
        kind={guide.kind}
        scale={guide.scale}
        reducedMotion={prefersReducedMotion}
      />

      <div className="min-w-0 flex-1">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`${sizeLabel}-${guide.yieldLabel}`}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 3 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -3 }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { duration: 0.16, ease: [0.16, 1, 0.3, 1] }
            }
            className="space-y-0.5"
          >
            <p className="text-xs font-bold text-[#1F1714] leading-snug">
              {guide.yieldLabel}
            </p>
            <p className="text-xs font-medium text-[#5C504A] leading-snug">
              {guide.occasionLabel}
            </p>
          </motion.div>
        </AnimatePresence>

        {guide.confident && (
          <div
            className="flex items-center gap-1 mt-1.5"
            aria-label={`Porte ${guide.scale} de 4`}
          >
            {([1, 2, 3, 4] as const).map((lvl) => (
              <span
                key={lvl}
                className={`h-1 rounded-full transition-all duration-200 ${
                  lvl <= guide.scale
                    ? 'w-4 store-accent-btn'
                    : 'w-2.5 bg-[#1F1714]/[0.12]'
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
