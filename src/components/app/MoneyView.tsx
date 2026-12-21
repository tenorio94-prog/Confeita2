import { useMemo, useState } from 'react';
import { CheckCircle2, ChevronRight } from 'lucide-react';
import { useConfeitaStore } from '../../store/confeitaStore';
import {
  computeMoneyTag,
  formatFriendlyDate,
  getOrderBalance,
  summarizeAppCashflow,
  type AppOrder,
} from '../../utils/appEngine';
import { formatBRL } from '../../utils/confeita';

interface MoneyViewProps {
  onSelectOrder: (order: AppOrder) => void;
}

type MoneyFilter = 'todos' | 'conferir' | 'aberto' | 'quitados';

export function MoneyView({ onSelectOrder }: MoneyViewProps) {
  const { todayIso, orders, confirmReportedPayments, recordPayment } =
    useConfeitaStore();
  const [filter, setFilter] = useState<MoneyFilter>('todos');

  const summary = useMemo(() => summarizeAppCashflow(orders), [orders]);

  const ledgerOrders = useMemo(() => {
    return orders
      .filter((o) => o.status !== 'Cancelado')
      .filter((o) => {
        const bal = getOrderBalance(o);
        if (filter === 'conferir') return bal.reportedCents > 0;
        if (filter === 'aberto') return bal.dueCents > 0;
        if (filter === 'quitados') return bal.dueCents === 0;
        return true;
      })
      .sort((a, b) => a.deliveryDate.localeCompare(b.deliveryDate));
  }, [orders, filter]);

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <section
        aria-label="Resumo financeiro"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 tabular-nums"
      >
        <div className="rounded-3xl bg-[#FFFDF9] border border-[#1F1714]/[0.09] p-5 space-y-1">
          <p className="text-xs font-medium text-[#8C7E75]">Total confirmado</p>
          <p className="font-display text-2xl font-semibold text-[#1F1714]">
            {formatBRL(summary.totalConfirmedCents)}
          </p>
          <p className="text-[11px] text-[#61554E]">
            {summary.activeCount} encomendas ativas
          </p>
        </div>

        <div className="rounded-3xl bg-[#E7F3EE]/55 border border-[#1E6B52]/15 p-5 space-y-1">
          <p className="text-xs font-medium text-[#1E6B52]">Conferido no Pix</p>
          <p className="font-display text-2xl font-semibold text-[#1E6B52]">
            {formatBRL(summary.receivedCents)}
          </p>
          <p className="text-[11px] text-[#1E6B52]/80">
            {summary.paidPercent}% já está na conta
          </p>
        </div>

        <div
          className={`rounded-3xl border p-5 space-y-1 ${
            summary.reportedPendingCents > 0
              ? 'bg-[#FEF3C7]/75 border-[#B45309]/25'
              : 'bg-[#FFFDF9] border-[#1F1714]/[0.09]'
          }`}
        >
          <p className="text-xs font-medium text-[#B45309]">Pix a conferir</p>
          <p className="font-display text-2xl font-semibold text-[#B45309]">
            {formatBRL(summary.reportedPendingCents)}
          </p>
          <p className="text-[11px] text-[#92400E]">
            {summary.reportedPendingCents > 0
              ? 'Avisado pela cliente · valide no banco'
              : 'Nenhum comprovante pendente'}
          </p>
        </div>

        <div className="rounded-3xl bg-[#FFFDF9] border border-[#1F1714]/[0.09] p-5 space-y-1">
          <p className="text-xs font-medium text-[#8C7E75]">Falta receber</p>
          <p className="font-display text-2xl font-semibold text-[#1F1714]">
            {formatBRL(summary.dueCents)}
          </p>
          <p className="text-[11px] text-[#61554E]">
            Saldo previsto nas entregas
          </p>
        </div>
      </section>

      {/* Progress Bar */}
      <section className="rounded-3xl bg-[#FFFDF9] border border-[#1F1714]/[0.09] p-5 space-y-3">
        <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
          <span className="font-semibold text-[#1F1714]">
            Progresso de recebimento da agenda
          </span>
          <span className="font-bold text-[#1E6B52]">
            {summary.paidPercent}% conferido
          </span>
        </div>
        <div className="h-2.5 rounded-full bg-[#F3EDE4] overflow-hidden">
          <div
            style={{ width: `${summary.paidPercent}%` }}
            className="h-full rounded-full bg-[#1E6B52] transition-all duration-300"
          />
        </div>
      </section>

      {/* Ledger Filters */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: 'todos', label: 'Todos' },
            { id: 'conferir', label: 'Pix a conferir' },
            { id: 'aberto', label: 'Com saldo em aberto' },
            { id: 'quitados', label: 'Pagos 100%' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`min-h-[40px] px-4 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              filter === tab.id
                ? 'bg-[#1F1714] text-[#FFFDF9]'
                : 'bg-[#F3EDE4] text-[#61554E] hover:text-[#1F1714]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Payment Ledger */}
      <div className="space-y-3">
        {ledgerOrders.map((order) => {
          const bal = getOrderBalance(order);
          const tag = computeMoneyTag(order);

          return (
            <div
              key={order.id}
              className="rounded-3xl bg-[#FFFDF9] border border-[#1F1714]/[0.09] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <button
                type="button"
                onClick={() => onSelectOrder(order)}
                className="text-left min-w-0 space-y-1 cursor-pointer group"
              >
                <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                  <span className="font-bold text-[#1F1714]">{order.code}</span>
                  <span className="text-[#8C7E75]">·</span>
                  <span className="text-[#61554E]">
                    {formatFriendlyDate(order.deliveryDate, todayIso)}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                      tag.kind === 'paid' || tag.kind === 'partial'
                        ? 'bg-[#E7F3EE] text-[#1E6B52]'
                        : tag.kind === 'check'
                          ? 'bg-[#FEF3C7] text-[#B45309]'
                          : tag.kind === 'late'
                            ? 'bg-[#FEE2E2] text-[#B91C1C]'
                            : 'bg-[#F3EDE4] text-[#61554E]'
                    }`}
                  >
                    {tag.label}
                  </span>
                </div>
                <p className="font-display text-base font-medium text-[#1F1714] group-hover:text-[#C92A4F] transition-colors">
                  {order.customerName}{' '}
                  <span className="font-sans text-xs font-normal text-[#61554E]">
                    — {order.productName}
                  </span>
                </p>
              </button>

              <div className="flex flex-wrap items-center justify-between lg:justify-end gap-4 tabular-nums">
                <div className="flex items-center gap-4 text-xs">
                  <div>
                    <p className="text-[#8C7E75]">Conferido</p>
                    <p className="font-bold text-[#1E6B52]">
                      {formatBRL(bal.confirmedCents)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#8C7E75]">Falta</p>
                    <p className="font-bold text-[#1F1714]">
                      {formatBRL(bal.dueCents)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {bal.reportedCents > 0 ? (
                    <button
                      type="button"
                      onClick={() => confirmReportedPayments(order.id)}
                      className="min-h-[40px] px-4 rounded-full bg-[#1E6B52] hover:bg-[#16523F] text-[#FFFDF9] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Conferir {formatBRL(bal.reportedCents)}</span>
                    </button>
                  ) : bal.dueCents > 0 ? (
                    <button
                      type="button"
                      onClick={() =>
                        recordPayment(order.id, {
                          amountCents:
                            bal.confirmedCents === 0
                              ? bal.expectedDepositCents
                              : bal.dueCents,
                          status: 'Conferido',
                          method: 'Pix',
                        })
                      }
                      className="min-h-[40px] px-4 rounded-full bg-[#1F1714] hover:bg-[#3A2E29] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                    >
                      {bal.confirmedCents === 0
                        ? `Confirmar sinal (${formatBRL(bal.expectedDepositCents)})`
                        : `Quitar ${formatBRL(bal.dueCents)}`}
                    </button>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => onSelectOrder(order)}
                    aria-label={`Abrir ficha de ${order.customerName}`}
                    className="w-9 h-9 rounded-full bg-[#F3EDE4] text-[#61554E] hover:text-[#1F1714] flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
