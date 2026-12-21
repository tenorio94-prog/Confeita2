import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useConfeitaStore } from '../../store/confeitaStore';
import {
  buildOrderWhatsAppTemplate,
  buildWhatsAppHref,
  computeMoneyTag,
  formatFriendlyDate,
  getOrderBalance,
  type AppOrder,
  type OrderStatus,
} from '../../utils/appEngine';
import { detectAllergyAlerts, formatBRL } from '../../utils/confeita';
import { useRouter } from '../../utils/router';

interface OrderDetailSheetProps {
  order: AppOrder | null;
  onClose: () => void;
  onEdit: (order: AppOrder) => void;
}

const FLOW_STEPS: OrderStatus[] = [
  'Solicitado',
  'Confirmado',
  'Em produção',
  'Pronto',
  'Entregue',
];

const WHATSAPP_TABS: Array<{
  kind: 'confirm' | 'deposit' | 'eve' | 'ready';
  label: string;
}> = [
  { kind: 'confirm', label: 'Confirmar' },
  { kind: 'deposit', label: 'Cobrar sinal' },
  { kind: 'eve', label: 'Véspera' },
  { kind: 'ready', label: 'Bolo pronto' },
];

export function OrderDetailSheet({ order, onClose, onEdit }: OrderDetailSheetProps) {
  const {
    todayIso,
    profile,
    updateOrderStatus,
    recordPayment,
    confirmReportedPayments,
    cancelOrderWithUndo,
    showToast,
  } = useConfeitaStore();
  const { navigate } = useRouter();

  const [waKind, setWaKind] = useState<'confirm' | 'deposit' | 'eve' | 'ready'>('confirm');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [customPayOpen, setCustomPayOpen] = useState(false);
  const [customPayValue, setCustomPayValue] = useState('');

  useEffect(() => {
    if (!order) return;
    setCustomPayOpen(false);
    setCustomPayValue('');
    if (order.status === 'Solicitado') setWaKind('confirm');
    else if (order.status === 'Pronto') setWaKind('ready');
    else setWaKind('deposit');
  }, [order?.id, order?.status]);

  useEffect(() => {
    if (!order) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [order, onClose]);

  const balance = useMemo(() => (order ? getOrderBalance(order) : null), [order]);
  const moneyTag = useMemo(() => (order ? computeMoneyTag(order) : null), [order]);
  const allergies = useMemo(
    () => (order ? detectAllergyAlerts(order.notes) : []),
    [order]
  );

  const trackPath = order ? `/meu-pedido/${order.code.replace('#', '')}` : '/meu-pedido';
  const trackUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${trackPath}` : trackPath;

  const waMessage = useMemo(() => {
    if (!order) return '';
    return buildOrderWhatsAppTemplate({
      kind: waKind,
      order,
      profile,
      trackUrl,
    });
  }, [order, waKind, profile, trackUrl]);

  function copyText(text: string, id: string, feedback: string) {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedId(id);
    showToast(feedback);
    window.setTimeout(() => {
      setCopiedId((curr) => (curr === id ? null : curr));
    }, 1800);
  }

  function handleCustomPayment() {
    if (!order) return;
    const normalized = customPayValue.replace(/[^\d,.-]/g, '').replace(',', '.');
    const numeric = Number.parseFloat(normalized);
    if (!Number.isFinite(numeric) || numeric <= 0) return;
    recordPayment(order.id, {
      amountCents: Math.round(numeric * 100),
      status: 'Conferido',
      method: 'Pix',
    });
    setCustomPayValue('');
    setCustomPayOpen(false);
  }

  return (
    <AnimatePresence>
      {order && balance && moneyTag && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="order-detail-title"
          className="fixed inset-0 z-50 flex justify-end"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#1F1714]/45 backdrop-blur-[2px]"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-xl h-full bg-[#FAF7F2] border-l border-[#1F1714]/[0.1] shadow-2xl flex flex-col"
          >
            {/* Sticky Header */}
            <div className="px-5 sm:px-6 py-4 bg-[#FFFDF9] border-b border-[#1F1714]/[0.09] flex items-start justify-between gap-4 shrink-0">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-[#1F1714] tabular-nums">
                    {order.code}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[#F3EDE4] text-[#61554E] text-[11px] font-medium">
                    {order.source === 'link' ? 'Pedido pelo link' : 'Manual'}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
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
                <h2
                  id="order-detail-title"
                  className="font-display text-2xl font-medium tracking-[-0.02em] text-[#1F1714] truncate"
                >
                  {order.customerName}
                </h2>
                <p className="text-xs text-[#61554E] tabular-nums flex flex-wrap items-center gap-2">
                  <span>{formatFriendlyDate(order.deliveryDate, todayIso)}</span>
                  <span>·</span>
                  <span>{order.time}</span>
                  <span>·</span>
                  <span>{order.fulfillment}</span>
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar ficha do pedido"
                className="w-10 h-10 rounded-full bg-[#F3EDE4] hover:bg-[#1F1714] text-[#61554E] hover:text-[#FFFDF9] flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
              {/* Allergy Alert Banner */}
              {allergies.length > 0 && (
                <div className="rounded-2xl bg-[#FEE2E2] border border-[#B91C1C]/20 p-4 flex items-start gap-3">
                  <AlertTriangle
                    className="w-5 h-5 text-[#B91C1C] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="space-y-0.5">
                    <p className="text-xs font-bold text-[#B91C1C]">
                      Atenção na cozinha · Restrição alimentar detectada
                    </p>
                    <p className="text-xs text-[#7F1D1D]">
                      Termos encontrados: {allergies.join(', ')}. Revise antes de iniciar o preparo.
                    </p>
                  </div>
                </div>
              )}

              {/* Status Stepper */}
              <section className="rounded-2xl bg-[#FFFDF9] border border-[#1F1714]/[0.09] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#61554E]">
                    Etapa na cozinha
                  </p>
                  {order.status === 'Cancelado' && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#FEE2E2] text-[#B91C1C] text-[11px] font-semibold">
                      Cancelado
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                  {FLOW_STEPS.map((step) => {
                    const active = order.status === step;
                    return (
                      <button
                        key={step}
                        type="button"
                        onClick={() => updateOrderStatus(order.id, step)}
                        className={`min-h-[40px] px-2 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer text-center ${
                          active
                            ? 'bg-[#1F1714] text-[#FFFDF9]'
                            : 'bg-[#F3EDE4] text-[#61554E] hover:text-[#1F1714]'
                        }`}
                      >
                        {step}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Comanda Details */}
              <section className="rounded-2xl bg-[#FFFDF9] border border-[#1F1714]/[0.09] p-4 space-y-3.5">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="font-display text-lg font-medium text-[#1F1714]">
                    {order.productName}
                  </h3>
                  <span className="text-base font-bold text-[#1F1714] tabular-nums shrink-0">
                    {formatBRL(order.totalCents)}
                  </span>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2 border-t border-[#1F1714]/[0.08]">
                  <div>
                    <dt className="text-[#8C7E75]">Tamanho</dt>
                    <dd className="font-semibold text-[#1F1714] mt-0.5">
                      {order.sizeLabel}
                    </dd>
                  </div>
                  {order.batter && (
                    <div>
                      <dt className="text-[#8C7E75]">Massa / Base</dt>
                      <dd className="font-semibold text-[#1F1714] mt-0.5">
                        {order.batter}
                      </dd>
                    </div>
                  )}
                  {order.filling && (
                    <div>
                      <dt className="text-[#8C7E75]">Recheio / Acabamento</dt>
                      <dd className="font-semibold text-[#1F1714] mt-0.5">
                        {order.filling}
                      </dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-[#8C7E75]">Contato da cliente</dt>
                    <dd className="font-semibold text-[#1F1714] mt-0.5 flex items-center gap-1.5 tabular-nums">
                      <Phone className="w-3.5 h-3.5 text-[#8C7E75]" aria-hidden="true" />
                      <span>{order.phone}</span>
                    </dd>
                  </div>
                </dl>

                {order.extras && order.extras.length > 0 && (
                  <div className="pt-2 border-t border-[#1F1714]/[0.08] flex flex-wrap gap-1.5">
                    {order.extras.map((extra) => (
                      <span
                        key={extra}
                        className="px-2.5 py-1 rounded-full bg-[#F3EDE4] text-[#61554E] text-[11px] font-medium"
                      >
                        + {extra}
                      </span>
                    ))}
                  </div>
                )}

                {order.fulfillment === 'Entrega' && order.address && (
                  <div className="pt-2 border-t border-[#1F1714]/[0.08] flex items-start gap-2 text-xs text-[#61554E]">
                    <MapPin className="w-4 h-4 text-[#8C7E75] shrink-0 mt-0.5" />
                    <span>{order.address}</span>
                  </div>
                )}

                {order.notes && (
                  <div className="rounded-xl bg-[#FAF7F2] border border-[#1F1714]/[0.08] p-3 text-xs text-[#1F1714]">
                    <p className="text-[11px] font-semibold text-[#8C7E75] mb-1">
                      Observações da cliente
                    </p>
                    <p className="leading-relaxed">{order.notes}</p>
                  </div>
                )}
              </section>

              {/* Finance & Pix Verification */}
              <section className="rounded-2xl bg-[#FFFDF9] border border-[#1F1714]/[0.09] p-4 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#61554E]">
                    Pix e pagamentos
                  </p>
                  <span className="text-[11px] text-[#8C7E75] tabular-nums">
                    Regra de sinal: {order.depositPercent}% ({formatBRL(balance.expectedDepositCents)})
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2.5 tabular-nums">
                  <div className="rounded-xl bg-[#FAF7F2] border border-[#1F1714]/[0.07] p-3">
                    <p className="text-[11px] text-[#8C7E75]">Total</p>
                    <p className="text-sm font-bold text-[#1F1714] mt-0.5">
                      {formatBRL(balance.totalCents)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#E7F3EE]/60 border border-[#1E6B52]/15 p-3">
                    <p className="text-[11px] text-[#1E6B52]">Conferido</p>
                    <p className="text-sm font-bold text-[#1E6B52] mt-0.5">
                      {formatBRL(balance.confirmedCents)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#FAF7F2] border border-[#1F1714]/[0.07] p-3">
                    <p className="text-[11px] text-[#8C7E75]">Falta</p>
                    <p className="text-sm font-bold text-[#1F1714] mt-0.5">
                      {formatBRL(balance.dueCents)}
                    </p>
                  </div>
                </div>

                {/* Reported Pix Pending Confirmation */}
                {balance.reportedCents > 0 && (
                  <div className="rounded-xl bg-[#FEF3C7] border border-[#B45309]/20 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-[#B45309] tabular-nums">
                        Cliente avisou Pix de {formatBRL(balance.reportedCents)}
                      </p>
                      <p className="text-[11px] text-[#92400E] mt-0.5">
                        Confira no app do seu banco e valide para somar no caixa.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => confirmReportedPayments(order.id)}
                      className="min-h-[40px] px-4 py-2 rounded-full bg-[#1E6B52] hover:bg-[#16523F] text-[#FFFDF9] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Conferir Pix</span>
                    </button>
                  </div>
                )}

                {/* Quick Payment Buttons */}
                {balance.dueCents > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    {balance.confirmedCents === 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          recordPayment(order.id, {
                            amountCents: balance.expectedDepositCents,
                            status: 'Conferido',
                            method: 'Pix',
                            note: `Sinal de ${order.depositPercent}%`,
                          })
                        }
                        className="min-h-[40px] px-3.5 py-2 rounded-full bg-[#1F1714] hover:bg-[#3A2E29] text-[#FFFDF9] text-xs font-semibold cursor-pointer tabular-nums"
                      >
                        Confirmar sinal ({formatBRL(balance.expectedDepositCents)})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        recordPayment(order.id, {
                          amountCents: balance.dueCents,
                          status: 'Conferido',
                          method: 'Pix',
                          note: 'Quitação do saldo',
                        })
                      }
                      className="min-h-[40px] px-3.5 py-2 rounded-full bg-[#E7F3EE] hover:bg-[#1E6B52] text-[#1E6B52] hover:text-[#FFFDF9] text-xs font-semibold transition-colors cursor-pointer tabular-nums"
                    >
                      Quitar restante ({formatBRL(balance.dueCents)})
                    </button>
                    <button
                      type="button"
                      onClick={() => setCustomPayOpen((v) => !v)}
                      className="min-h-[40px] px-3 py-2 rounded-full bg-[#F3EDE4] text-[#61554E] hover:text-[#1F1714] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Outro valor</span>
                    </button>
                  </div>
                )}

                {customPayOpen && (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={customPayValue}
                      onChange={(e) => setCustomPayValue(e.target.value)}
                      placeholder="Ex: 50,00"
                      className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#FAF7F2] border border-[#1F1714]/[0.14] text-sm text-[#1F1714] focus:outline-none focus:border-[#1F1714]"
                    />
                    <button
                      type="button"
                      onClick={handleCustomPayment}
                      className="min-h-[40px] px-4 rounded-xl bg-[#1F1714] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                    >
                      Lançar
                    </button>
                  </div>
                )}
              </section>

              {/* Customer Tracking Link */}
              <section className="rounded-2xl bg-[#F3EDE4] border border-[#1F1714]/[0.09] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#1F1714]">
                    Link de acompanhamento da cliente
                  </p>
                  <p className="text-xs text-[#61554E] truncate tabular-nums mt-0.5">
                    {trackPath}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      copyText(trackUrl, 'track-url', 'Link de acompanhamento copiado!')
                    }
                    className="min-h-[38px] px-3 rounded-full bg-[#FFFDF9] border border-[#1F1714]/[0.12] text-xs font-semibold text-[#1F1714] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedId === 'track-url' ? (
                      <Check className="w-3.5 h-3.5 text-[#1E6B52]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>Copiar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigate(trackPath);
                    }}
                    className="min-h-[38px] px-3 rounded-full bg-[#1F1714] text-[#FFFDF9] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Store className="w-3.5 h-3.5" />
                    <span>Ver como cliente</span>
                  </button>
                </div>
              </section>

              {/* Ready WhatsApp Messages */}
              <section className="rounded-2xl bg-[#FFFDF9] border border-[#1F1714]/[0.09] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#61554E]">
                    Mensagens prontas para WhatsApp
                  </p>
                  <span className="text-[11px] text-[#8C7E75]">
                    Tom {profile.whatsappTone}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {WHATSAPP_TABS.map((tab) => (
                    <button
                      key={tab.kind}
                      type="button"
                      onClick={() => setWaKind(tab.kind)}
                      className={`min-h-[36px] px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                        waKind === tab.kind
                          ? 'bg-[#1F1714] text-[#FFFDF9]'
                          : 'bg-[#F3EDE4] text-[#61554E] hover:text-[#1F1714]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="rounded-xl bg-[#FAF7F2] border border-[#1F1714]/[0.08] p-3.5 text-xs leading-relaxed text-[#1F1714]">
                  {waMessage}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={buildWhatsAppHref(order.phone, waMessage)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 min-h-[44px] px-4 py-2.5 rounded-full bg-[#C92A4F] hover:bg-[#AD2041] text-[#FFFDF9] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Abrir no WhatsApp</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(waMessage, 'wa-msg', 'Mensagem copiada para o WhatsApp!')
                    }
                    className="min-h-[44px] px-4 py-2.5 rounded-full bg-[#F3EDE4] hover:bg-[#1F1714] text-[#1F1714] hover:text-[#FFFDF9] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {copiedId === 'wa-msg' ? (
                      <Check className="w-4 h-4 text-[#1E6B52]" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                    <span>Copiar texto</span>
                  </button>
                </div>
              </section>
            </div>

            {/* Footer Actions */}
            <div className="px-5 sm:px-6 py-4 bg-[#FFFDF9] border-t border-[#1F1714]/[0.09] flex items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onEdit(order);
                }}
                className="min-h-[42px] px-4 py-2 rounded-full bg-[#F3EDE4] hover:bg-[#1F1714] text-[#1F1714] hover:text-[#FFFDF9] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Editar pedido</span>
              </button>

              {order.status !== 'Cancelado' && (
                <button
                  type="button"
                  onClick={() => {
                    cancelOrderWithUndo(order.id);
                    onClose();
                  }}
                  className="min-h-[42px] px-4 py-2 rounded-full bg-[#FEE2E2]/70 hover:bg-[#FEE2E2] text-[#B91C1C] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Cancelar pedido</span>
                </button>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
