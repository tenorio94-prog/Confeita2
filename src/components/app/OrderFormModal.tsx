import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CaretLeft as ChevronLeft,
  CaretRight as ChevronRight,
  Check,
  Flame,
  Warning as AlertTriangle,
  X,
} from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { useConfeitaStore } from '../../store/confeitaStore';
import {
  addDaysIso,
  computeDayCapacity,
  getOrderDeliveryFeeCents,
  type AppOrder,
} from '../../utils/appEngine';
import {
  calculateDepositSplit,
  detectAllergyAlerts,
  formatBRL,
  type DepositPercent,
} from '../../utils/confeita';
import {
  buildPtBrTimeOptions,
  formatPtBrDateMask,
  isoToPtBrDate,
  parsePtBrDateToIso,
} from '../../utils/ptBrDateTime';

interface OrderFormModalProps {
  open: boolean;
  editingOrder?: AppOrder | null;
  duplicateOrder?: AppOrder | null;
  prefillCustomer?: { name: string; phone: string } | null;
  onClose: () => void;
  onSaved?: (order: AppOrder) => void;
}

export function OrderFormModal({
  open,
  editingOrder,
  duplicateOrder,
  prefillCustomer,
  onClose,
  onSaved,
}: OrderFormModalProps) {
  const { todayIso, profile, products, orders, createOrder, updateOrder, showToast } =
    useConfeitaStore();

  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [productId, setProductId] = useState<string>('');
  const [productName, setProductName] = useState('');
  const [sizeLabel, setSizeLabel] = useState('');
  const [batter, setBatter] = useState('');
  const [filling, setFilling] = useState('');
  const [priceReais, setPriceReais] = useState('165,00');
  const [depositPercent, setDepositPercent] = useState<DepositPercent>(profile.depositPercent);
  const [deliveryDate, setDeliveryDate] = useState(addDaysIso(todayIso, 1));
  const [dateInput, setDateInput] = useState(() => isoToPtBrDate(addDaysIso(todayIso, 1)));
  const [dateError, setDateError] = useState('');
  const [time, setTime] = useState('15:00');
  const [fulfillment, setFulfillment] = useState<'Retirada' | 'Entrega'>('Retirada');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [alreadyPaidDeposit, setAlreadyPaidDeposit] = useState(false);

  const timeOptions = useMemo(() => buildPtBrTimeOptions(time), [time]);

  useEffect(() => {
    if (!open) return;
    setDateError('');
    if (editingOrder) {
      setCustomerName(editingOrder.customerName);
      setPhone(editingOrder.phone);
      setProductId(editingOrder.productId ?? '');
      setProductName(editingOrder.productName);
      setSizeLabel(editingOrder.sizeLabel);
      setBatter(editingOrder.batter ?? '');
      setFilling(editingOrder.filling ?? '');
      setPriceReais((editingOrder.totalCents / 100).toFixed(2).replace('.', ','));
      setDepositPercent(editingOrder.depositPercent);
      setDeliveryDate(editingOrder.deliveryDate);
      setDateInput(isoToPtBrDate(editingOrder.deliveryDate));
      setTime(editingOrder.time);
      setFulfillment(editingOrder.fulfillment);
      setAddress(editingOrder.address ?? '');
      setNotes(editingOrder.notes);
      setAlreadyPaidDeposit(false);
    } else if (duplicateOrder) {
      const defaultDate = addDaysIso(todayIso, 2);
      const originalFee = getOrderDeliveryFeeCents(profile, duplicateOrder.fulfillment);
      const baseCents = Math.max(100, duplicateOrder.totalCents - originalFee);
      setCustomerName(duplicateOrder.customerName);
      setPhone(duplicateOrder.phone);
      setProductId(duplicateOrder.productId ?? '');
      setProductName(duplicateOrder.productName);
      setSizeLabel(duplicateOrder.sizeLabel);
      setBatter(duplicateOrder.batter ?? '');
      setFilling(duplicateOrder.filling ?? '');
      setPriceReais((baseCents / 100).toFixed(2).replace('.', ','));
      setDepositPercent(duplicateOrder.depositPercent);
      setDeliveryDate(defaultDate);
      setDateInput(isoToPtBrDate(defaultDate));
      setTime(duplicateOrder.time || '15:00');
      setFulfillment(duplicateOrder.fulfillment);
      setAddress(duplicateOrder.address ?? '');
      setNotes(duplicateOrder.notes);
      setAlreadyPaidDeposit(false);
    } else {
      const firstProd = products[0];
      const defaultDate = addDaysIso(todayIso, 2);
      setCustomerName(prefillCustomer?.name ?? '');
      setPhone(prefillCustomer?.phone ?? '');
      setProductId(firstProd?.id ?? '');
      setProductName(firstProd?.name ?? '');
      setSizeLabel(firstProd?.sizes[0]?.label ?? 'Padrão');
      setBatter(firstProd?.batters[0] ?? '');
      setFilling(firstProd?.fillings[0] ?? '');
      setPriceReais(
        firstProd
          ? (firstProd.basePriceCents / 100).toFixed(2).replace('.', ',')
          : '165,00'
      );
      setDepositPercent(profile.depositPercent);
      setDeliveryDate(defaultDate);
      setDateInput(isoToPtBrDate(defaultDate));
      setTime('15:00');
      setFulfillment('Retirada');
      setAddress('');
      setNotes('');
      setAlreadyPaidDeposit(false);
    }
  }, [open, editingOrder, duplicateOrder, prefillCustomer, products, profile, todayIso]);

  function handleDateTextChange(raw: string) {
    const masked = formatPtBrDateMask(raw);
    setDateInput(masked);
    if (masked.length === 10) {
      const parsed = parsePtBrDateToIso(masked);
      if (parsed) {
        setDeliveryDate(parsed);
        setDateError('');
      } else {
        setDateError('Use uma data válida no formato dd/mm/aaaa.');
      }
    } else {
      setDateError('');
    }
  }

  function shiftDeliveryDay(delta: number) {
    const nextIso = addDaysIso(deliveryDate || todayIso, delta);
    setDeliveryDate(nextIso);
    setDateInput(isoToPtBrDate(nextIso));
    setDateError('');
  }

  const subtotalCents = useMemo(() => {
    const num = Number.parseFloat(priceReais.replace(/[^\d,.-]/g, '').replace(',', '.'));
    return Number.isFinite(num) && num > 0 ? Math.round(num * 100) : 0;
  }, [priceReais]);

  const appliedDeliveryFeeCents = useMemo(
    () => (editingOrder ? 0 : getOrderDeliveryFeeCents(profile, fulfillment)),
    [editingOrder, profile, fulfillment]
  );

  const totalCents = subtotalCents + appliedDeliveryFeeCents;

  const split = useMemo(
    () => calculateDepositSplit(totalCents, depositPercent),
    [totalCents, depositPercent]
  );

  const capacity = useMemo(
    () => computeDayCapacity(deliveryDate, orders, profile),
    [deliveryDate, orders, profile]
  );

  const liveAllergies = useMemo(() => detectAllergyAlerts(notes), [notes]);

  function handleSelectProduct(id: string) {
    setProductId(id);
    const prod = products.find((p) => p.id === id);
    if (!prod) return;
    setProductName(prod.name);
    setSizeLabel(prod.sizes[0]?.label ?? 'Padrão');
    setBatter(prod.batters[0] ?? '');
    setFilling(prod.fillings[0] ?? '');
    setPriceReais((prod.basePriceCents / 100).toFixed(2).replace('.', ','));
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const parsedIso = parsePtBrDateToIso(dateInput);
    if (!parsedIso) {
      setDateError('Coloca uma data válida no formato dd/mm/aaaa.');
      return;
    }
    if (parsedIso !== deliveryDate) {
      setDeliveryDate(parsedIso);
    }
    if (!customerName.trim() || !productName.trim() || totalCents <= 0) return;

    if (editingOrder) {
      updateOrder(editingOrder.id, {
        customerName: customerName.trim(),
        phone: phone.trim() || '(11) 99999-0000',
        productId: productId || undefined,
        productName: productName.trim(),
        sizeLabel: sizeLabel.trim() || 'Padrão',
        batter: batter.trim() || undefined,
        filling: filling.trim() || undefined,
        deliveryDate,
        time,
        fulfillment,
        address: fulfillment === 'Entrega' ? address.trim() : undefined,
        totalCents,
        depositPercent,
        notes: notes.trim(),
      });
      showToast(`Encomenda de ${editingOrder.customerName} atualizada.`);
      onClose();
      return;
    }

    const created = createOrder({
      source: 'manual',
      customerName: customerName.trim(),
      phone: phone.trim() || '(11) 99999-0000',
      productId: productId || undefined,
      productName: productName.trim(),
      sizeLabel: sizeLabel.trim() || 'Padrão',
      batter: batter.trim() || undefined,
      filling: filling.trim() || undefined,
      deliveryDate,
      time,
      fulfillment,
      address: fulfillment === 'Entrega' ? address.trim() : undefined,
      totalCents,
      depositPercent,
      status: 'Confirmado',
      notes: notes.trim(),
      initialPaidCents: alreadyPaidDeposit ? split.depositCents : 0,
    });
    showToast(`Encomenda de ${created.customerName} salva na agenda.`);
    onSaved?.(created);
    onClose();
  }

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="order-form-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#1F1714]/45 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 12 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-xl max-h-[88vh] bg-[#FEFCF9] border border-[#1F1714]/[0.12] rounded-[18px] shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-5 sm:px-6 py-4 border-b border-[#1F1714]/[0.09] flex items-center justify-between gap-4 shrink-0 bg-[#FEFCF9]">
              <div>
                <p className="text-xs font-semibold text-[#887B73]">
                  {editingOrder
                    ? `Editando · ${editingOrder.customerName}`
                    : duplicateOrder
                      ? `Duplicando encomenda de ${duplicateOrder.customerName}`
                      : 'Lançamento manual'}
                </p>
                <h2
                  id="order-form-title"
                  className="font-display text-2xl font-bold tracking-[-0.02em] text-[#1F1714]"
                >
                  {editingOrder
                    ? 'Editar encomenda'
                    : duplicateOrder
                      ? 'Duplicar encomenda'
                      : 'Nova encomenda'}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar formulário"
                className="w-9 h-9 rounded-[10px] bg-[#F5F0E8] hover:bg-[#1F1714] active:scale-[0.98] text-[#5C504A] hover:text-[#FEFCF9] flex items-center justify-center transition-all cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex flex-col flex-1 min-h-0"
            >
              <div className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-6 py-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#5C504A]">
                    Nome da cliente *
                  </label>
                  <input
                    required
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Ex: Ana Paula Silva"
                    className="w-full min-h-[44px] px-3.5 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.12] text-sm text-[#1F1714] focus:outline-none focus:border-[#1F1714] focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#5C504A]">
                    WhatsApp
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="(11) 98765-4321"
                    className="w-full min-h-[44px] px-3.5 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.12] text-sm text-[#1F1714] tabular-nums focus:outline-none focus:border-[#1F1714] focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#5C504A]">
                  Puxar do seu cardápio
                </label>
                <select
                  value={productId}
                  onChange={(e) => handleSelectProduct(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.12] text-sm text-[#1F1714] focus:outline-none focus:border-[#1F1714] focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                >
                  <option value="">Personalizado (digitar abaixo)</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {formatBRL(p.basePriceCents)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#5C504A]">
                    Produto *
                  </label>
                  <input
                    required
                    type="text"
                    value={productName}
                    onChange={(e) => setProductName(e.target.value)}
                    placeholder="Bolo Ninho com Morango"
                    className="w-full min-h-[44px] px-3.5 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.12] text-sm text-[#1F1714] focus:outline-none focus:border-[#1F1714] focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#5C504A]">
                    Tamanho / Quantidade
                  </label>
                  <input
                    type="text"
                    value={sizeLabel}
                    onChange={(e) => setSizeLabel(e.target.value)}
                    placeholder="2 kg (20 fatias)"
                    className="w-full min-h-[44px] px-3.5 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.12] text-sm text-[#1F1714] focus:outline-none focus:border-[#1F1714] focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#5C504A]">
                    Massa / Base
                  </label>
                  <input
                    type="text"
                    value={batter}
                    onChange={(e) => setBatter(e.target.value)}
                    placeholder="Baunilha amanteigada"
                    className="w-full min-h-[44px] px-3.5 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.12] text-sm text-[#1F1714] focus:outline-none focus:border-[#1F1714] focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#5C504A]">
                    Recheio
                  </label>
                  <input
                    type="text"
                    value={filling}
                    onChange={(e) => setFilling(e.target.value)}
                    placeholder="Ninho com morangos frescos"
                    className="w-full min-h-[44px] px-3.5 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.12] text-sm text-[#1F1714] focus:outline-none focus:border-[#1F1714] focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                  />
                </div>
              </div>

              {/* Explicit pt-BR Date (dd/mm/aaaa) & 24h Time */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label
                    htmlFor="order-date-ptbr"
                    className="text-xs font-semibold text-[#5C504A]"
                  >
                    Data de entrega / retirada *
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      id="order-date-ptbr"
                      required
                      type="text"
                      inputMode="numeric"
                      maxLength={10}
                      placeholder="dd/mm/aaaa"
                      value={dateInput}
                      onChange={(e) => handleDateTextChange(e.target.value)}
                      aria-invalid={Boolean(dateError)}
                      className={`flex-1 min-w-0 min-h-[44px] px-3.5 rounded-[10px] bg-[#FFFFFF] border text-sm text-[#1F1714] tabular-nums focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 ${
                        dateError
                          ? 'border-[#B91C1C]'
                          : 'border-[#1F1714]/[0.12] focus:border-[#1F1714]'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => shiftDeliveryDay(-1)}
                      aria-label="Dia anterior"
                      className="w-10 h-[44px] rounded-[10px] bg-[#F5F0E8] hover:bg-[#EBE3D7] active:scale-[0.98] text-[#1F1714] inline-flex items-center justify-center transition-all cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => shiftDeliveryDay(1)}
                      aria-label="Próximo dia"
                      className="w-10 h-[44px] rounded-[10px] bg-[#F5F0E8] hover:bg-[#EBE3D7] active:scale-[0.98] text-[#1F1714] inline-flex items-center justify-center transition-all cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                  {dateError && (
                    <p role="alert" className="text-xs font-semibold text-[#B91C1C]">
                      {dateError}
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="order-time-24h"
                    className="text-xs font-semibold text-[#5C504A]"
                  >
                    Horário (24h)
                  </label>
                  <select
                    id="order-time-24h"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.12] text-sm text-[#1F1714] tabular-nums focus:outline-none focus:border-[#1F1714] focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                  >
                    {timeOptions.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div
                className={`rounded-[14px] px-3.5 py-2.5 text-xs font-medium flex items-center justify-between gap-2 tabular-nums ${
                  capacity.closed || capacity.full
                    ? 'bg-[#FEE2E2] text-[#B91C1C]'
                    : capacity.nearlyFull
                      ? 'bg-[#FEF3C7] text-[#B45309]'
                      : 'bg-[#E7F3EE] text-[#1E6B52]'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {capacity.closed
                      ? 'Este dia está marcado como folga na sua agenda.'
                      : capacity.full
                        ? `Forno lotado (${capacity.booked}/${capacity.limit} vagas). Você ainda pode encaixar manualmente.`
                        : `Termômetro do forno: ${capacity.booked}/${capacity.limit} vagas ocupadas neste dia.`}
                  </span>
                </span>
              </div>

              {/* Fulfillment */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-[#5C504A]">
                  Modalidade
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(['Retirada', 'Entrega'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setFulfillment(mode)}
                      className={`min-h-[42px] rounded-[10px] text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 ${
                        fulfillment === mode
                          ? 'bg-[#1F1714] text-[#FEFCF9]'
                          : 'bg-[#F5F0E8] text-[#5C504A] hover:text-[#1F1714]'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
                {fulfillment === 'Entrega' && (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Rua, número, complemento e bairro"
                      className="w-full min-h-[44px] px-3.5 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.12] text-sm text-[#1F1714] focus:outline-none focus:border-[#1F1714] focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                    />
                    {appliedDeliveryFeeCents > 0 && (
                      <p
                        data-testid="order-form-delivery-fee-note"
                        className="text-xs font-semibold text-[#1E6B52] bg-[#E7F3EE]/65 border border-[#1E6B52]/20 rounded-[14px] px-3 py-2 tabular-nums"
                      >
                        Taxa de entrega fixa: +{formatBRL(appliedDeliveryFeeCents)} · Total final: {formatBRL(totalCents)}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Price & Deposit Split */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#5C504A]">
                    {appliedDeliveryFeeCents > 0 ? 'Valor dos doces (R$) *' : 'Valor total (R$) *'}
                  </label>
                  <input
                    required
                    type="text"
                    value={priceReais}
                    onChange={(e) => setPriceReais(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.12] text-sm font-semibold text-[#1F1714] tabular-nums focus:outline-none focus:border-[#1F1714] focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                  />
                </div>
                <div className="space-y-1.5">
                  <span className="text-xs font-semibold text-[#5C504A]">
                    Sinal no Pix ({formatBRL(split.depositCents)})
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {([30, 50, 100] as const).map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setDepositPercent(pct)}
                        className={`min-h-[44px] rounded-[10px] text-xs font-semibold tabular-nums transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 ${
                          depositPercent === pct
                            ? 'bg-[#1F1714] text-[#FEFCF9]'
                            : 'bg-[#F5F0E8] text-[#5C504A] hover:text-[#1F1714]'
                        }`}
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {!editingOrder && (
                <label className="flex items-center gap-2.5 p-3 rounded-[14px] bg-[#F5F0E8]/60 border border-[#1F1714]/[0.09] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={alreadyPaidDeposit}
                    onChange={(e) => setAlreadyPaidDeposit(e.target.checked)}
                    className="w-4 h-4 accent-[#1E6B52]"
                  />
                  <span className="text-xs font-medium text-[#1F1714] tabular-nums">
                    Já recebi e conferi o sinal de {formatBRL(split.depositCents)} no Pix
                  </span>
                </label>
              )}

                <div className="space-y-1.5 pb-2">
                  <label className="text-xs font-semibold text-[#5C504A]">
                    Observações, frase do bolo ou alergias
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Ex: Sem lactose, alergia a nozes, topo dourado..."
                    className="w-full px-3.5 py-2.5 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.12] text-sm text-[#1F1714] focus:outline-none focus:border-[#1F1714] focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                  />
                  {liveAllergies.length > 0 && (
                    <p className="text-xs font-semibold text-[#B91C1C] flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Alerta de alergia na comanda: {liveAllergies.join(', ')}
                      </span>
                    </p>
                  )}
                </div>
              </div>

              <div className="px-5 sm:px-6 py-3.5 bg-[#FEFCF9] border-t border-[#1F1714]/[0.09] flex items-center justify-end gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[42px] px-4 rounded-[10px] bg-[#F5F0E8] hover:bg-[#EBE3D7] active:scale-[0.98] text-[#5C504A] hover:text-[#1F1714] text-sm font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] px-5 rounded-[10px] bg-[#C92A4F] hover:bg-[#AD2041] active:scale-[0.98] text-[#FEFCF9] text-sm font-semibold inline-flex items-center gap-2 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                >
                  <Check className="w-4 h-4" />
                  <span>{editingOrder ? 'Salvar alterações' : 'Criar comanda'}</span>
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
