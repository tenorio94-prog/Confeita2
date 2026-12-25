import type { CSSProperties } from 'react';
import { Cake, Warning } from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import {
  findOrderProductImage,
  getKanbanAdvanceLabel,
  getNextKanbanStatus,
  getStatusColorTokens,
  type KanbanColumnDef,
  type KanbanStageStatus,
} from '../../../utils/agendaKanban';
import {
  computeMoneyTag,
  formatFriendlyDate,
  getOrderBalance,
  type AppOrder,
  type StoreProduct,
} from '../../../utils/appEngine';
import { detectAllergyAlerts, formatBRL } from '../../../utils/confeita';

export interface KanbanColumnWithOrders extends KanbanColumnDef {
  orders: AppOrder[];
}

interface AgendaKanbanViewProps {
  kanbanColumns: KanbanColumnWithOrders[];
  mobileStage: KanbanStageStatus;
  onSelectMobileStage: (stage: KanbanStageStatus) => void;
  products: StoreProduct[];
  todayIso: string;
  deliveredInFilterCount: number;
  prefersReducedMotion: boolean;
  onSelectOrder: (order: AppOrder) => void;
  onAdvanceOrder: (orderId: string, nextStatus: AppOrder['status']) => void;
}

export function AgendaKanbanView({
  kanbanColumns,
  mobileStage,
  onSelectMobileStage,
  products,
  todayIso,
  deliveredInFilterCount,
  prefersReducedMotion,
  onSelectOrder,
  onAdvanceOrder,
}: AgendaKanbanViewProps) {
  return (
    <section
      aria-label="Quadro de encomendas por etapa"
      className="space-y-4 pb-12"
    >
      {/* Mobile Stage Selector Tabs (1 column at a time, colored active stage pill) */}
      <div
        role="tablist"
        aria-label="Etapas de produção"
        className="md:hidden grid grid-cols-2 gap-1.5"
      >
        {kanbanColumns.map((col) => {
          const active = mobileStage === col.status;
          return (
            <button
              key={col.status}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelectMobileStage(col.status)}
              style={
                active
                  ? {
                      backgroundColor: col.badgeBg,
                      color: col.badgeText,
                      borderColor: col.accentColor,
                    }
                  : undefined
              }
              className={`min-h-[40px] px-3 rounded-[10px] border text-xs font-semibold flex items-center justify-between gap-2 transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 ${
                active
                  ? 'shadow-[0_2px_8px_-4px_rgba(31,23,20,0.12)]'
                  : 'bg-[#FFFFFF] text-[#5C504A] border-[#1F1714]/[0.09]'
              }`}
            >
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: col.dotColor }}
                  aria-hidden="true"
                />
                <span className="truncate">{col.label}</span>
              </span>
              <span
                style={
                  active
                    ? { backgroundColor: col.accentColor, color: '#FEFCF9' }
                    : { backgroundColor: col.badgeBg, color: col.badgeText }
                }
                className="text-xs font-bold px-2 py-0.5 rounded-full tabular-nums shrink-0 leading-none"
              >
                {col.orders.length}
              </span>
            </button>
          );
        })}
      </div>

      {/* Mobile Single Active Column */}
      <div className="md:hidden">
        {kanbanColumns
          .filter((col) => col.status === mobileStage)
          .map((col) => (
            <div
              key={col.status}
              data-testid={`kanban-col-mobile-${col.status}`}
              style={{
                backgroundColor: col.columnBg,
                borderColor: col.columnBorder,
              }}
              className="rounded-[18px] border overflow-hidden"
            >
              <div
                className="h-[3px] w-full"
                style={{ backgroundColor: col.accentColor }}
                aria-hidden="true"
              />
              <div className="p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2 px-0.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: col.dotColor }}
                      aria-hidden="true"
                    />
                    <h2 className="text-[13px] font-bold text-[#1F1714] truncate">
                      {col.label}
                    </h2>
                  </div>
                  <span
                    style={{
                      backgroundColor: col.badgeBg,
                      color: col.badgeText,
                    }}
                    className="text-xs font-bold px-2.5 py-0.5 rounded-full tabular-nums shrink-0"
                  >
                    {col.orders.length}
                  </span>
                </div>

                {col.orders.length === 0 ? (
                  <div
                    style={{ borderColor: col.columnBorder }}
                    className="rounded-[14px] border border-dashed bg-[#FFFFFF]/65 px-3 py-6 text-center text-xs font-medium text-[#5C504A]"
                  >
                    {col.emptyHint}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <AnimatePresence initial={false} mode="popLayout">
                      {col.orders.map((order) => (
                        <KanbanOrderCard
                          key={order.id}
                          order={order}
                          todayIso={todayIso}
                          imageUrl={findOrderProductImage(order, products)}
                          prefersReducedMotion={prefersReducedMotion}
                          onOpen={() => onSelectOrder(order)}
                          onAdvance={(next) => onAdvanceOrder(order.id, next)}
                        />
                      ))}
                    </AnimatePresence>
                  </div>
                )}
              </div>
            </div>
          ))}
      </div>

      {/* Desktop 4-Column Tinted Board */}
      <div className="hidden md:grid md:grid-cols-2 xl:grid-cols-4 gap-3.5 items-start">
        {kanbanColumns.map((col) => (
          <div
            key={col.status}
            data-testid={`kanban-col-${col.status}`}
            style={{
              backgroundColor: col.columnBg,
              borderColor: col.columnBorder,
            }}
            className="rounded-[18px] border overflow-hidden min-w-0"
          >
            <div
              className="h-[3px] w-full"
              style={{ backgroundColor: col.accentColor }}
              aria-hidden="true"
            />
            <div className="p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: col.dotColor }}
                    aria-hidden="true"
                  />
                  <h2 className="text-[13px] font-bold text-[#1F1714] truncate">
                    {col.label}
                  </h2>
                </div>
                <span
                  style={{
                    backgroundColor: col.badgeBg,
                    color: col.badgeText,
                  }}
                  className="text-xs font-bold px-2.5 py-0.5 rounded-full tabular-nums shrink-0"
                >
                  {col.orders.length}
                </span>
              </div>

              {col.orders.length === 0 ? (
                <div
                  style={{ borderColor: col.columnBorder }}
                  className="rounded-[14px] border border-dashed bg-[#FFFFFF]/65 px-3 py-7 text-center text-xs font-medium text-[#5C504A] leading-relaxed"
                >
                  {col.emptyHint}
                </div>
              ) : (
                <div className="space-y-2.5">
                  <AnimatePresence initial={false} mode="popLayout">
                    {col.orders.map((order) => (
                      <KanbanOrderCard
                        key={order.id}
                        order={order}
                        todayIso={todayIso}
                        imageUrl={findOrderProductImage(order, products)}
                        prefersReducedMotion={prefersReducedMotion}
                        onOpen={() => onSelectOrder(order)}
                        onAdvance={(next) => onAdvanceOrder(order.id, next)}
                      />
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {deliveredInFilterCount > 0 && (
        <p className="text-xs font-medium text-[#5C504A] text-center tabular-nums">
          {deliveredInFilterCount}{' '}
          {deliveredInFilterCount === 1
            ? 'encomenda já entregue neste filtro — consulte na aba Lista.'
            : 'encomendas já entregues neste filtro — consulte na aba Lista.'}
        </p>
      )}
    </section>
  );
}

interface KanbanOrderCardProps {
  order: AppOrder;
  todayIso: string;
  imageUrl: string | null;
  prefersReducedMotion: boolean;
  onOpen: () => void;
  onAdvance: (nextStatus: AppOrder['status']) => void;
}

function KanbanOrderCard({
  order,
  todayIso,
  imageUrl,
  prefersReducedMotion,
  onOpen,
  onAdvance,
}: KanbanOrderCardProps) {
  const moneyTag = computeMoneyTag(order);
  const statusTokens = getStatusColorTokens(order.status);
  const balance = getOrderBalance(order);
  const allergies = detectAllergyAlerts(order.notes);
  const nextStatus = getNextKanbanStatus(order.status);
  const advanceLabel = getKanbanAdvanceLabel(order.status);

  const financeStatusText =
    moneyTag.kind === 'paid'
      ? 'Pago'
      : moneyTag.kind === 'check'
        ? 'Pix a conferir'
        : balance.dueCents > 0
          ? `Falta ${formatBRL(balance.dueCents)}`
          : moneyTag.label;

  return (
    <motion.article
      layout={!prefersReducedMotion}
      initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={
        prefersReducedMotion
          ? { opacity: 0 }
          : { opacity: 0, y: -4, transition: { type: 'tween', duration: 0.16 } }
      }
      transition={
        prefersReducedMotion
          ? { duration: 0 }
          : { type: 'tween', duration: 0.2, ease: [0.16, 1, 0.3, 1] }
      }
      className="rounded-[14px] bg-[#FFFFFF] border border-[#1F1714]/[0.08] confeita-card-surface hover:border-[#1F1714]/20 hover:shadow-[0_8px_20px_-8px_rgba(31,23,20,0.16)] transition-all p-3 space-y-2.5"
    >
      {/* Top Row: Friendly Date & Time + Fulfillment */}
      <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
        <span className="font-semibold text-[#5C504A] truncate">
          {formatFriendlyDate(order.deliveryDate, todayIso)} · {order.time}
        </span>
        <span className="font-medium text-[#5C504A] shrink-0">
          {order.fulfillment}
        </span>
      </div>

      {/* Body: 44x44 Product Thumbnail + Customer Name + Product/Size */}
      <div className="flex items-start gap-2.5 min-w-0">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={order.productName}
            loading="lazy"
            className="w-11 h-11 rounded-[10px] object-cover shrink-0 bg-[#F5F0E8] border border-[#1F1714]/[0.06]"
          />
        ) : (
          <div
            aria-hidden="true"
            className="w-11 h-11 rounded-[10px] shrink-0 bg-[#F5F0E8] border border-[#1F1714]/[0.06] flex items-center justify-center text-[#887B73]"
          >
            <Cake className="w-5 h-5" weight="duotone" />
          </div>
        )}

        <div className="min-w-0 flex-1 space-y-0.5">
          <h3 className="font-display text-[15px] font-semibold text-[#1F1714] leading-snug truncate">
            {order.customerName}
          </h3>
          <p className="text-xs font-medium text-[#5C504A] leading-snug line-clamp-2">
            {order.productName} · {order.sizeLabel}
          </p>
        </div>
      </div>

      {/* Allergy Pill */}
      {allergies.length > 0 && (
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FEE2E2] text-[#B91C1C] text-xs font-semibold max-w-full">
          <Warning
            className="w-3.5 h-3.5 shrink-0"
            weight="fill"
            aria-hidden="true"
          />
          <span className="truncate">Restrição: {allergies.join(', ')}</span>
        </div>
      )}

      {/* Footer: 2 Collision-Free Lines */}
      <div className="pt-2 border-t border-[#1F1714]/[0.07] space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
          <span className="font-bold text-[#1F1714] shrink-0">
            {formatBRL(order.totalCents)}
          </span>
          <span
            className={`font-semibold truncate ${
              moneyTag.kind === 'paid'
                ? 'text-[#1E6B52]'
                : moneyTag.kind === 'check'
                  ? 'text-[#B45309]'
                  : moneyTag.kind === 'late'
                    ? 'text-[#B91C1C]'
                    : 'text-[#5C504A]'
            }`}
          >
            {financeStatusText}
          </span>
        </div>

        <div className="grid grid-cols-[auto_1fr] gap-1.5">
          <button
            type="button"
            onClick={onOpen}
            aria-label={`Abrir encomenda de ${order.customerName} — ${order.productName}`}
            className="min-h-[34px] px-2.5 rounded-[10px] bg-[#F6F1E9] hover:bg-[#EAE1D4] active:scale-[0.98] text-[#1F1714] text-xs font-semibold transition-all cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
          >
            Abrir
          </button>
          {nextStatus && (
            <button
              type="button"
              onClick={() => onAdvance(nextStatus)}
              aria-label={`${advanceLabel} encomenda de ${order.customerName}`}
              style={
                {
                  '--stage-badge-bg': statusTokens.badgeBg,
                  '--stage-badge-text': statusTokens.badgeText,
                  '--stage-hover-bg': statusTokens.buttonHoverBg,
                } as CSSProperties
              }
              className="kanban-stage-btn min-h-[34px] px-2.5 rounded-[10px] active:scale-[0.98] text-xs font-semibold inline-flex items-center justify-center cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
            >
              {advanceLabel}
            </button>
          )}
        </div>
      </div>
    </motion.article>
  );
}
