import {
  Cake,
  CaretRight,
  Check,
  CheckCircle,
  Plus,
  Warning,
} from '@phosphor-icons/react';
import {
  findOrderProductImage,
  getKanbanAdvanceLabel,
  getNextKanbanStatus,
  getStatusColorTokens,
} from '../../../utils/agendaKanban';
import {
  computeMoneyTag,
  getReportedPaidCents,
  type AppOrder,
  type StoreProduct,
} from '../../../utils/appEngine';
import { detectAllergyAlerts, formatBRL } from '../../../utils/confeita';

export interface TimelineDayGroup {
  date: string;
  label: string;
  orders: AppOrder[];
}

interface AgendaListViewProps {
  timelineGroups: TimelineDayGroup[];
  products: StoreProduct[];
  hasActiveFilter: boolean;
  onSelectOrder: (order: AppOrder) => void;
  onNewOrder: () => void;
  onUpdateStatus: (orderId: string, nextStatus: AppOrder['status']) => void;
  onConfirmReportedPayments: (orderId: string) => void;
}

export function AgendaListView({
  timelineGroups,
  products,
  hasActiveFilter,
  onSelectOrder,
  onNewOrder,
  onUpdateStatus,
  onConfirmReportedPayments,
}: AgendaListViewProps) {
  return (
    <section aria-label="Lista de encomendas por dia" className="space-y-6 pb-12">
      {timelineGroups.length === 0 ? (
        <div className="rounded-[18px] bg-[#FFFFFF] border border-[#1F1714]/[0.09] confeita-card-surface p-10 text-center space-y-4">
          <div
            aria-hidden="true"
            className="w-14 h-14 mx-auto rounded-full bg-[#F5F0E8] border border-[#1F1714]/[0.07] flex items-center justify-center text-[#C92A4F]"
          >
            <Cake className="w-7 h-7" weight="duotone" />
          </div>
          <div className="space-y-1 max-w-sm mx-auto">
            <p className="font-display text-xl font-bold text-[#1F1714]">
              {hasActiveFilter
                ? 'Nenhuma encomenda nesse filtro'
                : 'Forno descansando por hoje — tudo entregue.'}
            </p>
            <p className="text-sm font-medium text-[#5C504A]">
              {hasActiveFilter
                ? 'Limpe o filtro de data ou lance uma nova comanda agora.'
                : 'Quando chegar um pedido pelo seu link ou você lançar uma encomenda, ela aparece aqui.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onNewOrder}
            className="min-h-[44px] px-5 rounded-[10px] bg-[#C92A4F] hover:bg-[#AD2041] active:scale-[0.98] text-[#FEFCF9] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
          >
            <Plus className="w-4 h-4" weight="bold" />
            <span>Nova encomenda</span>
          </button>
        </div>
      ) : (
        timelineGroups.map((group) => (
          <div key={group.date} className="space-y-2.5">
            {/* Clean Day Divider Header */}
            <div className="flex items-center gap-3">
              <h2 className="font-display text-lg font-bold text-[#1F1714] whitespace-nowrap">
                {group.label}
              </h2>
              <span
                className="h-px flex-1 bg-[#1F1714]/[0.09]"
                aria-hidden="true"
              />
              <span className="text-xs font-semibold text-[#5C504A] tabular-nums whitespace-nowrap">
                {group.orders.length}{' '}
                {group.orders.length === 1 ? 'encomenda' : 'encomendas'}
              </span>
            </div>

            {/* Amie-Style Left Time Rail + Crisp White Cards with Semantic Left Bar */}
            <div className="space-y-2">
              {group.orders.map((order) => {
                const moneyTag = computeMoneyTag(order);
                const statusTokens = getStatusColorTokens(order.status);
                const allergies = detectAllergyAlerts(order.notes);
                const imageUrl = findOrderProductImage(order, products);
                const isDone =
                  order.status === 'Pronto' || order.status === 'Entregue';
                const hasPixToCheck = getReportedPaidCents(order) > 0;
                const nextStage = getNextKanbanStatus(order.status);
                const advanceText = getKanbanAdvanceLabel(order.status);

                return (
                  <div
                    key={order.id}
                    className="flex items-stretch gap-3 sm:gap-4"
                  >
                    {/* Calm Time Rail */}
                    <div className="w-12 shrink-0 pt-3.5 text-right">
                      <span className="text-xs font-semibold text-[#5C504A] tabular-nums">
                        {order.time}
                      </span>
                    </div>

                    {/* Layer 2 Pure White Card + 3.5px Semantic Left Accent */}
                    <div
                      style={{ borderLeftColor: statusTokens.accentColor }}
                      className="flex-1 min-w-0 rounded-[14px] bg-[#FFFFFF] border border-[#1F1714]/[0.08] border-l-[3.5px] confeita-card-surface hover:border-[#1F1714]/20 hover:shadow-[0_6px_16px_-6px_rgba(31,23,20,0.12)] transition-all p-3.5 sm:p-4 flex flex-col gap-2.5"
                    >
                      <div className="flex items-start gap-3">
                        {/* Amie-inspired quick check toggle */}
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateStatus(
                              order.id,
                              isDone ? 'Em produção' : 'Pronto'
                            )
                          }
                          aria-label={
                            isDone
                              ? `Voltar ${order.customerName} para produção`
                              : `Marcar ${order.customerName} como pronto`
                          }
                          className={`mt-2 w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-all active:scale-[0.95] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 ${
                            isDone
                              ? 'bg-[#1E6B52] border-[#1E6B52] text-[#FEFCF9]'
                              : 'border-[#1F1714]/25 bg-[#FEFCF9] hover:border-[#1F1714]'
                          }`}
                        >
                          {isDone && (
                            <Check className="w-3 h-3" weight="bold" />
                          )}
                        </button>

                        {/* 40x40 Product Photo Thumbnail */}
                        {imageUrl ? (
                          <img
                            src={imageUrl}
                            alt={order.productName}
                            loading="lazy"
                            data-testid="agenda-list-thumb"
                            className="w-10 h-10 rounded-[10px] object-cover shrink-0 bg-[#F5F0E8] border border-[#1F1714]/[0.07]"
                          />
                        ) : (
                          <div
                            aria-hidden="true"
                            data-testid="agenda-list-thumb-fallback"
                            className="w-10 h-10 rounded-[10px] shrink-0 bg-[#F5F0E8] border border-[#1F1714]/[0.07] flex items-center justify-center text-[#887B73]"
                          >
                            <Cake className="w-5 h-5" weight="duotone" />
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => onSelectOrder(order)}
                          aria-label={`Abrir encomenda de ${order.customerName} — ${order.productName}`}
                          className="flex-1 min-w-0 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-2 cursor-pointer group"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="min-w-0">
                              <h3
                                className={`font-display text-base font-semibold group-hover:text-[#C92A4F] transition-colors truncate ${
                                  isDone
                                    ? 'line-through text-[#887B73]'
                                    : 'text-[#1F1714]'
                                }`}
                              >
                                {order.customerName}
                                <span className="hidden sm:inline font-sans text-xs font-medium text-[#5C504A]">
                                  {' — '}
                                  {order.productName} · {order.sizeLabel}
                                </span>
                              </h3>
                              <p className="sm:hidden text-xs font-medium text-[#5C504A] truncate">
                                {order.productName} · {order.sizeLabel}
                              </p>
                            </div>
                            <div className="text-xs font-medium text-[#5C504A] tabular-nums flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span
                                style={{
                                  backgroundColor: statusTokens.badgeBg,
                                  color: statusTokens.badgeText,
                                }}
                                className="px-2.5 py-0.5 rounded-full text-xs font-semibold leading-tight"
                              >
                                {order.status}
                              </span>
                              <span>{order.fulfillment}</span>
                              <span
                                className={`font-semibold ${
                                  moneyTag.kind === 'paid' ||
                                  moneyTag.kind === 'partial'
                                    ? 'text-[#1E6B52]'
                                    : moneyTag.kind === 'check'
                                      ? 'text-[#B45309]'
                                      : moneyTag.kind === 'late'
                                        ? 'text-[#B91C1C]'
                                        : 'text-[#5C504A]'
                                }`}
                              >
                                {moneyTag.label}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                            <span className="text-sm font-bold text-[#1F1714] tabular-nums">
                              {formatBRL(order.totalCents)}
                            </span>
                            <CaretRight
                              className="w-4 h-4 text-[#887B73] group-hover:translate-x-0.5 transition-transform"
                              weight="bold"
                            />
                          </div>
                        </button>
                      </div>

                      {allergies.length > 0 && (
                        <div className="pl-8 sm:pl-[84px]">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FEE2E2] text-[#B91C1C] text-xs font-semibold">
                            <Warning
                              className="w-3.5 h-3.5 shrink-0"
                              weight="fill"
                            />
                            <span>
                              Restrição alimentar: {allergies.join(', ')}
                            </span>
                          </span>
                        </div>
                      )}

                      {/* Mobile 1-Thumb Quick Action Row (< 768px, >= 44px touch targets) */}
                      <div className="md:hidden pt-2 border-t border-[#1F1714]/[0.07] flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectOrder(order)}
                          className="min-h-[44px] px-3.5 rounded-[10px] bg-[#F5F0E8] hover:bg-[#EBE3D7] active:scale-[0.98] text-[#1F1714] text-xs font-semibold inline-flex items-center justify-center cursor-pointer whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                        >
                          Abrir
                        </button>
                        {hasPixToCheck ? (
                          <button
                            type="button"
                            onClick={() => onConfirmReportedPayments(order.id)}
                            className="flex-1 min-h-[44px] px-3.5 rounded-[10px] bg-[#1E6B52] hover:bg-[#16523F] active:scale-[0.98] text-[#FEFCF9] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                          >
                            <CheckCircle
                              className="w-4 h-4"
                              weight="bold"
                              aria-hidden="true"
                            />
                            <span>Conferir Pix</span>
                          </button>
                        ) : order.status === 'Solicitado' ? (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateStatus(order.id, 'Confirmado')
                            }
                            className="flex-1 min-h-[44px] px-3.5 rounded-[10px] bg-[#1F1714] hover:bg-[#332722] active:scale-[0.98] text-[#FEFCF9] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                          >
                            <Check
                              className="w-4 h-4"
                              weight="bold"
                              aria-hidden="true"
                            />
                            <span>Aceitar pedido</span>
                          </button>
                        ) : nextStage ? (
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(order.id, nextStage)}
                            style={{
                              backgroundColor: statusTokens.buttonHoverBg,
                              color: '#FEFCF9',
                            }}
                            className="flex-1 min-h-[44px] px-3.5 rounded-[10px] active:scale-[0.98] text-xs font-semibold inline-flex items-center justify-center cursor-pointer whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                          >
                            {advanceText}
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))
      )}
    </section>
  );
}
