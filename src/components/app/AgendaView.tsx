import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Inbox,
  Plus,
  Search,
} from 'lucide-react';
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

  // 7-day Oven Thermometer
  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const iso = addDaysIso(todayIso, i);
      const cap = computeDayCapacity(iso, orders, profile);
      const parts = formatShortDateParts(iso);
      return { iso, cap, parts, isToday: i === 0 };
    });
  }, [todayIso, orders, profile]);

  // Inbox items needing quick baker decision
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

  // Filtered Orders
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
        if (a.status === 'Solicitado' && b.status !== 'Solicitado') return -1;
        if (b.status === 'Solicitado' && a.status !== 'Solicitado') return 1;
        const dateCmp = a.deliveryDate.localeCompare(b.deliveryDate);
        return dateCmp !== 0 ? dateCmp : a.time.localeCompare(b.time);
      });
  }, [orders, selectedDay, filter, todayIso, tomorrowIso, search]);

  const productionGroups = useMemo(
    () => buildProductionList(orders, todayIso),
    [orders, todayIso]
  );

  return (
    <div className="space-y-6">
      {/* Inbox Action Strip (Solicitado + Pix a conferir) */}
      {(pendingLinkOrders.length > 0 || pixToVerifyOrders.length > 0) && (
        <section
          aria-label="Ações pendentes na caixa de entrada"
          className="rounded-3xl bg-[#FFFDF9] border border-[#1F1714]/[0.12] p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Inbox className="w-4 h-4 text-[#C92A4F]" aria-hidden="true" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#61554E]">
                Aguardando sua confirmação
              </h2>
            </div>
            <span className="text-xs font-semibold text-[#8C7E75] tabular-nums">
              {pendingLinkOrders.length + pixToVerifyOrders.length}{' '}
              {pendingLinkOrders.length + pixToVerifyOrders.length === 1 ? 'item' : 'itens'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pendingLinkOrders.map((order) => (
              <div
                key={`req-${order.id}`}
                className="rounded-2xl bg-[#FAF7F2] border border-[#1F1714]/[0.09] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <button
                  type="button"
                  onClick={() => onSelectOrder(order)}
                  className="text-left min-w-0 cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full bg-[#FBECEF] text-[#C92A4F] text-[10px] font-semibold">
                      Novo pelo link
                    </span>
                    <span className="text-[11px] font-semibold text-[#8C7E75] tabular-nums">
                      {formatFriendlyDate(order.deliveryDate, todayIso)} · {order.time}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-[#1F1714] truncate mt-1">
                    {order.customerName} — {order.productName}
                  </p>
                </button>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateOrderStatus(order.id, 'Confirmado')}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-[#1F1714] hover:bg-[#3A2E29] text-[#FFFDF9] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Aceitar</span>
                  </button>
                </div>
              </div>
            ))}

            {pixToVerifyOrders.map((order) => {
              const reported = getReportedPaidCents(order);
              return (
                <div
                  key={`pix-${order.id}`}
                  className="rounded-2xl bg-[#FEF3C7]/60 border border-[#B45309]/20 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => onSelectOrder(order)}
                    className="text-left min-w-0 cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#B45309] text-[10px] font-semibold">
                        Pix a conferir
                      </span>
                      <span className="text-xs font-bold text-[#92400E] tabular-nums">
                        {formatBRL(reported)}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-[#1F1714] truncate mt-1">
                      {order.customerName} · {order.code}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => confirmReportedPayments(order.id)}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-[#1E6B52] hover:bg-[#16523F] text-[#FFFDF9] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Conferir Pix</span>
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 7-Day Oven Thermometer Strip */}
      <section aria-label="Termômetro do forno dos próximos 7 dias" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-medium text-[#1F1714]">
              Termômetro do forno
            </h2>
            <p className="text-xs text-[#8C7E75]">
              Toque em um dia para filtrar as encomendas · Limite atual: {profile.dailyLimit} vagas/dia
            </p>
          </div>
          {selectedDay && (
            <button
              type="button"
              onClick={() => setSelectedDay(null)}
              className="text-xs font-semibold text-[#C92A4F] hover:underline cursor-pointer"
            >
              Limpar filtro de data
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {weekDays.map(({ iso, cap, parts, isToday }) => {
            const active = selectedDay === iso;
            const pct = cap.closed
              ? 0
              : Math.min(100, Math.round((cap.booked / cap.limit) * 100));

            return (
              <button
                key={iso}
                type="button"
                onClick={() => setSelectedDay(active ? null : iso)}
                className={`rounded-2xl p-3.5 text-left border transition-all cursor-pointer space-y-2.5 ${
                  active
                    ? 'bg-[#1F1714] text-[#FFFDF9] border-[#1F1714] shadow-md'
                    : cap.closed
                      ? 'bg-[#F3EDE4]/70 text-[#8C7E75] border-[#1F1714]/[0.07]'
                      : 'bg-[#FFFDF9] text-[#1F1714] border-[#1F1714]/[0.09] hover:border-[#1F1714]/30'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`text-[11px] font-semibold uppercase tracking-wide ${
                      active ? 'text-[#FFFDF9]/75' : 'text-[#8C7E75]'
                    }`}
                  >
                    {isToday ? 'Hoje' : parts.weekday}
                  </span>
                  <span className="text-xs font-bold tabular-nums">
                    {parts.shortSlash}
                  </span>
                </div>

                {cap.closed ? (
                  <p className="text-[11px] font-medium">Folga</p>
                ) : (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="font-bold">
                        {cap.booked}/{cap.limit}
                      </span>
                      <span
                        className={`text-[10px] font-semibold ${
                          active
                            ? 'text-[#FFFDF9]/85'
                            : cap.full
                              ? 'text-[#B91C1C]'
                              : cap.nearlyFull
                                ? 'text-[#B45309]'
                                : 'text-[#1E6B52]'
                        }`}
                      >
                        {cap.full ? 'Lotado' : cap.nearlyFull ? 'Quase' : 'Livre'}
                      </span>
                    </div>
                    <div
                      className={`h-1.5 rounded-full overflow-hidden ${
                        active ? 'bg-[#FFFDF9]/20' : 'bg-[#F3EDE4]'
                      }`}
                    >
                      <div
                        style={{ width: `${pct}%` }}
                        className={`h-full rounded-full transition-all ${
                          active
                            ? 'bg-[#FFFDF9]'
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

      {/* Filter Bar + Search + Production List Toggle */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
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
                className={`min-h-[40px] px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1F1714] text-[#FFFDF9]'
                    : 'bg-[#F3EDE4] text-[#61554E] hover:text-[#1F1714]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setProductionMode((v) => !v)}
            className={`min-h-[40px] px-4 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              productionMode
                ? 'bg-[#1F1714] text-[#FFFDF9]'
                : 'bg-[#FFFDF9] border border-[#1F1714]/[0.12] text-[#1F1714] hover:border-[#1F1714]/40'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>Lista de produção</span>
          </button>
        </div>

        <div className="relative w-full lg:w-72">
          <Search
            className="w-4 h-4 text-[#8C7E75] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cliente, bolo ou #código"
            className="w-full min-h-[42px] pl-10 pr-4 rounded-full bg-[#FFFDF9] border border-[#1F1714]/[0.1] text-sm text-[#1F1714] placeholder:text-[#8C7E75] focus:outline-none focus:border-[#1F1714]"
          />
        </div>
      </div>

      {/* Main Content: Production Checklist OR Orders Feed */}
      {productionMode ? (
        <section aria-label="Lista de produção da cozinha" className="space-y-4">
          {productionGroups.length === 0 ? (
            <div className="rounded-3xl bg-[#FFFDF9] border border-[#1F1714]/[0.09] p-10 text-center space-y-2">
              <p className="font-display text-xl text-[#1F1714]">
                Nenhum doce na fila de produção
              </p>
              <p className="text-sm text-[#61554E]">
                Assim que novos pedidos entrarem, eles aparecem agrupados por data aqui.
              </p>
            </div>
          ) : (
            productionGroups.map((group) => (
              <div
                key={group.date}
                className="rounded-3xl bg-[#FFFDF9] border border-[#1F1714]/[0.09] overflow-hidden"
              >
                <div className="px-5 py-3.5 bg-[#F3EDE4]/70 border-b border-[#1F1714]/[0.08] flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-base font-medium text-[#1F1714]">
                    {formatFriendlyDate(group.date, todayIso)}
                  </h3>
                  <div className="flex items-center gap-2 text-xs tabular-nums">
                    <span className="font-semibold text-[#61554E]">
                      {group.totalItems} {group.totalItems === 1 ? 'item' : 'itens'}
                    </span>
                    {group.allergyCount > 0 && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#FEE2E2] text-[#B91C1C] font-semibold">
                        {group.allergyCount} com alergia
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
                        className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                            <span className="font-bold text-[#1F1714]">{order.time}</span>
                            <span className="text-[#8C7E75]">·</span>
                            <span className="font-semibold text-[#61554E]">
                              {order.customerName}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-[#F3EDE4] text-[#61554E] text-[11px]">
                              {order.fulfillment}
                            </span>
                          </div>
                          <p className="font-display text-base font-medium text-[#1F1714]">
                            {order.productName} · {order.sizeLabel}
                          </p>
                          {(order.batter || order.filling) && (
                            <p className="text-xs text-[#61554E]">
                              {[order.batter, order.filling].filter(Boolean).join(' · ')}
                            </p>
                          )}
                          {allergies.length > 0 && (
                            <p className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FEE2E2] text-[#B91C1C] text-xs font-semibold mt-1">
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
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
                            className={`min-h-[40px] px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                              isReady
                                ? 'bg-[#E7F3EE] text-[#1E6B52]'
                                : 'bg-[#1F1714] text-[#FFFDF9]'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{isReady ? 'Pronto!' : 'Marcar pronto'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onSelectOrder(order)}
                            className="min-h-[40px] px-3 rounded-full bg-[#F3EDE4] text-[#61554E] hover:text-[#1F1714] text-xs font-semibold cursor-pointer"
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
        <section aria-label="Encomendas da agenda" className="space-y-3">
          {filteredOrders.length === 0 ? (
            <div className="rounded-3xl bg-[#FFFDF9] border border-[#1F1714]/[0.09] p-10 text-center space-y-4">
              <div className="space-y-1">
                <p className="font-display text-xl text-[#1F1714]">
                  Nenhuma encomenda nesse filtro
                </p>
                <p className="text-sm text-[#61554E]">
                  Você pode limpar os filtros ou lançar uma nova comanda agora mesmo.
                </p>
              </div>
              <button
                type="button"
                onClick={onNewOrder}
                className="min-h-[44px] px-5 rounded-full bg-[#C92A4F] hover:bg-[#AD2041] text-[#FFFDF9] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Nova encomenda</span>
              </button>
            </div>
          ) : (
            filteredOrders.map((order) => {
              const moneyTag = computeMoneyTag(order);
              const allergies = detectAllergyAlerts(order.notes);

              return (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => onSelectOrder(order)}
                  className="w-full text-left rounded-3xl bg-[#FFFDF9] border border-[#1F1714]/[0.09] hover:border-[#1F1714]/25 shadow-[0_10px_30px_-24px_rgba(31,23,20,0.2)] p-4 sm:p-5 transition-all cursor-pointer group space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                        <span className="font-bold text-[#1F1714]">{order.code}</span>
                        <span className="text-[#8C7E75]">·</span>
                        <span className="font-semibold text-[#61554E]">
                          {formatFriendlyDate(order.deliveryDate, todayIso)} às {order.time}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#F3EDE4] text-[#61554E] text-[11px] font-medium">
                          {order.fulfillment}
                        </span>
                      </div>

                      <h3 className="font-display text-lg font-medium text-[#1F1714] group-hover:text-[#C92A4F] transition-colors">
                        {order.customerName}{' '}
                        <span className="font-sans text-sm font-normal text-[#61554E]">
                          — {order.productName} · {order.sizeLabel}
                        </span>
                      </h3>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                            order.status === 'Solicitado'
                              ? 'bg-[#FBECEF] text-[#C92A4F]'
                              : order.status === 'Pronto' || order.status === 'Entregue'
                                ? 'bg-[#E7F3EE] text-[#1E6B52]'
                                : 'bg-[#F3EDE4] text-[#1F1714]'
                          }`}
                        >
                          {order.status}
                        </span>
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                            moneyTag.kind === 'paid' || moneyTag.kind === 'partial'
                              ? 'bg-[#E7F3EE] text-[#1E6B52]'
                              : moneyTag.kind === 'check'
                                ? 'bg-[#FEF3C7] text-[#B45309]'
                                : moneyTag.kind === 'late'
                                  ? 'bg-[#FEE2E2] text-[#B91C1C]'
                                  : 'bg-[#F3EDE4] text-[#61554E]'
                          }`}
                        >
                          {moneyTag.label}
                        </span>
                      </div>
                      <span className="text-sm font-bold text-[#1F1714] tabular-nums">
                        {formatBRL(order.totalCents)}
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#8C7E75] group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </div>

                  {allergies.length > 0 && (
                    <div className="px-3 py-1.5 rounded-xl bg-[#FEE2E2] text-[#B91C1C] text-xs font-semibold inline-flex items-center gap-2">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>Restrição alimentar: {allergies.join(', ')}</span>
                    </div>
                  )}
                </button>
              );
            })
          )}
        </section>
      )}
    </div>
  );
}
