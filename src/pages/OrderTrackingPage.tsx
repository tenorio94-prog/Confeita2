import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ChatCircle as MessageCircle,
  Check,
  CheckCircle as CheckCircle2,
  Copy,
  MagnifyingGlass as Search,
  Storefront as Store,
  Warning as AlertTriangle,
} from '@phosphor-icons/react';
import { useConfeitaStore } from '../store/confeitaStore';
import {
  buildWhatsAppHref,
  formatFriendlyDate,
  getOrderBalance,
  type OrderStatus,
} from '../utils/appEngine';
import { detectAllergyAlerts, formatBRL } from '../utils/confeita';
import { AppLink, useRouter } from '../utils/router';

const TIMELINE: Array<{ status: OrderStatus; label: string; desc: string }> = [
  { status: 'Solicitado', label: 'Encomenda enviada', desc: 'Falta a confeitaria confirmar sua encomenda.' },
  { status: 'Confirmado', label: 'Confirmado na agenda', desc: 'Data reservada no forno' },
  { status: 'Em produção', label: 'Na cozinha', desc: 'Seu doce está sendo preparado' },
  { status: 'Pronto', label: 'Pronto', desc: 'Liberado para retirada ou entrega' },
  { status: 'Entregue', label: 'Entregue', desc: 'Bom apetite — agora é só aproveitar.' },
];

export function OrderTrackingPage({ codeParam }: { codeParam?: string }) {
  const { todayIso, profile, orders, recordPayment } = useConfeitaStore();
  const { navigate } = useRouter();

  const [lookupCode, setLookupCode] = useState(codeParam ?? '');
  const [copiedPix, setCopiedPix] = useState(false);
  const [justReported, setJustReported] = useState(false);

  const normalizedParam = (codeParam ?? '').replace(/^#/, '').trim().toUpperCase();

  const order = useMemo(() => {
    if (!normalizedParam) return null;
    return (
      orders.find(
        (o) => o.code.replace(/^#/, '').toUpperCase() === normalizedParam
      ) ?? null
    );
  }, [orders, normalizedParam]);

  const balance = useMemo(() => (order ? getOrderBalance(order) : null), [order]);
  const allergies = useMemo(
    () => (order ? detectAllergyAlerts(order.notes) : []),
    [order]
  );

  const currentStepIdx = order
    ? TIMELINE.findIndex((t) => t.status === order.status)
    : -1;

  function handleLookup(e: FormEvent) {
    e.preventDefault();
    const cleaned = lookupCode.replace(/^#/, '').trim();
    if (!cleaned) return;
    navigate(`/meu-pedido/${cleaned}`);
  }

  function handleCopyPix() {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(profile.pixKey).catch(() => {});
    }
    setCopiedPix(true);
    window.setTimeout(() => setCopiedPix(false), 1800);
  }

  function handleReportPix() {
    if (!order || !balance) return;
    const amountToReport =
      balance.confirmedCents === 0 ? balance.expectedDepositCents : balance.dueCents;
    if (amountToReport <= 0) return;

    recordPayment(order.id, {
      amountCents: amountToReport,
      status: 'Informado',
      method: 'Pix',
      note: 'Cliente avisou pelo link de acompanhamento',
    });
    setJustReported(true);
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1F1714]">
      <header className="sticky top-0 z-30 h-14 bg-[#FAF7F2]/90 backdrop-blur-md border-b border-[#1F1714]/[0.08]">
        <div className="max-w-3xl mx-auto h-full px-5 sm:px-8 flex items-center justify-between gap-4">
          <AppLink
            to={`/p/${profile.slug}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#61554E] hover:text-[#1F1714]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Voltar para {profile.atelierName}</span>
          </AppLink>

          <AppLink
            to="/app"
            className="min-h-[34px] px-3 rounded-full bg-[#F3EDE4] hover:bg-[#1F1714] text-[#61554E] hover:text-[#FFFDF9] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <Store className="w-3.5 h-3.5" />
            <span>Painel da confeiteira</span>
          </AppLink>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-5 sm:px-8 py-8 sm:py-12 space-y-6">
        {!order || !balance ? (
          <section className="rounded-3xl bg-[#FFFDF9] border border-[#1F1714]/[0.09] p-7 sm:p-10 space-y-5 text-center">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#C92A4F]">
                Acompanhar encomenda
              </p>
              <h1 className="font-display text-3xl font-medium text-[#1F1714]">
                {normalizedParam
                  ? `Não encontramos a encomenda #${normalizedParam}`
                  : 'Digite o código da sua encomenda'}
              </h1>
              <p className="text-sm text-[#61554E]">
                Coloca o código que você recebeu na confirmação (por exemplo,{' '}
                <strong className="text-[#1F1714]">CF-1042</strong>).
              </p>
            </div>

            <form
              onSubmit={handleLookup}
              className="max-w-sm mx-auto flex items-center gap-2"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#8C7E75] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={lookupCode}
                  onChange={(e) => setLookupCode(e.target.value)}
                  placeholder="CF-1042"
                  className="w-full min-h-[46px] pl-10 pr-4 rounded-full bg-[#FAF7F2] border border-[#1F1714]/[0.14] text-sm font-semibold text-[#1F1714]"
                />
              </div>
              <button
                type="submit"
                className="min-h-[46px] px-5 rounded-full bg-[#C92A4F] hover:bg-[#AD2041] text-[#FFFDF9] text-sm font-semibold cursor-pointer"
              >
                Buscar
              </button>
            </form>
          </section>
        ) : (
          <>
            {/* Order Header */}
            <section className="rounded-3xl bg-[#FFFDF9] border border-[#1F1714]/[0.09] p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[#8C7E75] tabular-nums">
                    {profile.atelierName} · Encomenda {order.code}
                  </p>
                  <h1 className="font-display text-3xl font-medium tracking-[-0.02em] text-[#1F1714]">
                    Oi, {order.customerName.split(' ')[0]}!
                  </h1>
                  <p className="text-sm text-[#61554E] tabular-nums">
                    {order.fulfillment} prevista para{' '}
                    <strong className="text-[#1F1714]">
                      {formatFriendlyDate(order.deliveryDate, todayIso)} às {order.time}
                    </strong>
                  </p>
                </div>

                <span
                  className={`px-3 py-1 rounded-full text-xs font-semibold ${
                    order.status === 'Cancelado'
                      ? 'bg-[#FEE2E2] text-[#B91C1C]'
                      : order.status === 'Pronto' || order.status === 'Entregue'
                        ? 'bg-[#E7F3EE] text-[#1E6B52]'
                        : 'bg-[#F3EDE4] text-[#1F1714]'
                  }`}
                >
                  {order.status}
                </span>
              </div>

              {/* Status Timeline */}
              {order.status !== 'Cancelado' && (
                <ol className="space-y-3 pt-4 border-t border-[#1F1714]/[0.08]">
                  {TIMELINE.map((item, idx) => {
                    const reached = idx <= currentStepIdx;
                    const current = idx === currentStepIdx;
                    return (
                      <li key={item.status} className="flex items-start gap-3">
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold ${
                            reached
                              ? 'bg-[#1E6B52] text-[#FFFDF9]'
                              : 'bg-[#F3EDE4] text-[#8C7E75]'
                          }`}
                        >
                          {reached ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                        </span>
                        <div>
                          <p
                            className={`text-sm font-semibold ${
                              current
                                ? 'text-[#1F1714]'
                                : reached
                                  ? 'text-[#1F1714]/85'
                                  : 'text-[#8C7E75]'
                            }`}
                          >
                            {item.label}
                          </p>
                          <p className="text-xs text-[#61554E]">{item.desc}</p>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>

            {/* Pix Payment & "Já fiz o Pix" Action */}
            <section className="rounded-3xl bg-[#FFFDF9] border border-[#1F1714]/[0.09] p-6 sm:p-8 space-y-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-xl font-medium text-[#1F1714]">
                  Pagamento via Pix
                </h2>
                <span className="text-xs font-semibold text-[#8C7E75] tabular-nums">
                  Total: {formatBRL(balance.totalCents)}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5 tabular-nums">
                <div className="rounded-2xl bg-[#FAF7F2] p-3.5 border border-[#1F1714]/[0.07]">
                  <p className="text-[11px] text-[#8C7E75]">Sinal ({order.depositPercent}%)</p>
                  <p className="text-sm font-bold text-[#1F1714] mt-0.5">
                    {formatBRL(balance.expectedDepositCents)}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#E7F3EE]/60 p-3.5 border border-[#1E6B52]/15">
                  <p className="text-[11px] text-[#1E6B52]">Confirmado</p>
                  <p className="text-sm font-bold text-[#1E6B52] mt-0.5">
                    {formatBRL(balance.confirmedCents)}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#FAF7F2] p-3.5 border border-[#1F1714]/[0.07]">
                  <p className="text-[11px] text-[#8C7E75]">Falta pagar</p>
                  <p className="text-sm font-bold text-[#1F1714] mt-0.5">
                    {formatBRL(balance.dueCents)}
                  </p>
                </div>
              </div>

              {balance.dueCents === 0 ? (
                <div className="rounded-2xl bg-[#E7F3EE] p-4 text-xs font-semibold text-[#1E6B52] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Encomenda quitada. Obrigada pela preferência.</span>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="rounded-2xl bg-[#F3EDE4] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-[#61554E]">
                        Chave Pix · {profile.pixRecipient}
                      </p>
                      <p className="text-sm font-bold text-[#1F1714] truncate mt-0.5">
                        {profile.pixKey}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyPix}
                      className="min-h-[40px] px-4 rounded-full bg-[#1F1714] text-[#FFFDF9] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                    >
                      {copiedPix ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedPix ? 'Chave copiada' : 'Copiar chave Pix'}</span>
                    </button>
                  </div>

                  {balance.reportedCents > 0 || justReported ? (
                    <div className="rounded-2xl bg-[#FEF3C7] border border-[#B45309]/20 p-4 space-y-1">
                      <p className="text-xs font-bold text-[#B45309] tabular-nums">
                        Aviso enviado. Pix de {formatBRL(balance.reportedCents)} aguardando conferência
                      </p>
                      <p className="text-xs text-[#92400E]">
                        A {profile.atelierName} já recebeu seu aviso no painel e vai conferir no extrato bancário.
                      </p>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={handleReportPix}
                      className="w-full min-h-[48px] px-6 rounded-full bg-[#C92A4F] hover:bg-[#AD2041] text-[#FFFDF9] text-sm font-semibold shadow-[0_6px_18px_rgba(201,42,79,0.24)] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        Já fiz o Pix de{' '}
                        {formatBRL(
                          balance.confirmedCents === 0
                            ? balance.expectedDepositCents
                            : balance.dueCents
                        )}{' '}
                        (avisar confeitaria)
                      </span>
                    </button>
                  )}
                </div>
              )}
            </section>

            {/* Order Specs */}
            <section className="rounded-3xl bg-[#FFFDF9] border border-[#1F1714]/[0.09] p-6 sm:p-8 space-y-4">
              <h2 className="font-display text-xl font-medium text-[#1F1714]">
                Detalhes da encomenda
              </h2>
              <div className="space-y-1.5 text-sm">
                <p className="font-semibold text-[#1F1714]">
                  {order.productName} · {order.sizeLabel}
                </p>
                {(order.batter || order.filling) && (
                  <p className="text-[#61554E]">
                    {[order.batter, order.filling].filter(Boolean).join(' · ')}
                  </p>
                )}
                {order.extras && order.extras.length > 0 && (
                  <p className="text-[#61554E]">
                    Adicionais: {order.extras.join(', ')}
                  </p>
                )}
                {order.address && (
                  <p className="text-[#61554E]">Endereço: {order.address}</p>
                )}
                {order.notes && (
                  <p className="text-[#61554E] pt-1">Observações: {order.notes}</p>
                )}
              </div>

              {allergies.length > 0 && (
                <div className="px-3.5 py-2.5 rounded-2xl bg-[#FEE2E2] text-[#B91C1C] text-xs font-semibold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    Restrição registrada para a cozinha: {allergies.join(', ')}
                  </span>
                </div>
              )}

              <div className="pt-2">
                <a
                  href={buildWhatsAppHref(
                    profile.whatsapp,
                    `Oi, ${profile.atelierName}! Tudo bem? Estou falando sobre a minha encomenda ${order.code}.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-5 rounded-full bg-[#F3EDE4] hover:bg-[#1F1714] text-[#1F1714] hover:text-[#FFFDF9] text-xs font-semibold inline-flex items-center gap-2 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Falar com a confeitaria no WhatsApp</span>
                </a>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
