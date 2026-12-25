import type { PitangaState } from '../components/pitanga/Pitanga3D';

export type PitangaRouteRole = 'landing' | 'auth' | 'panel' | 'hidden';

export interface PitangaQuickChip {
  id: string;
  label: string;
  prompt: string;
  action?: 'open-demo' | 'oven-status' | 'pause-flavor' | 'new-product' | 'whatsapp-msg';
}

export type PitangaMicroCardIcon =
  | 'demo'
  | 'signup'
  | 'plans'
  | 'pix'
  | 'storefront'
  | 'oven'
  | 'menu'
  | 'whatsapp'
  | 'setup';

export type PitangaMicroCardAction =
  | { type: 'navigate'; to: string }
  | { type: 'scroll'; selector: string }
  | { type: 'chip'; prompt: string; chipAction?: PitangaQuickChip['action'] }
  | { type: 'onboarding' }
  | { type: 'copy-link' };

export interface PitangaMicroCard {
  id: string;
  title: string;
  subtitle: string;
  meta?: string;
  icon: PitangaMicroCardIcon;
  action: PitangaMicroCardAction;
}

export interface PitangaRouteConfig {
  role: PitangaRouteRole;
  visible: boolean;
  hasBottomNav: boolean;
  defaultState: PitangaState;
  showBubbleDelayMs: number | null;
  requiresScrollForBubble: boolean;
  bubbleText: string;
  greeting: string;
  greetingCards?: PitangaMicroCard[];
  quickChips: PitangaQuickChip[];
}

export interface PitangaLiveContext {
  atelierName: string;
  todayBooked: number;
  dailyLimit: number;
  pendingCount: number;
  activeProductsCount: number;
  tone: 'carinhoso' | 'direto';
}

export const PITANGA_DEFAULT_COLLAR = '#E24A24';

export const PITANGA_COLLAR_PALETTE: Record<string, string> = {
  terracota: '#E24A24',
  framboesa: '#C92A4F',
  morango: '#C92A4F',
  'azul-louca': '#2E5A88',
  cacau: '#4A2E25',
  pistache: '#4C7A57',
  maracuja: '#C98A1A',
  ameixa: '#6B3456',
};

export function resolveCollarColor(themeKey?: string): string {
  if (!themeKey) return PITANGA_DEFAULT_COLLAR;
  const normalized = themeKey
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
  return PITANGA_COLLAR_PALETTE[normalized] ?? PITANGA_DEFAULT_COLLAR;
}

/**
 * Pitanga stays invisible on public client storefronts (/p/[slug]) and order
 * tracking pages so the baker's brand and cakes stay 100% protagonists.
 */
export function isPitangaVisibleOnRoute(pathname: string): boolean {
  const clean = pathname.trim() || '/';
  if (clean === '/p' || clean.startsWith('/p/')) return false;
  if (clean === '/meu-pedido' || clean.startsWith('/meu-pedido/')) return false;
  if (clean === '/privacidade' || clean === '/termos') return false;
  return true;
}

export function resolvePitangaRouteRole(pathname: string): PitangaRouteRole {
  if (!isPitangaVisibleOnRoute(pathname)) return 'hidden';
  if (pathname === '/' || pathname === '') return 'landing';
  if (pathname === '/cadastro' || pathname === '/entrar') return 'auth';
  if (pathname === '/painel' || pathname === '/app' || pathname === '/demo') {
    return 'panel';
  }
  return 'landing';
}

export function resolvePitangaRouteConfig(
  pathname: string,
  live: PitangaLiveContext
): PitangaRouteConfig {
  const role = resolvePitangaRouteRole(pathname);
  const ovenRatio = live.dailyLimit > 0 ? live.todayBooked / live.dailyLimit : 0;
  const isOvenHot = ovenRatio > 0.8;

  if (role === 'hidden') {
    return {
      role: 'hidden',
      visible: false,
      hasBottomNav: false,
      defaultState: 'idle',
      showBubbleDelayMs: null,
      requiresScrollForBubble: false,
      bubbleText: '',
      greeting: '',
      quickChips: [],
    };
  }

  if (role === 'landing') {
    return {
      role: 'landing',
      visible: true,
      hasBottomNav: false,
      defaultState: 'idle',
      showBubbleDelayMs: 2000,
      requiresScrollForBubble: true,
      bubbleText: 'Quer testar o painel como se fosse seu ateliê?',
      greeting:
        'Oi! Eu sou o Pitanga, seu assistente no Confeita. Posso abrir uma simulação do painel ou tirar dúvidas sobre o plano grátis.',
      greetingCards: [
        {
          id: 'greet-landing-demo',
          title: 'Explorar painel',
          subtitle: 'Agenda, forno e Pix com dados prontos',
          meta: 'Sem cadastro',
          icon: 'demo',
          action: { type: 'navigate', to: '/demo?teste=1' },
        },
        {
          id: 'greet-landing-signup',
          title: 'Criar link grátis',
          subtitle: 'Até 10 encomendas/mês direto no seu Pix',
          meta: 'R$ 0',
          icon: 'signup',
          action: { type: 'navigate', to: '/cadastro?plano=gratis' },
        },
      ],
      quickChips: [
        {
          id: 'landing-demo',
          label: 'Testar painel',
          prompt: 'Quero testar o painel como se fosse meu ateliê',
          action: 'open-demo',
        },
        {
          id: 'landing-free',
          label: 'Plano grátis',
          prompt: 'Como funciona o plano grátis?',
        },
        {
          id: 'landing-cnpj',
          label: 'Preciso de CNPJ?',
          prompt: 'Preciso de CNPJ para usar o Confeita?',
        },
      ],
    };
  }

  if (role === 'auth') {
    return {
      role: 'auth',
      visible: true,
      hasBottomNav: false,
      defaultState: 'curious',
      showBubbleDelayMs: null,
      requiresScrollForBubble: false,
      bubbleText: '',
      greeting:
        'Tô por aqui acompanhando seu cadastro! Se ficar com qualquer dúvida sobre plano, Pix ou como funciona o link da bio, é só perguntar.',
      greetingCards: [
        {
          id: 'greet-auth-demo',
          title: 'Ver demonstração antes',
          subtitle: 'Teste a agenda e o cardápio sem criar conta',
          icon: 'demo',
          action: { type: 'navigate', to: '/demo?teste=1' },
        },
      ],
      quickChips: [
        {
          id: 'auth-free',
          label: 'Grátis mesmo sem cartão?',
          prompt: 'O plano grátis pede cartão ou expira?',
        },
        {
          id: 'auth-demo',
          label: 'Ver demonstração antes',
          prompt: 'Quero abrir a demonstração antes de criar conta',
          action: 'open-demo',
        },
      ],
    };
  }

  // Baker operational panel (/painel, /app, /demo)
  const panelBubble = isOvenHot
    ? `Forno em ${live.todayBooked}/${live.dailyLimit} hoje — quer revisar as vagas?`
    : live.pendingCount > 0
      ? `${live.pendingCount} ${live.pendingCount === 1 ? 'pendência aguardando' : 'pendências aguardando'} sua confirmação hoje.`
      : 'Tudo calmo na cozinha. Precisa pausar um sabor ou gerar mensagem?';

  return {
    role: 'panel',
    visible: true,
    hasBottomNav: true,
    defaultState: isOvenHot ? 'alert' : 'idle',
    showBubbleDelayMs: null,
    requiresScrollForBubble: false,
    bubbleText: panelBubble,
    greeting: `Oi! Estou acompanhando a cozinha da ${live.atelierName}. Escolha um atalho abaixo ou me diga o que você precisa fazer agora.`,
    greetingCards: [
      {
        id: 'greet-panel-oven',
        title: 'Resumo do forno hoje',
        subtitle: `${live.todayBooked} de ${live.dailyLimit} vagas ocupadas`,
        meta: live.pendingCount > 0 ? `${live.pendingCount} pendentes` : 'Em dia',
        icon: 'oven',
        action: { type: 'chip', prompt: 'Como está meu forno hoje?', chipAction: 'oven-status' },
      },
      {
        id: 'greet-panel-copy',
        title: 'Copiar link para a bio',
        subtitle: 'Envie seu cardápio direto no Instagram ou WhatsApp',
        icon: 'storefront',
        action: { type: 'copy-link' },
      },
    ],
    quickChips: [
      {
        id: 'panel-oven',
        label: 'Forno hoje',
        prompt: 'Como está meu forno hoje?',
        action: 'oven-status',
      },
      {
        id: 'panel-pause',
        label: 'Pausar sabor',
        prompt: 'Quero pausar um sabor no cardápio agora',
        action: 'pause-flavor',
      },
      {
        id: 'panel-new',
        label: 'Novo doce',
        prompt: 'Quero cadastrar um novo doce no cardápio',
        action: 'new-product',
      },
      {
        id: 'panel-whatsapp',
        label: 'Msg WhatsApp',
        prompt: 'Gere uma mensagem pronta pro WhatsApp',
        action: 'whatsapp-msg',
      },
    ],
  };
}

export interface PitangaReply {
  text: string;
  nextState: PitangaState;
  navigateTo?: string;
  cards?: PitangaMicroCard[];
}

export function buildPitangaReply(
  input: string,
  role: PitangaRouteRole,
  live: PitangaLiveContext,
  action?: PitangaQuickChip['action']
): PitangaReply {
  const q = input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (action === 'open-demo' || q.includes('testar') || q.includes('simul') || q.includes('demonstr')) {
    return {
      text: 'Abrindo o painel de demonstração para você explorar a agenda, o forno e a vitrine como se fosse o seu ateliê.',
      nextState: 'celebrating',
      navigateTo: '/demo?teste=1',
      cards: [
        {
          id: 'card-open-demo',
          title: 'Abrir painel interativo',
          subtitle: 'Agenda, cardápio e Pix prontos para testar',
          icon: 'demo',
          action: { type: 'navigate', to: '/demo?teste=1' },
        },
      ],
    };
  }

  if (q.includes('cnpj') || q.includes('mei') || q.includes('pix')) {
    return {
      text: 'Não precisa de CNPJ nem MEI! Você começa com sua chave Pix pessoal (CPF, e-mail ou celular) e recebe 100% direto na sua conta, sem comissão por bolo.',
      nextState: 'idle',
      cards:
        role === 'landing'
          ? [
              {
                id: 'card-simulador-pix',
                title: 'Testar o simulador na página',
                subtitle: 'Veja como o sinal no Pix aparece pra cliente',
                icon: 'pix',
                action: { type: 'scroll', selector: '#simulador' },
              },
              {
                id: 'card-signup-pix',
                title: 'Criar meu link grátis',
                subtitle: 'Sem cartão e sem CNPJ',
                meta: 'R$ 0',
                icon: 'signup',
                action: { type: 'navigate', to: '/cadastro?plano=gratis' },
              },
            ]
          : undefined,
    };
  }

  if (q.includes('gratis') || q.includes('plano') || q.includes('cartao') || q.includes('preco')) {
    return {
      text: 'O plano grátis cobre até 10 encomendas por mês, sem pedir cartão de crédito. Você já tem link pra bio, trava de vagas no forno e sinal no Pix.',
      nextState: 'celebrating',
      cards: [
        {
          id: 'card-start-free',
          title: 'Começar no plano grátis',
          subtitle: 'Até 10 encomendas/mês · zero comissão',
          meta: 'R$ 0/mês',
          icon: 'signup',
          action: { type: 'navigate', to: '/cadastro?plano=gratis' },
        },
        ...(role === 'landing'
          ? [
              {
                id: 'card-compare-plans',
                title: 'Comparar planos na página',
                subtitle: 'Mensal R$ 49,90 ou Anual R$ 19,90/mês',
                icon: 'plans' as const,
                action: { type: 'scroll' as const, selector: '#planos' },
              },
            ]
          : []),
      ],
    };
  }

  if (action === 'oven-status' || q.includes('forno') || q.includes('vaga') || q.includes('hoje')) {
    const freeSlots = Math.max(0, live.dailyLimit - live.todayBooked);
    const ratio = live.dailyLimit > 0 ? live.todayBooked / live.dailyLimit : 0;
    const alertText =
      ratio > 0.8
        ? 'Seu forno já passou de 80% hoje — vale conferir se quer travar novas encomendas para o dia.'
        : freeSlots === 0
          ? 'Agenda de hoje fechada (forno completo).'
          : `Ainda restam ${freeSlots} ${freeSlots === 1 ? 'vaga livre' : 'vagas livres'} no forno de hoje.`;

    return {
      text: `Hoje você tem ${live.todayBooked} de ${live.dailyLimit} encomendas no forno e ${live.pendingCount} ${live.pendingCount === 1 ? 'pendência' : 'pendências'} para conferir. ${alertText}`,
      nextState: ratio > 0.8 ? 'alert' : 'idle',
      cards:
        role === 'panel'
          ? [
              {
                id: 'card-panel-pause-from-oven',
                title: 'Pausar um sabor na vitrine',
                subtitle: `${live.activeProductsCount} itens ativos agora`,
                icon: 'menu',
                action: {
                  type: 'chip',
                  prompt: 'Quero pausar um sabor no cardápio agora',
                  chipAction: 'pause-flavor',
                },
              },
            ]
          : undefined,
    };
  }

  if (action === 'pause-flavor' || q.includes('pausar') || q.includes('sabor')) {
    return {
      text: `Você tem ${live.activeProductsCount} itens ativos na vitrine agora. Pode pausar ou ativar qualquer sabor direto por aqui ou na aba Meu Link.`,
      nextState: 'curious',
    };
  }

  if (action === 'new-product' || q.includes('cadastrar') || q.includes('novo doce')) {
    return {
      text: 'Me diga o nome e o preço base do doce para eu montar a ficha e salvar no seu cardápio.',
      nextState: 'curious',
    };
  }

  if (action === 'whatsapp-msg' || q.includes('whatsapp') || q.includes('mensagem')) {
    const sample =
      live.tone === 'carinhoso'
        ? `Oi! Aqui é da ${live.atelierName}. A agenda da semana está aberta — dá pra ver os sabores e reservar sua data pelo link da bio.`
        : `Olá! Agenda da semana aberta na ${live.atelierName}. Encomendas direto pelo link da bio com sinal via Pix.`;

    return {
      text: `Sugestão no tom ${live.tone === 'carinhoso' ? 'Carinhoso' : 'Direto'} do seu ateliê:\n\n“${sample}”`,
      nextState: 'celebrating',
    };
  }

  if (role === 'landing') {
    return {
      text: 'Posso te mostrar como fica o painel na prática ou tirar dúvidas sobre o plano grátis (até 10 encomendas/mês, sem CNPJ e zero comissão). Quer abrir a simulação?',
      nextState: 'curious',
      cards: [
        {
          id: 'card-landing-fallback-demo',
          title: 'Abrir painel de demonstração',
          subtitle: 'Veja como a cozinha fica organizada no dia a dia',
          icon: 'demo',
          action: { type: 'navigate', to: '/demo?teste=1' },
        },
        {
          id: 'card-landing-fallback-vitrine',
          title: 'Ver cardápio na prática',
          subtitle: 'Pular direto para o simulador interativo',
          icon: 'storefront',
          action: { type: 'scroll', selector: '#simulador' },
        },
      ],
    };
  }

  if (role === 'auth') {
    return {
      text: 'Pode criar sua conta tranquila: é grátis até 10 encomendas/mês, não pede cartão e você já sai com seu link pronto para colocar na bio do Instagram.',
      nextState: 'idle',
      cards: [
        {
          id: 'card-auth-fallback-demo',
          title: 'Explorar demonstração antes',
          subtitle: 'Veja o painel completo sem sair do site',
          icon: 'demo',
          action: { type: 'navigate', to: '/demo?teste=1' },
        },
      ],
    };
  }

  return {
    text: `Anotei por aqui! Na cozinha da ${live.atelierName} hoje temos ${live.todayBooked}/${live.dailyLimit} no forno. Quer ver o resumo do dia ou uma mensagem pronta pro WhatsApp?`,
    nextState: 'idle',
    cards: [
      {
        id: 'card-panel-fallback-oven',
        title: 'Abrir Termômetro de Forno',
        subtitle: 'Ajuste o limite diário e confira pendências',
        icon: 'oven',
        action: { type: 'chip', prompt: 'Como está meu forno hoje?', chipAction: 'oven-status' },
      },
      {
        id: 'card-panel-fallback-setup',
        title: 'Configurar ateliê em 4 passos',
        subtitle: 'Nome, paleta, sinal no Pix e primeiro doce',
        icon: 'setup',
        action: { type: 'onboarding' },
      },
    ],
  };
}
