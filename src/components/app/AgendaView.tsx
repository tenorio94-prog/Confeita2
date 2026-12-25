import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle,
  CookingPot,
  Kanban,
  ListChecks,
  MagnifyingGlass,
  Rows,
  Tray,
  Warning,
} from '@phosphor-icons/react';
import { motion, useReducedMotion } from 'motion/react';
import { CountFlow } from '../CurrencyFlow';
import { AgendaKanbanView } from './agenda/AgendaKanbanView';
import { AgendaListView } from './agenda/AgendaListView';
import { AgendaPrepView } from './agenda/AgendaPrepView';
import { OvenThermometerBar } from './agenda/OvenThermometerBar';
import { useConfeitaStore } from '../../store/confeitaStore';
import {
  hasOpenBalance,
  KANBAN_COLUMNS,
  type KanbanStageStatus,
} from '../../utils/agendaKanban';
import {
  addDaysIso,
  buildProductionList,
  computeDayCapacity,
  formatFriendlyDate,
  formatShortDateParts,
  getReportedPaidCents,
  type AppOrder,
} from '../../utils/appEngine';
import { detectAllergyAlerts, formatBRL } from '../../utils/confeita';
import {
  buildKitchenPrepSummary,
  buildKitchenPrepWhatsAppText,
  type PrepHorizonDays,
} from '../../utils/kitchenPrep';
import { PITANGA_CHIP_SPRING } from '../../utils/pitangaUi';

interface AgendaViewProps {
  onSelectOrder: (order: AppOrder) => void;
  onNewOrder: () => void;
  onViewModeChange?: (mode: 'list' | 'kanban' | 'prep') => void;
}

type AgendaFilter = 'todos' | 'hoje' | 'amanha' | 'pendentes' | 'saldo';
type AgendaViewMode = 'list' | 'kanban' | 'prep';

const VIEW_MODE_TABS: Array<{
  id: AgendaViewMode;
  label: string;
  icon: typeof Rows;
  testId?: string;
}> = [
  { id: 'list', label: 'Lista', icon: Rows },
  { id: 'kanban', label: 'Por etapa', icon: Kanban },
  { id: 'prep', label: 'Pré-preparo', icon: CookingPot, testId: 'agenda-tab-prep' },
];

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

  const prefersReducedMotion = Boolean(useReducedMotion());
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

  const hasActiveFilter = Boolean(
    selectedDay || filter !== 'todos' || search.trim().length > 0
  );

  return (
    <div className="space-y-6">
      {/* Compact Pending Decisions Strip */}
      {(pendingLinkOrders.length > 0 || pixToVerifyOrders.length > 0) && (
        <section
          aria-label="Aguardando sua confirmação"
          className="rounded-[18px] bg-[#FFFFFF] border border-[#1F1714]/[0.09] confeita-card-surface overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-[#1F1714]/[0.08] flex items-center justify-between gap-2 bg-[#F5F0E8]/45">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1F1714]">
              <Tray
                className="w-4 h-4 text-[#C92A4F]"
                weight="duotone"
                aria-hidden="true"
              />
              <span>Aguardando sua confirmação</span>
            </div>
            <span className="text-xs font-semibold text-[#887B73] tabular-nums">
              <CountFlow
                value={pendingLinkOrders.length + pixToVerifyOrders.length}
              />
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
                    <span className="font-bold text-[#C92A4F]">
                      Novo pelo link
                    </span>
                    {' · '}
                    {formatFriendlyDate(order.deliveryDate, todayIso)} às{' '}
                    {order.time}
                  </p>
                  <p className="text-sm font-bold text-[#1F1714] truncate">
                    {order.customerName} — {order.productName}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => updateOrderStatus(order.id, 'Confirmado')}
                  className="min-h-[44px] sm:min-h-[38px] px-3.5 rounded-[10px] bg-[#1F1714] hover:bg-[#332722] active:scale-[0.98] text-[#FEFCF9] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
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
                      <span className="font-bold text-[#B45309]">
                        Pix a conferir
                      </span>
                      {' · '}
                      <span className="font-bold text-[#92400E]">
                        {formatBRL(reported)}
                      </span>
                    </p>
                    <p className="text-sm font-bold text-[#1F1714] truncate">
                      {order.customerName} · {order.productName}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => confirmReportedPayments(order.id)}
                    className="min-h-[44px] sm:min-h-[38px] px-3.5 rounded-[10px] bg-[#1E6B52] hover:bg-[#16523F] active:scale-[0.98] text-[#FEFCF9] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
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

      {/* 7-Day Oven Capacity Strip */}
      <OvenThermometerBar
        dailyLimit={profile.dailyLimit}
        weekDays={weekDays}
        selectedDay={selectedDay}
        onSelectDay={setSelectedDay}
      />

      {/* Controls Bar: Sliding View Switcher, Production, Search & Quick Filters */}
      <div className="rounded-[18px] bg-[#FFFFFF] border border-[#1F1714]/[0.08] confeita-card-surface p-3 space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="tablist"
              aria-label="Modo de visualização da agenda"
              className="inline-flex items-center p-1 rounded-[14px] bg-[#F6F1E9] border border-[#1F1714]/[0.08]"
            >
              {VIEW_MODE_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = !productionMode && viewMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-testid={tab.testId}
                    onClick={() => selectViewMode(tab.id)}
                    className={`relative min-h-[32px] px-3 rounded-[10px] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 ${
                      active
                        ? 'text-[#1F1714]'
                        : 'text-[#5C504A] hover:text-[#1F1714]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="agenda-mode-pill"
                        transition={
                          prefersReducedMotion
                            ? { duration: 0 }
                            : PITANGA_CHIP_SPRING
                        }
                        className="absolute inset-0 rounded-[10px] bg-[#FFFFFF] shadow-[0_1px_3px_rgba(31,23,20,0.1)]"
                        aria-hidden="true"
                      />
                    )}
                    <Icon
                      className="relative z-10 w-3.5 h-3.5"
                      weight="bold"
                      aria-hidden="true"
                    />
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setProductionMode((v) => !v)}
              className={`min-h-[40px] px-3.5 rounded-[10px] text-xs font-semibold border inline-flex items-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 ${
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
              className="w-full min-h-[40px] pl-9 pr-3.5 rounded-[10px] bg-[#FEFCF9] border border-[#1F1714]/[0.1] text-xs text-[#1F1714] placeholder:text-[#887B73] focus:outline-none focus:border-[#1F1714] focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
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
              const active =
                !productionMode && !selectedDay && filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setProductionMode(false);
                    setSelectedDay(null);
                    setFilter(tab.id);
                  }}
                  className={`min-h-[34px] px-3.5 rounded-full text-xs font-semibold border transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 ${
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

      {/* Main Feed */}
      {productionMode ? (
        <section
          aria-label="Lista de produção da cozinha"
          className="space-y-4 pb-12"
        >
          {productionGroups.length === 0 ? (
            <div className="rounded-[18px] bg-[#FFFFFF] border border-[#1F1714]/[0.09] confeita-card-surface p-10 text-center space-y-3">
              <div
                aria-hidden="true"
                className="w-14 h-14 mx-auto rounded-full bg-[#F5F0E8] border border-[#1F1714]/[0.07] flex items-center justify-center text-[#C92A4F]"
              >
                <ListChecks className="w-7 h-7" weight="duotone" />
              </div>
              <div className="space-y-1 max-w-sm mx-auto">
                <p className="font-display text-xl font-bold text-[#1F1714]">
                  Forno descansando por hoje — tudo entregue.
                </p>
                <p className="text-sm font-medium text-[#5C504A]">
                  Novas encomendas aparecem aqui, agrupadas por data. Pra começar, lance uma em “Novo pedido”.
                </p>
              </div>
            </div>
          ) : (
            productionGroups.map((group) => (
              <div
                key={group.date}
                className="rounded-[18px] bg-[#FFFFFF] border border-[#1F1714]/[0.09] confeita-card-surface overflow-hidden"
              >
                <div className="px-4 py-3 bg-[#F5F0E8]/60 border-b border-[#1F1714]/[0.08] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <h3 className="font-display text-base font-bold text-[#1F1714]">
                    {formatFriendlyDate(group.date, todayIso)}
                  </h3>
                  <div className="flex items-center gap-2 tabular-nums text-[#5C504A]">
                    <span className="font-semibold">
                      {group.totalItems}{' '}
                      {group.totalItems === 1 ? 'item' : 'itens'}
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
                            <span className="font-bold text-[#1F1714]">
                              {order.time}
                            </span>
                            {' · '}
                            <span className="font-semibold text-[#1F1714]">
                              {order.customerName}
                            </span>
                            {' · '}
                            {order.fulfillment}
                          </p>
                          <p className="font-display text-base font-semibold text-[#1F1714]">
                            {order.productName} · {order.sizeLabel}
                          </p>
                          {(order.batter || order.filling) && (
                            <p className="text-xs font-medium text-[#5C504A]">
                              {[order.batter, order.filling]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                          )}
                          {allergies.length > 0 && (
                            <p className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FEE2E2] text-[#B91C1C] text-xs font-semibold mt-1">
                              <Warning
                                className="w-3.5 h-3.5 shrink-0"
                                weight="fill"
                              />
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
                            className={`min-h-[38px] px-3.5 rounded-[10px] text-xs font-semibold inline-flex items-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 ${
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
                            className="min-h-[38px] px-3 rounded-[10px] bg-[#F5F0E8] text-[#5C504A] hover:text-[#1F1714] active:scale-[0.98] text-xs font-semibold cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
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
        <AgendaPrepView
          summary={kitchenPrepSummary}
          prepHorizon={prepHorizon}
          onChangeHorizon={setPrepHorizon}
          checkedPrepKeys={checkedPrepKeys}
          onTogglePrepKey={togglePrepKey}
          copiedPrepList={copiedPrepList}
          onCopyPrepList={handleCopyPrepList}
          whatsappNumber={profile.whatsapp}
          whatsAppText={kitchenPrepWhatsAppText}
          todayIso={todayIso}
          onReviewPending={() => {
            setViewMode('list');
            setFilter('pendentes');
          }}
        />
      ) : viewMode === 'kanban' ? (
        <AgendaKanbanView
          kanbanColumns={kanbanColumns}
          mobileStage={mobileStage}
          onSelectMobileStage={setMobileStage}
          products={products}
          todayIso={todayIso}
          deliveredInFilterCount={deliveredInFilterCount}
          prefersReducedMotion={prefersReducedMotion}
          onSelectOrder={onSelectOrder}
          onAdvanceOrder={updateOrderStatus}
        />
      ) : (
        <AgendaListView
          timelineGroups={timelineGroups}
          products={products}
          hasActiveFilter={hasActiveFilter}
          onSelectOrder={onSelectOrder}
          onNewOrder={onNewOrder}
          onUpdateStatus={updateOrderStatus}
          onConfirmReportedPayments={confirmReportedPayments}
        />
      )}
    </div>
  );
}
