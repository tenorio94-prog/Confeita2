import {
  calculateDepositSplit,
  detectAllergyAlerts,
  formatBRL,
  type DepositPercent,
  type MessageTone,
  type PaletteId,
} from './confeita';
import { buildPixCopyPasteCode } from './pixPayload';

export type OrderStatus =
  | 'Solicitado'
  | 'Confirmado'
  | 'Em produção'
  | 'Pronto'
  | 'Entregue'
  | 'Cancelado';

export type PaymentStatus = 'Informado' | 'Conferido';

export interface OrderPayment {
  id: string;
  amountCents: number;
  status: PaymentStatus;
  method: 'Pix' | 'Dinheiro' | 'Cartão';
  createdAt: string;
  note?: string;
}

export interface AppOrder {
  id: string;
  code: string;
  source: 'link' | 'manual';
  customerName: string;
  phone: string;
  productId?: string;
  productName: string;
  sizeLabel: string;
  batter?: string;
  filling?: string;
  extras?: string[];
  deliveryDate: string; // YYYY-MM-DD
  time: string; // HH:mm
  fulfillment: 'Entrega' | 'Retirada';
  address?: string;
  totalCents: number;
  depositPercent: DepositPercent;
  status: OrderStatus;
  notes: string;
  payments: OrderPayment[];
  createdAt: string;
  /** Populated only by the baker after accepting an order (never on Solicitado/Cancelado). */
  authorizedPixKey?: string;
  authorizedPixRecipient?: string;
  authorizedPixPayload?: string;
  /** Optional compressed photo of the finished cake attached by the baker. */
  readyPhotoDataUrl?: string;
}

export interface ProductOption {
  label: string;
  addCents: number;
}

export interface StoreProduct {
  id: string;
  name: string;
  category: string;
  subtitle: string;
  basePriceCents: number;
  image: string;
  alt: string;
  active: boolean;
  allowCustomPhrase?: boolean;
  sizes: ProductOption[];
  batters: string[];
  fillings: string[];
}

export type DeliveryFeeMode = 'none' | 'fixed' | 'consult';

export interface AtelierProfile {
  atelierName: string;
  slug: string;
  bio: string;
  instagram: string;
  whatsapp: string;
  email: string;
  pixKey: string;
  pixRecipient: string;
  paletteId: PaletteId;
  depositPercent: DepositPercent;
  minLeadHours: 24 | 48 | 72;
  dailyLimit: number;
  closedWeekdays: number[]; // 0=Dom .. 6=Sab
  blockedDates: string[]; // YYYY-MM-DD
  deliveryFeeMode?: DeliveryFeeMode;
  deliveryFeeCents?: number;
  whatsappTone: MessageTone;
  plan: 'gratis' | 'mensal' | 'anual';
  isAuthenticated: boolean;
}

export function getOrderDeliveryFeeCents(
  profile: Pick<AtelierProfile, 'deliveryFeeMode' | 'deliveryFeeCents'>,
  fulfillment: 'Entrega' | 'Retirada'
): number {
  if (fulfillment !== 'Entrega') return 0;
  if (profile.deliveryFeeMode !== 'fixed') return 0;
  const cents = profile.deliveryFeeCents ?? 0;
  return Number.isFinite(cents) && cents > 0 ? Math.round(cents) : 0;
}

export interface MoneyTag {
  kind: 'paid' | 'check' | 'partial' | 'due' | 'late';
  label: string;
}

export interface ClientSummary {
  key: string;
  name: string;
  phone: string;
  orderCount: number;
  totalSpentCents: number;
  lastOrderDate: string;
  favoriteProduct: string;
  allergies: string[];
  orders: AppOrder[];
}

export interface ProductionGroup {
  date: string;
  orders: AppOrder[];
  totalItems: number;
  allergyCount: number;
}

export interface DayCapacityInfo {
  date: string;
  booked: number;
  limit: number;
  closed: boolean;
  full: boolean;
  nearlyFull: boolean;
  remaining: number;
}

export function isActiveOrderStatus(status: OrderStatus): boolean {
  return status !== 'Cancelado' && status !== 'Entregue';
}

export function getConfirmedPaidCents(order: AppOrder): number {
  return order.payments
    .filter((p) => p.status === 'Conferido')
    .reduce((sum, p) => sum + p.amountCents, 0);
}

export function getReportedPaidCents(order: AppOrder): number {
  return order.payments
    .filter((p) => p.status === 'Informado')
    .reduce((sum, p) => sum + p.amountCents, 0);
}

export function getOrderBalance(order: AppOrder): {
  totalCents: number;
  confirmedCents: number;
  reportedCents: number;
  dueCents: number;
  expectedDepositCents: number;
} {
  const confirmedCents = getConfirmedPaidCents(order);
  const reportedCents = getReportedPaidCents(order);
  const dueCents = Math.max(0, order.totalCents - confirmedCents);
  const { depositCents: expectedDepositCents } = calculateDepositSplit(
    order.totalCents,
    order.depositPercent
  );
  return {
    totalCents: order.totalCents,
    confirmedCents,
    reportedCents,
    dueCents,
    expectedDepositCents,
  };
}

/**
 * Computes the concise payment badge shown on order lines, faithful to doce-agenda's moneyTag logic.
 */
export function computeMoneyTag(order: AppOrder): MoneyTag {
  const { confirmedCents, reportedCents, dueCents } = getOrderBalance(order);
  if (dueCents === 0 && order.totalCents > 0) {
    return { kind: 'paid', label: 'Pago integral' };
  }
  if (reportedCents > 0) {
    return { kind: 'check', label: 'Pix a conferir' };
  }
  if (order.status === 'Entregue' && dueCents > 0) {
    return { kind: 'late', label: `Falta ${formatBRL(dueCents)}` };
  }
  if (confirmedCents > 0) {
    return { kind: 'partial', label: 'Sinal pago' };
  }
  return { kind: 'due', label: 'Sem sinal' };
}

export function parseIsoDateLocal(dateIso: string): Date {
  const [y, m, d] = dateIso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

export function formatIsoDateLocal(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(baseIso: string, deltaDays: number): string {
  const d = parseIsoDateLocal(baseIso);
  d.setDate(d.getDate() + deltaDays);
  return formatIsoDateLocal(d);
}

const WEEKDAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MONTH_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export function formatFriendlyDate(dateIso: string, todayIso?: string): string {
  if (todayIso && dateIso === todayIso) return 'Hoje';
  if (todayIso && dateIso === addDaysIso(todayIso, 1)) return 'Amanhã';
  const d = parseIsoDateLocal(dateIso);
  const wd = WEEKDAY_SHORT[d.getDay()] ?? '';
  const day = String(d.getDate()).padStart(2, '0');
  const mon = String(d.getMonth() + 1).padStart(2, '0');
  return `${wd} · ${day}/${mon}`;
}

export function formatShortDateParts(dateIso: string): {
  weekday: string;
  dayNum: string;
  monthShort: string;
  shortSlash: string;
} {
  const d = parseIsoDateLocal(dateIso);
  const dayNum = String(d.getDate()).padStart(2, '0');
  const monthNum = String(d.getMonth() + 1).padStart(2, '0');
  return {
    weekday: WEEKDAY_SHORT[d.getDay()] ?? '',
    dayNum,
    monthShort: MONTH_SHORT[d.getMonth()] ?? '',
    shortSlash: `${dayNum}/${monthNum}`,
  };
}

export function computeDayCapacity(
  dateIso: string,
  orders: AppOrder[],
  profile: Pick<AtelierProfile, 'dailyLimit' | 'closedWeekdays' | 'blockedDates'>
): DayCapacityInfo {
  const d = parseIsoDateLocal(dateIso);
  const weekday = d.getDay();
  const closed =
    profile.closedWeekdays.includes(weekday) ||
    profile.blockedDates.includes(dateIso);

  const booked = orders.filter(
    (o) =>
      o.deliveryDate === dateIso &&
      o.status !== 'Cancelado' &&
      o.status !== 'Solicitado'
  ).length;

  const limit = Math.max(1, profile.dailyLimit);
  const full = !closed && booked >= limit;
  const nearlyFull = !closed && !full && booked >= Math.max(1, limit - 1);
  const remaining = closed ? 0 : Math.max(0, limit - booked);

  return { date: dateIso, booked, limit, closed, full, nearlyFull, remaining };
}

export function summarizeAppCashflow(orders: AppOrder[]): {
  totalConfirmedCents: number;
  receivedCents: number;
  reportedPendingCents: number;
  dueCents: number;
  paidPercent: number;
  pendingOrdersCount: number;
  activeCount: number;
} {
  const validOrders = orders.filter((o) => o.status !== 'Cancelado');
  const confirmedOrActive = validOrders.filter((o) => o.status !== 'Solicitado');

  const totalConfirmedCents = confirmedOrActive.reduce(
    (acc, o) => acc + o.totalCents,
    0
  );
  const receivedCents = confirmedOrActive.reduce(
    (acc, o) => acc + getConfirmedPaidCents(o),
    0
  );
  const reportedPendingCents = validOrders.reduce(
    (acc, o) => acc + getReportedPaidCents(o),
    0
  );
  const dueCents = Math.max(0, totalConfirmedCents - receivedCents);
  const paidPercent =
    totalConfirmedCents > 0
      ? Math.round((receivedCents / totalConfirmedCents) * 100)
      : 0;

  return {
    totalConfirmedCents,
    receivedCents,
    reportedPendingCents,
    dueCents,
    paidPercent,
    pendingOrdersCount: validOrders.filter((o) => o.status === 'Solicitado').length,
    activeCount: validOrders.filter((o) => isActiveOrderStatus(o.status)).length,
  };
}

export function buildClientsDirectory(orders: AppOrder[]): ClientSummary[] {
  const map = new Map<string, AppOrder[]>();
  for (const order of orders) {
    if (order.status === 'Cancelado') continue;
    const phoneDigits = order.phone.replace(/\D/g, '');
    const key =
      phoneDigits.length >= 8
        ? phoneDigits
        : order.customerName.trim().toLowerCase();
    const list = map.get(key) ?? [];
    list.push(order);
    map.set(key, list);
  }

  const summaries: ClientSummary[] = [];
  for (const [key, list] of map.entries()) {
    const sorted = [...list].sort((a, b) =>
      b.deliveryDate.localeCompare(a.deliveryDate)
    );
    const latest = sorted[0];
    const totalSpentCents = list.reduce((sum, o) => sum + o.totalCents, 0);

    const productCounts = new Map<string, number>();
    const allergiesSet = new Set<string>();
    for (const o of list) {
      productCounts.set(o.productName, (productCounts.get(o.productName) ?? 0) + 1);
      for (const a of detectAllergyAlerts(o.notes)) {
        allergiesSet.add(a);
      }
    }

    let favoriteProduct = latest.productName;
    let maxCount = 0;
    for (const [prod, count] of productCounts.entries()) {
      if (count > maxCount) {
        maxCount = count;
        favoriteProduct = prod;
      }
    }

    summaries.push({
      key,
      name: latest.customerName,
      phone: latest.phone,
      orderCount: list.length,
      totalSpentCents,
      lastOrderDate: latest.deliveryDate,
      favoriteProduct,
      allergies: Array.from(allergiesSet),
      orders: sorted,
    });
  }

  return summaries.sort((a, b) => b.totalSpentCents - a.totalSpentCents);
}

export function buildProductionList(
  orders: AppOrder[],
  fromDateIso: string
): ProductionGroup[] {
  const active = orders.filter(
    (o) =>
      o.status !== 'Cancelado' &&
      o.status !== 'Entregue' &&
      o.deliveryDate >= fromDateIso
  );
  const byDate = new Map<string, AppOrder[]>();
  for (const o of active) {
    const list = byDate.get(o.deliveryDate) ?? [];
    list.push(o);
    byDate.set(o.deliveryDate, list);
  }

  return Array.from(byDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, list]) => {
      const sorted = [...list].sort((a, b) => a.time.localeCompare(b.time));
      return {
        date,
        orders: sorted,
        totalItems: sorted.length,
        allergyCount: sorted.filter((o) => detectAllergyAlerts(o.notes).length > 0)
          .length,
      };
    });
}

export function buildOrderWhatsAppTemplate(params: {
  kind: 'confirm' | 'deposit' | 'eve' | 'ready';
  order: AppOrder;
  profile: AtelierProfile;
  trackUrl: string;
}): string {
  const { kind, order, profile, trackUrl } = params;
  const firstName = order.customerName.trim().split(/\s+/)[0] || 'Cliente';
  const bal = getOrderBalance(order);
  const dateLabel = formatFriendlyDate(order.deliveryDate);
  const warm = profile.whatsappTone === 'carinhoso';

  const buildPixBlock = (amountCents: number): string => {
    if (!profile.pixKey?.trim() || amountCents <= 0) return '';
    const brCode = buildPixCopyPasteCode({
      pixKey: profile.pixKey,
      merchantName: profile.pixRecipient || profile.atelierName,
      merchantCity: 'BRASIL',
      amountCents,
      txid: order.code,
    });
    if (!brCode) return '';
    return `\n\nPix Copia e Cola (${formatBRL(amountCents)}):\n${brCode}`;
  };

  if (kind === 'confirm') {
    const pixBlock = buildPixBlock(bal.expectedDepositCents);
    const base = warm
      ? `Oi, ${firstName}! Recebi sua encomenda ${order.code} (${order.productName} · ${order.sizeLabel}) para ${dateLabel} às ${order.time} na ${profile.atelierName}. Para segurar a data na agenda, o sinal de ${order.depositPercent}% é ${formatBRL(bal.expectedDepositCents)} na chave Pix ${profile.pixKey}. Você pode acompanhar tudo aqui: ${trackUrl}`
      : `Olá, ${firstName}. Encomenda ${order.code} (${order.productName}) recebida para ${dateLabel} às ${order.time}. Sinal de ${order.depositPercent}%: ${formatBRL(bal.expectedDepositCents)} (Pix: ${profile.pixKey}). Acompanhe em: ${trackUrl}`;
    return `${base}${pixBlock}`;
  }

  if (kind === 'deposit') {
    const needed = Math.max(0, bal.expectedDepositCents - bal.confirmedCents);
    const chargeCents = needed || bal.dueCents;
    const pixBlock = buildPixBlock(chargeCents);
    const base = warm
      ? `Oi, ${firstName}! Lembrete do sinal de ${formatBRL(chargeCents)} da encomenda ${order.code} (${order.productName}) para garantir sua data (${dateLabel}). Chave Pix: ${profile.pixKey} (${profile.pixRecipient}). Pode me mandar o comprovante por aqui quando fizer.`
      : `Olá, ${firstName}. Lembrete do sinal de ${formatBRL(chargeCents)} referente à encomenda ${order.code} (${dateLabel}). Chave Pix: ${profile.pixKey}.`;
    return `${base}${pixBlock}`;
  }

  if (kind === 'eve') {
    return warm
      ? `Oi, ${firstName}! Tudo certo para amanhã (${dateLabel} às ${order.time})? Seu ${order.productName} já está separado na fila da cozinha. ${bal.dueCents > 0 ? `Saldo restante na ${order.fulfillment.toLowerCase()}: ${formatBRL(bal.dueCents)}.` : 'Pagamento já quitado.'}`
      : `Olá, ${firstName}. Confirmando sua encomenda ${order.code} para amanhã às ${order.time} (${order.fulfillment}). ${bal.dueCents > 0 ? `Saldo restante: ${formatBRL(bal.dueCents)}.` : 'Pagamento quitado.'}`;
  }

  const modeWord = order.fulfillment === 'Entrega' ? 'entrega' : 'retirada';
  const pixBlock = bal.dueCents > 0 ? buildPixBlock(bal.dueCents) : '';
  const base = warm
    ? `Oi, ${firstName}! Sua encomenda ${order.code} (${order.productName}) acabou de ficar pronta. ${bal.dueCents > 0 ? `O saldo restante na ${modeWord} é ${formatBRL(bal.dueCents)} na chave Pix ${profile.pixKey}. ` : ''}Me avisa quando estiver a caminho.`
    : `Olá, ${firstName}. Sua encomenda ${order.code} está pronta para ${modeWord}. ${bal.dueCents > 0 ? `Saldo restante: ${formatBRL(bal.dueCents)} (Pix: ${profile.pixKey}). ` : ''}Pode confirmar o horário?`;
  return `${base}${pixBlock}`;
}

export function buildWhatsAppHref(phone: string, text: string): string {
  const digits = phone.replace(/\D/g, '');
  const full = digits.startsWith('55') ? digits : `55${digits || '11987654321'}`;
  return `https://wa.me/${full}?text=${encodeURIComponent(text)}`;
}
