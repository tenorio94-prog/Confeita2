import { useMemo, useState } from 'react';
import {
  CaretRight,
  Check,
  CheckCircle,
  ListChecks,
  MagnifyingGlass,
  Plus,
  Tray,
  Warning,
} from '@phosphor-icons/react';
import { CountFlow } from '../CurrencyFlow';
import { useConfeitaStore } from '../../store/confeitaStore';
import {
  addDaysIso,
  buildProductionList,
  computeDayCapacity,
  computeMoneyTag,
  formatFriendlyDate,
  formatShortDateParts,
  getReportedPaidCents,
  type AppOrder,
} from '../../utils/appEngine';
import { detectAllergyAlerts, formatBRL } from '../../utils/confeita';

interface AgendaViewProps {
  onSelectOrder: (order: AppOrder) => void;
  onNewOrder: () => void;
}

type AgendaFilter = 'todos' | 'hoje' | 'amanha' | 'pendentes';

export function AgendaView({ onSelectOrder, onNewOrder }: AgendaViewProps) {
  const {
    todayIso,
    profile,
    orders,
    updateOrderStatus,
    confirmReportedPayments,
  } = useConfeitaStore();

  const [filter, setFilter] = useState<AgendaFilter>('todos');
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [productionMode, setProductionMode] = useState(false);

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

  const productionGroups = useMemo(
    () => buildProductionList(orders, todayIso),
    [orders, todayIso]
  );

  return (
    <div className="space-y-6">
      {/* Compact Pending Decisions Strip */}
      {(pendingLinkOrders.length > 0 || pixToVerifyOrders.length > 0) && (
        <section
          aria-label="Aguardando sua confirmação"
          className="rounded-2xl bg-[#FFFFFF] border border-[#1F1714]/[0.09] overflow-hidden"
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
                  <p className="text-xs text-[#887B73] tabular-nums">
                    <span className="font-semibold text-[#C92A4F]">Novo pelo link</span>
                    {' · '}
                    {formatFriendlyDate(order.deliveryDate, todayIso)} às {order.time}
                  </p>
                  <p className="text-sm font-semibold text-[#1F1714] truncate">
                    {order.customerName} — {order.productName}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => updateOrderStatus(order.id, 'Confirmado')}
                  className="min-h-[38px] px-3.5 rounded-[10px] bg-[#1F1714] hover:bg-[#332722] text-[#FEFCF9] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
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
                    <p className="text-xs tabular-nums">
                      <span className="font-semibold text-[#B45309]">Pix a conferir</span>
                      {' · '}
                      <span className="font-bold text-[#92400E]">{formatBRL(reported)}</span>
                    </p>
                    <p className="text-sm font-semibold text-[#1F1714] truncate">
                      {order.customerName} · {order.code}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => confirmReportedPayments(order.id)}
                    className="min-h-[38px] px-3.5 rounded-[10px] bg-[#1E6B52] hover:bg-[#16523F] text-[#FEFCF9] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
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
                className={`shrink-0 min-w-[82px] sm:min-w-0 rounded-xl px-2.5 py-2.5 text-left border transition-colors cursor-pointer space-y-2 ${
                  active
                    ? 'bg-[#1F1714] text-[#FEFCF9] border-[#1F1714]'
                    : cap.closed
                      ? 'bg-[#F5F0E8]/60 text-[#887B73] border-[#1F1714]/[0.06]'
                      : 'bg-[#FFFFFF] text-[#1F1714] border-[#1F1714]/[0.09] hover:border-[#1F1714]/30'
                }`}
              >
                <div className="flex items-baseline justify-between gap-1">
                  <span
                    className={`text-[11px] font-medium ${
                      active ? 'text-[#FEFCF9]/75' : isToday ? 'text-[#C92A4F] font-semibold' : 'text-[#887B73]'
                    }`}
                  >
                    {isToday ? 'Hoje' : parts.weekday}
                  </span>
                  <span className="text-xs font-bold tabular-nums">{parts.dayNum}</span>
                </div>

                {cap.closed ? (
                  <p className="text-[10px] font-medium">Folga</p>
                ) : (
                  <div className="space-y-1">
                    <div className="text-[11px] font-semibold tabular-nums flex items-center justify-between gap-1">
                      <span>
                        <CountFlow value={cap.booked} />/{cap.limit}
                      </span>
                      {cap.full && !active ? (
                        <span className="text-[10px] text-[#B91C1C]">Lotado</span>
                      ) : pendingCount > 0 ? (
                        <span
                          data-testid={`day-pending-${iso}`}
                          className={`text-[10px] font-semibold whitespace-nowrap ${
                            active ? 'text-[#F6C8D2]' : 'text-[#C92A4F]'
                          }`}
                        >
                          +{pendingCount} pend.
                        </span>
                      ) : null}
                    </div>
                    <div
                      className={`h-1 rounded-full overflow-hidden ${
                        active ? 'bg-[#FEFCF9]/20' : 'bg-[#F5F0E8]'
                      }`}
                    >
                      <div
                        style={{ width: `${pct}%` }}
                        className={`h-full rounded-full transition-all duration-300 ${
                          active
                            ? 'bg-[#FEFCF9]'
                            : cap.full
                              ? 'bg-[#B91C1C]'
                              : cap.nearlyFull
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

      {/* Filter Bar + Search + Production Checklist */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'todos', label: 'Todos' },
              { id: 'hoje', label: 'Hoje' },
              { id: 'amanha', label: 'Amanhã' },
              { id: 'pendentes', label: 'Pendentes' },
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
                className={`min-h-[38px] px-3.5 rounded-[10px] text-xs font-semibold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1F1714] text-[#FEFCF9] border-[#1F1714]'
                    : 'bg-[#FFFFFF] text-[#5C504A] border-[#1F1714]/[0.09] hover:border-[#1F1714]/30 hover:text-[#1F1714]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setProductionMode((v) => !v)}
            className={`min-h-[38px] px-3.5 rounded-[10px] text-xs font-semibold border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              productionMode
                ? 'bg-[#C92A4F] text-[#FEFCF9] border-[#C92A4F]'
                : 'bg-[#FFFFFF] text-[#1F1714] border-[#1F1714]/[0.12] hover:border-[#1F1714]/35'
            }`}
          >
            <ListChecks className="w-4 h-4" />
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
            className="w-full min-h-[38px] pl-9 pr-3.5 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.1] text-xs text-[#1F1714] placeholder:text-[#887B73] focus:outline-none focus:border-[#1F1714]"
          />
        </div>
      </div>

      {/* Main Feed: Production List OR Amie-Inspired Calm Timeline */}
      {productionMode ? (
        <section aria-label="Lista de produção da cozinha" className="space-y-4 pb-32">
          {productionGroups.length === 0 ? (
            <div className="rounded-2xl bg-[#FFFFFF] border border-[#1F1714]/[0.09] p-10 text-center space-y-2">
              <p className="font-display text-xl text-[#1F1714]">
                Nenhum doce na fila de produção
              </p>
              <p className="text-sm text-[#5C504A]">
                Novas encomendas aparecem aqui, agrupadas por data. Pra começar, lance uma em “Novo pedido”.
              </p>
            </div>
          ) : (
            productionGroups.map((group) => (
              <div
                key={group.date}
                className="rounded-2xl bg-[#FFFFFF] border border-[#1F1714]/[0.09] overflow-hidden"
              >
                <div className="px-4 py-3 bg-[#F5F0E8]/60 border-b border-[#1F1714]/[0.08] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <h3 className="font-display text-base font-medium text-[#1F1714]">
                    {formatFriendlyDate(group.date, todayIso)}
                  </h3>
                  <div className="flex items-center gap-2 tabular-nums text-[#5C504A]">
                    <span className="font-semibold">
                      {group.totalItems} {group.totalItems === 1 ? 'item' : 'itens'}
                    </span>
                    {group.allergyCount > 0 && (
                      <span className="font-semibold text-[#B91C1C]">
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
                          <p className="text-xs text-[#887B73] tabular-nums">
                            <span className="font-bold text-[#1F1714]">{order.time}</span>
                            {' · '}
                            {order.customerName}
                            {' · '}
                            {order.fulfillment}
                          </p>
                          <p className="font-display text-base font-medium text-[#1F1714]">
                            {order.productName} · {order.sizeLabel}
                          </p>
                          {(order.batter || order.filling) && (
                            <p className="text-xs text-[#5C504A]">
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
      ) : (
        <section aria-label="Lista de encomendas por dia" className="space-y-6 pb-32">
          {timelineGroups.length === 0 ? (
            <div className="rounded-2xl bg-[#FFFFFF] border border-[#1F1714]/[0.09] p-10 text-center space-y-4">
              <div className="space-y-1">
                <p className="font-display text-xl text-[#1F1714]">
                  Nenhuma encomenda nesse filtro
                </p>
                <p className="text-sm text-[#5C504A]">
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
                  <h2 className="font-display text-base font-medium text-[#1F1714] whitespace-nowrap">
                    {group.label}
                  </h2>
                  <span className="h-px flex-1 bg-[#1F1714]/[0.08]" aria-hidden="true" />
                  <span className="text-[11px] font-semibold text-[#887B73] tabular-nums whitespace-nowrap">
                    {group.orders.length}{' '}
                    {group.orders.length === 1 ? 'encomenda' : 'encomendas'}
                  </span>
                </div>

                {/* Amie-Style Left Time Rail + Light Porcelain Cards */}
                <div className="space-y-2">
                  {group.orders.map((order) => {
                    const moneyTag = computeMoneyTag(order);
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
                          <span className="text-xs font-semibold text-[#887B73] tabular-nums">
                            {order.time}
                          </span>
                        </div>

                        {/* Light Tactile Card */}
                        <div className="flex-1 min-w-0 rounded-xl bg-[#FFFFFF] border border-[#1F1714]/[0.09] hover:border-[#1F1714]/25 transition-colors p-3.5 sm:p-4 flex flex-col gap-2.5">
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
                              aria-label={`Abrir pedido ${order.code} de ${order.customerName}`}
                              className="flex-1 min-w-0 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-2 cursor-pointer group"
                            >
                              <div className="min-w-0 space-y-0.5">
                                <h3
                                  className={`font-display text-base font-medium group-hover:text-[#C92A4F] transition-colors truncate ${
                                    isDone
                                      ? 'line-through text-[#887B73]'
                                      : 'text-[#1F1714]'
                                  }`}
                                >
                                  {order.customerName}{' '}
                                  <span className="font-sans text-xs font-normal text-[#5C504A]">
                                    — {order.productName} · {order.sizeLabel}
                                  </span>
                                </h3>
                                <p className="text-xs text-[#887B73] tabular-nums flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                                  <span className="font-semibold text-[#5C504A]">
                                    {order.code}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span>{order.fulfillment}</span>
                                  <span aria-hidden="true">·</span>
                                  <span
                                    className={`font-semibold ${
                                      order.status === 'Solicitado'
                                        ? 'text-[#C92A4F]'
                                        : isDone
                                          ? 'text-[#1E6B52]'
                                          : 'text-[#1F1714]'
                                    }`}
                                  >
                                    {order.status}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span
                                    className={`font-semibold ${
                                      moneyTag.kind === 'paid' || moneyTag.kind === 'partial'
                                        ? 'text-[#1E6B52]'
                                        : moneyTag.kind === 'check'
                                          ? 'text-[#B45309]'
                                          : moneyTag.kind === 'late'
                                            ? 'text-[#B91C1C]'
                                            : 'text-[#887B73]'
                                    }`}
                                  >
                                    {moneyTag.label}
                                  </span>
                                </p>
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
