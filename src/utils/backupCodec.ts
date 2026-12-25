import type {
  AppOrder,
  AtelierProfile,
  DeliveryFeeMode,
  OrderPayment,
  OrderStatus,
  StoreProduct,
} from './appEngine';
import type { ClientNotesMap } from './clientMetadata';
import { isValidBirthdayDdMm } from './clientMetadata';
import type { DepositPercent, MessageTone, PaletteId } from './confeita';

export interface ConfeitaBackupSummary {
  atelierName: string;
  productsCount: number;
  ordersCount: number;
  clientNotesCount: number;
  exportedAt?: string;
}

export interface ParsedConfeitaBackup {
  profile: AtelierProfile;
  products: StoreProduct[];
  orders: AppOrder[];
  clientNotesByKey: ClientNotesMap;
  nextOrderNum: number;
  summary: ConfeitaBackupSummary;
}

export type BackupParseResult =
  | { ok: true; data: ParsedConfeitaBackup }
  | { ok: false; error: string };

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const VALID_PALETTES = new Set<PaletteId>(['morango', 'pistache', 'cacau', 'maracuja']);
const VALID_DEPOSITS = new Set<DepositPercent>([30, 50, 100]);
const VALID_LEAD_HOURS = new Set<24 | 48 | 72>([24, 48, 72]);
const VALID_TONES = new Set<MessageTone>(['carinhoso', 'direto']);
const VALID_PLANS = new Set<'gratis' | 'mensal' | 'anual'>(['gratis', 'mensal', 'anual']);
const VALID_DELIVERY_MODES = new Set<DeliveryFeeMode>(['none', 'fixed', 'consult']);
const VALID_STATUSES = new Set<OrderStatus>([
  'Solicitado',
  'Confirmado',
  'Em produção',
  'Pronto',
  'Entregue',
  'Cancelado',
]);

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function hasForbiddenPrototypeKey(val: unknown, depth = 0): boolean {
  if (depth > 8 || typeof val !== 'object' || val === null) return false;
  if (Array.isArray(val)) {
    return val.some((item) => hasForbiddenPrototypeKey(item, depth + 1));
  }
  const keys = Object.keys(val as Record<string, unknown>);
  for (const key of keys) {
    if (FORBIDDEN_KEYS.has(key)) return true;
    if (hasForbiddenPrototypeKey((val as Record<string, unknown>)[key], depth + 1)) {
      return true;
    }
  }
  return false;
}

function safeStr(val: unknown, maxLen: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  return trimmed.length > maxLen ? trimmed.slice(0, maxLen) : trimmed;
}

function safeInt(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function sanitizeProfile(
  raw: Record<string, unknown>,
  fallbackProfile: AtelierProfile
): AtelierProfile | null {
  const atelierName = safeStr(raw.atelierName, 80);
  if (!atelierName) return null;

  const slug = safeStr(raw.slug, 64, fallbackProfile.slug)
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '');

  const paletteId = VALID_PALETTES.has(raw.paletteId as PaletteId)
    ? (raw.paletteId as PaletteId)
    : fallbackProfile.paletteId;

  const depositPercent = VALID_DEPOSITS.has(raw.depositPercent as DepositPercent)
    ? (raw.depositPercent as DepositPercent)
    : fallbackProfile.depositPercent;

  const minLeadHours = VALID_LEAD_HOURS.has(raw.minLeadHours as 24 | 48 | 72)
    ? (raw.minLeadHours as 24 | 48 | 72)
    : fallbackProfile.minLeadHours;

  const whatsappTone = VALID_TONES.has(raw.whatsappTone as MessageTone)
    ? (raw.whatsappTone as MessageTone)
    : fallbackProfile.whatsappTone;

  const plan = VALID_PLANS.has(raw.plan as 'gratis' | 'mensal' | 'anual')
    ? (raw.plan as 'gratis' | 'mensal' | 'anual')
    : fallbackProfile.plan;

  const deliveryFeeMode = VALID_DELIVERY_MODES.has(raw.deliveryFeeMode as DeliveryFeeMode)
    ? (raw.deliveryFeeMode as DeliveryFeeMode)
    : fallbackProfile.deliveryFeeMode ?? 'consult';

  const deliveryFeeCents = safeInt(
    raw.deliveryFeeCents,
    0,
    500000,
    fallbackProfile.deliveryFeeCents ?? 0
  );

  const closedWeekdays = Array.isArray(raw.closedWeekdays)
    ? Array.from(
        new Set(
          raw.closedWeekdays
            .filter((d): d is number => typeof d === 'number' && Number.isInteger(d) && d >= 0 && d <= 6)
        )
      ).slice(0, 7)
    : fallbackProfile.closedWeekdays;

  const blockedDates = Array.isArray(raw.blockedDates)
    ? Array.from(
        new Set(
          raw.blockedDates.filter(
            (d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)
          )
        )
      ).slice(0, 60)
    : fallbackProfile.blockedDates;

  return {
    atelierName,
    slug: slug.length >= 2 ? slug : fallbackProfile.slug,
    bio: safeStr(raw.bio, 400, ''),
    instagram: safeStr(raw.instagram, 60, ''),
    whatsapp: safeStr(raw.whatsapp, 30, ''),
    email: safeStr(raw.email, 120, fallbackProfile.email),
    pixKey: safeStr(raw.pixKey, 120, ''),
    pixRecipient: safeStr(raw.pixRecipient, 80, atelierName),
    paletteId,
    depositPercent,
    minLeadHours,
    dailyLimit: safeInt(raw.dailyLimit, 1, 30, fallbackProfile.dailyLimit),
    closedWeekdays,
    blockedDates,
    deliveryFeeMode,
    deliveryFeeCents,
    whatsappTone,
    plan,
    isAuthenticated: fallbackProfile.isAuthenticated,
  };
}

function sanitizeProducts(rawList: unknown[]): StoreProduct[] {
  const products: StoreProduct[] = [];
  const seenIds = new Set<string>();

  for (let i = 0; i < Math.min(rawList.length, 60); i += 1) {
    const item = rawList[i];
    if (!isPlainRecord(item)) continue;
    const name = safeStr(item.name, 100);
    if (!name) continue;

    const rawId = safeStr(item.id, 100, `prod-restored-${i + 1}`).replace(/[^a-zA-Z0-9_-]/g, '-');
    const id = seenIds.has(rawId) || !rawId ? `prod-restored-${i + 1}-${Date.now()}` : rawId;
    seenIds.add(id);

    const rawSizes = Array.isArray(item.sizes) ? item.sizes : [];
    const sizes = rawSizes
      .slice(0, 10)
      .filter(isPlainRecord)
      .map((s) => ({
        label: safeStr(s.label, 80, 'Tamanho padrão'),
        addCents: safeInt(s.addCents, 0, 5000000, 0),
      }))
      .filter((s) => s.label.length > 0);

    const batters = (Array.isArray(item.batters) ? item.batters : [])
      .slice(0, 12)
      .map((b) => safeStr(b, 80))
      .filter(Boolean);

    const fillings = (Array.isArray(item.fillings) ? item.fillings : [])
      .slice(0, 12)
      .map((f) => safeStr(f, 100))
      .filter(Boolean);

    const rawImage = safeStr(item.image, 200000, '');
    const isSafeImage =
      rawImage.startsWith('/') ||
      rawImage.startsWith('https://') ||
      rawImage.startsWith('data:image/jpeg;base64,') ||
      rawImage.startsWith('data:image/png;base64,') ||
      rawImage.startsWith('data:image/webp;base64,');

    products.push({
      id,
      name,
      category: safeStr(item.category, 60, 'Bolos de festa'),
      subtitle: safeStr(item.subtitle, 260, ''),
      basePriceCents: safeInt(item.basePriceCents, 100, 5000000, 10000),
      image: isSafeImage ? rawImage : '',
      alt: safeStr(item.alt, 220, name),
      active: typeof item.active === 'boolean' ? item.active : true,
      sizes: sizes.length > 0 ? sizes : [{ label: 'Tamanho padrão', addCents: 0 }],
      batters: batters.length > 0 ? batters : ['Massa da casa'],
      fillings: fillings.length > 0 ? fillings : ['Recheio tradicional'],
    });
  }

  return products;
}

function sanitizePayments(rawPayments: unknown, totalCents: number): OrderPayment[] {
  if (!Array.isArray(rawPayments)) return [];
  const payments: OrderPayment[] = [];
  for (let i = 0; i < Math.min(rawPayments.length, 20); i += 1) {
    const p = rawPayments[i];
    if (!isPlainRecord(p)) continue;
    const amountCents = safeInt(p.amountCents, 1, totalCents, 0);
    if (amountCents <= 0) continue;
    const status = p.status === 'Informado' ? 'Informado' : 'Conferido';
    const method =
      p.method === 'Dinheiro' || p.method === 'Cartão' ? p.method : 'Pix';
    payments.push({
      id: safeStr(p.id, 80, `pay-restored-${i + 1}`),
      amountCents,
      status,
      method,
      createdAt: safeStr(p.createdAt, 40, new Date().toISOString()),
      note: safeStr(p.note, 200) || undefined,
    });
  }
  return payments;
}

function sanitizeOrders(rawList: unknown[]): { orders: AppOrder[]; maxCodeNum: number } {
  const orders: AppOrder[] = [];
  const seenIds = new Set<string>();
  let maxCodeNum = 1054;

  for (let i = 0; i < Math.min(rawList.length, 300); i += 1) {
    const item = rawList[i];
    if (!isPlainRecord(item)) continue;
    const customerName = safeStr(item.customerName, 100);
    const productName = safeStr(item.productName, 120);
    if (!customerName || !productName) continue;

    const rawId = safeStr(item.id, 100, `ord-restored-${i + 1}`).replace(/[^a-zA-Z0-9_-]/g, '-');
    const id = seenIds.has(rawId) || !rawId ? `ord-restored-${i + 1}-${Date.now()}` : rawId;
    seenIds.add(id);

    const rawCode = safeStr(item.code, 24);
    const codeMatch = /^#CF-(\d{1,8})$/.exec(rawCode);
    const codeNum = codeMatch ? Number.parseInt(codeMatch[1], 10) : maxCodeNum + 1;
    if (codeNum > maxCodeNum) maxCodeNum = codeNum;
    const code = codeMatch ? rawCode : `#CF-${codeNum}`;

    const totalCents = safeInt(item.totalCents, 100, 5000000, 10000);
    const rawDate = safeStr(item.deliveryDate, 10);
    const deliveryDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
      ? rawDate
      : new Date().toISOString().slice(0, 10);

    const rawTime = safeStr(item.time, 5);
    const time = /^\d{2}:\d{2}$/.test(rawTime) ? rawTime : '15:00';

    const status = VALID_STATUSES.has(item.status as OrderStatus)
      ? (item.status as OrderStatus)
      : 'Confirmado';

    const depositPercent = VALID_DEPOSITS.has(item.depositPercent as DepositPercent)
      ? (item.depositPercent as DepositPercent)
      : 50;

    const extras = (Array.isArray(item.extras) ? item.extras : [])
      .slice(0, 10)
      .map((e) => safeStr(e, 80))
      .filter(Boolean);

    const isAccepted = status !== 'Solicitado' && status !== 'Cancelado';

    orders.push({
      id,
      code,
      source: item.source === 'link' ? 'link' : 'manual',
      customerName,
      phone: safeStr(item.phone, 30, '(11) 99999-0000'),
      productId: safeStr(item.productId, 128) || undefined,
      productName,
      sizeLabel: safeStr(item.sizeLabel, 80, 'Padrão'),
      batter: safeStr(item.batter, 80) || undefined,
      filling: safeStr(item.filling, 100) || undefined,
      extras: extras.length > 0 ? extras : undefined,
      deliveryDate,
      time,
      fulfillment: item.fulfillment === 'Entrega' ? 'Entrega' : 'Retirada',
      address: safeStr(item.address, 220) || undefined,
      totalCents,
      depositPercent,
      status,
      notes: safeStr(item.notes, 500, ''),
      payments: sanitizePayments(item.payments, totalCents),
      createdAt: safeStr(item.createdAt, 40, new Date().toISOString()),
      authorizedPixKey: isAccepted ? safeStr(item.authorizedPixKey, 120) || undefined : undefined,
      authorizedPixRecipient: isAccepted
        ? safeStr(item.authorizedPixRecipient, 80) || undefined
        : undefined,
      authorizedPixPayload: isAccepted
        ? safeStr(item.authorizedPixPayload, 600) || undefined
        : undefined,
    });
  }

  return { orders, maxCodeNum };
}

function sanitizeClientNotes(raw: unknown): ClientNotesMap {
  if (!isPlainRecord(raw)) return {};
  const result: ClientNotesMap = {};
  const entries = Object.entries(raw).slice(0, 500);
  for (const [key, val] of entries) {
    if (FORBIDDEN_KEYS.has(key) || !key.trim() || key.length > 120) continue;
    if (!isPlainRecord(val)) continue;
    const rawBday = safeStr(val.birthdayMmDd, 5);
    const birthdayMmDd = rawBday && isValidBirthdayDdMm(rawBday) ? rawBday : undefined;
    const notes = safeStr(val.notes, 300) || undefined;
    if (birthdayMmDd || notes) {
      result[key.trim()] = { birthdayMmDd, notes };
    }
  }
  return result;
}

/**
 * Defensively parses and validates a Confeita .json backup file.
 * Blocks prototype pollution, rejects malformed payloads, and returns sanitized data + summary.
 */
export function parseConfeitaBackupJson(
  rawText: string,
  fallbackProfile: AtelierProfile
): BackupParseResult {
  if (!rawText || typeof rawText !== 'string' || !rawText.trim()) {
    return { ok: false, error: 'O arquivo selecionado está vazio.' };
  }

  if (rawText.length > 8 * 1024 * 1024) {
    return {
      ok: false,
      error: 'Esse arquivo é grande demais para ser um backup do Confeita (máximo 8 MB).',
    };
  }

  // Raw-text guard against __proto__ / constructor / prototype keys before trusting JSON.parse
  if (/"(__proto__|constructor|prototype)"\s*:/.test(rawText)) {
    return {
      ok: false,
      error: 'Este arquivo contém chaves inválidas e foi bloqueado por segurança.',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      error: 'Não conseguimos ler esse arquivo. Confira se ele é um backup .json válido do Confeita.',
    };
  }

  if (!isPlainRecord(parsed) || hasForbiddenPrototypeKey(parsed)) {
    return {
      ok: false,
      error: 'Formato de arquivo inválido. Use um backup exportado pelo Confeita.',
    };
  }

  if (!isPlainRecord(parsed.profile)) {
    return {
      ok: false,
      error: 'Backup incompleto: faltam os dados da confeitaria (profile).',
    };
  }

  if (!Array.isArray(parsed.products) || !Array.isArray(parsed.orders)) {
    return {
      ok: false,
      error: 'Backup incompleto: o arquivo precisa conter cardápio (products) e encomendas (orders).',
    };
  }

  const profile = sanitizeProfile(parsed.profile, fallbackProfile);
  if (!profile) {
    return {
      ok: false,
      error: 'Backup inválido: o nome da confeitaria não foi encontrado no arquivo.',
    };
  }

  const products = sanitizeProducts(parsed.products);
  const { orders, maxCodeNum } = sanitizeOrders(parsed.orders);
  const clientNotesByKey = sanitizeClientNotes(parsed.clientNotesByKey);
  const exportedAt = safeStr(parsed.exportedAt, 40) || undefined;

  return {
    ok: true,
    data: {
      profile,
      products,
      orders,
      clientNotesByKey,
      nextOrderNum: maxCodeNum + 1,
      summary: {
        atelierName: profile.atelierName,
        productsCount: products.length,
        ordersCount: orders.length,
        clientNotesCount: Object.keys(clientNotesByKey).length,
        exportedAt,
      },
    },
  };
}
