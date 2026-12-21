import type { OrderRecord, PaletteId } from '../utils/confeita';

export const IMAGES = {
  heroStudio: '/src/assets/images/fresh_hero_cake_studio_1797800789306.jpg',
  boloMorango: '/src/assets/images/fresh_cake_morango_ninho_1797800793635.jpg',
  brigadeirosBox: '/src/assets/images/fresh_brigadeiros_box_1797800791840.jpg',
  bentoCake: '/src/assets/images/fresh_bento_celebration_1797800792402.jpg',
  tortaPistache: '/src/assets/images/fresh_torta_pistache_1797800793039.jpg',
} as const;

export interface StorePalette {
  id: PaletteId;
  label: string;
  accentHex: string;
  accentHoverHex: string;
  softHex: string;
  swatchClass: string;
  accentBgClass: string;
  accentTextClass: string;
  softSurfaceClass: string;
  borderAccentClass: string;
}

export const STORE_PALETTES: StorePalette[] = [
  {
    id: 'morango',
    label: 'Morango',
    accentHex: '#C92A4F',
    accentHoverHex: '#AD2041',
    softHex: '#FBECEF',
    swatchClass: 'bg-[#C92A4F]',
    accentBgClass: 'bg-[#C92A4F] hover:bg-[#AD2041]',
    accentTextClass: 'text-[#C92A4F]',
    softSurfaceClass: 'bg-[#FBECEF]',
    borderAccentClass: 'border-[#C92A4F]',
  },
  {
    id: 'pistache',
    label: 'Pistache',
    accentHex: '#1E6B52',
    accentHoverHex: '#16523F',
    softHex: '#E7F3EE',
    swatchClass: 'bg-[#1E6B52]',
    accentBgClass: 'bg-[#1E6B52] hover:bg-[#16523F]',
    accentTextClass: 'text-[#1E6B52]',
    softSurfaceClass: 'bg-[#E7F3EE]',
    borderAccentClass: 'border-[#1E6B52]',
  },
  {
    id: 'cacau',
    label: 'Cacau',
    accentHex: '#4E2E24',
    accentHoverHex: '#3A2119',
    softHex: '#F3ECE7',
    swatchClass: 'bg-[#4E2E24]',
    accentBgClass: 'bg-[#4E2E24] hover:bg-[#3A2119]',
    accentTextClass: 'text-[#4E2E24]',
    softSurfaceClass: 'bg-[#F3ECE7]',
    borderAccentClass: 'border-[#4E2E24]',
  },
  {
    id: 'maracuja',
    label: 'Maracujá',
    accentHex: '#B45309',
    accentHoverHex: '#92400E',
    softHex: '#FEF3C7',
    swatchClass: 'bg-[#B45309]',
    accentBgClass: 'bg-[#B45309] hover:bg-[#92400E]',
    accentTextClass: 'text-[#B45309]',
    softSurfaceClass: 'bg-[#FEF3C7]',
    borderAccentClass: 'border-[#B45309]',
  },
];

export interface CatalogItem {
  id: string;
  name: string;
  category: string;
  subtitle: string;
  basePriceCents: number;
  image: string;
  alt: string;
  sizes: Array<{ label: string; addCents: number }>;
  batters: string[];
  fillings: string[];
}

export const CATALOG_ITEMS: CatalogItem[] = [
  {
    id: 'bolo-ninho-morango',
    name: 'Bolo Ninho com Morango',
    category: 'Bolos de festa',
    subtitle: 'Chantininho aerado, morangos frescos e calda artesanal',
    basePriceCents: 16500,
    image: IMAGES.boloMorango,
    alt: 'Bolo de Ninho com Morango coberto com rosetas de chantininho branco, calda vermelha e morangos frescos',
    sizes: [
      { label: '1,5 kg (15 fatias)', addCents: 0 },
      { label: '2 kg (20 fatias)', addCents: 4500 },
      { label: '3 kg (30 fatias)', addCents: 11500 },
    ],
    batters: ['Baunilha amanteigada', 'Chocolate 50%', 'Red Velvet'],
    fillings: ['Ninho com morangos frescos', 'Brigadeiro de pistache', 'Doce de leite cremoso'],
  },
  {
    id: 'caixa-brigadeiros',
    name: 'Caixa 16 Brigadeiros Gourmet',
    category: 'Docinhos',
    subtitle: 'Belga meio amargo, pistache siciliano, morango e crème brûlée',
    basePriceCents: 8200,
    image: IMAGES.brigadeirosBox,
    alt: 'Caixa presente em verde pistache e branco com dezesseis brigadeiros gourmet variados',
    sizes: [
      { label: '16 unidades (presente)', addCents: 0 },
      { label: '50 unidades (meio cento)', addCents: 11800 },
      { label: '100 unidades (cento)', addCents: 24800 },
    ],
    batters: ['Mix 4 sabores da casa', 'Só chocolate e pistache', 'Especial frutas vermelhas'],
    fillings: ['Caixa com fita dourada', 'Caixa padrão confeitaria'],
  },
  {
    id: 'bento-cake',
    name: 'Bento Cake Personalizado',
    category: 'Presentes',
    subtitle: 'Mini bolo 450g na marmitinha branca com frase sob medida',
    basePriceCents: 7200,
    image: IMAGES.bentoCake,
    alt: 'Bento cake de buttercream amarelo suave com corações cor-de-rosa dentro de marmitinha branca aberta',
    sizes: [
      { label: '450 g (3 a 4 pessoas)', addCents: 0 },
      { label: '650 g + 4 brigadeiros', addCents: 2800 },
    ],
    batters: ['Baunilha fofinha', 'Chocolate belga', 'Limão siciliano'],
    fillings: ['Ninho trufado', 'Brigadeiro meio amargo', 'Geleia de morango com cream cheese'],
  },
  {
    id: 'torta-pistache',
    name: 'Torta de Pistache e Framboesa',
    category: 'Tortas & sobremesas',
    subtitle: 'Ganache de pistache torrado, massa sablée e framboesas frescas',
    basePriceCents: 15800,
    image: IMAGES.tortaPistache,
    alt: 'Torta artesanal de pistache verde vibrante coberta com framboesas frescas sobre prato branco',
    sizes: [
      { label: '18 cm (8 fatias)', addCents: 0 },
      { label: '24 cm (14 fatias)', addCents: 6200 },
    ],
    batters: ['Massa sablée tradicional', 'Massa sablée de cacau'],
    fillings: ['Pistache + framboesas frescas', 'Pistache + chocolate branco'],
  },
];

export interface DeliverySlot {
  key: string;
  weekday: string;
  dateShort: string;
  label: string;
  booked: number;
  limit: number;
}

export const DELIVERY_SLOTS: DeliverySlot[] = [
  { key: 'qui', weekday: 'Qui', dateShort: '24/12', label: 'Quinta · 24/12', booked: 3, limit: 4 },
  { key: 'sex', weekday: 'Sex', dateShort: '25/12', label: 'Sexta · 25/12', booked: 2, limit: 4 },
  { key: 'sab', weekday: 'Sáb', dateShort: '26/12', label: 'Sábado · 26/12', booked: 4, limit: 4 },
  { key: 'dom', weekday: 'Dom', dateShort: '27/12', label: 'Domingo · 27/12', booked: 1, limit: 4 },
  { key: 'seg', weekday: 'Seg', dateShort: '28/12', label: 'Segunda · 28/12', booked: 0, limit: 4 },
];

export const INITIAL_ORDERS: OrderRecord[] = [
  {
    id: 'ord-1042',
    code: '#CF-1042',
    customerName: 'Camila Ferreira',
    phone: '(11) 98412-3019',
    itemSummary: 'Bolo Ninho com Morango · 2 kg',
    deliveryDayKey: 'qui',
    deliveryLabel: 'Hoje · 24/12',
    time: '15:00',
    fulfillment: 'Entrega',
    totalCents: 21000,
    depositCents: 10500,
    depositPaid: false,
    status: 'Em produção',
    notes: 'Sem lactose na cobertura · aniversário da Sofia',
  },
  {
    id: 'ord-1045',
    code: '#CF-1045',
    customerName: 'Fernanda Oliveira',
    phone: '(11) 97220-8841',
    itemSummary: 'Cento de Brigadeiros Gourmet · 4 sabores',
    deliveryDayKey: 'sex',
    deliveryLabel: 'Amanhã · 25/12',
    time: '11:30',
    fulfillment: 'Retirada',
    totalCents: 33000,
    depositCents: 16500,
    depositPaid: true,
    status: 'Confirmado',
    notes: 'Caixa com fita dourada e bilhete',
  },
  {
    id: 'ord-1048',
    code: '#CF-1048',
    customerName: 'Juliana Mendes',
    phone: '(11) 99103-4420',
    itemSummary: 'Bento Cake Personalizado · 650g + 4 brigadeiros',
    deliveryDayKey: 'sab',
    deliveryLabel: 'Sábado · 26/12',
    time: '14:30',
    fulfillment: 'Retirada',
    totalCents: 10000,
    depositCents: 5000,
    depositPaid: true,
    status: 'Pronto',
    notes: 'Escrever "Parabéns, Lari!" em rosa',
  },
  {
    id: 'ord-1051',
    code: '#CF-1051',
    customerName: 'Beatriz Alencar',
    phone: '(11) 96331-1904',
    itemSummary: 'Torta de Pistache e Framboesa · 24 cm',
    deliveryDayKey: 'sab',
    deliveryLabel: 'Sábado · 26/12',
    time: '17:00',
    fulfillment: 'Entrega',
    totalCents: 22000,
    depositCents: 11000,
    depositPaid: false,
    status: 'Confirmado',
    notes: 'Alergia a amendoim na família',
  },
];

export interface ComparisonRow {
  before: string;
  after: string;
}

export const BEFORE_AFTER_ROWS: ComparisonRow[] = [
  {
    before: 'Mandar foto da tabela de preços toda vez que alguém chama no WhatsApp à noite.',
    after: 'Um link lindo na bio do Instagram com fotos, tamanhos, massas e preços sempre em dia.',
  },
  {
    before: 'Procurar no meio de 20 áudios qual era o recheio e se a cliente tinha alergia.',
    after: 'Comanda completa com cada escolha organizada e faixa vermelha automática para alergias.',
  },
  {
    before: 'Anotar no caderninho e perceber tarde demais que já aceitou bolos demais no sábado.',
    after: 'Limite diário de vagas: lotou o sábado, o cardápio trava a data sozinho para você.',
  },
  {
    before: 'Ficar sem jeito de cobrar o sinal ou esquecer quanto falta receber na retirada.',
    after: 'Sinal de 50% calculado na hora direto na sua chave Pix e aviso de bolo pronto em 1 toque.',
  },
];

export interface BakerStory {
  quote: string;
  outcome: string;
  name: string;
  atelier: string;
  city: string;
}

export const BAKER_STORIES: BakerStory[] = [
  {
    quote:
      'Antes eu passava o domingo inteiro respondendo preço no WhatsApp. Hoje a cliente entra pelo link da bio, monta o bolo sozinha e já me manda tudo mastigado.',
    outcome: 'Menos 3h por semana no atendimento',
    name: 'Marina Vasconcelos',
    atelier: 'Doce Flor Boleria',
    city: 'Campinas, SP',
  },
  {
    quote:
      'Minhas clientes elogiam a beleza do cardápio antes mesmo do bolo chegar. E a trava de sábado acabou com aquele aperto de aceitar encomenda acima do meu limite.',
    outcome: '100% dos sinais de 50% conferidos no Pix',
    name: 'Letícia Prado',
    atelier: 'Prado Confeitaria',
    city: 'Belo Horizonte, MG',
  },
  {
    quote:
      'Quando uma mãe escreveu "sem lactose" nas observações, o alerta vermelho no topo da comanda me salvou na correria de sexta. Não largo mais.',
    outcome: '38 encomendas/mês sem caderninho',
    name: 'Renata Queiroz',
    atelier: 'Queiroz Bolos Artesanais',
    city: 'Curitiba, PR',
  },
];

export interface PricingTier {
  id: 'gratis' | 'mensal' | 'anual';
  kicker: string;
  name: string;
  price: string;
  period: string;
  originalPrice?: string;
  billingNote: string;
  summary: string;
  features: string[];
  ctaLabel: string;
  featured?: boolean;
}

export const PRICING_TIERS: PricingTier[] = [
  {
    id: 'gratis',
    kicker: 'Para começar hoje',
    name: 'Plano Grátis',
    price: 'R$ 0',
    period: '/mês',
    billingNote: 'Grátis para sempre · sem cartão',
    summary: 'Perfeito para colocar seu link no Instagram e testar nas próximas encomendas.',
    features: [
      'Até 10 encomendas por mês',
      'Cardápio online com fotos e sua cor',
      'Trava automática de vagas por dia',
      'Pedido pronto e Pix no WhatsApp',
    ],
    ctaLabel: 'Começar grátis',
  },
  {
    id: 'mensal',
    kicker: 'Pague mês a mês',
    name: 'Profissional Mensal',
    price: 'R$ 49,90',
    period: '/mês',
    billingNote: '7 dias grátis · cancele quando quiser',
    summary: 'Para quem tem produção semanal cheia e prefere não assumir plano anual.',
    features: [
      'Encomendas ilimitadas no mês',
      'Alertas automáticos de alergia',
      'Histórico de clientes e sabores favoritos',
      'Avisos de bolo pronto em 1 toque',
    ],
    ctaLabel: 'Testar 7 dias grátis',
  },
  {
    id: 'anual',
    kicker: 'Mais escolhido · Economize 60%',
    name: 'Profissional Anual',
    price: 'R$ 19,90',
    period: '/mês',
    originalPrice: 'R$ 49,90',
    billingNote: 'R$ 238,80/ano · economize R$ 360',
    summary: 'Tudo liberado o ano inteiro por menos do que o preço de 1 bento cake por mês.',
    features: [
      'Encomendas ilimitadas o ano todo',
      'Cardápio com fotos e sabores ilimitados',
      'Caixa da semana, alertas e histórico',
      '7 dias grátis antes de cobrar',
    ],
    ctaLabel: 'Testar anual 7 dias grátis',
    featured: true,
  },
];

export interface FaqEntry {
  question: string;
  answer: string;
}

export const FAQ_ENTRIES: FaqEntry[] = [
  {
    question: 'Preciso ter CNPJ para usar o Confeita?',
    answer:
      'Não! Você pode começar hoje usando seu CPF e sua chave Pix pessoal ou da confeitaria. O Confeita foi feito para quem produz em casa e para ateliês estruturados.',
  },
  {
    question: 'Vocês cobram comissão por bolo vendido ou seguram meu Pix?',
    answer:
      'Zero comissão e zero intermediação. Quando a cliente fecha o pedido, o Confeita calcula os 50% e manda a sua própria chave Pix direto no WhatsApp — o valor cai na hora na sua conta.',
  },
  {
    question: 'Minha cliente precisa baixar algum aplicativo?',
    answer:
      'Não. Ela clica no link da sua bio do Instagram ou do WhatsApp, escolhe o bolo no navegador do celular e já envia a comanda pronta para você.',
  },
  {
    question: 'E se eu quiser ficar só no plano grátis ou cancelar depois?',
    answer:
      'Fique à vontade! O plano grátis dá até 10 encomendas por mês para sempre, sem pedir cartão. Nos planos pagos você testa 7 dias grátis e cancela em 1 clique se não quiser continuar.',
  },
];
