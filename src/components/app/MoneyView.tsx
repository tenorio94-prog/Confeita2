import { useMemo, useState } from 'react';
import { CaretRight, CheckCircle } from '@phosphor-icons/react';
import { CountFlow, CurrencyFlow } from '../CurrencyFlow';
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
      {/* Studio KPI Strip with Espresso Anchor & Semantic Tints */}
      <section
        aria-label="Resumo financeiro"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums"
      >
        {/* Espresso Anchor Card */}
        <div className="rounded-[18px] bg-[#1F1714] text-[#FEFCF9] border border-[#1F1714] shadow-[0_10px_24px_-12px_rgba(31,23,20,0.45)] p-4 space-y-1">
          <p className="text-xs font-semibold text-[#D7CCC4]">Total confirmado</p>
          <p className="font-display text-2xl font-bold text-[#FEFCF9]">
            <CurrencyFlow cents={summary.totalConfirmedCents} />
          </p>
          <p className="text-xs font-medium text-[#F6C8D2]">
            <CountFlow value={summary.activeCount} />{' '}
            {summary.activeCount === 1 ? 'encomenda ativa' : 'encomendas ativas'}
          </p>
        </div>

        {/* Soft Sage Confirmed Card */}
        <div className="rounded-[18px] bg-[#ECF6F1] border border-[#1E6B52]/18 p-4 space-y-1">
          <p className="text-xs font-semibold text-[#1E6B52]">Conferido no Pix</p>
          <p className="font-display text-2xl font-bold text-[#14533E]">
            <CurrencyFlow cents={summary.receivedCents} />
          </p>
          <p className="text-xs font-medium text-[#14533E]/85">
            <CountFlow value={summary.paidPercent} suffix="%" /> já está na conta
          </p>
        </div>

        {/* Soft Honey Pending Pix Card */}
        <div
          className={`rounded-[18px] border p-4 space-y-1 ${
            summary.reportedPendingCents > 0
              ? 'bg-[#FDF6E7] border-[#B45309]/22'
              : 'bg-[#FFFFFF] border-[#1F1714]/[0.08] confeita-card-surface'
          }`}
        >
          <p className="text-xs font-semibold text-[#B45309]">Pix a conferir</p>
          <p
            className={`font-display text-2xl font-bold ${
              summary.reportedPendingCents > 0 ? 'text-[#92400E]' : 'text-[#1F1714]'
            }`}
          >
            <CurrencyFlow cents={summary.reportedPendingCents} />
          </p>
          <p className="text-xs font-medium text-[#92400E]">
            {summary.reportedPendingCents > 0
              ? 'Avisado pela cliente · valide no banco'
              : 'Nenhum comprovante pendente'}
          </p>
        </div>

        {/* Pure White Balance Due Card */}
        <div className="rounded-[18px] bg-[#FFFFFF] border border-[#1F1714]/[0.08] confeita-card-surface p-4 space-y-1">
          <p className="text-xs font-semibold text-[#5C504A]">Falta receber</p>
          <p className="font-display text-2xl font-bold text-[#1F1714]">
            <CurrencyFlow cents={summary.dueCents} />
          </p>
          <p className="text-xs font-medium text-[#5C504A]">Saldo previsto nas entregas</p>
        </div>
      </section>

      {/* Progress Strip */}
      <section className="rounded-[18px] bg-[#FFFFFF] border border-[#1F1714]/[0.08] confeita-card-surface p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
          <span className="font-semibold text-[#1F1714]">
            Recebimento da agenda
          </span>
          <span className="font-bold text-[#14533E]">
            <CountFlow value={summary.paidPercent} suffix="% conferido" />
          </span>
        </div>
        <div className="h-2 rounded-full bg-[#F0E9DD] overflow-hidden">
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
            { id: 'aberto', label: 'Saldo em aberto' },
            { id: 'quitados', label: 'Pagos 100%' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`min-h-[38px] px-4 rounded-full border text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 ${
              filter === tab.id
                ? 'bg-[#1F1714] text-[#FEFCF9] border-[#1F1714]'
                : 'bg-[#FFFFFF] text-[#5C504A] border-[#1F1714]/[0.09] hover:border-[#1F1714]/30 hover:text-[#1F1714]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Hairline Ledger List */}
      <div className="rounded-[18px] bg-[#FFFFFF] border border-[#1F1714]/[0.08] confeita-card-surface divide-y divide-[#1F1714]/[0.07] overflow-hidden">
        {ledgerOrders.map((order) => {
          const bal = getOrderBalance(order);
          const tag = computeMoneyTag(order);

          return (
            <div
              key={order.id}
              className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#FEFCF9] transition-colors"
            >
              <button
                type="button"
                onClick={() => onSelectOrder(order)}
                className="text-left min-w-0 space-y-1 cursor-pointer group"
              >
                <div className="text-xs text-[#887B73] tabular-nums flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[#5C504A]">
                    {formatFriendlyDate(order.deliveryDate, todayIso)}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold leading-tight ${
                      tag.kind === 'paid' || tag.kind === 'partial'
                        ? 'bg-[#D5EDE2] text-[#14533E]'
                        : tag.kind === 'check'
                          ? 'bg-[#FEF0CE] text-[#92400E]'
                          : tag.kind === 'late'
                            ? 'bg-[#FEE2E2] text-[#B91C1C]'
                            : 'bg-[#F5F0E8] text-[#5C504A]'
                    }`}
                  >
                    {tag.label}
                  </span>
                </div>
                <p className="font-display text-base font-semibold text-[#1F1714] group-hover:text-[#C92A4F] transition-colors">
                  {order.customerName}{' '}
                  <span className="font-sans text-xs font-medium text-[#5C504A]">
                    — {order.productName}
                  </span>
                </p>
              </button>

              <div className="flex flex-wrap items-center justify-between lg:justify-end gap-4 tabular-nums">
                <div className="flex items-center gap-4 text-xs">
                  <div>
                    <p className="font-medium text-[#5C504A]">Conferido</p>
                    <p className="font-bold text-[#1E6B52]">
                      {formatBRL(bal.confirmedCents)}
                    </p>
                  </div>
                  <div>
                    <p className="font-medium text-[#5C504A]">Falta</p>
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
                      className="min-h-[38px] px-3.5 rounded-[10px] bg-[#1E6B52] hover:bg-[#16523F] active:scale-[0.98] text-[#FEFCF9] text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                    >
                      <CheckCircle className="w-3.5 h-3.5" weight="bold" />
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
                      className="min-h-[38px] px-3.5 rounded-[10px] bg-[#1F1714] hover:bg-[#332722] active:scale-[0.98] text-[#FEFCF9] text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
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
                    className="w-9 h-9 rounded-[10px] bg-[#F5F0E8] hover:bg-[#EBE3D7] active:scale-[0.98] text-[#5C504A] hover:text-[#1F1714] flex items-center justify-center cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                  >
                    <CaretRight className="w-4 h-4" weight="bold" />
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
