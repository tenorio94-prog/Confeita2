import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import {
  Cake,
  CaretRight,
  Check,
  CheckCircle,
  CookingPot,
  Copy,
  Kanban,
  ListChecks,
  MagnifyingGlass,
  Plus,
  Rows,
  Tray,
  Warning,
  WhatsappLogo,
} from '@phosphor-icons/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { CountFlow } from '../CurrencyFlow';
import { useConfeitaStore } from '../../store/confeitaStore';
import {
  findOrderProductImage,
  getKanbanAdvanceLabel,
  getNextKanbanStatus,
  getStatusColorTokens,
  hasOpenBalance,
  KANBAN_COLUMNS,
  type KanbanStageStatus,
} from '../../utils/agendaKanban';
import {
  addDaysIso,
  buildProductionList,
  buildWhatsAppHref,
  computeDayCapacity,
  computeMoneyTag,
  formatFriendlyDate,
  formatShortDateParts,
  getOrderBalance,
  getReportedPaidCents,
  type AppOrder,
} from '../../utils/appEngine';
import { detectAllergyAlerts, formatBRL } from '../../utils/confeita';
import {
  buildKitchenPrepSummary,
  buildKitchenPrepWhatsAppText,
  type PrepHorizonDays,
} from '../../utils/kitchenPrep';

interface AgendaViewProps {
  onSelectOrder: (order: AppOrder) => void;
  onNewOrder: () => void;
  onViewModeChange?: (mode: 'list' | 'kanban' | 'prep') => void;
}

type AgendaFilter = 'todos' | 'hoje' | 'amanha' | 'pendentes' | 'saldo';
type AgendaViewMode = 'list' | 'kanban' | 'prep';

export function AgendaView({
  onSelectOrder,
  onNewOrder,
  onViewModeChange,
}: AgendaViewProps) {
  const {
    todayIso,
    profile,
    products,
    orders,
    updateOrderStatus,
    confirmReportedPayments,
    showToast,
  } = useConfeitaStore();

  const prefersReducedMotion = useReducedMotion();
  const [filter, setFilter] = useState<AgendaFilter>('todos');
  const [viewMode, setViewMode] = useState<AgendaViewMode>('list');
  const [prepHorizon, setPrepHorizon] = useState<PrepHorizonDays>(3);
  const [checkedPrepKeys, setCheckedPrepKeys] = useState<Record<string, boolean>>({});
  const [copiedPrepList, setCopiedPrepList] = useState(false);
  const [mobileStage, setMobileStage] = useState<KanbanStageStatus>('Solicitado');
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [productionMode, setProductionMode] = useState(false);

  const effectiveViewMode: AgendaViewMode =
    !productionMode && viewMode === 'kanban'
      ? 'kanban'
      : !productionMode && viewMode === 'prep'
        ? 'prep'
        : 'list';

  useEffect(() => {
    onViewModeChange?.(effectiveViewMode);
  }, [effectiveViewMode, onViewModeChange]);

  useEffect(() => {
    return () => {
      onViewModeChange?.('list');
    };
  }, [onViewModeChange]);

  function selectViewMode(mode: AgendaViewMode) {
    setProductionMode(false);
    setViewMode(mode);
  }

  function togglePrepKey(key: string) {
    setCheckedPrepKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  const tomorrowIso = useMemo(() => addDaysIso(todayIso, 1), [todayIso]);

  // 7-Day Calm Week Strip (Amie-inspired horizontal scroller)
  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const iso = addDaysIso(todayIso, i);
      const cap = computeDayCapacity(iso, orders, profile);
      const pendingCount = orders.filter(
        (o) => o.deliveryDate === iso && o.status === 'Solicitado'
      ).length;
      const parts = formatShortDateParts(iso);
      return { iso, cap, pendingCount, parts, isToday: i === 0 };
    });
  }, [todayIso, orders, profile]);

  const pendingLinkOrders = useMemo(
    () => orders.filter((o) => o.status === 'Solicitado'),
    [orders]
  );

  const pixToVerifyOrders = useMemo(
    () =>
      orders.filter(
        (o) => o.status !== 'Cancelado' && getReportedPaidCents(o) > 0
      ),
    [orders]
  );

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders
      .filter((o) => o.status !== 'Cancelado')
      .filter((o) => {
        if (selectedDay) return o.deliveryDate === selectedDay;
        if (filter === 'hoje') return o.deliveryDate === todayIso;
        if (filter === 'amanha') return o.deliveryDate === tomorrowIso;
        if (filter === 'pendentes') {
          return o.status === 'Solicitado' || getReportedPaidCents(o) > 0;
        }
        if (filter === 'saldo') {
          return hasOpenBalance(o);
        }
        return true;
      })
      .filter((o) => {
        if (!q) return true;
        return (
          o.customerName.toLowerCase().includes(q) ||
          o.productName.toLowerCase().includes(q) ||
          o.code.toLowerCase().includes(q) ||
          o.notes.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const dateCmp = a.deliveryDate.localeCompare(b.deliveryDate);
        return dateCmp !== 0 ? dateCmp : a.time.localeCompare(b.time);
      });
  }, [orders, selectedDay, filter, todayIso, tomorrowIso, search]);

  // Group timeline orders cleanly by day (Amie calm day sections)
  const timelineGroups = useMemo(() => {
    const map = new Map<string, AppOrder[]>();
    for (const order of filteredOrders) {
      const list = map.get(order.deliveryDate) ?? [];
      list.push(order);
      map.set(order.deliveryDate, list);
    }
    return Array.from(map.entries()).map(([date, dayOrders]) => ({
      date,
      label: formatFriendlyDate(date, todayIso),
      orders: dayOrders,
    }));
  }, [filteredOrders, todayIso]);

  const kanbanColumns = useMemo(() => {
    return KANBAN_COLUMNS.map((col) => ({
      ...col,
      orders: filteredOrders.filter((o) => o.status === col.status),
    }));
  }, [filteredOrders]);

  const deliveredInFilterCount = useMemo(
    () => filteredOrders.filter((o) => o.status === 'Entregue').length,
    [filteredOrders]
  );

  const productionGroups = useMemo(
    () => buildProductionList(orders, todayIso),
    [orders, todayIso]
  );

  const kitchenPrepSummary = useMemo(
    () => buildKitchenPrepSummary(orders, todayIso, prepHorizon),
    [orders, todayIso, prepHorizon]
  );

  const prepCheckedSet = useMemo(
    () =>
      new Set(
        Object.entries(checkedPrepKeys)
          .filter(([, checked]) => checked)
          .map(([key]) => key)
      ),
    [checkedPrepKeys]
  );

  const kitchenPrepWhatsAppText = useMemo(
    () =>
      buildKitchenPrepWhatsAppText(
        kitchenPrepSummary,
        profile.atelierName,
        todayIso,
        prepCheckedSet
      ),
    [kitchenPrepSummary, profile.atelierName, todayIso, prepCheckedSet]
  );

  function handleCopyPrepList() {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(kitchenPrepWhatsAppText).catch(() => {});
    }
    setCopiedPrepList(true);
    showToast('Lista de pré-preparo copiada para o WhatsApp.');
    window.setTimeout(() => setCopiedPrepList(false), 1800);
  }

  return (
    <div className="space-y-6">
      {/* Compact Pending Decisions Strip */}
      {(pendingLinkOrders.length > 0 || pixToVerifyOrders.length > 0) && (
        <section
          aria-label="Aguardando sua confirmação"
          className="rounded-2xl bg-[#FFFFFF] border border-[#1F1714]/[0.09] shadow-[0_2px_10px_-4px_rgba(31,23,20,0.08)] overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-[#1F1714]/[0.08] flex items-center justify-between gap-2 bg-[#F5F0E8]/45">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1F1714]">
              <Tray className="w-4 h-4 text-[#C92A4F]" weight="duotone" aria-hidden="true" />
              <span>Aguardando sua confirmação</span>
            </div>
            <span className="text-xs font-semibold text-[#887B73] tabular-nums">
              <CountFlow value={pendingLinkOrders.length + pixToVerifyOrders.length} />
            </span>
          </div>

          <div className="divide-y divide-[#1F1714]/[0.07]">
            {pendingLinkOrders.map((order) => (
              <div
                key={`req-${order.id}`}
                className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <button
                  type="button"
                  onClick={() => onSelectOrder(order)}
                  className="text-left min-w-0 cursor-pointer space-y-0.5"
                >
                  <p className="text-xs font-medium text-[#5C504A] tabular-nums">
                    <span className="font-bold text-[#C92A4F]">Novo pelo link</span>
                    {' · '}
                    {formatFriendlyDate(order.deliveryDate, todayIso)} às {order.time}
                  </p>
                  <p className="text-sm font-bold text-[#1F1714] truncate">
                    {order.customerName} — {order.productName}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => updateOrderStatus(order.id, 'Confirmado')}
                  className="min-h-[44px] sm:min-h-[38px] px-3.5 rounded-[10px] bg-[#1F1714] hover:bg-[#332722] text-[#FEFCF9] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                >
                  <Check className="w-3.5 h-3.5" weight="bold" />
                  <span>Aceitar</span>
                </button>
              </div>
            ))}

            {pixToVerifyOrders.map((order) => {
              const reported = getReportedPaidCents(order);
              return (
                <div
                  key={`pix-${order.id}`}
                  className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FEF3C7]/35"
                >
                  <button
                    type="button"
                    onClick={() => onSelectOrder(order)}
                    className="text-left min-w-0 cursor-pointer space-y-0.5"
                  >
                    <p className="text-xs font-medium tabular-nums">
                      <span className="font-bold text-[#B45309]">Pix a conferir</span>
                      {' · '}
                      <span className="font-bold text-[#92400E]">{formatBRL(reported)}</span>
                    </p>
                    <p className="text-sm font-bold text-[#1F1714] truncate">
                      {order.customerName} · {order.productName}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => confirmReportedPayments(order.id)}
                    className="min-h-[44px] sm:min-h-[38px] px-3.5 rounded-[10px] bg-[#1E6B52] hover:bg-[#16523F] text-[#FEFCF9] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                  >
                    <CheckCircle className="w-3.5 h-3.5" weight="bold" />
                    <span>Conferir Pix</span>
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Print 3 Reference: Calm Horizontal Week Strip with Oven Capacity */}
      <section aria-label="Calendário e capacidade do forno da semana" className="space-y-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-xs font-semibold text-[#5C504A] tabular-nums">
            Forno nos próximos 7 dias · {profile.dailyLimit} vagas/dia
          </p>
          {selectedDay && (
            <button
              type="button"
              onClick={() => setSelectedDay(null)}
              className="text-xs font-semibold text-[#C92A4F] hover:underline cursor-pointer"
            >
              Ver semana toda
            </button>
          )}
        </div>

        <div className="flex sm:grid sm:grid-cols-7 gap-2 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
          {weekDays.map(({ iso, cap, pendingCount, parts, isToday }) => {
            const active = selectedDay === iso;
            const pct = cap.closed
              ? 0
              : Math.min(100, Math.round((cap.booked / cap.limit) * 100));

            return (
              <button
                key={iso}
                type="button"
                onClick={() => setSelectedDay(active ? null : iso)}
                className={`shrink-0 min-w-[82px] sm:min-w-0 rounded-xl px-2.5 py-2.5 text-left border transition-all cursor-pointer space-y-2 ${
                  active
                    ? 'bg-[#1F1714] text-[#FEFCF9] border-[#1F1714] shadow-[0_6px_16px_-6px_rgba(31,23,20,0.3)]'
                    : cap.closed
                      ? 'bg-[#EDE6DA]/70 text-[#887B73] border-[#1F1714]/[0.06]'
                      : 'bg-[#FFFFFF] text-[#1F1714] border-[#1F1714]/[0.09] shadow-[0_2px_8px_-4px_rgba(31,23,20,0.07)] hover:border-[#1F1714]/30'
                }`}
              >
                <div className="flex items-baseline justify-between gap-1">
                  <span
                    className={`text-xs font-semibold ${
                      active ? 'text-[#FEFCF9]/80' : isToday ? 'text-[#C92A4F] font-bold' : 'text-[#5C504A]'
                    }`}
                  >
                    {isToday ? 'Hoje' : parts.weekday}
                  </span>
                  <span className="text-xs font-bold tabular-nums">{parts.dayNum}</span>
                </div>

                {cap.closed ? (
                  <p className="text-xs font-medium">Folga</p>
                ) : (
                  <div className="space-y-1">
                    <div className="text-xs font-bold tabular-nums flex items-center justify-between gap-1">
                      <span>
                        <CountFlow value={cap.booked} />/{cap.limit}
                      </span>
                      {cap.full && !active ? (
                        <span className="text-[11px] font-bold text-[#C92A4F]">Lotado</span>
                      ) : pendingCount > 0 ? (
                        <span
                          data-testid={`day-pending-${iso}`}
                          className={`text-[11px] font-bold whitespace-nowrap ${
                            active ? 'text-[#F6C8D2]' : 'text-[#C92A4F]'
                          }`}
                        >
                          +{pendingCount} pend.
                        </span>
                      ) : null}
                    </div>
                    <div
                      className={`h-1.5 rounded-full overflow-hidden ${
                        active ? 'bg-[#FEFCF9]/20' : 'bg-[#F0E9DD]'
                      }`}
                    >
                      <div
                        style={{ width: `${pct}%` }}
                        className={`h-full rounded-full transition-all duration-300 ${
                          active
                            ? 'bg-[#FEFCF9]'
                            : cap.full || pct > 90
                              ? 'bg-[#C92A4F]'
                              : pct > 65
                                ? 'bg-[#B45309]'
                                : 'bg-[#1E6B52]'
                        }`}
                      />
                    </div>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Controls Bar: View Switcher (Lista | Por etapa), Production, Search & Quick Filters */}
      <div className="rounded-2xl bg-[#FFFFFF] border border-[#1F1714]/[0.08] shadow-[0_2px_10px_-4px_rgba(31,23,20,0.08)] p-3 space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="tablist"
              aria-label="Modo de visualização da agenda"
              className="inline-flex items-center p-1 rounded-[11px] bg-[#F6F1E9] border border-[#1F1714]/[0.08]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={!productionMode && viewMode === 'list'}
                onClick={() => selectViewMode('list')}
                className={`min-h-[32px] px-3 rounded-[8px] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  !productionMode && viewMode === 'list'
                    ? 'bg-[#FFFFFF] text-[#1F1714] shadow-[0_1px_3px_rgba(31,23,20,0.1)]'
                    : 'text-[#5C504A] hover:text-[#1F1714]'
                }`}
              >
                <Rows className="w-3.5 h-3.5" weight="bold" aria-hidden="true" />
                <span>Lista</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={!productionMode && viewMode === 'kanban'}
                onClick={() => selectViewMode('kanban')}
                className={`min-h-[32px] px-3 rounded-[8px] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  !productionMode && viewMode === 'kanban'
                    ? 'bg-[#FFFFFF] text-[#1F1714] shadow-[0_1px_3px_rgba(31,23,20,0.1)]'
                    : 'text-[#5C504A] hover:text-[#1F1714]'
                }`}
              >
                <Kanban className="w-3.5 h-3.5" weight="bold" aria-hidden="true" />
                <span>Por etapa</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={!productionMode && viewMode === 'prep'}
                onClick={() => selectViewMode('prep')}
                data-testid="agenda-tab-prep"
                className={`min-h-[32px] px-3 rounded-[8px] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  !productionMode && viewMode === 'prep'
                    ? 'bg-[#FFFFFF] text-[#1F1714] shadow-[0_1px_3px_rgba(31,23,20,0.1)]'
                    : 'text-[#5C504A] hover:text-[#1F1714]'
                }`}
              >
                <CookingPot className="w-3.5 h-3.5" weight="bold" aria-hidden="true" />
                <span>Pré-preparo</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setProductionMode((v) => !v)}
              className={`min-h-[40px] px-3.5 rounded-[10px] text-xs font-semibold border inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                productionMode
                  ? 'bg-[#C92A4F] text-[#FEFCF9] border-[#C92A4F]'
                  : 'bg-[#FEFCF9] text-[#1F1714] border-[#1F1714]/[0.12] hover:border-[#1F1714]/35'
              }`}
            >
              <ListChecks className="w-4 h-4" aria-hidden="true" />
              <span>Produção</span>
            </button>
          </div>

          <div className="relative w-full sm:w-64">
            <MagnifyingGlass
              className="w-4 h-4 text-[#887B73] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar cliente ou bolo"
              className="w-full min-h-[40px] pl-9 pr-3.5 rounded-[10px] bg-[#FEFCF9] border border-[#1F1714]/[0.1] text-xs text-[#1F1714] placeholder:text-[#887B73] focus:outline-none focus:border-[#1F1714]"
            />
          </div>
        </div>

        {viewMode !== 'prep' && (
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'todos', label: 'Todos' },
                { id: 'hoje', label: 'Hoje' },
                { id: 'amanha', label: 'Amanhã' },
                { id: 'pendentes', label: 'Pendentes' },
                { id: 'saldo', label: 'Saldo em aberto' },
              ] as const
            ).map((tab) => {
              const active = !productionMode && !selectedDay && filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setProductionMode(false);
                    setSelectedDay(null);
                    setFilter(tab.id);
                  }}
                  className={`min-h-[34px] px-3 rounded-[9px] text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#1F1714] text-[#FEFCF9] border-[#1F1714]'
                      : 'bg-[#FEFCF9] text-[#5C504A] border-[#1F1714]/[0.09] hover:border-[#1F1714]/30 hover:text-[#1F1714]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main Feed: Production List OR Amie-Inspired Calm Timeline */}
      {productionMode ? (
        <section aria-label="Lista de produção da cozinha" className="space-y-4 pb-32">
          {productionGroups.length === 0 ? (
            <div className="rounded-2xl bg-[#FFFFFF] border border-[#1F1714]/[0.09] shadow-[0_2px_10px_-4px_rgba(31,23,20,0.08)] p-10 text-center space-y-2">
              <p className="font-display text-xl font-bold text-[#1F1714]">
                Nenhum doce na fila de produção
              </p>
              <p className="text-sm font-medium text-[#5C504A]">
                Novas encomendas aparecem aqui, agrupadas por data. Pra começar, lance uma em “Novo pedido”.
              </p>
            </div>
          ) : (
            productionGroups.map((group) => (
              <div
                key={group.date}
                className="rounded-2xl bg-[#FFFFFF] border border-[#1F1714]/[0.09] shadow-[0_2px_10px_-4px_rgba(31,23,20,0.08)] overflow-hidden"
              >
                <div className="px-4 py-3 bg-[#F5F0E8]/60 border-b border-[#1F1714]/[0.08] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <h3 className="font-display text-base font-bold text-[#1F1714]">
                    {formatFriendlyDate(group.date, todayIso)}
                  </h3>
                  <div className="flex items-center gap-2 tabular-nums text-[#5C504A]">
                    <span className="font-semibold">
                      {group.totalItems} {group.totalItems === 1 ? 'item' : 'itens'}
                    </span>
                    {group.allergyCount > 0 && (
                      <span className="font-bold text-[#B91C1C]">
                        · {group.allergyCount} com alergia
                      </span>
                    )}
                  </div>
                </div>

                <div className="divide-y divide-[#1F1714]/[0.07]">
                  {group.orders.map((order) => {
                    const allergies = detectAllergyAlerts(order.notes);
                    const isReady = order.status === 'Pronto';
                    return (
                      <div
                        key={order.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <p className="text-xs font-medium text-[#5C504A] tabular-nums">
                            <span className="font-bold text-[#1F1714]">{order.time}</span>
                            {' · '}
                            <span className="font-semibold text-[#1F1714]">{order.customerName}</span>
                            {' · '}
                            {order.fulfillment}
                          </p>
                          <p className="font-display text-base font-semibold text-[#1F1714]">
                            {order.productName} · {order.sizeLabel}
                          </p>
                          {(order.batter || order.filling) && (
                            <p className="text-xs font-medium text-[#5C504A]">
                              {[order.batter, order.filling].filter(Boolean).join(' · ')}
                            </p>
                          )}
                          {allergies.length > 0 && (
                            <p className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-[#FEE2E2] text-[#B91C1C] text-xs font-semibold mt-1">
                              <Warning className="w-3.5 h-3.5 shrink-0" weight="fill" />
                              <span>Alergia: {allergies.join(', ')}</span>
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              updateOrderStatus(
                                order.id,
                                isReady ? 'Em produção' : 'Pronto'
                              )
                            }
                            className={`min-h-[38px] px-3.5 rounded-[10px] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                              isReady
                                ? 'bg-[#E7F3EE] text-[#1E6B52]'
                                : 'bg-[#1F1714] text-[#FEFCF9]'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" weight="bold" />
                            <span>{isReady ? 'Pronto' : 'Marcar pronto'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onSelectOrder(order)}
                            className="min-h-[38px] px-3 rounded-[10px] bg-[#F5F0E8] text-[#5C504A] hover:text-[#1F1714] text-xs font-semibold cursor-pointer"
                          >
                            Ficha
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </section>
      ) : viewMode === 'prep' ? (
        <section
          aria-label="Pré-preparo da semana"
          data-testid="agenda-prep-section"
          className="space-y-4 pb-32"
        >
          {/* Horizon Switcher + Consolidated Totals + Copy List */}
          <div className="rounded-2xl bg-[#FFFFFF] border border-[#1F1714]/[0.09] shadow-[0_2px_10px_-4px_rgba(31,23,20,0.08)] p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h2 className="font-display text-lg font-bold text-[#1F1714]">
                  Pré-preparo e lista de compras
                </h2>
                <p className="text-xs font-medium text-[#5C504A] tabular-nums">
                  {kitchenPrepSummary.activeOrdersCount}{' '}
                  {kitchenPrepSummary.activeOrdersCount === 1
                    ? 'produção confirmada'
                    : 'produções confirmadas'}{' '}
                  · Saldo previsto a receber:{' '}
                  <strong className="text-[#1F1714]">
                    {formatBRL(kitchenPrepSummary.receivableCents)}
                  </strong>
                </p>
              </div>

              <div
                role="tablist"
                aria-label="Período de pré-preparo"
                className="inline-flex items-center p-1 rounded-[10px] bg-[#F6F1E9] border border-[#1F1714]/[0.08] self-start sm:self-auto"
              >
                {([3, 7] as const).map((days) => {
                  const active = prepHorizon === days;
                  return (
                    <button
                      key={days}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setPrepHorizon(days)}
                      className={`min-h-[34px] px-3 rounded-[8px] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#FFFFFF] text-[#1F1714] shadow-[0_1px_3px_rgba(31,23,20,0.1)]'
                          : 'text-[#5C504A] hover:text-[#1F1714]'
                      }`}
                    >
                      Próximos {days} dias
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#1F1714]/[0.07]">
              <button
                type="button"
                onClick={handleCopyPrepList}
                data-testid="prep-copy-whatsapp-btn"
                className="min-h-[42px] px-4 rounded-[10px] bg-[#1F1714] hover:bg-[#332722] text-[#FEFCF9] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                {copiedPrepList ? (
                  <Check className="w-4 h-4 text-[#E7F3EE]" weight="bold" aria-hidden="true" />
                ) : (
                  <Copy className="w-4 h-4" weight="bold" aria-hidden="true" />
                )}
                <span>
                  {copiedPrepList ? 'Lista copiada!' : 'Copiar lista pro WhatsApp'}
                </span>
              </button>

              <a
                href={buildWhatsAppHref(profile.whatsapp, kitchenPrepWhatsAppText)}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[42px] px-4 rounded-[10px] bg-[#E7F3EE] hover:bg-[#1E6B52] text-[#1E6B52] hover:text-[#FEFCF9] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <WhatsappLogo className="w-4 h-4" weight="fill" aria-hidden="true" />
                <span>Mandar no WhatsApp</span>
              </a>
            </div>
          </div>

          {/* Highlighted Allergies Block for the Period */}
          {kitchenPrepSummary.allergyNotices.length > 0 && (
            <div
              data-testid="prep-allergy-alert"
              className="rounded-2xl bg-[#FEE2E2]/80 border border-[#B91C1C]/20 p-4 space-y-2.5"
            >
              <div className="flex items-center gap-2 text-xs font-bold text-[#B91C1C]">
                <Warning className="w-4 h-4 shrink-0" weight="fill" aria-hidden="true" />
                <span>
                  Atenção às restrições alimentares nos próximos {prepHorizon} dias (
                  {kitchenPrepSummary.allergyNotices.length})
                </span>
              </div>
              <ul className="space-y-1.5">
                {kitchenPrepSummary.allergyNotices.map((notice) => (
                  <li
                    key={notice.orderId}
                    className="text-xs font-semibold text-[#7F1D1D] flex flex-wrap items-center justify-between gap-2 bg-[#FFFFFF]/75 rounded-[10px] px-3 py-2 tabular-nums"
                  >
                    <span>
                      <strong className="text-[#B91C1C]">
                        {notice.allergies.join(', ')}
                      </strong>
                      {' · '}
                      {notice.customerName} ({notice.productName})
                    </span>
                    <span className="text-[#991B1B] font-semibold">
                      {formatFriendlyDate(notice.deliveryDate, todayIso)} · {notice.time}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Pending Solicitado Notice */}
          {kitchenPrepSummary.pendingOrdersCount > 0 && (
            <div className="rounded-2xl bg-[#FEF3C7]/65 border border-[#B45309]/20 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#92400E] tabular-nums">
                + {kitchenPrepSummary.pendingOrdersCount}{' '}
                {kitchenPrepSummary.pendingOrdersCount === 1
                  ? 'encomenda em Solicitado ainda aguardando sua confirmação/sinal neste período.'
                  : 'encomendas em Solicitado ainda aguardando sua confirmação/sinal neste período.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setViewMode('list');
                  setFilter('pendentes');
                }}
                className="min-h-[36px] px-3 rounded-[9px] bg-[#FFFFFF] border border-[#B45309]/25 text-xs font-semibold text-[#92400E] hover:bg-[#FEF3C7] cursor-pointer whitespace-nowrap self-start sm:self-auto"
              >
                Revisar pendentes
              </button>
            </div>
          )}

          {/* Consolidated Product + Size Checklist */}
          {kitchenPrepSummary.groups.length === 0 ? (
            <div className="rounded-2xl bg-[#FFFFFF] border border-[#1F1714]/[0.09] shadow-[0_2px_10px_-4px_rgba(31,23,20,0.08)] p-10 text-center space-y-2">
              <p className="font-display text-xl font-bold text-[#1F1714]">
                Nenhuma produção confirmada nos próximos {prepHorizon} dias
              </p>
              <p className="text-sm font-medium text-[#5C504A]">
                Assim que você confirmar encomendas na agenda, os totais por sabor e tamanho aparecem somados aqui.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#FFFFFF] border border-[#1F1714]/[0.09] shadow-[0_2px_10px_-4px_rgba(31,23,20,0.08)] divide-y divide-[#1F1714]/[0.07] overflow-hidden">
              {kitchenPrepSummary.groups.map((group) => {
                const checked = Boolean(checkedPrepKeys[group.key]);
                return (
                  <label
                    key={group.key}
                    className={`p-4 flex items-start gap-3.5 cursor-pointer transition-colors ${
                      checked ? 'bg-[#F5F0E8]/50' : 'hover:bg-[#FEFCF9]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => togglePrepKey(group.key)}
                      className="mt-0.5 w-5 h-5 rounded-[6px] accent-[#1E6B52] shrink-0 cursor-pointer"
                    />
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p
                          className={`font-display text-base font-semibold tabular-nums ${
                            checked
                              ? 'line-through text-[#887B73]'
                              : 'text-[#1F1714]'
                          }`}
                        >
                          <span className="text-[#C92A4F] font-bold">
                            {group.quantity}×
                          </span>{' '}
                          {group.productName}{' '}
                          <span className="font-sans text-xs font-semibold text-[#5C504A]">
                            · {group.sizeLabel}
                          </span>
                        </p>
                        {group.hasAllergy && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FEE2E2] text-[#B91C1C] text-xs font-semibold">
                            <Warning className="w-3 h-3" weight="fill" aria-hidden="true" />
                            <span>Com restrição</span>
                          </span>
                        )}
                      </div>
                      {(group.batters.length > 0 || group.fillings.length > 0) && (
                        <p className="text-xs font-medium text-[#5C504A]">
                          {[
                            group.batters.length > 0
                              ? `Massas: ${group.batters.join(', ')}`
                              : null,
                            group.fillings.length > 0
                              ? `Recheios: ${group.fillings.join(', ')}`
                              : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                    </div>
                  </label>
                );
              })}
            </div>
          )}
        </section>
      ) : viewMode === 'kanban' ? (
        <section aria-label="Quadro de encomendas por etapa" className="space-y-4 pb-32">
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
                  onClick={() => setMobileStage(col.status)}
                  style={
                    active
                      ? {
                          backgroundColor: col.badgeBg,
                          color: col.badgeText,
                          borderColor: col.accentColor,
                        }
                      : undefined
                  }
                  className={`min-h-[40px] px-3 rounded-[11px] border text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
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
                              prefersReducedMotion={Boolean(prefersReducedMotion)}
                              onOpen={() => onSelectOrder(order)}
                              onAdvance={(next) => updateOrderStatus(order.id, next)}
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
                            prefersReducedMotion={Boolean(prefersReducedMotion)}
                            onOpen={() => onSelectOrder(order)}
                            onAdvance={(next) => updateOrderStatus(order.id, next)}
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
      ) : (
        <section aria-label="Lista de encomendas por dia" className="space-y-6 pb-32">
          {timelineGroups.length === 0 ? (
            <div className="rounded-2xl bg-[#FFFFFF] border border-[#1F1714]/[0.09] shadow-[0_2px_10px_-4px_rgba(31,23,20,0.08)] p-10 text-center space-y-4">
              <div className="space-y-1">
                <p className="font-display text-xl font-bold text-[#1F1714]">
                  Nenhuma encomenda nesse filtro
                </p>
                <p className="text-sm font-medium text-[#5C504A]">
                  Limpe o filtro de data ou lance uma nova comanda agora.
                </p>
              </div>
              <button
                type="button"
                onClick={onNewOrder}
                className="min-h-[44px] px-5 rounded-[10px] bg-[#C92A4F] hover:bg-[#AD2041] text-[#FEFCF9] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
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
                  <span className="h-px flex-1 bg-[#1F1714]/[0.09]" aria-hidden="true" />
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
                    const isDone =
                      order.status === 'Pronto' || order.status === 'Entregue';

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
                          className="flex-1 min-w-0 rounded-xl bg-[#FFFFFF] border border-[#1F1714]/[0.08] border-l-[3.5px] shadow-[0_2px_10px_-4px_rgba(31,23,20,0.08)] hover:border-[#1F1714]/20 hover:shadow-[0_6px_16px_-6px_rgba(31,23,20,0.12)] transition-all p-3.5 sm:p-4 flex flex-col gap-2.5"
                        >
                          <div className="flex items-start gap-3">
                            {/* Amie-inspired quick check toggle */}
                            <button
                              type="button"
                              onClick={() =>
                                updateOrderStatus(
                                  order.id,
                                  isDone ? 'Em produção' : 'Pronto'
                                )
                              }
                              aria-label={
                                isDone
                                  ? `Voltar ${order.customerName} para produção`
                                  : `Marcar ${order.customerName} como pronto`
                              }
                              className={`mt-0.5 w-5 h-5 rounded-[6px] border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                                isDone
                                  ? 'bg-[#1E6B52] border-[#1E6B52] text-[#FEFCF9]'
                                  : 'border-[#1F1714]/25 bg-[#FEFCF9] hover:border-[#1F1714]'
                              }`}
                            >
                              {isDone && <Check className="w-3 h-3" weight="bold" />}
                            </button>

                            <button
                              type="button"
                              onClick={() => onSelectOrder(order)}
                              aria-label={`Abrir encomenda de ${order.customerName} — ${order.productName}`}
                              className="flex-1 min-w-0 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-2 cursor-pointer group"
                            >
                              <div className="min-w-0 space-y-1">
                                <h3
                                  className={`font-display text-base font-semibold group-hover:text-[#C92A4F] transition-colors truncate ${
                                    isDone
                                      ? 'line-through text-[#887B73]'
                                      : 'text-[#1F1714]'
                                  }`}
                                >
                                  {order.customerName}{' '}
                                  <span className="font-sans text-xs font-medium text-[#5C504A]">
                                    — {order.productName} · {order.sizeLabel}
                                  </span>
                                </h3>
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
                                  <span aria-hidden="true">·</span>
                                  <span
                                    className={`font-semibold ${
                                      moneyTag.kind === 'paid' || moneyTag.kind === 'partial'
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
                            <div className="pl-8">
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-[#FEE2E2] text-[#B91C1C] text-xs font-semibold">
                                <Warning className="w-3.5 h-3.5 shrink-0" weight="fill" />
                                <span>Restrição alimentar: {allergies.join(', ')}</span>
                              </span>
                            </div>
                          )}

                          {/* Mobile 1-Thumb Quick Action Row (< 768px, >= 44px touch targets) */}
                          {(() => {
                            const hasPixToCheck = getReportedPaidCents(order) > 0;
                            const nextStage = getNextKanbanStatus(order.status);
                            const advanceText = getKanbanAdvanceLabel(order.status);
                            return (
                              <div className="md:hidden pt-2 border-t border-[#1F1714]/[0.07] flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => onSelectOrder(order)}
                                  className="min-h-[44px] px-3.5 rounded-[10px] bg-[#F5F0E8] hover:bg-[#EBE3D7] text-[#1F1714] text-xs font-semibold inline-flex items-center justify-center cursor-pointer whitespace-nowrap"
                                >
                                  Abrir
                                </button>
                                {hasPixToCheck ? (
                                  <button
                                    type="button"
                                    onClick={() => confirmReportedPayments(order.id)}
                                    className="flex-1 min-h-[44px] px-3.5 rounded-[10px] bg-[#1E6B52] hover:bg-[#16523F] text-[#FEFCF9] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                                  >
                                    <CheckCircle className="w-4 h-4" weight="bold" aria-hidden="true" />
                                    <span>Conferir Pix</span>
                                  </button>
                                ) : order.status === 'Solicitado' ? (
                                  <button
                                    type="button"
                                    onClick={() => updateOrderStatus(order.id, 'Confirmado')}
                                    className="flex-1 min-h-[44px] px-3.5 rounded-[10px] bg-[#1F1714] hover:bg-[#332722] text-[#FEFCF9] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                                  >
                                    <Check className="w-4 h-4" weight="bold" aria-hidden="true" />
                                    <span>Aceitar pedido</span>
                                  </button>
                                ) : nextStage ? (
                                  <button
                                    type="button"
                                    onClick={() => updateOrderStatus(order.id, nextStage)}
                                    style={{
                                      backgroundColor: statusTokens.buttonHoverBg,
                                      color: '#FEFCF9',
                                    }}
                                    className="flex-1 min-h-[44px] px-3.5 rounded-[10px] text-xs font-semibold inline-flex items-center justify-center cursor-pointer whitespace-nowrap"
                                  >
                                    {advanceText}
                                  </button>
                                ) : null}
                              </div>
                            );
                          })()}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </section>
      )}
    </div>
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
      className="rounded-[14px] bg-[#FFFFFF] border border-[#1F1714]/[0.08] shadow-[0_4px_14px_-6px_rgba(31,23,20,0.12)] hover:border-[#1F1714]/20 hover:shadow-[0_8px_20px_-8px_rgba(31,23,20,0.16)] transition-all p-3 space-y-2.5"
    >
      {/* Top Row: Friendly Date & Time + Fulfillment */}
      <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
        <span className="font-semibold text-[#5C504A] truncate">
          {formatFriendlyDate(order.deliveryDate, todayIso)} · {order.time}
        </span>
        <span className="font-medium text-[#5C504A] shrink-0">{order.fulfillment}</span>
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
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-[#FEE2E2] text-[#B91C1C] text-xs font-semibold max-w-full">
          <Warning className="w-3.5 h-3.5 shrink-0" weight="fill" aria-hidden="true" />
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
            className="min-h-[34px] px-2.5 rounded-[9px] bg-[#F6F1E9] hover:bg-[#EAE1D4] text-[#1F1714] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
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
              className="kanban-stage-btn min-h-[34px] px-2.5 rounded-[9px] text-xs font-semibold inline-flex items-center justify-center cursor-pointer whitespace-nowrap"
            >
              {advanceLabel}
            </button>
          )}
        </div>
      </div>
    </motion.article>
  );
}

