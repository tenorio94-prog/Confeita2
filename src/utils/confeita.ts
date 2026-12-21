export type PaletteId = 'morango' | 'pistache' | 'cacau' | 'maracuja';
export type DepositPercent = 30 | 50 | 100;
export type MessageTone = 'carinhoso' | 'direto';

export interface OrderRecord {
  id: string;
  code: string;
  customerName: string;
  phone: string;
  itemSummary: string;
  deliveryDayKey: string;
  deliveryLabel: string;
  time: string;
  fulfillment: 'Entrega' | 'Retirada';
  totalCents: number;
  depositCents: number;
  depositPaid: boolean;
  status: 'Confirmado' | 'Em produção' | 'Pronto';
  notes: string;
}

export interface CashflowSummary {
  totalConfirmedCents: number;
  receivedPixCents: number;
  remainingCents: number;
  paidPercent: number;
  openOrdersCount: number;
}

export interface AccountFormInput {
  atelierName: string;
  whatsapp: string;
  email: string;
}

export interface AccountFormErrors {
  atelierName?: string;
  whatsapp?: string;
  email?: string;
}

const ALLERGY_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\bsem\s+lactose\b|\blactose\b|\baplv\b/i, label: 'Sem lactose' },
  { pattern: /\bsem\s+gl[uú]ten\b|\bgl[uú]ten\b|\bcel[ií]ac[oa]\b/i, label: 'Sem glúten' },
  { pattern: /\bamendoim\b/i, label: 'Alergia a amendoim' },
  { pattern: /\bnozes\b|\bcastanha\b|\bavel[aã]\b|\boleaginosas\b/i, label: 'Sem oleaginosas' },
  { pattern: /\bsem\s+ovo\b|\balergia\s+a\s+ovo\b/i, label: 'Sem ovo' },
  { pattern: /\bsem\s+a[cç][uú]car\b|\bzero\s+a[cç][uú]car\b|\bdiab[eé]tic[oa]\b/i, label: 'Zero açúcar' },
  { pattern: /\bal[eé]rgic[oa]\b|\balergia\b/i, label: 'Atenção à alergia' },
];

export function slugifyAtelier(name: string): string {
  const cleaned = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 38);

  return cleaned || 'sua-confeitaria';
}

export function formatBRL(cents: number): string {
  const safe = Number.isFinite(cents) ? cents / 100 : 0;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(safe);
}

export function calculateDepositSplit(
  totalCents: number,
  depositPercent: DepositPercent
): { depositCents: number; remainingCents: number } {
  const safeTotal = Math.max(0, Math.round(totalCents));
  const depositCents = Math.round((safeTotal * depositPercent) / 100);
  const remainingCents = Math.max(0, safeTotal - depositCents);
  return { depositCents, remainingCents };
}

export function detectAllergyAlerts(notes: string): string[] {
  if (!notes.trim()) return [];
  const matches: string[] = [];
  for (const rule of ALLERGY_PATTERNS) {
    if (rule.pattern.test(notes) && !matches.includes(rule.label)) {
      matches.push(rule.label);
    }
  }
  return matches;
}

export function summarizeCashflow(orders: OrderRecord[]): CashflowSummary {
  const totalConfirmedCents = orders.reduce((acc, o) => acc + o.totalCents, 0);
  const receivedPixCents = orders.reduce(
    (acc, o) => acc + (o.depositPaid ? o.depositCents : 0),
    0
  );
  const remainingCents = Math.max(0, totalConfirmedCents - receivedPixCents);
  const paidPercent =
    totalConfirmedCents > 0
      ? Math.round((receivedPixCents / totalConfirmedCents) * 100)
      : 0;

  return {
    totalConfirmedCents,
    receivedPixCents,
    remainingCents,
    paidPercent,
    openOrdersCount: orders.length,
  };
}

export function buildReadyWhatsAppMessage(params: {
  tone: MessageTone;
  customerFirstName: string;
  orderCode: string;
  remainingCents: number;
  pixKey: string;
  fulfillment: 'Entrega' | 'Retirada';
}): string {
  const amount = formatBRL(params.remainingCents);
  const actionWord = params.fulfillment === 'Entrega' ? 'entrega' : 'retirada';

  if (params.tone === 'carinhoso') {
    return `Oi, ${params.customerFirstName}! Boas notícias: seu pedido ${params.orderCode} acabou de ficar pronto com todo carinho. O saldo restante na ${actionWord} é ${amount} na chave Pix ${params.pixKey}. Me avisa quando estiver a caminho!`;
  }

  return `Olá, ${params.customerFirstName}. Seu pedido ${params.orderCode} está pronto para ${actionWord}. Saldo restante: ${amount} (Pix: ${params.pixKey}). Pode confirmar o horário?`;
}

export function buildNewOrderWhatsAppMessage(params: {
  atelierName: string;
  productName: string;
  sizeLabel: string;
  batter: string;
  filling: string;
  deliveryDateLabel: string;
  totalCents: number;
  depositPercent: DepositPercent;
  notes: string;
}): string {
  const { depositCents, remainingCents } = calculateDepositSplit(
    params.totalCents,
    params.depositPercent
  );
  const lines = [
    `Olá, ${params.atelierName}! Montei minha encomenda pelo cardápio:`,
    `• Item: ${params.productName} (${params.sizeLabel})`,
    `• Massa: ${params.batter} · Recheio: ${params.filling}`,
    `• Data desejada: ${params.deliveryDateLabel}`,
    `• Total: ${formatBRL(params.totalCents)} | Sinal (${params.depositPercent}% Pix): ${formatBRL(depositCents)}`,
  ];

  if (remainingCents > 0) {
    lines.push(`• Restante na entrega/retirada: ${formatBRL(remainingCents)}`);
  }

  if (params.notes.trim()) {
    lines.push(`• Observações: ${params.notes.trim()}`);
  }

  return lines.join('\n');
}

export function validateAccountForm(input: AccountFormInput): AccountFormErrors {
  const errors: AccountFormErrors = {};
  const trimmedName = input.atelierName.trim();
  const digits = input.whatsapp.replace(/\D/g, '');
  const trimmedEmail = input.email.trim();

  if (trimmedName.length < 3) {
    errors.atelierName = 'Informe o nome da sua confeitaria (mínimo 3 letras).';
  }

  if (digits.length < 10 || digits.length > 13) {
    errors.whatsapp = 'Informe um WhatsApp com DDD (ex: 11 99999-9999).';
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    errors.email = 'Digite um e-mail válido para acessar seu painel.';
  }

  return errors;
}
