import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  CalendarBlank,
  CaretRight,
  Check,
  Copy,
  GearSix,
  InstagramLogo,
  LinkSimple,
  Plus,
  Users,
  Wallet,
  WarningCircle,
} from '@phosphor-icons/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AgendaView } from '../components/app/AgendaView';
import { ClientsView } from '../components/app/ClientsView';
import { InstallPwaBanner } from '../components/app/InstallPwaBanner';
import { LinkCatalogView } from '../components/app/LinkCatalogView';
import { MoneyView } from '../components/app/MoneyView';
import { OrderDetailSheet } from '../components/app/OrderDetailSheet';
import { OrderFormModal } from '../components/app/OrderFormModal';
import { SettingsView } from '../components/app/SettingsView';
import { StoryCardModal } from '../components/app/StoryCardModal';
import { usePitanga } from '../components/pitanga/PitangaProvider';
import { useConfeitaStore } from '../store/confeitaStore';
import {
  computeMoneyTag,
  getReportedPaidCents,
  type AppOrder,
} from '../utils/appEngine';
import { getStorefrontDisplayUrl } from '../utils/brand';
import { PITANGA_CHIP_SPRING } from '../utils/pitangaUi';
import { AppLink, useRouter } from '../utils/router';

type BakerTab = 'agenda' | 'link' | 'clientes' | 'dinheiro' | 'ajustes';

const NAV_ITEMS: Array<{
  id: BakerTab;
  label: string;
  mobileLabel: string;
  icon: typeof CalendarBlank;
}> = [
  { id: 'agenda', label: 'Hoje na cozinha', mobileLabel: 'Hoje', icon: CalendarBlank },
  { id: 'link', label: 'Meu Link', mobileLabel: 'Vitrine', icon: LinkSimple },
  { id: 'clientes', label: 'Clientes', mobileLabel: 'Clientes', icon: Users },
  { id: 'dinheiro', label: 'Dinheiro', mobileLabel: 'Caixa', icon: Wallet },
  { id: 'ajustes', label: 'Ajustes', mobileLabel: 'Ajustes', icon: GearSix },
];

export function BakerAppPage({ isDemo = false }: { isDemo?: boolean }) {
  const {
    profile,
    products,
    orders,
    cloudSynced,
    cloudSeeded,
    seedExampleDataToCloud,
    showToast,
  } = useConfeitaStore();
  const { navigate } = useRouter();
  const { startOnboarding } = usePitanga();

  const prefersReducedMotion = Boolean(useReducedMotion());
  const [activeTab, setActiveTab] = useState<BakerTab>('agenda');
  const [agendaViewMode, setAgendaViewMode] = useState<'list' | 'kanban' | 'prep'>('list');
  const [copiedStorefrontLink, setCopiedStorefrontLink] = useState(false);
  const [seedingCloud, setSeedingCloud] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [storyModalOpen, setStoryModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<AppOrder | null>(null);
  const [duplicateOrder, setDuplicateOrder] = useState<AppOrder | null>(null);
  const [prefillCustomer, setPrefillCustomer] = useState<{
    name: string;
    phone: string;
  } | null>(null);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) ?? null,
    [orders, selectedOrderId]
  );

  const pendingAgendaCount = useMemo(() => {
    const linkRequests = orders.filter((o) => o.status === 'Solicitado').length;
    const pixChecks = orders.filter(
      (o) => o.status !== 'Cancelado' && getReportedPaidCents(o) > 0
    ).length;
    return linkRequests + pixChecks;
  }, [orders]);

  const proactivePendingCount = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status !== 'Cancelado' &&
          (o.status === 'Solicitado' || computeMoneyTag(o).kind === 'check')
      ).length,
    [orders]
  );

  const storefrontDisplayUrl = useMemo(
    () => getStorefrontDisplayUrl(profile.slug),
    [profile.slug]
  );

  const isWideKanban = activeTab === 'agenda' && agendaViewMode === 'kanban';

  function handleCopyStorefrontLink() {
    const fullUrl = `https://${storefrontDisplayUrl}`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(fullUrl).catch(() => {});
    }
    setCopiedStorefrontLink(true);
    showToast('Link copiado. Agora é só colar na bio do Instagram.');
    window.setTimeout(() => {
      setCopiedStorefrontLink(false);
    }, 2000);
  }

  const tabMeta: Record<BakerTab, { title: string; subtitle: string }> = {
    agenda: {
      title: 'Hoje na cozinha',
      subtitle: 'Agenda da semana, vagas do forno e fila de produção.',
    },
    link: {
      title: 'Meu Link e Cardápio',
      subtitle: 'Edite sua vitrine, os preços e os doces disponíveis.',
    },
    clientes: {
      title: 'Clientes',
      subtitle: 'Histórico de encomendas, preferências e restrições alimentares.',
    },
    dinheiro: {
      title: 'Dinheiro e Pix',
      subtitle: 'Sinais recebidos, o que falta conferir e quanto ainda entra.',
    },
    ajustes: {
      title: 'Ajustes da confeitaria',
      subtitle: 'Chave Pix, limite de vagas, dias de folga e mensagens.',
    },
  };

  function openNewOrder(client?: { name: string; phone: string }) {
    setEditingOrder(null);
    setDuplicateOrder(null);
    setPrefillCustomer(client ?? null);
    setOrderModalOpen(true);
  }

  function openEditOrder(order: AppOrder) {
    setSelectedOrderId(null);
    setPrefillCustomer(null);
    setDuplicateOrder(null);
    setEditingOrder(order);
    setOrderModalOpen(true);
  }

  function openDuplicateOrder(order: AppOrder) {
    setSelectedOrderId(null);
    setPrefillCustomer(null);
    setEditingOrder(null);
    setDuplicateOrder(order);
    setOrderModalOpen(true);
  }

  return (
    <div className="min-h-screen bg-[#F6F1E9] confeita-paper-grain text-[#1F1714] flex">
      {/* Desktop Calm Sidebar (248px) */}
      <aside className="relative z-10 hidden lg:flex w-[248px] shrink-0 flex-col justify-between bg-[#FEFCF9] border-r border-[#1F1714]/[0.09] sticky top-0 h-screen p-5">
        <div className="space-y-6">
          <div className="px-1.5 space-y-0.5">
            <AppLink
              to="/"
              className="font-display font-bold text-2xl tracking-[-0.03em] text-[#1F1714] inline-block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 rounded-[10px]"
            >
              confeita<span className="text-[#C92A4F]">.</span>
            </AppLink>
            <p className="text-xs font-medium text-[#5C504A] truncate">{profile.atelierName}</p>
          </div>

          <button
            type="button"
            onClick={() => openNewOrder()}
            className="w-full min-h-[44px] px-4 rounded-[10px] bg-[#C92A4F] hover:bg-[#AD2041] active:scale-[0.98] text-[#FEFCF9] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
          >
            <Plus className="w-4 h-4" weight="bold" />
            <span>Novo pedido</span>
          </button>

          <nav aria-label="Navegação do painel" className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative w-full min-h-[42px] px-3 rounded-[10px] text-sm font-semibold flex items-center justify-between transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 ${
                    active
                      ? 'text-[#FEFCF9]'
                      : 'text-[#5C504A] hover:bg-[#F5F0E8] hover:text-[#1F1714]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="sidebar-active-pill"
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : PITANGA_CHIP_SPRING
                      }
                      className="absolute inset-0 rounded-[10px] bg-[#1F1714]"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-2.5 min-w-0">
                    <Icon
                      className="w-[18px] h-[18px] shrink-0"
                      weight={active ? 'fill' : 'regular'}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.id === 'agenda' && pendingAgendaCount > 0 && (
                    <span
                      className={`relative z-10 text-xs font-bold tabular-nums shrink-0 ${
                        active ? 'text-[#F6C8D2]' : 'text-[#C92A4F]'
                      }`}
                    >
                      {pendingAgendaCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {proactivePendingCount > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('agenda')}
              data-testid="sidebar-pending-alert"
              className="w-full text-left rounded-[14px] bg-[#FEF3C7]/65 hover:bg-[#FEF3C7]/90 active:scale-[0.98] border border-[#B45309]/20 p-3 transition-all cursor-pointer space-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
            >
              <p className="text-xs font-bold text-[#92400E] flex items-center gap-1.5 tabular-nums">
                <WarningCircle
                  className="w-4 h-4 text-[#B45309] shrink-0"
                  weight="fill"
                  aria-hidden="true"
                />
                <span>
                  {proactivePendingCount}{' '}
                  {proactivePendingCount === 1
                    ? 'pendência na agenda'
                    : 'pendências na agenda'}
                </span>
              </p>
              <p className="text-xs font-medium text-[#92400E]/90 pl-[22px] leading-snug">
                Revisar encomendas e conferir Pix
              </p>
            </button>
          )}
        </div>

        <div className="space-y-2.5 pt-4 border-t border-[#1F1714]/[0.08]">
          <div className="rounded-[14px] bg-[#F5F0E8]/75 border border-[#1F1714]/[0.08] p-2.5 space-y-2">
            <div className="min-w-0 px-0.5">
              <p className="text-xs font-bold text-[#1F1714] truncate">
                {profile.atelierName}
              </p>
              <p className="text-xs font-medium text-[#5C504A] truncate">
                {storefrontDisplayUrl}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={handleCopyStorefrontLink}
                className="min-h-[34px] px-2 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.1] hover:border-[#1F1714]/30 active:scale-[0.98] text-xs font-semibold text-[#1F1714] inline-flex items-center justify-center gap-1 transition-all cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
              >
                {copiedStorefrontLink ? (
                  <>
                    <Check
                      className="w-3.5 h-3.5 text-[#1E6B52] shrink-0"
                      weight="bold"
                      aria-hidden="true"
                    />
                    <span className="text-[#1E6B52]">Copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#5C504A] shrink-0" aria-hidden="true" />
                    <span>Copiar link</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => navigate(`/p/${profile.slug}`)}
                className="min-h-[34px] px-2 rounded-[10px] bg-[#1F1714] hover:bg-[#332722] active:scale-[0.98] text-[#FEFCF9] text-xs font-semibold inline-flex items-center justify-center gap-1 transition-all cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
              >
                <span>Vitrine</span>
                <ArrowUpRight className="w-3 h-3 shrink-0" weight="bold" aria-hidden="true" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => setStoryModalOpen(true)}
              data-testid="sidebar-open-story-btn"
              className="w-full min-h-[34px] px-2.5 rounded-[10px] bg-[#FFFFFF] border border-[#C92A4F]/25 hover:border-[#C92A4F] hover:bg-[#FDF0F3] active:scale-[0.98] text-xs font-semibold text-[#C92A4F] inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
            >
              <InstagramLogo className="w-3.5 h-3.5 shrink-0" weight="fill" aria-hidden="true" />
              <span>Criar Stories de vagas</span>
            </button>
          </div>
          {!cloudSynced && (
            <div
              data-testid="sidebar-auth-actions"
              className="flex items-center gap-1.5"
            >
              <AppLink
                to="/cadastro"
                className="flex-1 min-h-[36px] px-2.5 rounded-[10px] bg-[#C92A4F] hover:bg-[#AD2041] active:scale-[0.98] text-[#FEFCF9] text-xs font-semibold inline-flex items-center justify-center transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
              >
                Criar conta grátis
              </AppLink>
              <AppLink
                to="/entrar"
                className="shrink-0 min-h-[36px] px-3 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.12] hover:border-[#1F1714]/30 active:scale-[0.98] text-[#1F1714] text-xs font-semibold inline-flex items-center justify-center transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
              >
                Entrar
              </AppLink>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="relative z-10 flex-1 min-w-0 flex flex-col pb-40 lg:pb-28">
        {/* Clean Single-Row Top Bar */}
        <header className="sticky top-0 z-30 bg-[#FEFCF9]/92 backdrop-blur-md border-b border-[#1F1714]/[0.08]">
          <div
            className={`${
              isWideKanban ? 'max-w-[1160px]' : 'max-w-4xl'
            } mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4 transition-[max-width] duration-300 ease-out`}
          >
            <div className="min-w-0 flex items-center gap-2 sm:gap-3">
              <AppLink
                to="/"
                className="lg:hidden font-display font-bold text-xl tracking-[-0.03em] text-[#1F1714] shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 rounded-[10px]"
              >
                confeita<span className="text-[#C92A4F]">.</span>
              </AppLink>
              <div className="hidden lg:block min-w-0">
                <h1 className="font-display text-xl font-bold tracking-[-0.02em] text-[#1F1714] truncate">
                  {tabMeta[activeTab].title}
                </h1>
              </div>
              {isDemo && !cloudSynced && (
                <span className="hidden sm:inline text-xs font-semibold text-[#5C504A] truncate">
                  · Demonstração
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyStorefrontLink}
                aria-label="Copiar link da vitrine"
                title="Copiar link da vitrine"
                data-testid="mobile-header-copy-link"
                className="lg:hidden min-w-[38px] min-h-[38px] rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.12] hover:border-[#1F1714]/35 active:scale-[0.98] text-[#1F1714] inline-flex items-center justify-center cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
              >
                {copiedStorefrontLink ? (
                  <Check
                    className="w-4 h-4 text-[#1E6B52]"
                    weight="bold"
                    aria-hidden="true"
                  />
                ) : (
                  <Copy
                    className="w-4 h-4 text-[#5C504A]"
                    aria-hidden="true"
                  />
                )}
              </button>

              <button
                type="button"
                onClick={() => navigate(`/p/${profile.slug}`)}
                className="min-h-[38px] px-2.5 sm:px-3 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.12] hover:border-[#1F1714]/35 active:scale-[0.98] text-xs font-semibold text-[#1F1714] inline-flex items-center gap-1 sm:gap-1.5 cursor-pointer whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
              >
                <span>Vitrine</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#887B73]" weight="bold" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => openNewOrder()}
                className="lg:hidden min-h-[38px] px-2.5 sm:px-3 rounded-[10px] bg-[#C92A4F] hover:bg-[#AD2041] active:scale-[0.98] text-[#FEFCF9] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
              >
                <Plus className="w-3.5 h-3.5" weight="bold" aria-hidden="true" />
                <span>Pedido</span>
              </button>
            </div>
          </div>
        </header>

        {/* Active Workspace */}
        <main
          className={`${
            isWideKanban ? 'max-w-[1160px] lg:pr-12 xl:pr-10' : 'max-w-4xl lg:pr-28 xl:pr-24'
          } w-full mx-auto px-4 sm:px-8 py-6 space-y-6 transition-[max-width] duration-300 ease-out`}
        >
          {cloudSynced && !cloudSeeded && products.length === 0 && orders.length === 0 && (
            <div className="rounded-[18px] bg-[#FFFFFF] border border-[#1F1714]/[0.1] confeita-card-surface p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="font-display text-lg font-bold text-[#1F1714]">
                  Sua confeitaria está pronta na nuvem
                </p>
                <p className="text-xs font-medium text-[#5C504A]">
                  Carregue doces e encomendas de exemplo para testar o painel.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={startOnboarding}
                  className="min-h-[42px] px-4 rounded-[10px] bg-[#1F1714] hover:bg-[#332722] active:scale-[0.98] text-[#FEFCF9] text-xs font-semibold cursor-pointer whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                >
                  Configurar com o Pitanga
                </button>
                <button
                  type="button"
                  disabled={seedingCloud}
                  onClick={async () => {
                    setSeedingCloud(true);
                    try {
                      await seedExampleDataToCloud();
                    } finally {
                      setSeedingCloud(false);
                    }
                  }}
                  className="min-h-[42px] px-4 rounded-[10px] bg-[#C92A4F] hover:bg-[#AD2041] active:scale-[0.98] text-[#FEFCF9] text-xs font-semibold cursor-pointer whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                >
                  {seedingCloud ? 'Carregando...' : 'Carregar exemplos'}
                </button>
              </div>
            </div>
          )}

          <InstallPwaBanner />

          {!cloudSynced && (
            <div
              data-testid="mobile-auth-banner"
              className="lg:hidden rounded-[14px] bg-[#1F1714] text-[#FEFCF9] px-3.5 py-3 flex flex-wrap min-[388px]:flex-nowrap items-center justify-between gap-2.5 sm:gap-3"
            >
              <div className="min-w-[140px] flex-1 space-y-0.5">
                <p className="text-xs font-bold leading-snug text-[#FEFCF9]">
                  {isDemo ? 'Modo demonstração' : 'Salve seu ateliê na nuvem'}
                </p>
                <p className="text-xs font-medium leading-snug text-[#D7CCC4]">
                  {isDemo
                    ? 'Crie sua conta grátis para salvar seu ateliê'
                    : 'Entre para não perder suas encomendas'}
                </p>
              </div>
              <div className="shrink-0 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => navigate('/entrar')}
                  className="bg-[#FFFFFF]/12 hover:bg-[#FFFFFF]/20 active:scale-[0.98] text-[#FEFCF9] rounded-[10px] min-h-[36px] px-2.5 text-xs font-semibold inline-flex items-center justify-center transition-all cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 focus-visible:ring-offset-[#1F1714]"
                >
                  Entrar
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/cadastro')}
                  className="bg-[#C92A4F] hover:bg-[#AD2041] active:scale-[0.98] text-[#FEFCF9] rounded-[10px] min-h-[36px] px-3 text-xs font-semibold inline-flex items-center justify-center transition-all cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FEFCF9] focus-visible:ring-offset-1 focus-visible:ring-offset-[#1F1714]"
                >
                  Criar conta
                </button>
              </div>
            </div>
          )}

          {activeTab !== 'agenda' && proactivePendingCount > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('agenda')}
              data-testid="mobile-pending-alert"
              className="lg:hidden w-full text-left rounded-[14px] bg-[#FEF3C7]/75 hover:bg-[#FEF3C7] active:scale-[0.98] border border-[#B45309]/20 px-3.5 py-2.5 flex items-center justify-between gap-2 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
            >
              <span className="text-xs font-bold text-[#92400E] flex items-center gap-1.5 min-w-0 tabular-nums">
                <WarningCircle
                  className="w-4 h-4 text-[#B45309] shrink-0"
                  weight="fill"
                  aria-hidden="true"
                />
                <span className="truncate">
                  {proactivePendingCount}{' '}
                  {proactivePendingCount === 1
                    ? 'pendência na agenda'
                    : 'pendências na agenda'}
                </span>
              </span>
              <span className="text-xs font-semibold text-[#B45309] inline-flex items-center gap-1 shrink-0 whitespace-nowrap">
                <span>Ver agora</span>
                <CaretRight className="w-3.5 h-3.5" weight="bold" aria-hidden="true" />
              </span>
            </button>
          )}

          <div className="lg:hidden space-y-0.5">
            <h1 className="font-display text-2xl font-bold tracking-[-0.02em] text-[#1F1714]">
              {tabMeta[activeTab].title}
            </h1>
            <p className="text-xs font-medium text-[#5C504A]">{tabMeta[activeTab].subtitle}</p>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeTab}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { duration: 0.16, ease: [0.16, 1, 0.3, 1] }
              }
            >
              {activeTab === 'agenda' && (
                <AgendaView
                  onSelectOrder={(o) => setSelectedOrderId(o.id)}
                  onNewOrder={() => openNewOrder()}
                  onViewModeChange={setAgendaViewMode}
                />
              )}
              {activeTab === 'link' && (
                <LinkCatalogView onOpenStoryModal={() => setStoryModalOpen(true)} />
              )}
              {activeTab === 'clientes' && (
                <ClientsView
                  onSelectOrder={(o) => setSelectedOrderId(o.id)}
                  onNewOrderForClient={(client) => openNewOrder(client)}
                />
              )}
              {activeTab === 'dinheiro' && (
                <MoneyView onSelectOrder={(o) => setSelectedOrderId(o.id)} />
              )}
              {activeTab === 'ajustes' && <SettingsView />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Native-Feel Mobile Bottom Tab Bar (h-16, <= 8% viewport height) */}
      <nav
        aria-label="Navegação mobile"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-16 bg-[#FEFCF9]/95 backdrop-blur-md border-t border-[#1F1714]/[0.09] px-2 grid grid-cols-5 items-center"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative min-h-[48px] rounded-[10px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 ${
                  active ? 'text-[#C92A4F]' : 'text-[#887B73]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-nav-pill"
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : PITANGA_CHIP_SPRING
                    }
                    className="absolute inset-x-1 inset-y-1 rounded-[10px] bg-[#FBECEF]/80"
                    aria-hidden="true"
                  />
                )}
                <Icon
                  className="relative z-10 w-5 h-5"
                  weight={active ? 'fill' : 'regular'}
                  aria-hidden="true"
                />
                <span className="relative z-10 text-xs font-semibold leading-none">
                  {item.mobileLabel}
                </span>
                {item.id === 'agenda' && pendingAgendaCount > 0 && (
                  <span className="absolute top-1 right-2.5 z-20 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C92A4F] text-[#FEFCF9] text-[11px] font-bold flex items-center justify-center tabular-nums">
                    {pendingAgendaCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Vaul Order Detail Drawer & Manual Order Modal */}
        <OrderDetailSheet
          order={selectedOrder}
          onClose={() => setSelectedOrderId(null)}
          onEdit={openEditOrder}
          onDuplicate={openDuplicateOrder}
        />

        <OrderFormModal
          open={orderModalOpen}
          editingOrder={editingOrder}
          duplicateOrder={duplicateOrder}
          prefillCustomer={prefillCustomer}
          onClose={() => {
            setOrderModalOpen(false);
            setEditingOrder(null);
            setDuplicateOrder(null);
            setPrefillCustomer(null);
          }}
          onSaved={(created) => setSelectedOrderId(created.id)}
        />

      <StoryCardModal
        open={storyModalOpen}
        onClose={() => setStoryModalOpen(false)}
      />
    </div>
  );
}
