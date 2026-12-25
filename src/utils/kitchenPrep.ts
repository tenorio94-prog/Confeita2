import {
  addDaysIso,
  formatFriendlyDate,
  getOrderBalance,
  type AppOrder,
} from './appEngine';
import { detectAllergyAlerts, formatBRL } from './confeita';

export type PrepHorizonDays = 3 | 7;

export interface PrepProductGroup {
  key: string;
  productName: string;
  sizeLabel: string;
  quantity: number;
  orderIds: string[];
  batters: string[];
  fillings: string[];
  hasAllergy: boolean;
}

export interface PrepAllergyNotice {
  orderId: string;
  customerName: string;
  productName: string;
  deliveryDate: string;
  time: string;
  allergies: string[];
}

export interface KitchenPrepSummary {
  horizonDays: PrepHorizonDays;
  startDateIso: string;
  endDateIso: string;
  activeOrdersCount: number;
  pendingOrdersCount: number;
  pendingOrders: AppOrder[];
  groups: PrepProductGroup[];
  allergyNotices: PrepAllergyNotice[];
  receivableCents: number;
}

const ACTIVE_PREP_STATUSES = new Set<AppOrder['status']>([
  'Confirmado',
  'Em produção',
  'Pronto',
]);

/**
 * Aggregates confirmed/active orders for the next 3 or 7 days so the baker
 * can plan ingredients, baking trays, allergy safety, and incoming cash.
 */
export function buildKitchenPrepSummary(
  orders: AppOrder[],
  todayIso: string,
  daysAhead: PrepHorizonDays = 3
): KitchenPrepSummary {
  const endDateIso = addDaysIso(todayIso, Math.max(0, daysAhead - 1));

  const inWindow = orders.filter(
    (o) =>
      o.status !== 'Cancelado' &&
      o.status !== 'Entregue' &&
      o.deliveryDate >= todayIso &&
      o.deliveryDate <= endDateIso
  );

  const activeOrders = inWindow
    .filter((o) => ACTIVE_PREP_STATUSES.has(o.status))
    .sort((a, b) => {
      const cmp = a.deliveryDate.localeCompare(b.deliveryDate);
      return cmp !== 0 ? cmp : a.time.localeCompare(b.time);
    });

  const pendingOrders = inWindow
    .filter((o) => o.status === 'Solicitado')
    .sort((a, b) => {
      const cmp = a.deliveryDate.localeCompare(b.deliveryDate);
      return cmp !== 0 ? cmp : a.time.localeCompare(b.time);
    });

  const groupMap = new Map<
    string,
    {
      productName: string;
      sizeLabel: string;
      quantity: number;
      orderIds: string[];
      batters: Set<string>;
      fillings: Set<string>;
      hasAllergy: boolean;
    }
  >();

  const allergyNotices: PrepAllergyNotice[] = [];
  let receivableCents = 0;

  for (const order of activeOrders) {
    const allergies = detectAllergyAlerts(order.notes);
    if (allergies.length > 0) {
      allergyNotices.push({
        orderId: order.id,
        customerName: order.customerName,
        productName: order.productName,
        deliveryDate: order.deliveryDate,
        time: order.time,
        allergies,
      });
    }

    const bal = getOrderBalance(order);
    receivableCents += bal.dueCents;

    const cleanProduct = order.productName.trim();
    const cleanSize = order.sizeLabel.trim();
    const key = `${cleanProduct.toLowerCase()}__${cleanSize.toLowerCase()}`;
    const current = groupMap.get(key);

    if (current) {
      current.quantity += 1;
      current.orderIds.push(order.id);
      if (order.batter?.trim()) current.batters.add(order.batter.trim());
      if (order.filling?.trim()) current.fillings.add(order.filling.trim());
      if (allergies.length > 0) current.hasAllergy = true;
    } else {
      const batters = new Set<string>();
      const fillings = new Set<string>();
      if (order.batter?.trim()) batters.add(order.batter.trim());
      if (order.filling?.trim()) fillings.add(order.filling.trim());
      groupMap.set(key, {
        productName: cleanProduct,
        sizeLabel: cleanSize,
        quantity: 1,
        orderIds: [order.id],
        batters,
        fillings,
        hasAllergy: allergies.length > 0,
      });
    }
  }

  const groups: PrepProductGroup[] = Array.from(groupMap.entries())
    .map(([key, item]) => ({
      key,
      productName: item.productName,
      sizeLabel: item.sizeLabel,
      quantity: item.quantity,
      orderIds: item.orderIds,
      batters: Array.from(item.batters),
      fillings: Array.from(item.fillings),
      hasAllergy: item.hasAllergy,
    }))
    .sort((a, b) => {
      if (b.quantity !== a.quantity) return b.quantity - a.quantity;
      return a.productName.localeCompare(b.productName, 'pt-BR');
    });

  return {
    horizonDays: daysAhead,
    startDateIso: todayIso,
    endDateIso,
    activeOrdersCount: activeOrders.length,
    pendingOrdersCount: pendingOrders.length,
    pendingOrders,
    groups,
    allergyNotices,
    receivableCents,
  };
}

/**
 * Formats the consolidated prep summary into a clean WhatsApp checklist for shopping or kitchen prep.
 */
export function buildKitchenPrepWhatsAppText(
  summary: KitchenPrepSummary,
  atelierName: string,
  todayIso: string,
  checkedKeys?: Set<string>
): string {
  const lines: string[] = [];
  lines.push(
    `*Pré-preparo (${summary.horizonDays} dias) — ${atelierName}*`
  );
  lines.push('');

  if (summary.groups.length === 0) {
    lines.push('Nenhuma produção confirmada neste período.');
  } else {
    lines.push('*Produção confirmada:*');
    for (const g of summary.groups) {
      const done = checkedKeys?.has(g.key) ? '[x]' : '[ ]';
      const flavors = [...g.batters, ...g.fillings].slice(0, 3).join(' · ');
      lines.push(
        `${done} ${g.quantity}× ${g.productName} · ${g.sizeLabel}${flavors ? ` (${flavors})` : ''}`
      );
    }
  }

  if (summary.allergyNotices.length > 0) {
    lines.push('');
    lines.push('*Atenção — Restrições alimentares:*');
    for (const notice of summary.allergyNotices) {
      lines.push(
        `- ${notice.allergies.join(', ')} · ${notice.customerName} (${formatFriendlyDate(notice.deliveryDate, todayIso)} ${notice.time})`
      );
    }
  }

  if (summary.pendingOrdersCount > 0) {
    lines.push('');
    lines.push(
      `+ ${summary.pendingOrdersCount} ${summary.pendingOrdersCount === 1 ? 'encomenda ainda aguardando sinal' : 'encomendas ainda aguardando sinal'}.`
    );
  }

  if (summary.receivableCents > 0) {
    lines.push(`Saldo previsto a receber no período: ${formatBRL(summary.receivableCents)}`);
  }

  return lines.join('\n');
}
