import {
  ArrowRight,
  ArrowUpRight,
  Compass,
  CreditCard,
  Fire,
  ForkKnife,
  MagicWand,
  QrCode,
  Sparkle,
  Storefront,
  WhatsappLogo,
} from '@phosphor-icons/react';
import { motion, useReducedMotion } from 'motion/react';
import type {
  PitangaMicroCard as PitangaMicroCardModel,
  PitangaMicroCardIcon,
} from '../../utils/pitangaContext';
import {
  PITANGA_CHIP_SPRING,
  PITANGA_MESSAGE_SPRING,
} from '../../utils/pitangaUi';

function renderCardIcon(icon: PitangaMicroCardIcon) {
  switch (icon) {
    case 'demo':
      return <Compass size={16} weight="duotone" aria-hidden="true" />;
    case 'signup':
      return <Sparkle size={16} weight="duotone" aria-hidden="true" />;
    case 'plans':
      return <CreditCard size={16} weight="duotone" aria-hidden="true" />;
    case 'pix':
      return <QrCode size={16} weight="duotone" aria-hidden="true" />;
    case 'storefront':
      return <Storefront size={16} weight="duotone" aria-hidden="true" />;
    case 'oven':
      return <Fire size={16} weight="duotone" aria-hidden="true" />;
    case 'menu':
      return <ForkKnife size={16} weight="duotone" aria-hidden="true" />;
    case 'whatsapp':
      return <WhatsappLogo size={16} weight="duotone" aria-hidden="true" />;
    case 'setup':
      return <MagicWand size={16} weight="duotone" aria-hidden="true" />;
  }
}

interface PitangaMicroCardProps {
  card: PitangaMicroCardModel;
  index?: number;
  onSelect: (card: PitangaMicroCardModel) => void;
}

export function PitangaMicroCard({
  card,
  index = 0,
  onSelect,
}: PitangaMicroCardProps) {
  const prefersReducedMotion = useReducedMotion();
  const isNavigation = card.action.type === 'navigate';
  const staggerDelay = Math.min(index * 0.045, 0.22);

  return (
    <motion.button
      type="button"
      data-testid={`pitanga-micro-card-${card.id}`}
      onClick={() => onSelect(card)}
      initial={prefersReducedMotion ? false : { opacity: 0, y: 6, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={
        prefersReducedMotion
          ? { duration: 0 }
          : { ...PITANGA_MESSAGE_SPRING, delay: staggerDelay }
      }
      whileHover={
        prefersReducedMotion
          ? undefined
          : { y: -1, transition: PITANGA_CHIP_SPRING }
      }
      whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
      className="group w-full min-h-[54px] px-3 py-2.5 rounded-[16px] bg-[#FFFFFF]/82 hover:bg-[#FFFFFF] border border-[#1F1714]/[0.09] hover:border-[#1F1714]/[0.22] shadow-[0_6px_18px_-12px_rgba(31,23,20,0.18)] flex items-center gap-3 text-left transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F]"
    >
      <span className="w-8 h-8 rounded-[10px] bg-[#F5F0E8]/90 group-hover:bg-[#FBECEF] text-[#1F1714] group-hover:text-[#C92A4F] flex items-center justify-center shrink-0 transition-colors">
        {renderCardIcon(card.icon)}
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-1.5">
          <span className="text-[13px] font-semibold text-[#1F1714] group-hover:text-[#C92A4F] transition-colors truncate">
            {card.title}
          </span>
          {card.meta && (
            <>
              <span aria-hidden="true" className="text-[11px] text-[#887B73] shrink-0">
                ·
              </span>
              <span className="text-[11px] font-medium text-[#5C504A] tabular-nums shrink-0">
                {card.meta}
              </span>
            </>
          )}
        </span>
        <span className="block text-[11.5px] leading-snug text-[#5C504A] truncate">
          {card.subtitle}
        </span>
      </span>

      <span
        aria-hidden="true"
        className="w-6 h-6 rounded-full text-[#887B73] group-hover:text-[#1F1714] group-hover:translate-x-0.5 flex items-center justify-center shrink-0 transition-all"
      >
        {isNavigation ? (
          <ArrowUpRight size={14} weight="bold" />
        ) : (
          <ArrowRight size={14} weight="bold" />
        )}
      </span>
    </motion.button>
  );
}
