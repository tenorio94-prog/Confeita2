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
      {/* Studio KPI Strip with NumberFlow */}
      <section
        aria-label="Resumo financeiro"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums"
      >
        <div className="rounded-2xl bg-[#FFFFFF] border border-[#1F1714]/[0.09] p-4 space-y-1">
          <p className="text-xs font-medium text-[#887B73]">Total confirmado</p>
          <p className="font-display text-2xl font-semibold text-[#1F1714]">
            <CurrencyFlow cents={summary.totalConfirmedCents} />
          </p>
          <p className="text-[11px] text-[#5C504A]">
            <CountFlow value={summary.activeCount} /> encomendas ativas
          </p>
        </div>

        <div className="rounded-2xl bg-[#E7F3EE]/50 border border-[#1E6B52]/15 p-4 space-y-1">
          <p className="text-xs font-medium text-[#1E6B52]">Conferido no Pix</p>
          <p className="font-display text-2xl font-semibold text-[#1E6B52]">
            <CurrencyFlow cents={summary.receivedCents} />
          </p>
          <p className="text-[11px] text-[#1E6B52]/80">
            <CountFlow value={summary.paidPercent} suffix="%" /> já está na conta
          </p>
        </div>

        <div
          className={`rounded-2xl border p-4 space-y-1 ${
            summary.reportedPendingCents > 0
              ? 'bg-[#FEF3C7]/65 border-[#B45309]/25'
              : 'bg-[#FFFFFF] border-[#1F1714]/[0.09]'
          }`}
        >
          <p className="text-xs font-medium text-[#B45309]">Pix a conferir</p>
          <p className="font-display text-2xl font-semibold text-[#B45309]">
            <CurrencyFlow cents={summary.reportedPendingCents} />
          </p>
          <p className="text-[11px] text-[#92400E]">
            {summary.reportedPendingCents > 0
              ? 'Avisado pela cliente · valide no banco'
              : 'Nenhum comprovante pendente'}
          </p>
        </div>

        <div className="rounded-2xl bg-[#FFFFFF] border border-[#1F1714]/[0.09] p-4 space-y-1">
          <p className="text-xs font-medium text-[#887B73]">Falta receber</p>
          <p className="font-display text-2xl font-semibold text-[#1F1714]">
            <CurrencyFlow cents={summary.dueCents} />
          </p>
          <p className="text-[11px] text-[#5C504A]">Saldo previsto nas entregas</p>
        </div>
      </section>

      {/* Progress Strip */}
      <section className="rounded-2xl bg-[#FFFFFF] border border-[#1F1714]/[0.09] p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
          <span className="font-semibold text-[#1F1714]">
            Recebimento da agenda
          </span>
          <span className="font-bold text-[#1E6B52]">
            <CountFlow value={summary.paidPercent} suffix="% conferido" />
          </span>
        </div>
        <div className="h-2 rounded-full bg-[#F5F0E8] overflow-hidden">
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
            className={`min-h-[38px] px-3.5 rounded-[10px] border text-xs font-semibold transition-colors cursor-pointer ${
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
      <div className="rounded-2xl bg-[#FFFFFF] border border-[#1F1714]/[0.09] divide-y divide-[#1F1714]/[0.07] overflow-hidden">
        {ledgerOrders.map((order) => {
          const bal = getOrderBalance(order);
          const tag = computeMoneyTag(order);

          return (
            <div
              key={order.id}
              className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <button
                type="button"
                onClick={() => onSelectOrder(order)}
                className="text-left min-w-0 space-y-0.5 cursor-pointer group"
              >
                <p className="text-xs text-[#887B73] tabular-nums flex flex-wrap items-center gap-x-1.5">
                  <span className="font-bold text-[#1F1714]">{order.code}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatFriendlyDate(order.deliveryDate, todayIso)}</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`font-semibold ${
                      tag.kind === 'paid' || tag.kind === 'partial'
                        ? 'text-[#1E6B52]'
                        : tag.kind === 'check'
                          ? 'text-[#B45309]'
                          : tag.kind === 'late'
                            ? 'text-[#B91C1C]'
                            : 'text-[#5C504A]'
                    }`}
                  >
                    {tag.label}
                  </span>
                </p>
                <p className="font-display text-base font-medium text-[#1F1714] group-hover:text-[#C92A4F] transition-colors">
                  {order.customerName}{' '}
                  <span className="font-sans text-xs font-normal text-[#5C504A]">
                    — {order.productName}
                  </span>
                </p>
              </button>

              <div className="flex flex-wrap items-center justify-between lg:justify-end gap-4 tabular-nums">
                <div className="flex items-center gap-4 text-xs">
                  <div>
                    <p className="text-[#887B73]">Conferido</p>
                    <p className="font-bold text-[#1E6B52]">
                      {formatBRL(bal.confirmedCents)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#887B73]">Falta</p>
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
                      className="min-h-[38px] px-3.5 rounded-[10px] bg-[#1E6B52] hover:bg-[#16523F] text-[#FEFCF9] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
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
                      className="min-h-[38px] px-3.5 rounded-[10px] bg-[#1F1714] hover:bg-[#332722] text-[#FEFCF9] text-xs font-semibold cursor-pointer"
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
                    className="w-9 h-9 rounded-[10px] bg-[#F5F0E8] text-[#5C504A] hover:text-[#1F1714] flex items-center justify-center cursor-pointer"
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
