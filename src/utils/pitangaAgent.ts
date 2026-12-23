import { CATALOG_ITEMS } from '../data/confeitaData';
import {
  computeDayCapacity,
  computeMoneyTag,
  formatIsoDateLocal,
  type AppOrder,
  type AtelierProfile,
  type StoreProduct,
} from './appEngine';
import { formatBRL, slugifyAtelier, type DepositPercent, type PaletteId } from './confeita';

export interface PitangaOnboardingPalette {
  id: 'azul-louca' | 'framboesa' | 'cacau' | 'terracota' | 'pistache' | 'ameixa';
  label: string;
  collarHex: string;
  storePaletteId: PaletteId;
}

export const PITANGA_ONBOARDING_PALETTES: ReadonlyArray<PitangaOnboardingPalette> = [
  { id: 'azul-louca', label: 'Azul Louça', collarHex: '#2E5A88', storePaletteId: 'pistache' },
  { id: 'framboesa', label: 'Framboesa', collarHex: '#C92A4F', storePaletteId: 'morango' },
  { id: 'cacau', label: 'Cacau', collarHex: '#4A2E25', storePaletteId: 'cacau' },
  { id: 'terracota', label: 'Terracota', collarHex: '#C63B19', storePaletteId: 'maracuja' },
  { id: 'pistache', label: 'Pistache', collarHex: '#4C7A57', storePaletteId: 'pistache' },
  { id: 'ameixa', label: 'Ameixa', collarHex: '#6B3456', storePaletteId: 'morango' },
];

export interface QuickProductInput {
  name: string;
  priceText: string;
  description?: string;
  category?: string;
}

export function parsePriceToCents(priceText: string): number {
  const cleaned = priceText
    .replace(/R\$/gi, '')
    .replace(/\s+/g, '')
    .trim();
  if (!cleaned) return 0;

  // Handle Brazilian formatting ("165,50" or "1.250,00") vs dot decimals ("165.50")
  let normalized = cleaned;
  if (cleaned.includes(',')) {
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  }
  const num = Number(normalized);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round(num * 100);
}

export function buildQuickStoreProduct(input: QuickProductInput): StoreProduct | null {
  const name = input.name.trim();
  const priceCents = parsePriceToCents(input.priceText);
  if (name.length < 2 || priceCents <= 0) return null;

  const category = input.category?.trim() || inferCategoryFromName(name);
  const subtitle =
    input.description?.trim() ||
    'Feito sob encomenda na nossa cozinha';

  const fallbackPhoto = pickPhotoForCategory(category);
  const slug = slugifyAtelier(name);

  return {
    id: `${slug}-${Date.now().toString(36).slice(-4)}`,
    name,
    category,
    subtitle,
    basePriceCents: priceCents,
    image: fallbackPhoto.image,
    alt: `${name} — ${subtitle}`,
    active: true,
    sizes: [
      { label: 'Padrão (1 unidade / 1,5 kg)', addCents: 0 },
      { label: 'Grande (2 kg / 20 fatias)', addCents: Math.round(priceCents * 0.35) },
    ],
    batters: ['Baunilha amanteigada', 'Chocolate 50%', 'Red velvet'],
    fillings: ['Ninho cremoso', 'Brigadeiro belga', 'Frutas vermelhas'],
  };
}

function inferCategoryFromName(name: string): string {
  const lower = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (lower.includes('brigadeiro') || lower.includes('docinho') || lower.includes('trufa')) {
    return 'Docinhos';
  }
  if (lower.includes('bento') || lower.includes('caixa') || lower.includes('presente')) {
    return 'Presentes';
  }
  if (lower.includes('torta') || lower.includes('pavlova') || lower.includes('banoffee') || lower.includes('cheesecake')) {
    return 'Tortas & sobremesas';
  }
  return 'Bolos de festa';
}

function pickPhotoForCategory(category: string): { image: string } {
  const match = CATALOG_ITEMS.find((item) => item.category === category);
  return { image: match?.image ?? CATALOG_ITEMS[0].image };
}

export interface OvenStatusSnapshot {
  todayIso: string;
  booked: number;
  limit: number;
  ratio: number;
  percent: number;
  freeSlots: number;
  isHot: boolean;
  isFull: boolean;
  pendingConfirmations: number;
  pendingPixChecks: number;
  overdueCount: number;
  summaryText: string;
}

export function buildOvenStatusSnapshot(
  orders: AppOrder[],
  profile: Pick<AtelierProfile, 'dailyLimit' | 'closedWeekdays' | 'blockedDates'>,
  referenceDate: Date = new Date()
): OvenStatusSnapshot {
  const todayIso = formatIsoDateLocal(referenceDate);
  const cap = computeDayCapacity(todayIso, orders, profile);
  const ratio = cap.limit > 0 ? cap.booked / cap.limit : 0;
  const percent = Math.min(100, Math.round(ratio * 100));
  const freeSlots = Math.max(0, cap.limit - cap.booked);
  const isHot = ratio > 0.8;

  let pendingConfirmations = 0;
  let pendingPixChecks = 0;
  let overdueCount = 0;

  for (const order of orders) {
    if (order.status === 'Cancelado') continue;
    if (order.status === 'Solicitado') pendingConfirmations += 1;
    const tag = computeMoneyTag(order);
    if (tag.kind === 'check') pendingPixChecks += 1;
    if (
      order.deliveryDate < todayIso &&
      order.status !== 'Entregue' &&
      order.status !== 'Pronto'
    ) {
      overdueCount += 1;
    }
  }

  const parts: string[] = [
    `Hoje o forno está em ${cap.booked}/${cap.limit} (${percent}%).`,
  ];

  if (cap.full) {
    parts.push('Agenda de hoje lotada — novas encomendas já caem na próxima data livre.');
  } else if (isHot) {
    parts.push(
      `Passou de 80% da capacidade: resta apenas ${freeSlots} ${freeSlots === 1 ? 'vaga' : 'vagas'}.`
    );
  } else {
    parts.push(
      `Restam ${freeSlots} ${freeSlots === 1 ? 'vaga livre' : 'vagas livres'} hoje.`
    );
  }

  if (pendingConfirmations > 0 || pendingPixChecks > 0) {
    const pItems: string[] = [];
    if (pendingConfirmations > 0) {
      pItems.push(
        `${pendingConfirmations} ${pendingConfirmations === 1 ? 'encomenda nova' : 'encomendas novas'}`
      );
    }
    if (pendingPixChecks > 0) {
      pItems.push(
        `${pendingPixChecks} ${pendingPixChecks === 1 ? 'Pix a conferir' : 'Pix a conferir'}`
      );
    }
    parts.push(`Pendências: ${pItems.join(' e ')}.`);
  }

  if (overdueCount > 0) {
    parts.push(
      `Atenção: ${overdueCount} ${overdueCount === 1 ? 'encomenda anterior ainda em aberto' : 'encomendas anteriores ainda em aberto'}.`
    );
  }

  return {
    todayIso,
    booked: cap.booked,
    limit: cap.limit,
    ratio,
    percent,
    freeSlots,
    isHot,
    isFull: cap.full,
    pendingConfirmations,
    pendingPixChecks,
    overdueCount,
    summaryText: parts.join(' '),
  };
}

export type WhatsAppScenario = 'agenda-aberta' | 'cobranca-sinal' | 'bolo-pronto';

export function buildPitangaWhatsAppMessage(
  scenario: WhatsAppScenario,
  profile: Pick<
    AtelierProfile,
    'atelierName' | 'whatsappTone' | 'depositPercent' | 'pixKey' | 'slug'
  >,
  storefrontUrl: string,
  sampleOrder?: AppOrder | null
): string {
  const tone = profile.whatsappTone;
  const atelier = profile.atelierName || 'nossa confeitaria';
  const link = storefrontUrl.startsWith('http') ? storefrontUrl : `https://${storefrontUrl}`;

  if (scenario === 'cobranca-sinal') {
    const clientName = sampleOrder?.customerName.split(' ')[0];
    const warmGreeting = clientName ? `Oi, ${clientName}!` : 'Oi!';
    const directGreeting = clientName ? `Olá, ${clientName}.` : 'Olá.';
    const item = sampleOrder?.productName || 'sua encomenda';
    const depositVal = sampleOrder
      ? formatBRL(Math.round((sampleOrder.totalCents * sampleOrder.depositPercent) / 100))
      : `${profile.depositPercent}%`;
    const pixLine = profile.pixKey ? `Chave Pix: ${profile.pixKey}` : 'Posso te mandar a chave Pix por aqui.';

    return tone === 'carinhoso'
      ? `${warmGreeting} Aqui é da ${atelier}, passando pra confirmar a reserva de ${item}. O sinal para segurar sua vaga no forno é de ${depositVal} (${profile.depositPercent}%). ${pixLine} Assim que mandar o comprovante, já reservo sua data com carinho.`
      : `${directGreeting} Segue o lembrete do sinal de ${depositVal} (${profile.depositPercent}%) para confirmar ${item} na ${atelier}. ${pixLine} Aguardo o comprovante para travar a data na agenda.`;
  }

  if (scenario === 'bolo-pronto') {
    const clientName = sampleOrder?.customerName.split(' ')[0];
    const warmGreeting = clientName ? `Oi, ${clientName}!` : 'Oi!';
    const directGreeting = clientName ? `Olá, ${clientName}.` : 'Olá.';
    const item = sampleOrder?.productName || 'seu doce';
    const time = sampleOrder?.time || 'no horário combinado';

    return tone === 'carinhoso'
      ? `${warmGreeting} Sua encomenda (${item}) acabou de ficar pronta aqui na ${atelier}. Te esperamos às ${time} — qualquer coisa no caminho, é só chamar por aqui.`
      : `${directGreeting} ${item} está pronto na ${atelier} para retirada/entrega às ${time}. Avise quando estiver a caminho.`;
  }

  // agenda-aberta
  return tone === 'carinhoso'
    ? `Oi! Aqui é da ${atelier}. A agenda da semana já está aberta — dá pra ver as fotos, escolher sabores e reservar sua data direto no cardápio online: ${link}`
    : `Olá! Agenda da semana aberta na ${atelier}. Veja sabores, valores e reserve sua data pelo cardápio online: ${link}`;
}

export type PitangaPanelIntent =
  | 'oven-status'
  | 'pause-flavor'
  | 'new-product'
  | 'whatsapp-msg'
  | 'start-onboarding'
  | 'chat';

export function parsePitangaPanelIntent(rawText: string): PitangaPanelIntent {
  const q = rawText
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (q.includes('onboarding') || q.includes('configurar atelie') || q.includes('configurar loja') || q.includes('passo a passo')) {
    return 'start-onboarding';
  }
  if (q.includes('pausar') || q.includes('desativar') || q.includes('esgot') || q.includes('reativar')) {
    return 'pause-flavor';
  }
  if (q.includes('forno') || q.includes('vaga') || q.includes('atrasad') || q.includes('capacidade')) {
    return 'oven-status';
  }
  if (q.includes('cadastrar') || q.includes('novo doce') || q.includes('adicionar produto') || q.includes('novo produto')) {
    return 'new-product';
  }
  if (q.includes('whatsapp') || q.includes('mensagem') || q.includes('texto pro') || q.includes('cobranca')) {
    return 'whatsapp-msg';
  }
  return 'chat';
}

export const ONBOARDING_STARTER_PRODUCTS: ReadonlyArray<{
  name: string;
  priceText: string;
  category: string;
  description: string;
}> = [
  {
    name: 'Bolo Ninho com Morango',
    priceText: '165,00',
    category: 'Bolos de festa',
    description: 'Chantininho aerado, morangos frescos e calda artesanal',
  },
  {
    name: 'Caixa 16 Brigadeiros Gourmet',
    priceText: '82,00',
    category: 'Docinhos',
    description: 'Belga meio amargo, pistache siciliano e ninho com morango',
  },
  {
    name: 'Bento Cake Personalizado',
    priceText: '72,00',
    category: 'Presentes',
    description: 'Mini bolo 450g na marmitinha branca com frase sob medida',
  },
];

export const ONBOARDING_DEPOSIT_OPTIONS: ReadonlyArray<{
  value: DepositPercent;
  label: string;
  hint: string;
}> = [
  { value: 30, label: '30% no Pix', hint: 'Mais leve para encomendas grandes' },
  { value: 50, label: '50% no Pix', hint: 'Padrão mais usado na confeitaria' },
  { value: 100, label: '100% no Pix', hint: 'Pagamento total ao reservar' },
];
