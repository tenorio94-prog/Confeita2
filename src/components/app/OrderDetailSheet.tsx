import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  ArrowUpRight,
  Camera,
  Check,
  CheckCircle,
  Copy,
  CopySimple,
  MapPin,
  PencilSimple,
  Phone,
  Plus,
  Printer,
  QrCode,
  Storefront,
  Trash,
  Warning,
  WhatsappLogo,
  X,
} from '@phosphor-icons/react';
import { Drawer } from 'vaul';
import { CurrencyFlow } from '../CurrencyFlow';
import { PixQrCode } from './PixQrCode';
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
import { compressImageFileToDataUrl, formatFileSizeKb } from '../../utils/imageCompress';
import { printKitchenTicket } from '../../utils/kitchenPrint';
import { buildPixCopyPasteCode } from '../../utils/pixPayload';
import { canAttachReadyPhoto } from '../../utils/trackingJourney';
import { useRouter } from '../../utils/router';

interface OrderDetailSheetProps {
  order: AppOrder | null;
  onClose: () => void;
  onEdit: (order: AppOrder) => void;
  onDuplicate?: (order: AppOrder) => void;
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

export function OrderDetailSheet({
  order,
  onClose,
  onEdit,
  onDuplicate,
}: OrderDetailSheetProps) {
  const {
    todayIso,
    profile,
    updateOrder,
    updateOrderStatus,
    recordPayment,
    confirmReportedPayments,
    cancelOrderWithUndo,
    showToast,
  } = useConfeitaStore();
  const { navigate } = useRouter();

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const [waKind, setWaKind] = useState<'confirm' | 'deposit' | 'eve' | 'ready'>('confirm');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [customPayOpen, setCustomPayOpen] = useState(false);
  const [customPayValue, setCustomPayValue] = useState('');
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [compressingPhoto, setCompressingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [photoSizeLabel, setPhotoSizeLabel] = useState('');

  useEffect(() => {
    if (!order) {
      setQrModalOpen(false);
      return;
    }
    setCustomPayOpen(false);
    setCustomPayValue('');
    setQrModalOpen(false);
    setPhotoError('');
    setPhotoSizeLabel('');
    if (order.status === 'Solicitado') setWaKind('confirm');
    else if (order.status === 'Pronto') setWaKind('ready');
    else setWaKind('deposit');
  }, [order?.id, order?.status]);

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

  const pixChargeCents = useMemo(() => {
    if (!order || !balance || balance.dueCents <= 0) return 0;
    const neededDeposit = Math.max(0, balance.expectedDepositCents - balance.confirmedCents);
    return neededDeposit > 0 ? Math.min(neededDeposit, balance.dueCents) : balance.dueCents;
  }, [order, balance]);

  const pixCopyPasteCode = useMemo(() => {
    if (!order || !profile.pixKey?.trim() || pixChargeCents <= 0) return '';
    return buildPixCopyPasteCode({
      pixKey: profile.pixKey,
      merchantName: profile.pixRecipient || profile.atelierName,
      merchantCity: 'BRASIL',
      amountCents: pixChargeCents,
      txid: order.code,
    });
  }, [order, profile.pixKey, profile.pixRecipient, profile.atelierName, pixChargeCents]);

  const directPixChargeMessage = useMemo(() => {
    if (!order) return '';
    return buildOrderWhatsAppTemplate({
      kind: order.status === 'Solicitado' ? 'confirm' : 'deposit',
      order,
      profile,
      trackUrl,
    });
  }, [order, profile, trackUrl]);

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

  async function handleReadyPhotoChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !order) return;
    setPhotoError('');
    setCompressingPhoto(true);
    try {
      const compressed = await compressImageFileToDataUrl(file, {
        maxDimension: 840,
        quality: 0.82,
        maxBytes: 110 * 1024,
      });
      updateOrder(order.id, { readyPhotoDataUrl: compressed.dataUrl });
      setPhotoSizeLabel(formatFileSizeKb(compressed.bytes));
      showToast('Foto do bolo pronto anexada ao acompanhamento.');
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : 'Não foi possível carregar essa foto.'
      );
    } finally {
      setCompressingPhoto(false);
    }
  }

  return (
    <Drawer.Root
      open={Boolean(order)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-[#1F1714]/45 backdrop-blur-[2px]" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-xl max-h-[94dvh] bg-[#FEFCF9] border-t border-x border-[#1F1714]/[0.1] rounded-t-[18px] flex flex-col outline-none overflow-hidden">
          {/* Drag Handle */}
          <div className="pt-2 pb-0.5 flex justify-center shrink-0">
            <div className="w-10 h-1 rounded-full bg-[#1F1714]/15" />
          </div>

          {order && balance && moneyTag ? (
            <>
              {/* Header */}
              <div className="px-5 sm:px-6 pb-3 pt-1 border-b border-[#1F1714]/[0.08] flex items-start justify-between gap-4 shrink-0">
                <div className="min-w-0 space-y-0.5">
                  <p className="text-xs font-medium tabular-nums flex flex-wrap items-center gap-1.5 text-[#5C504A]">
                    <span>{order.source === 'link' ? 'Pelo link' : 'Manual'}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`font-semibold ${
                        moneyTag.kind === 'paid' || moneyTag.kind === 'partial'
                          ? 'text-[#1E6B52]'
                          : moneyTag.kind === 'check'
                            ? 'text-[#B45309]'
                            : moneyTag.kind === 'late'
                              ? 'text-[#B91C1C]'
                              : 'text-[#5C504A]'
                      }`}
                    >
                      {moneyTag.label}
                    </span>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() => copyText(order.code, 'order-code', 'Código copiado.')}
                      aria-label={`Copiar código ${order.code}`}
                      className="text-[#5C504A] hover:text-[#1F1714] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <span>{order.code}</span>
                      {copiedId === 'order-code' ? (
                        <Check className="w-3 h-3 text-[#1E6B52]" weight="bold" aria-hidden="true" />
                      ) : (
                        <Copy className="w-3 h-3" aria-hidden="true" />
                      )}
                    </button>
                  </p>
                  <Drawer.Title className="font-display text-2xl font-bold tracking-[-0.02em] text-[#1F1714] truncate leading-tight">
                    {order.customerName}
                  </Drawer.Title>
                  <Drawer.Description className="text-xs font-medium text-[#5C504A] tabular-nums">
                    {formatFriendlyDate(order.deliveryDate, todayIso)} às {order.time} ·{' '}
                    {order.fulfillment}
                  </Drawer.Description>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Fechar ficha do pedido"
                  className="w-9 h-9 rounded-[10px] bg-[#F5F0E8] hover:bg-[#1F1714] active:scale-[0.98] text-[#5C504A] hover:text-[#FEFCF9] flex items-center justify-center transition-all cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                >
                  <X className="w-4 h-4" weight="bold" />
                </button>
              </div>

              {/* Scrollable Body */}
              <div className="flex-1 overflow-y-auto bg-[#F6F1E9] px-5 sm:px-6 py-4 space-y-3.5">
                {allergies.length > 0 && (
                  <div className="rounded-[14px] bg-[#FEE2E2] border border-[#B91C1C]/20 px-4 py-3 flex items-start gap-2.5">
                    <Warning
                      className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5"
                      weight="fill"
                      aria-hidden="true"
                    />
                    <div className="space-y-0.5 text-xs">
                      <p className="font-bold text-[#B91C1C]">
                        Atenção à alergia
                      </p>
                      <p className="font-medium text-[#7F1D1D]">
                        Consta nas observações: {allergies.join(', ')}. Confira antes de começar.
                      </p>
                    </div>
                  </div>
                )}

                {/* Kitchen Stepper */}
                <section className="rounded-[14px] bg-[#FFFFFF] border border-[#1F1714]/[0.09] confeita-card-surface p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#1F1714]">Etapa na cozinha</span>
                    {order.status === 'Cancelado' && (
                      <span className="font-semibold text-[#B91C1C]">Cancelado</span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {FLOW_STEPS.map((st) => {
                      const active = order.status === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => updateOrderStatus(order.id, st)}
                          className={`flex-1 min-w-fit h-[36px] px-2.5 rounded-[10px] border text-xs font-semibold whitespace-nowrap transition-all active:scale-[0.98] cursor-pointer inline-flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 ${
                            active
                              ? 'bg-[#1F1714] text-[#FEFCF9] border-[#1F1714]'
                              : 'bg-[#FEFCF9] text-[#5C504A] border-[#1F1714]/[0.09] hover:border-[#1F1714]/30 hover:text-[#1F1714]'
                          }`}
                        >
                          {st}
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Optional Ready Cake Photo (only in Em produção, Pronto, or Entregue) */}
                {canAttachReadyPhoto(order.status) && (
                  <section
                    data-testid="order-ready-photo-section"
                    className="rounded-[14px] bg-[#FFFFFF] border border-[#1F1714]/[0.09] confeita-card-surface p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2 text-xs">
                      <div className="space-y-0.5">
                        <p className="font-bold text-[#1F1714]">Foto do bolo pronto</p>
                        <p className="text-xs font-medium text-[#5C504A]">
                          Aparece no link de acompanhamento como &ldquo;Ficou pronto assim&rdquo;.
                        </p>
                      </div>
                      {photoSizeLabel && (
                        <span className="text-xs font-medium text-[#887B73] tabular-nums shrink-0">
                          {photoSizeLabel}
                        </span>
                      )}
                    </div>

                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/*"
                      data-testid="order-ready-photo-input"
                      onChange={(e) => void handleReadyPhotoChange(e)}
                      className="sr-only"
                    />

                    {order.readyPhotoDataUrl ? (
                      <div className="space-y-2.5">
                        <div
                          data-testid="order-ready-photo-preview"
                          className="rounded-[14px] overflow-hidden border border-[#1F1714]/[0.08] bg-[#F6F1E9] aspect-[4/3] max-h-48"
                        >
                          <img
                            src={order.readyPhotoDataUrl}
                            alt={`Foto do bolo pronto da encomenda ${order.code}`}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={compressingPhoto}
                            onClick={() => photoInputRef.current?.click()}
                            className="min-h-[38px] px-3.5 rounded-[10px] bg-[#F5F0E8] hover:bg-[#1F1714] text-[#1F1714] hover:text-[#FEFCF9] text-xs font-semibold inline-flex items-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                          >
                            <Camera className="w-3.5 h-3.5" weight="bold" aria-hidden="true" />
                            <span>{compressingPhoto ? 'Otimizando foto...' : 'Trocar foto'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              updateOrder(order.id, { readyPhotoDataUrl: undefined });
                              setPhotoSizeLabel('');
                              showToast('Foto removida da encomenda.');
                            }}
                            className="min-h-[38px] px-3 rounded-[10px] bg-[#FEE2E2]/70 hover:bg-[#FEE2E2] text-[#B91C1C] text-xs font-semibold inline-flex items-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                          >
                            <Trash className="w-3.5 h-3.5" weight="bold" aria-hidden="true" />
                            <span>Remover</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={compressingPhoto}
                        data-testid="attach-ready-photo-btn"
                        onClick={() => photoInputRef.current?.click()}
                        className="w-full min-h-[44px] px-4 rounded-[10px] bg-[#F6F1E9] hover:bg-[#EBE3D7] border border-dashed border-[#1F1714]/[0.2] text-[#1F1714] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                      >
                        <Camera className="w-4 h-4 text-[#C92A4F]" weight="duotone" aria-hidden="true" />
                        <span>
                          {compressingPhoto ? 'Otimizando foto...' : 'Anexar foto do bolo pronto'}
                        </span>
                      </button>
                    )}

                    {photoError && (
                      <p role="alert" className="text-xs font-semibold text-[#B91C1C]">
                        {photoError}
                      </p>
                    )}
                  </section>
                )}

                {/* Comanda Details */}
                <section className="rounded-[14px] bg-[#FFFFFF] border border-[#1F1714]/[0.09] confeita-card-surface divide-y divide-[#1F1714]/[0.07] text-xs overflow-hidden">
                  <div className="px-4 py-3 flex items-baseline justify-between gap-3">
                    <h3 className="font-display text-base font-bold text-[#1F1714]">
                      {order.productName}
                    </h3>
                    <span className="text-sm font-bold text-[#1F1714] tabular-nums shrink-0">
                      {formatBRL(order.totalCents)}
                    </span>
                  </div>

                  <dl className="px-4 py-3 grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-2">
                    <div>
                      <dt className="font-medium text-[#5C504A]">Tamanho</dt>
                      <dd className="font-semibold text-[#1F1714] mt-0.5">
                        {order.sizeLabel}
                      </dd>
                    </div>
                    {order.batter && (
                      <div>
                        <dt className="font-medium text-[#5C504A]">Massa / Base</dt>
                        <dd className="font-semibold text-[#1F1714] mt-0.5">
                          {order.batter}
                        </dd>
                      </div>
                    )}
                    {order.filling && (
                      <div>
                        <dt className="font-medium text-[#5C504A]">Recheio / Acabamento</dt>
                        <dd className="font-semibold text-[#1F1714] mt-0.5">
                          {order.filling}
                        </dd>
                      </div>
                    )}
                    <div>
                      <dt className="font-medium text-[#5C504A]">Contato</dt>
                      <dd className="font-semibold text-[#1F1714] mt-0.5 inline-flex items-center gap-1.5 tabular-nums">
                        <Phone className="w-3.5 h-3.5 text-[#5C504A]" />
                        <span>{order.phone}</span>
                      </dd>
                    </div>
                  </dl>

                  {order.fulfillment === 'Entrega' && order.address && (
                    <div className="px-4 py-3 flex items-start gap-2 font-medium text-[#5C504A]">
                      <MapPin className="w-4 h-4 text-[#5C504A] shrink-0 mt-0.5" />
                      <span>{order.address}</span>
                    </div>
                  )}

                  {order.notes && (
                    <div className="px-4 py-3 bg-[#F5F0E8]/45 space-y-0.5">
                      <p className="text-xs font-semibold text-[#5C504A]">
                        Observações
                      </p>
                      <p className="font-medium text-[#1F1714] leading-snug">{order.notes}</p>
                    </div>
                  )}
                </section>

                {/* Pix & Animated Balance */}
                <section className="rounded-[14px] bg-[#FFFFFF] border border-[#1F1714]/[0.09] confeita-card-surface p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#1F1714]">Pix e pagamentos</span>
                    <span className="text-xs font-medium text-[#5C504A] tabular-nums">
                      Sinal {order.depositPercent}% ({formatBRL(balance.expectedDepositCents)})
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 tabular-nums">
                    <div className="rounded-[10px] bg-[#FEFCF9] border border-[#1F1714]/[0.08] px-2.5 py-2">
                      <p className="text-xs font-medium text-[#5C504A]">Total</p>
                      <CurrencyFlow
                        cents={balance.totalCents}
                        className="text-sm font-bold text-[#1F1714] block mt-0.5"
                      />
                    </div>
                    <div className="rounded-[10px] bg-[#E7F3EE]/55 border border-[#1E6B52]/15 px-2.5 py-2">
                      <p className="text-xs font-semibold text-[#1E6B52]">Conferido</p>
                      <CurrencyFlow
                        cents={balance.confirmedCents}
                        className="text-sm font-bold text-[#1E6B52] block mt-0.5"
                      />
                    </div>
                    <div className="rounded-[10px] bg-[#FEFCF9] border border-[#1F1714]/[0.08] px-2.5 py-2">
                      <p className="text-xs font-medium text-[#5C504A]">Falta</p>
                      <CurrencyFlow
                        cents={balance.dueCents}
                        className="text-sm font-bold text-[#1F1714] block mt-0.5"
                      />
                    </div>
                  </div>

                  {pixCopyPasteCode && pixChargeCents > 0 && (
                    <div
                      data-testid="order-pix-copia-cola"
                      className="rounded-[14px] bg-[#E7F3EE]/60 border border-[#1E6B52]/20 p-3 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#1E6B52] tabular-nums">
                            Pix Copia e Cola pronto ({formatBRL(pixChargeCents)})
                          </p>
                          <p className="text-xs font-medium text-[#1E6B52]/85">
                            Já vai com o valor exato — sua cliente não erra centavos.
                          </p>
                        </div>
                      </div>
                      <p className="text-xs font-mono font-medium text-[#1F1714]/85 bg-[#FFFFFF]/85 border border-[#1E6B52]/15 rounded-[10px] px-2.5 py-1.5 truncate select-all">
                        {pixCopyPasteCode}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            copyText(
                              pixCopyPasteCode,
                              'pix-brcode',
                              'Pix Copia e Cola copiado — já vai com o valor exato.'
                            )
                          }
                          className="min-h-[38px] px-3.5 rounded-[10px] bg-[#1E6B52] hover:bg-[#16523F] active:scale-[0.98] text-[#FEFCF9] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                        >
                          {copiedId === 'pix-brcode' ? (
                            <Check className="w-3.5 h-3.5" weight="bold" aria-hidden="true" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" weight="bold" aria-hidden="true" />
                          )}
                          <span>
                            {copiedId === 'pix-brcode' ? 'Código copiado' : 'Copiar código Pix'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setQrModalOpen(true)}
                          data-testid="order-show-pix-qr-btn"
                          className="min-h-[38px] px-3.5 rounded-[10px] bg-[#1F1714] hover:bg-[#332722] active:scale-[0.98] text-[#FEFCF9] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                        >
                          <QrCode className="w-3.5 h-3.5" weight="bold" aria-hidden="true" />
                          <span>Mostrar QR Code</span>
                        </button>
                        <a
                          href={buildWhatsAppHref(order.phone, directPixChargeMessage)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[38px] px-3.5 rounded-[10px] bg-[#FFFFFF] border border-[#1E6B52]/25 hover:border-[#1E6B52] active:scale-[0.98] text-[#1E6B52] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                        >
                          <WhatsappLogo className="w-3.5 h-3.5" weight="fill" aria-hidden="true" />
                          <span>Enviar cobrança com Pix</span>
                        </a>
                      </div>
                    </div>
                  )}

                  {balance.reportedCents > 0 && (
                    <div className="rounded-[14px] bg-[#FEF3C7]/75 border border-[#B45309]/20 px-3 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="text-xs">
                        <p className="font-bold text-[#B45309] tabular-nums">
                          Cliente avisou Pix de {formatBRL(balance.reportedCents)}
                        </p>
                        <p className="text-xs font-medium text-[#92400E]">
                          Confirme no banco para somar ao caixa.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => confirmReportedPayments(order.id)}
                        className="min-h-[36px] px-3.5 rounded-[10px] bg-[#1E6B52] hover:bg-[#16523F] active:scale-[0.98] text-[#FEFCF9] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                      >
                        <CheckCircle className="w-4 h-4" weight="bold" />
                        <span>Conferir Pix</span>
                      </button>
                    </div>
                  )}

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
                          className="min-h-[38px] px-3.5 rounded-[10px] bg-[#1F1714] hover:bg-[#332722] active:scale-[0.98] text-[#FEFCF9] text-xs font-semibold cursor-pointer tabular-nums transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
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
                        className="min-h-[38px] px-3.5 rounded-[10px] bg-[#E7F3EE] hover:bg-[#1E6B52] active:scale-[0.98] text-[#1E6B52] hover:text-[#FEFCF9] text-xs font-semibold transition-all cursor-pointer tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                      >
                        Quitar restante ({formatBRL(balance.dueCents)})
                      </button>
                      <button
                        type="button"
                        onClick={() => setCustomPayOpen((v) => !v)}
                        className="min-h-[38px] px-3 rounded-[10px] bg-[#F5F0E8] text-[#5C504A] hover:text-[#1F1714] active:scale-[0.98] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                      >
                        <Plus className="w-3.5 h-3.5" weight="bold" />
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
                        className="flex-1 min-h-[40px] px-3 rounded-[10px] bg-[#FEFCF9] border border-[#1F1714]/[0.14] text-sm text-[#1F1714] focus:outline-none focus:border-[#1F1714] focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                      />
                      <button
                        type="button"
                        onClick={handleCustomPayment}
                        className="min-h-[40px] px-4 rounded-[10px] bg-[#1F1714] hover:bg-[#332722] active:scale-[0.98] text-[#FEFCF9] text-xs font-semibold cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                      >
                        Lançar
                      </button>
                    </div>
                  )}
                </section>

                {/* Tracking Link */}
                <section className="rounded-[14px] bg-[#FFFFFF] border border-[#1F1714]/[0.09] confeita-card-surface p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 text-xs">
                    <p className="font-bold text-[#1F1714]">
                      Link de acompanhamento
                    </p>
                    <p className="font-medium text-[#5C504A] truncate tabular-nums">{trackPath}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        copyText(trackUrl, 'track-url', 'Link de acompanhamento copiado.')
                      }
                      className="min-h-[36px] px-3 rounded-[10px] bg-[#FEFCF9] border border-[#1F1714]/[0.12] hover:border-[#1F1714]/35 active:scale-[0.98] text-xs font-semibold text-[#1F1714] inline-flex items-center gap-1.5 cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                    >
                      {copiedId === 'track-url' ? (
                        <Check className="w-3.5 h-3.5 text-[#1E6B52]" weight="bold" />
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
                      className="min-h-[36px] px-3 rounded-[10px] bg-[#1F1714] hover:bg-[#332722] active:scale-[0.98] text-[#FEFCF9] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                    >
                      <Storefront className="w-3.5 h-3.5" />
                      <span>Abrir</span>
                    </button>
                  </div>
                </section>

                {/* WhatsApp Ready Templates */}
                <section className="rounded-[14px] bg-[#FFFFFF] border border-[#1F1714]/[0.09] confeita-card-surface p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#1F1714]">
                      Mensagens para WhatsApp
                    </span>
                    <span className="text-xs font-medium text-[#5C504A]">
                      Tom {profile.whatsappTone}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {WHATSAPP_TABS.map((tab) => (
                      <button
                        key={tab.kind}
                        type="button"
                        onClick={() => setWaKind(tab.kind)}
                        className={`min-h-[34px] px-3 rounded-full border text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 ${
                          waKind === tab.kind
                            ? 'bg-[#1F1714] text-[#FEFCF9] border-[#1F1714]'
                            : 'bg-[#FEFCF9] text-[#5C504A] border-[#1F1714]/[0.09] hover:text-[#1F1714]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div className="rounded-[10px] bg-[#F5F0E8]/60 border border-[#1F1714]/[0.07] p-3 text-xs leading-relaxed text-[#1F1714] whitespace-pre-line break-all">
                    {waMessage}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={buildWhatsAppHref(order.phone, waMessage)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 min-h-[44px] px-4 rounded-[10px] bg-[#C92A4F] hover:bg-[#AD2041] active:scale-[0.98] text-[#FEFCF9] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                    >
                      <WhatsappLogo className="w-4 h-4" weight="fill" />
                      <span>Abrir no WhatsApp</span>
                      <ArrowUpRight className="w-3.5 h-3.5" weight="bold" />
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(waMessage, 'wa-msg', 'Mensagem copiada para o WhatsApp.')
                      }
                      className="min-h-[44px] px-4 rounded-[10px] bg-[#F5F0E8] hover:bg-[#1F1714] active:scale-[0.98] text-[#1F1714] hover:text-[#FEFCF9] text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                    >
                      {copiedId === 'wa-msg' ? (
                        <Check className="w-4 h-4 text-[#1E6B52]" weight="bold" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                      <span>Copiar</span>
                    </button>
                  </div>
                </section>
              </div>

              {/* Footer Actions */}
              <div className="px-5 sm:px-6 py-3 bg-[#FEFCF9] border-t border-[#1F1714]/[0.08] grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center sm:justify-between gap-2 shrink-0">
                <div className="contents sm:flex sm:flex-wrap sm:items-center sm:gap-2">
                  <button
                    type="button"
                    onClick={() => onEdit(order)}
                    className="min-h-[40px] px-3 rounded-[10px] bg-[#F5F0E8] hover:bg-[#1F1714] text-[#1F1714] hover:text-[#FEFCF9] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                  >
                    <PencilSimple className="w-3.5 h-3.5 shrink-0" weight="bold" aria-hidden="true" />
                    <span>Editar</span>
                  </button>

                  {onDuplicate && (
                    <button
                      type="button"
                      onClick={() => onDuplicate(order)}
                      data-testid="order-duplicate-btn"
                      className="min-h-[40px] px-3 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.12] hover:border-[#1F1714]/35 text-[#1F1714] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                    >
                      <CopySimple className="w-3.5 h-3.5 text-[#5C504A] shrink-0" weight="bold" aria-hidden="true" />
                      <span>Duplicar</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      const ok = printKitchenTicket({
                        order,
                        profile,
                        todayIso,
                      });
                      if (!ok) {
                        showToast('Não foi possível abrir a impressão agora.');
                      }
                    }}
                    className="min-h-[40px] px-3 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.12] hover:border-[#1F1714]/35 text-[#1F1714] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                  >
                    <Printer className="w-3.5 h-3.5 text-[#5C504A] shrink-0" weight="bold" aria-hidden="true" />
                    <span>Imprimir comanda</span>
                  </button>
                </div>

                {order.status !== 'Cancelado' && (
                  <button
                    type="button"
                    onClick={() => {
                      cancelOrderWithUndo(order.id);
                      onClose();
                    }}
                    className="min-h-[40px] px-3 rounded-[10px] bg-[#FEE2E2]/70 hover:bg-[#FEE2E2] active:scale-[0.98] text-[#B91C1C] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                  >
                    <Trash className="w-3.5 h-3.5 shrink-0" weight="bold" aria-hidden="true" />
                    <span>Cancelar</span>
                  </button>
                )}
              </div>

              {/* Doorstep Fullscreen QR Code Modal */}
              {qrModalOpen && pixCopyPasteCode && pixChargeCents > 0 && (
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="pix-qr-modal-title"
                  data-testid="pix-qr-modal"
                  className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#1F1714]/70 backdrop-blur-sm"
                  onClick={() => setQrModalOpen(false)}
                >
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="w-full max-w-sm rounded-[18px] bg-[#FEFCF9] border border-[#1F1714]/[0.12] p-6 shadow-2xl flex flex-col items-center text-center space-y-4"
                  >
                    <div className="w-full flex items-start justify-between gap-3 text-left">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#1E6B52]">
                          Cobrança presencial via Pix
                        </p>
                        <h3
                          id="pix-qr-modal-title"
                          className="font-display text-xl font-bold text-[#1F1714] leading-tight"
                        >
                          Mostrar QR para a cliente
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => setQrModalOpen(false)}
                        aria-label="Fechar QR Code Pix"
                        className="w-9 h-9 rounded-[10px] bg-[#F5F0E8] hover:bg-[#1F1714] active:scale-[0.98] text-[#5C504A] hover:text-[#FEFCF9] flex items-center justify-center transition-all cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                      >
                        <X className="w-4 h-4" weight="bold" />
                      </button>
                    </div>

                    <PixQrCode
                      payload={pixCopyPasteCode}
                      amountLabel={formatBRL(pixChargeCents)}
                      recipientLabel={profile.pixRecipient || profile.atelierName}
                      size={236}
                    />

                    <p className="text-xs font-medium text-[#5C504A] leading-relaxed">
                      Peça para <strong className="text-[#1F1714]">{order.customerName}</strong> apontar a câmera do app do banco. O valor já entra preenchido.
                    </p>

                    <div className="w-full flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          copyText(
                            pixCopyPasteCode,
                            'pix-brcode-modal',
                            'Pix Copia e Cola copiado.'
                          )
                        }
                        className="flex-1 min-h-[44px] px-4 rounded-[10px] bg-[#E7F3EE] hover:bg-[#1E6B52] active:scale-[0.98] text-[#1E6B52] hover:text-[#FEFCF9] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                      >
                        {copiedId === 'pix-brcode-modal' ? (
                          <Check className="w-4 h-4" weight="bold" />
                        ) : (
                          <Copy className="w-4 h-4" weight="bold" />
                        )}
                        <span>
                          {copiedId === 'pix-brcode-modal' ? 'Copiado' : 'Copiar código'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setQrModalOpen(false)}
                        className="min-h-[44px] px-5 rounded-[10px] bg-[#1F1714] hover:bg-[#332722] active:scale-[0.98] text-[#FEFCF9] text-xs font-semibold cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                      >
                        Fechar
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : null}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
