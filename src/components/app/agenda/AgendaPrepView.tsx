import {
  Check,
  CookingPot,
  Copy,
  Warning,
  WhatsappLogo,
} from '@phosphor-icons/react';
import {
  buildWhatsAppHref,
  formatFriendlyDate,
} from '../../../utils/appEngine';
import { formatBRL } from '../../../utils/confeita';
import type {
  KitchenPrepSummary,
  PrepHorizonDays,
} from '../../../utils/kitchenPrep';

interface AgendaPrepViewProps {
  summary: KitchenPrepSummary;
  prepHorizon: PrepHorizonDays;
  onChangeHorizon: (days: PrepHorizonDays) => void;
  checkedPrepKeys: Record<string, boolean>;
  onTogglePrepKey: (key: string) => void;
  copiedPrepList: boolean;
  onCopyPrepList: () => void;
  whatsappNumber: string;
  whatsAppText: string;
  todayIso: string;
  onReviewPending: () => void;
}

export function AgendaPrepView({
  summary,
  prepHorizon,
  onChangeHorizon,
  checkedPrepKeys,
  onTogglePrepKey,
  copiedPrepList,
  onCopyPrepList,
  whatsappNumber,
  whatsAppText,
  todayIso,
  onReviewPending,
}: AgendaPrepViewProps) {
  return (
    <section
      aria-label="Pré-preparo da semana"
      data-testid="agenda-prep-section"
      className="space-y-4 pb-12"
    >
      {/* Horizon Switcher + Consolidated Totals + Copy List */}
      <div className="rounded-[18px] bg-[#FFFFFF] border border-[#1F1714]/[0.09] confeita-card-surface p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="font-display text-lg font-bold text-[#1F1714]">
              Pré-preparo e lista de compras
            </h2>
            <p className="text-xs font-medium text-[#5C504A] tabular-nums">
              {summary.activeOrdersCount}{' '}
              {summary.activeOrdersCount === 1
                ? 'produção confirmada'
                : 'produções confirmadas'}{' '}
              · Saldo previsto a receber:{' '}
              <strong className="text-[#1F1714]">
                {formatBRL(summary.receivableCents)}
              </strong>
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Período de pré-preparo"
            className="inline-flex items-center p-1 rounded-[14px] bg-[#F6F1E9] border border-[#1F1714]/[0.08] self-start sm:self-auto"
          >
            {([3, 7] as const).map((days) => {
              const active = prepHorizon === days;
              return (
                <button
                  key={days}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onChangeHorizon(days)}
                  className={`min-h-[34px] px-3 rounded-[10px] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 ${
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
            onClick={onCopyPrepList}
            data-testid="prep-copy-whatsapp-btn"
            className="min-h-[42px] px-4 rounded-[10px] bg-[#1F1714] hover:bg-[#332722] active:scale-[0.98] text-[#FEFCF9] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
          >
            {copiedPrepList ? (
              <Check
                className="w-4 h-4 text-[#E7F3EE]"
                weight="bold"
                aria-hidden="true"
              />
            ) : (
              <Copy className="w-4 h-4" weight="bold" aria-hidden="true" />
            )}
            <span>
              {copiedPrepList ? 'Lista copiada!' : 'Copiar lista pro WhatsApp'}
            </span>
          </button>

          <a
            href={buildWhatsAppHref(whatsappNumber, whatsAppText)}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[42px] px-4 rounded-[10px] bg-[#E7F3EE] hover:bg-[#1E6B52] active:scale-[0.98] text-[#1E6B52] hover:text-[#FEFCF9] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
          >
            <WhatsappLogo
              className="w-4 h-4"
              weight="fill"
              aria-hidden="true"
            />
            <span>Mandar no WhatsApp</span>
          </a>
        </div>
      </div>

      {/* Highlighted Allergies Block for the Period */}
      {summary.allergyNotices.length > 0 && (
        <div
          data-testid="prep-allergy-alert"
          className="rounded-[14px] bg-[#FEE2E2]/80 border border-[#B91C1C]/20 p-4 space-y-2.5"
        >
          <div className="flex items-center gap-2 text-xs font-bold text-[#B91C1C]">
            <Warning
              className="w-4 h-4 shrink-0"
              weight="fill"
              aria-hidden="true"
            />
            <span>
              Atenção às restrições alimentares nos próximos {prepHorizon} dias
              ({summary.allergyNotices.length})
            </span>
          </div>
          <ul className="space-y-1.5">
            {summary.allergyNotices.map((notice) => (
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
                  {formatFriendlyDate(notice.deliveryDate, todayIso)} ·{' '}
                  {notice.time}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Pending Solicitado Notice */}
      {summary.pendingOrdersCount > 0 && (
        <div className="rounded-[14px] bg-[#FEF3C7]/65 border border-[#B45309]/20 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <p className="text-xs font-semibold text-[#92400E] tabular-nums">
            + {summary.pendingOrdersCount}{' '}
            {summary.pendingOrdersCount === 1
              ? 'encomenda em Solicitado ainda aguardando sua confirmação/sinal neste período.'
              : 'encomendas em Solicitado ainda aguardando sua confirmação/sinal neste período.'}
          </p>
          <button
            type="button"
            onClick={onReviewPending}
            className="min-h-[36px] px-3 rounded-[10px] bg-[#FFFFFF] border border-[#B45309]/25 text-xs font-semibold text-[#92400E] hover:bg-[#FEF3C7] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap self-start sm:self-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
          >
            Revisar pendentes
          </button>
        </div>
      )}

      {/* Consolidated Product + Size Checklist */}
      {summary.groups.length === 0 ? (
        <div className="rounded-[18px] bg-[#FFFFFF] border border-[#1F1714]/[0.09] confeita-card-surface p-10 text-center space-y-3">
          <div
            aria-hidden="true"
            className="w-14 h-14 mx-auto rounded-full bg-[#F5F0E8] border border-[#1F1714]/[0.07] flex items-center justify-center text-[#C92A4F]"
          >
            <CookingPot className="w-7 h-7" weight="duotone" />
          </div>
          <div className="space-y-1 max-w-sm mx-auto">
            <p className="font-display text-xl font-bold text-[#1F1714]">
              Nenhuma produção confirmada nos próximos {prepHorizon} dias
            </p>
            <p className="text-sm font-medium text-[#5C504A]">
              Assim que você confirmar encomendas na agenda, os totais por sabor
              e tamanho aparecem somados aqui.
            </p>
          </div>
        </div>
      ) : (
        <div className="rounded-[18px] bg-[#FFFFFF] border border-[#1F1714]/[0.09] confeita-card-surface divide-y divide-[#1F1714]/[0.07] overflow-hidden">
          {summary.groups.map((group) => {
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
                  onChange={() => onTogglePrepKey(group.key)}
                  className="mt-0.5 w-5 h-5 accent-[#1E6B52] shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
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
                        <Warning
                          className="w-3 h-3"
                          weight="fill"
                          aria-hidden="true"
                        />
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
  );
}
