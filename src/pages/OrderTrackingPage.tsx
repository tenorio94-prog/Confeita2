import { useMemo, useState, type CSSProperties, type FormEvent } from 'react';
import {
  ArrowLeft,
  CalendarCheck,
  Camera,
  CaretDown,
  ChatCircle as MessageCircle,
  Check,
  CheckCircle as CheckCircle2,
  CookingPot,
  Copy,
  Heart,
  MagnifyingGlass as Search,
  QrCode,
  Receipt,
  Sparkle,
  Storefront as Store,
  Warning as AlertTriangle,
  WhatsappLogo,
} from '@phosphor-icons/react';
import { motion, useReducedMotion } from 'motion/react';
import { PixQrCode } from '../components/app/PixQrCode';
import { STORE_PALETTES } from '../data/confeitaData';
import { useConfeitaStore } from '../store/confeitaStore';
import {
  buildWhatsAppHref,
  formatFriendlyDate,
  getOrderBalance,
  type OrderStatus,
} from '../utils/appEngine';
import { detectAllergyAlerts, formatBRL } from '../utils/confeita';
import { buildPixCopyPasteCode } from '../utils/pixPayload';
import { AppLink, useRouter } from '../utils/router';
import {
  getTrackingStageIndex,
  getTrackingStageMeta,
  TRACKING_STAGES,
} from '../utils/trackingJourney';

const STAGE_ICON_MAP: Record<
  Exclude<OrderStatus, 'Cancelado'>,
  typeof Receipt
> = {
  Solicitado: Receipt,
  Confirmado: CalendarCheck,
  'Em produção': CookingPot,
  Pronto: Sparkle,
  Entregue: Heart,
};

export function OrderTrackingPage({ codeParam }: { codeParam?: string }) {
  const { todayIso, cloudSynced, profile, orders, recordPayment } = useConfeitaStore();
  const { navigate } = useRouter();
  const prefersReducedMotion = Boolean(useReducedMotion());

  const [lookupCode, setLookupCode] = useState(codeParam ?? '');
  const [copiedId, setCopiedId] = useState<'brcode' | 'key' | null>(null);
  const [justReported, setJustReported] = useState(false);
  const [mobileQrOpen, setMobileQrOpen] = useState(false);

  const activePalette = useMemo(
    () => STORE_PALETTES.find((p) => p.id === profile.paletteId) ?? STORE_PALETTES[0],
    [profile.paletteId]
  );

  const scopedThemeStyle = useMemo(
    () =>
      ({
        '--store-accent': activePalette.accentHex,
        '--store-accent-hover': activePalette.accentHoverHex,
        '--store-soft': activePalette.softHex,
      }) as CSSProperties,
    [activePalette]
  );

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

  const isOrderAccepted = Boolean(
    order && order.status !== 'Solicitado' && order.status !== 'Cancelado'
  );

  const amountToPayCents = useMemo(() => {
    if (!balance || balance.dueCents <= 0) return 0;
    const neededDeposit = Math.max(0, balance.expectedDepositCents - balance.confirmedCents);
    return neededDeposit > 0 ? Math.min(neededDeposit, balance.dueCents) : balance.dueCents;
  }, [balance]);

  // Privacy invariant: read Pix strictly from the accepted order (local demo fallback only when accepted & offline)
  const authorizedPixKey = useMemo(() => {
    if (!order || !isOrderAccepted) return '';
    if (order.authorizedPixKey?.trim()) return order.authorizedPixKey.trim();
    return !cloudSynced ? profile.pixKey?.trim() ?? '' : '';
  }, [order, isOrderAccepted, cloudSynced, profile.pixKey]);

  const authorizedPixRecipient = useMemo(() => {
    if (!order || !isOrderAccepted) return '';
    if (order.authorizedPixRecipient?.trim()) return order.authorizedPixRecipient.trim();
    return !cloudSynced ? profile.pixRecipient?.trim() || profile.atelierName : profile.atelierName;
  }, [order, isOrderAccepted, cloudSynced, profile.pixRecipient, profile.atelierName]);

  const pixCopyPasteCode = useMemo(() => {
    if (!order || !isOrderAccepted || amountToPayCents <= 0) {
      return '';
    }
    if (authorizedPixKey) {
      return buildPixCopyPasteCode({
        pixKey: authorizedPixKey,
        merchantName: authorizedPixRecipient || profile.atelierName,
        merchantCity: 'BRASIL',
        amountCents: amountToPayCents,
        txid: order.code,
      });
    }
    return order.authorizedPixPayload?.trim() ?? '';
  }, [order, isOrderAccepted, authorizedPixKey, authorizedPixRecipient, profile.atelierName, amountToPayCents]);

  const currentStepIdx = order ? getTrackingStageIndex(order.status) : -1;
  const activeStageMeta = order ? getTrackingStageMeta(order.status) : null;
  const ActiveStageIcon = activeStageMeta ? STAGE_ICON_MAP[activeStageMeta.status] : Receipt;

  function handleLookup(e: FormEvent) {
    e.preventDefault();
    const cleaned = lookupCode.replace(/^#/, '').trim();
    if (!cleaned) return;
    navigate(`/meu-pedido/${cleaned}`);
  }

  function handleCopyText(text: string, kind: 'brcode' | 'key') {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedId(kind);
    window.setTimeout(() => setCopiedId((prev) => (prev === kind ? null : prev)), 1800);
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
    <div style={scopedThemeStyle} className="min-h-screen bg-[#F6F1E9] text-[#1F1714]">
      <header className="sticky top-0 z-30 h-14 bg-[#FEFCF9]/92 backdrop-blur-md border-b border-[#1F1714]/[0.08]">
        <div className="max-w-3xl mx-auto h-full px-5 sm:px-8 flex items-center justify-between gap-4">
          <AppLink
            to={`/p/${profile.slug}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5C504A] hover:text-[#1F1714] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 rounded-[10px]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Voltar para {profile.atelierName}</span>
          </AppLink>

          <AppLink
            to="/app"
            className="min-h-[34px] px-3 rounded-[10px] bg-[#F5F0E8] hover:bg-[#1F1714] text-[#5C504A] hover:text-[#FEFCF9] text-xs font-semibold inline-flex items-center gap-1.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98]"
          >
            <Store className="w-3.5 h-3.5" />
            <span>Painel da confeiteira</span>
          </AppLink>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-5 sm:px-8 py-8 sm:py-12 space-y-6">
        {!order || !balance ? (
          <section className="rounded-[18px] bg-[#FFFFFF] border border-[#1F1714]/[0.09] confeita-card-surface p-7 sm:p-10 space-y-5 text-center">
            <div className="space-y-2">
              <p className="text-xs font-semibold store-accent-text">
                Acompanhar encomenda
              </p>
              <h1 className="font-display text-3xl font-semibold text-[#1F1714]">
                {normalizedParam
                  ? `Não encontramos a encomenda #${normalizedParam}`
                  : 'Digite o código da sua encomenda'}
              </h1>
              <p className="text-sm text-[#5C504A]">
                Coloca o código que você recebeu na confirmação (por exemplo,{' '}
                <strong className="text-[#1F1714]">CF-1042</strong>).
              </p>
            </div>

            <form
              onSubmit={handleLookup}
              className="max-w-sm mx-auto flex items-center gap-2"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#887B73] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={lookupCode}
                  onChange={(e) => setLookupCode(e.target.value)}
                  placeholder="CF-1042"
                  className="w-full min-h-[46px] pl-10 pr-4 rounded-[10px] bg-[#FEFCF9] border border-[#1F1714]/[0.14] text-sm font-semibold text-[#1F1714] focus:outline-none focus:ring-2 focus:ring-[#C92A4F] focus:border-transparent"
                />
              </div>
              <button
                type="submit"
                className="min-h-[46px] px-5 rounded-[10px] store-accent-btn text-[#FEFCF9] text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer"
              >
                Buscar
              </button>
            </form>
          </section>
        ) : (
          <>
            {/* Kitchen Live Journey Card ("iFood da cozinha") */}
            <section
              data-testid="tracking-journey-card"
              className="rounded-[18px] bg-[#FFFFFF] border border-[#1F1714]/[0.09] confeita-card-surface p-6 sm:p-8 space-y-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[#887B73] tabular-nums">
                    {profile.atelierName} · Encomenda {order.code}
                  </p>
                  <h1 className="font-display text-3xl font-semibold tracking-[-0.02em] text-[#1F1714]">
                    Oi, {order.customerName.split(' ')[0]}!
                  </h1>
                  <p className="text-sm text-[#5C504A] tabular-nums">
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
                        : 'store-surface-soft store-accent-text'
                  }`}
                >
                  {order.status}
                </span>
              </div>

              {order.status === 'Cancelado' ? (
                /* Calm Cancelled State (never shows a broken progress bar) */
                <div
                  data-testid="tracking-cancelled-card"
                  className="rounded-[14px] bg-[#F6F1E9] border border-[#1F1714]/[0.09] p-5 space-y-3.5"
                >
                  <div className="space-y-1">
                    <p className="font-display text-lg font-semibold text-[#1F1714]">
                      Esta encomenda foi cancelada
                    </p>
                    <p className="text-sm text-[#5C504A] leading-relaxed">
                      Se você quiser remarcar para outra data ou tirar alguma dúvida, pode chamar a{' '}
                      <strong className="text-[#1F1714]">{profile.atelierName}</strong> direto no WhatsApp.
                    </p>
                  </div>
                  <a
                    href={buildWhatsAppHref(
                      profile.whatsapp,
                      `Oi, ${profile.atelierName}! Tudo bem? Gostaria de conversar sobre a encomenda ${order.code}.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] px-5 rounded-[10px] bg-[#1F1714] hover:bg-[#332722] text-[#FEFCF9] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98]"
                  >
                    <WhatsappLogo className="w-4 h-4 text-[#A7F3D0]" weight="fill" aria-hidden="true" />
                    <span>Falar com a confeitaria no WhatsApp</span>
                  </a>
                </div>
              ) : activeStageMeta ? (
                <div className="space-y-5 pt-2">
                  {/* Highlighted Current Status Hero */}
                  <div
                    data-testid="tracking-active-hero"
                    className="rounded-[14px] bg-[#FEFCF9] border border-[#1F1714]/[0.09] p-4 sm:p-5 space-y-4"
                  >
                    <div className="flex items-start gap-3.5">
                      <div
                        className={`w-11 h-11 rounded-[14px] flex items-center justify-center shrink-0 ${
                          order.status === 'Pronto' || order.status === 'Entregue'
                            ? 'bg-[#E7F3EE] text-[#1E6B52]'
                            : 'store-surface-soft store-accent-text'
                        }`}
                      >
                        <ActiveStageIcon className="w-6 h-6" weight="duotone" aria-hidden="true" />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <h2 className="font-display text-lg sm:text-xl font-semibold text-[#1F1714] leading-snug">
                            {activeStageMeta.title}
                          </h2>
                          <span className="text-xs font-bold text-[#887B73] tabular-nums shrink-0">
                            {currentStepIdx + 1}/{TRACKING_STAGES.length}
                          </span>
                        </div>
                        <p className="text-sm text-[#5C504A] leading-relaxed">
                          {activeStageMeta.warmMessage}
                        </p>
                      </div>
                    </div>

                    {/* Smooth Animated Progress Bar */}
                    <div
                      className="h-2 w-full rounded-full bg-[#F5F0E8] overflow-hidden"
                      role="progressbar"
                      aria-valuenow={activeStageMeta.progressPercent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`Progresso da encomenda: ${activeStageMeta.title}`}
                    >
                      <motion.div
                        initial={
                          prefersReducedMotion
                            ? { width: `${activeStageMeta.progressPercent}%` }
                            : { width: '0%' }
                        }
                        animate={{ width: `${activeStageMeta.progressPercent}%` }}
                        transition={
                          prefersReducedMotion
                            ? { duration: 0 }
                            : { duration: 0.65, ease: [0.16, 1, 0.3, 1] }
                        }
                        className={`h-full rounded-full ${
                          order.status === 'Pronto' || order.status === 'Entregue'
                            ? 'bg-[#1E6B52]'
                            : 'store-accent-btn'
                        }`}
                      />
                    </div>
                  </div>

                  {/* Visual 5-Stage Kitchen Stepper */}
                  <ol
                    aria-label="Etapas na cozinha"
                    className="grid grid-cols-5 gap-1.5 sm:gap-2 pt-1"
                  >
                    {TRACKING_STAGES.map((stage, idx) => {
                      const StageIcon = STAGE_ICON_MAP[stage.status];
                      const completed = idx < currentStepIdx;
                      const current = idx === currentStepIdx;
                      const reached = idx <= currentStepIdx;
                      return (
                        <li
                          key={stage.status}
                          aria-current={current ? 'step' : undefined}
                          className="flex flex-col items-center text-center gap-1.5"
                        >
                          <div
                            className={`relative w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center transition-all ${
                              current
                                ? order.status === 'Pronto' || order.status === 'Entregue'
                                  ? 'bg-[#1E6B52] text-[#FEFCF9] ring-4 ring-[#E7F3EE]'
                                  : 'store-accent-btn text-[#FEFCF9] ring-4 ring-[#F5F0E8]'
                                : completed
                                  ? 'bg-[#1E6B52] text-[#FEFCF9]'
                                  : 'bg-[#F5F0E8] text-[#887B73]'
                            }`}
                          >
                            {completed ? (
                              <Check className="w-4 h-4" weight="bold" aria-hidden="true" />
                            ) : (
                              <StageIcon
                                className="w-4 h-4 sm:w-[18px] sm:h-[18px]"
                                weight={current ? 'fill' : 'regular'}
                                aria-hidden="true"
                              />
                            )}
                          </div>
                          <span
                            className={`text-xs leading-tight ${
                              current
                                ? 'font-bold text-[#1F1714]'
                                : reached
                                  ? 'font-semibold text-[#5C504A]'
                                  : 'font-medium text-[#887B73]'
                            }`}
                          >
                            {stage.shortLabel}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              ) : null}
            </section>

            {/* Polaroid / Vitrine Card: "Ficou pronto assim" */}
            {order.readyPhotoDataUrl && order.status !== 'Cancelado' && (
              <section
                data-testid="tracking-ready-photo-card"
                className="rounded-[18px] bg-[#FFFFFF] border border-[#1F1714]/[0.1] confeita-card-surface p-5 sm:p-6 space-y-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="inline-flex items-center gap-2">
                    <span className="w-8 h-8 rounded-[10px] store-surface-soft store-accent-text flex items-center justify-center shrink-0">
                      <Camera className="w-4 h-4" weight="duotone" aria-hidden="true" />
                    </span>
                    <div>
                      <h2 className="font-display text-xl font-semibold text-[#1F1714] leading-tight">
                        Ficou pronto assim
                      </h2>
                      <p className="text-xs font-medium text-[#5C504A]">
                        Registro direto da bancada da {profile.atelierName}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Artisan Polaroid Frame */}
                <figure className="mx-auto max-w-md rounded-[18px] bg-[#FEFCF9] border border-[#1F1714]/[0.1] p-3 pb-4 shadow-[0_14px_34px_-18px_rgba(31,23,20,0.22)] space-y-3">
                  <div className="rounded-[14px] overflow-hidden bg-[#F6F1E9] aspect-[4/3]">
                    <img
                      src={order.readyPhotoDataUrl}
                      alt={`Foto do bolo pronto: ${order.productName}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <figcaption className="px-1 flex items-baseline justify-between gap-3">
                    <span className="font-display italic text-sm font-medium text-[#1F1714] truncate">
                      {order.productName}
                    </span>
                    <span className="text-xs font-medium text-[#887B73] whitespace-nowrap shrink-0">
                      {profile.atelierName}
                    </span>
                  </figcaption>
                </figure>

                <div className="flex justify-center">
                  <a
                    href={buildWhatsAppHref(
                      profile.whatsapp,
                      `Oi, ${profile.atelierName}! Vi a foto da minha encomenda ${order.code} (${order.productName}) e amei como ficou!`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full sm:w-auto min-h-[44px] px-5 rounded-[10px] bg-[#1F1714] hover:bg-[#332722] text-[#FEFCF9] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98]"
                  >
                    <WhatsappLogo className="w-4 h-4 text-[#A7F3D0]" weight="fill" aria-hidden="true" />
                    <span>Comentar no WhatsApp</span>
                  </a>
                </div>
              </section>
            )}

            {/* Pix Payment & "Já fiz o Pix" Action (Strict Privacy Invariant Preserved) */}
            <section className="rounded-[18px] bg-[#FFFFFF] border border-[#1F1714]/[0.09] confeita-card-surface p-6 sm:p-8 space-y-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-xl font-semibold text-[#1F1714]">
                  Pagamento via Pix
                </h2>
                <span className="text-xs font-semibold text-[#887B73] tabular-nums">
                  Total: {formatBRL(balance.totalCents)}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5 tabular-nums">
                <div className="rounded-[14px] bg-[#F6F1E9] p-3.5 border border-[#1F1714]/[0.07]">
                  <p className="text-xs font-medium text-[#887B73]">Sinal ({order.depositPercent}%)</p>
                  <p className="text-sm font-bold text-[#1F1714] mt-0.5">
                    {formatBRL(balance.expectedDepositCents)}
                  </p>
                </div>
                <div className="rounded-[14px] bg-[#E7F3EE]/60 p-3.5 border border-[#1E6B52]/15">
                  <p className="text-xs font-medium text-[#1E6B52]">Confirmado</p>
                  <p className="text-sm font-bold text-[#1E6B52] mt-0.5">
                    {formatBRL(balance.confirmedCents)}
                  </p>
                </div>
                <div className="rounded-[14px] bg-[#F6F1E9] p-3.5 border border-[#1F1714]/[0.07]">
                  <p className="text-xs font-medium text-[#887B73]">Falta pagar</p>
                  <p className="text-sm font-bold text-[#1F1714] mt-0.5">
                    {formatBRL(balance.dueCents)}
                  </p>
                </div>
              </div>

              {balance.dueCents === 0 ? (
                <div className="rounded-[14px] bg-[#E7F3EE] p-4 text-xs font-semibold text-[#1E6B52] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Encomenda quitada. Obrigada pela preferência.</span>
                </div>
              ) : !isOrderAccepted ? (
                <div
                  data-testid="tracking-pix-pending-approval"
                  className="rounded-[14px] bg-[#F5F0E8] border border-[#1F1714]/[0.08] p-4 space-y-1.5"
                >
                  <p className="text-xs font-bold text-[#1F1714]">
                    {order.status === 'Cancelado'
                      ? 'Encomenda cancelada'
                      : 'Aguardando confirmação da confeitaria'}
                  </p>
                  <p className="text-xs text-[#5C504A] leading-relaxed">
                    {order.status === 'Cancelado'
                      ? 'Esta encomenda foi cancelada e não possui cobrança ativa.'
                      : `Assim que a ${profile.atelierName} confirmar sua vaga na agenda, o Pix Copia e Cola com o valor exato (${formatBRL(amountToPayCents)}) vai aparecer aqui.`}
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {pixCopyPasteCode && (
                    <div
                      data-testid="tracking-pix-copia-cola"
                      className="rounded-[14px] bg-[#E7F3EE]/65 border border-[#1E6B52]/20 p-4 space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#1E6B52] tabular-nums">
                            Pix Copia e Cola ({formatBRL(amountToPayCents)})
                          </p>
                          <p className="text-xs text-[#1E6B52]/85">
                            Cole no app do seu banco — o valor já entra preenchido.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopyText(pixCopyPasteCode, 'brcode')}
                          className="min-h-[42px] px-4 rounded-[10px] bg-[#1E6B52] hover:bg-[#16523F] text-[#FEFCF9] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98]"
                        >
                          {copiedId === 'brcode' ? (
                            <Check className="w-3.5 h-3.5" weight="bold" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" weight="bold" />
                          )}
                          <span>
                            {copiedId === 'brcode'
                              ? 'Código Pix copiado'
                              : 'Copiar Pix Copia e Cola'}
                          </span>
                        </button>
                      </div>
                      <p className="text-xs font-mono text-[#1F1714]/80 bg-[#FFFFFF]/85 border border-[#1E6B52]/15 rounded-[10px] px-3 py-2 truncate select-all">
                        {pixCopyPasteCode}
                      </p>

                      {/* Mobile collapsible toggle so Copy Pix stays above the fold */}
                      <div className="sm:hidden pt-1">
                        <button
                          type="button"
                          onClick={() => setMobileQrOpen((prev) => !prev)}
                          aria-expanded={mobileQrOpen}
                          data-testid="tracking-toggle-qr-btn"
                          className="w-full min-h-[40px] px-3.5 rounded-[10px] bg-[#FFFFFF]/90 border border-[#1E6B52]/20 text-xs font-semibold text-[#1E6B52] inline-flex items-center justify-between transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer"
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <QrCode className="w-4 h-4" weight="bold" aria-hidden="true" />
                            <span>{mobileQrOpen ? 'Ocultar QR Code Pix' : 'Mostrar QR Code Pix'}</span>
                          </span>
                          <CaretDown
                            className={`w-3.5 h-3.5 transition-transform ${
                              mobileQrOpen ? 'rotate-180' : ''
                            }`}
                            weight="bold"
                            aria-hidden="true"
                          />
                        </button>
                        {mobileQrOpen && (
                          <div className="pt-3 flex justify-center">
                            <PixQrCode
                              payload={pixCopyPasteCode}
                              amountLabel={formatBRL(amountToPayCents)}
                              recipientLabel={authorizedPixRecipient}
                              size={184}
                            />
                          </div>
                        )}
                      </div>

                      {/* Desktop/Tablet local QR Code side-by-side / centered */}
                      <div className="hidden sm:flex justify-center pt-1">
                        <PixQrCode
                          payload={pixCopyPasteCode}
                          amountLabel={formatBRL(amountToPayCents)}
                          recipientLabel={authorizedPixRecipient}
                          size={188}
                        />
                      </div>
                    </div>
                  )}

                  {authorizedPixKey && (
                    <div className="rounded-[14px] bg-[#F5F0E8] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#5C504A]">
                          Chave Pix · {authorizedPixRecipient}
                        </p>
                        <p className="text-sm font-bold text-[#1F1714] truncate mt-0.5">
                          {authorizedPixKey}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyText(authorizedPixKey, 'key')}
                        className="min-h-[40px] px-4 rounded-[10px] bg-[#1F1714] hover:bg-[#332722] text-[#FEFCF9] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer shrink-0"
                      >
                        {copiedId === 'key' ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedId === 'key' ? 'Chave copiada' : 'Copiar chave Pix'}</span>
                      </button>
                    </div>
                  )}

                  {balance.reportedCents > 0 || justReported ? (
                    <div className="rounded-[14px] bg-[#FEF3C7] border border-[#B45309]/20 p-4 space-y-1">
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
                      className="w-full min-h-[48px] px-6 rounded-[10px] store-accent-btn text-[#FEFCF9] text-sm font-semibold shadow-[0_6px_18px_rgba(31,23,20,0.16)] inline-flex items-center justify-center gap-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        Já fiz o Pix de {formatBRL(amountToPayCents)} (avisar confeitaria)
                      </span>
                    </button>
                  )}
                </div>
              )}
            </section>

            {/* Order Specs */}
            <section className="rounded-[18px] bg-[#FFFFFF] border border-[#1F1714]/[0.09] confeita-card-surface p-6 sm:p-8 space-y-4">
              <h2 className="font-display text-xl font-semibold text-[#1F1714]">
                Detalhes da encomenda
              </h2>
              <div className="space-y-1.5 text-sm">
                <p className="font-semibold text-[#1F1714]">
                  {order.productName} · {order.sizeLabel}
                </p>
                {(order.batter || order.filling) && (
                  <p className="text-[#5C504A]">
                    {[order.batter, order.filling].filter(Boolean).join(' · ')}
                  </p>
                )}
                {order.extras && order.extras.length > 0 && (
                  <p className="text-[#5C504A]">
                    Adicionais: {order.extras.join(', ')}
                  </p>
                )}
                {order.address && (
                  <p className="text-[#5C504A]">Endereço: {order.address}</p>
                )}
                {order.notes && (
                  <p className="text-[#5C504A] pt-1 whitespace-pre-line">
                    Observações: {order.notes}
                  </p>
                )}
              </div>

              {allergies.length > 0 && (
                <div className="px-3.5 py-2.5 rounded-[14px] bg-[#FEE2E2] text-[#B91C1C] text-xs font-semibold flex items-center gap-2">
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
                  className="min-h-[44px] px-5 rounded-[10px] bg-[#F5F0E8] hover:bg-[#1F1714] text-[#1F1714] hover:text-[#FEFCF9] text-xs font-semibold inline-flex items-center gap-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98]"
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
