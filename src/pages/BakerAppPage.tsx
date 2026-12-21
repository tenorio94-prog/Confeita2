import { useMemo, useState } from 'react';
import {
  CalendarDays,
  ExternalLink,
  Link2,
  Plus,
  Settings,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AgendaView } from '../components/app/AgendaView';
import { ClientsView } from '../components/app/ClientsView';
import { LinkCatalogView } from '../components/app/LinkCatalogView';
import { MoneyView } from '../components/app/MoneyView';
import { OrderDetailSheet } from '../components/app/OrderDetailSheet';
import { OrderFormModal } from '../components/app/OrderFormModal';
import { SettingsView } from '../components/app/SettingsView';
import { useConfeitaStore } from '../store/confeitaStore';
import { getReportedPaidCents, type AppOrder } from '../utils/appEngine';
import { AppLink, useRouter } from '../utils/router';

type BakerTab = 'agenda' | 'link' | 'clientes' | 'dinheiro' | 'ajustes';

const NAV_ITEMS: Array<{
  id: BakerTab;
  label: string;
  mobileLabel: string;
  icon: typeof CalendarDays;
}> = [
  { id: 'agenda', label: 'Agenda', mobileLabel: 'Agenda', icon: CalendarDays },
  { id: 'link', label: 'Meu Link', mobileLabel: 'Vitrine', icon: Link2 },
  { id: 'clientes', label: 'Clientes', mobileLabel: 'Clientes', icon: Users },
  { id: 'dinheiro', label: 'Dinheiro', mobileLabel: 'Caixa', icon: Wallet },
  { id: 'ajustes', label: 'Ajustes', mobileLabel: 'Ajustes', icon: Settings },
];

export function BakerAppPage({ isDemo = false }: { isDemo?: boolean }) {
  const {
    profile,
    products,
    orders,
    cloudSynced,
    cloudSeeded,
    seedExampleDataToCloud,
    signInWithGoogle,
    toast,
    dismissToast,
  } = useConfeitaStore();
  const { navigate } = useRouter();

  const [activeTab, setActiveTab] = useState<BakerTab>('agenda');
  const [seedingCloud, setSeedingCloud] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<AppOrder | null>(null);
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

  const tabMeta: Record<BakerTab, { title: string; subtitle: string }> = {
    agenda: {
      title: 'Agenda da semana',
      subtitle: 'Encomendas, termômetro do forno e lista de produção.',
    },
    link: {
      title: 'Meu Link e Cardápio',
      subtitle: 'Personalize sua vitrine e gerencie os doces disponíveis.',
    },
    clientes: {
      title: 'Clientes',
      subtitle: 'Histórico de encomendas, preferências e restrições alimentares.',
    },
    dinheiro: {
      title: 'Dinheiro e Pix',
      subtitle: 'Acompanhe sinais conferidos, comprovantes pendentes e saldo.',
    },
    ajustes: {
      title: 'Ajustes da confeitaria',
      subtitle: 'Chave Pix, limite de vagas, dias de folga e mensagens.',
    },
  };

  function openNewOrder(client?: { name: string; phone: string }) {
    setEditingOrder(null);
    setPrefillCustomer(client ?? null);
    setOrderModalOpen(true);
  }

  function openEditOrder(order: AppOrder) {
    setSelectedOrderId(null);
    setPrefillCustomer(null);
    setEditingOrder(order);
    setOrderModalOpen(true);
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1F1714] flex">
      {/* Desktop Left Sidebar (256px) */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col justify-between bg-[#FFFDF9] border-r border-[#1F1714]/[0.09] sticky top-0 h-screen p-5">
        <div className="space-y-7">
          <div className="px-2 space-y-1">
            <AppLink
              to="/"
              className="font-display font-semibold text-2xl tracking-[-0.03em] text-[#1F1714] inline-block"
            >
              confeita<span className="text-[#C92A4F]">.</span>
            </AppLink>
            <p className="text-xs text-[#8C7E75] truncate">{profile.atelierName}</p>
          </div>

          <button
            type="button"
            onClick={() => openNewOrder()}
            className="w-full min-h-[44px] px-4 rounded-full bg-[#C92A4F] hover:bg-[#AD2041] text-[#FFFDF9] text-sm font-semibold shadow-[0_6px_18px_rgba(201,42,79,0.25)] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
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
                  className={`w-full min-h-[44px] px-3.5 rounded-2xl text-sm font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1F1714] text-[#FFFDF9]'
                      : 'text-[#61554E] hover:bg-[#F3EDE4] hover:text-[#1F1714]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'agenda' && pendingAgendaCount > 0 && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                        active
                          ? 'bg-[#C92A4F] text-[#FFFDF9]'
                          : 'bg-[#FBECEF] text-[#C92A4F]'
                      }`}
                    >
                      {pendingAgendaCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2.5 pt-4 border-t border-[#1F1714]/[0.08]">
          <button
            type="button"
            onClick={() => navigate(`/p/${profile.slug}`)}
            className="w-full min-h-[42px] px-3.5 rounded-2xl bg-[#F3EDE4] hover:bg-[#1F1714] text-[#1F1714] hover:text-[#FFFDF9] text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer"
          >
            <span className="truncate">Ver minha vitrine</span>
            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
          </button>
          {!cloudSynced && (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="w-full text-center text-[11px] font-semibold text-[#C92A4F] hover:underline py-1 cursor-pointer"
            >
              Entrar com Google para salvar na nuvem →
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col pb-24 lg:pb-10">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-[#FAF7F2]/90 backdrop-blur-md border-b border-[#1F1714]/[0.08]">
          <div className="max-w-5xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
            <div className="min-w-0 flex items-center gap-3">
              <AppLink
                to="/"
                className="lg:hidden font-display font-semibold text-xl tracking-[-0.03em] text-[#1F1714] shrink-0"
              >
                confeita<span className="text-[#C92A4F]">.</span>
              </AppLink>
              <div className="hidden lg:block min-w-0">
                <h1 className="font-display text-xl font-medium tracking-[-0.02em] text-[#1F1714] truncate">
                  {tabMeta[activeTab].title}
                </h1>
              </div>
              {isDemo && !cloudSynced && (
                <span className="px-2.5 py-0.5 rounded-full bg-[#F3EDE4] border border-[#1F1714]/[0.09] text-[11px] font-semibold text-[#61554E] whitespace-nowrap">
                  Modo demonstração
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => navigate(`/p/${profile.slug}`)}
                className="min-h-[40px] px-3.5 rounded-full bg-[#FFFDF9] border border-[#1F1714]/[0.12] hover:border-[#1F1714]/35 text-xs font-semibold text-[#1F1714] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <span>Vitrine</span>
                <ExternalLink className="w-3.5 h-3.5 text-[#8C7E75]" />
              </button>

              <button
                type="button"
                onClick={() => openNewOrder()}
                className="lg:hidden min-h-[40px] px-3.5 rounded-full bg-[#C92A4F] hover:bg-[#AD2041] text-[#FFFDF9] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Pedido</span>
              </button>
            </div>
          </div>
        </header>

        {/* Active View */}
        <main className="max-w-5xl w-full mx-auto px-4 sm:px-8 py-6 space-y-5">
          {cloudSynced && !cloudSeeded && products.length === 0 && orders.length === 0 && (
            <div className="rounded-3xl bg-[#FFFDF9] border border-[#1F1714]/[0.12] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="font-display text-lg font-medium text-[#1F1714]">
                  Sua confeitaria está pronta na nuvem!
                </p>
                <p className="text-xs text-[#61554E]">
                  Quer começar com 4 doces e 3 encomendas de exemplo para personalizar rápido?
                </p>
              </div>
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
                className="min-h-[42px] px-5 rounded-full bg-[#C92A4F] hover:bg-[#AD2041] text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
              >
                {seedingCloud ? 'Carregando...' : 'Carregar exemplos'}
              </button>
            </div>
          )}

          <div className="lg:hidden space-y-0.5">
            <h1 className="font-display text-2xl font-medium tracking-[-0.02em] text-[#1F1714]">
              {tabMeta[activeTab].title}
            </h1>
            <p className="text-xs text-[#61554E]">{tabMeta[activeTab].subtitle}</p>
          </div>

          {activeTab === 'agenda' && (
            <AgendaView
              onSelectOrder={(o) => setSelectedOrderId(o.id)}
              onNewOrder={() => openNewOrder()}
            />
          )}
          {activeTab === 'link' && <LinkCatalogView />}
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
        </main>
      </div>

      {/* Mobile Compact Bottom Tab Bar (h-16) */}
      <nav
        aria-label="Navegação mobile"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-16 bg-[#FFFDF9]/95 backdrop-blur-md border-t border-[#1F1714]/[0.1] px-2 flex items-center justify-around"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`relative min-w-[56px] min-h-[48px] px-2 rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                active ? 'text-[#C92A4F]' : 'text-[#8C7E75]'
              }`}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span className="text-[10px] font-semibold">{item.mobileLabel}</span>
              {item.id === 'agenda' && pendingAgendaCount > 0 && (
                <span className="absolute top-1 right-2 w-4 h-4 rounded-full bg-[#C92A4F] text-[#FFFDF9] text-[9px] font-bold flex items-center justify-center tabular-nums">
                  {pendingAgendaCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Drawers & Modals */}
      <OrderDetailSheet
        order={selectedOrder}
        onClose={() => setSelectedOrderId(null)}
        onEdit={openEditOrder}
      />

      <OrderFormModal
        open={orderModalOpen}
        editingOrder={editingOrder}
        prefillCustomer={prefillCustomer}
        onClose={() => {
          setOrderModalOpen(false);
          setEditingOrder(null);
          setPrefillCustomer(null);
        }}
        onSaved={(created) => setSelectedOrderId(created.id)}
      />

      {/* Undo Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 max-w-md w-[calc(100%-2rem)] rounded-full bg-[#1F1714] text-[#FFFDF9] px-4 py-3 shadow-2xl flex items-center justify-between gap-3"
          >
            <p className="text-xs font-medium pl-1">{toast.message}</p>
            <div className="flex items-center gap-2 shrink-0">
              {toast.undoLabel && toast.onUndo && (
                <button
                  type="button"
                  onClick={toast.onUndo}
                  className="px-3 py-1 rounded-full bg-[#C92A4F] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                >
                  {toast.undoLabel}
                </button>
              )}
              <button
                type="button"
                onClick={dismissToast}
                aria-label="Fechar aviso"
                className="text-[#FFFDF9]/70 hover:text-[#FFFDF9] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
