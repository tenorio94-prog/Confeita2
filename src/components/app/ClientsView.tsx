import { useMemo, useState } from 'react';
import {
  CaretRight as ChevronRight,
  ChatCircle as MessageCircle,
  MagnifyingGlass as Search,
  Phone,
  Plus,
  Warning as AlertTriangle,
  X,
} from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { useConfeitaStore } from '../../store/confeitaStore';
import {
  getClientAvatarTone,
  getClientInitials,
  getStatusColorTokens,
} from '../../utils/agendaKanban';
import {
  buildClientsDirectory,
  buildWhatsAppHref,
  formatFriendlyDate,
  type AppOrder,
  type ClientSummary,
} from '../../utils/appEngine';
import { formatBRL } from '../../utils/confeita';

interface ClientsViewProps {
  onSelectOrder: (order: AppOrder) => void;
  onNewOrderForClient: (client: { name: string; phone: string }) => void;
}

export function ClientsView({
  onSelectOrder,
  onNewOrderForClient,
}: ClientsViewProps) {
  const { todayIso, profile, orders } = useConfeitaStore();
  const [search, setSearch] = useState('');
  const [activeClientKey, setActiveClientKey] = useState<string | null>(null);

  const clients = useMemo(() => buildClientsDirectory(orders), [orders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        c.favoriteProduct.toLowerCase().includes(q) ||
        c.allergies.some((a) => a.toLowerCase().includes(q))
    );
  }, [clients, search]);

  const activeClient: ClientSummary | null = useMemo(
    () => clients.find((c) => c.key === activeClientKey) ?? null,
    [clients, activeClientKey]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#1F1714]">
            Suas clientes ({clients.length})
          </h2>
          <p className="text-xs font-medium text-[#5C504A]">
            Preenchida a cada encomenda, com sabores favoritos e alergias anotadas.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="w-4 h-4 text-[#8C7E75] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cliente ou alergia"
            className="w-full min-h-[42px] pl-10 pr-4 rounded-full bg-[#FFFFFF] border border-[#1F1714]/[0.1] shadow-[0_2px_8px_-4px_rgba(31,23,20,0.07)] text-sm text-[#1F1714] placeholder:text-[#8C7E75] focus:outline-none focus:border-[#1F1714]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((client) => {
          const avatarTone = getClientAvatarTone(client.name);
          const initials = getClientInitials(client.name);

          return (
            <button
              key={client.key}
              type="button"
              onClick={() => setActiveClientKey(client.key)}
              className="text-left rounded-2xl bg-[#FFFFFF] border border-[#1F1714]/[0.08] shadow-[0_2px_10px_-4px_rgba(31,23,20,0.08)] hover:border-[#1F1714]/25 hover:shadow-[0_8px_20px_-8px_rgba(31,23,20,0.14)] p-5 transition-all cursor-pointer group space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    aria-hidden="true"
                    style={{
                      backgroundColor: avatarTone.bg,
                      color: avatarTone.text,
                      borderColor: avatarTone.border,
                    }}
                    className="w-10 h-10 rounded-full border shrink-0 flex items-center justify-center font-display text-sm font-semibold tracking-[-0.02em]"
                  >
                    {initials}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-lg font-semibold text-[#1F1714] group-hover:text-[#C92A4F] transition-colors truncate">
                      {client.name}
                    </h3>
                    <p className="text-xs font-medium text-[#5C504A] tabular-nums flex items-center gap-1.5 mt-0.5">
                      <Phone className="w-3.5 h-3.5 text-[#8C7E75]" />
                      <span>{client.phone}</span>
                    </p>
                  </div>
                </div>
                <div className="text-right tabular-nums shrink-0">
                  <p className="text-sm font-bold text-[#1F1714]">
                    {formatBRL(client.totalSpentCents)}
                  </p>
                  <p className="text-xs font-medium text-[#5C504A]">
                    {client.orderCount} {client.orderCount === 1 ? 'encomenda' : 'encomendas'}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#1F1714]/[0.07] text-xs font-medium text-[#5C504A]">
                <span className="truncate">
                  Favorito: <strong className="text-[#1F1714]">{client.favoriteProduct}</strong>
                </span>
                <ChevronRight className="w-4 h-4 text-[#8C7E75] shrink-0" />
              </div>

              {client.allergies.length > 0 && (
                <div className="px-3 py-1.5 rounded-xl bg-[#FEE2E2] text-[#B91C1C] text-xs font-semibold inline-flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" weight="fill" />
                  <span>Restrições: {client.allergies.join(', ')}</span>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Client History Slide-over Drawer */}
      <AnimatePresence>
        {activeClient && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="client-drawer-title"
            className="fixed inset-0 z-50 flex justify-end"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setActiveClientKey(null)}
              className="fixed inset-0 bg-[#1F1714]/45 backdrop-blur-[2px]"
            />

            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-full max-w-md h-full bg-[#FAF7F2] border-l border-[#1F1714]/[0.1] shadow-2xl flex flex-col"
            >
              <div className="px-6 py-4 bg-[#FEFCF9] border-b border-[#1F1714]/[0.09] flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {(() => {
                    const tone = getClientAvatarTone(activeClient.name);
                    return (
                      <div
                        aria-hidden="true"
                        style={{
                          backgroundColor: tone.bg,
                          color: tone.text,
                          borderColor: tone.border,
                        }}
                        className="w-11 h-11 rounded-full border shrink-0 flex items-center justify-center font-display text-base font-semibold tracking-[-0.02em]"
                      >
                        {getClientInitials(activeClient.name)}
                      </div>
                    );
                  })()}
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#5C504A]">
                      Histórico da cliente
                    </p>
                    <h3
                      id="client-drawer-title"
                      className="font-display text-2xl font-bold text-[#1F1714] truncate"
                    >
                      {activeClient.name}
                    </h3>
                    <p className="text-xs font-medium text-[#5C504A] tabular-nums mt-0.5">
                      {activeClient.phone}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveClientKey(null)}
                  aria-label="Fechar histórico da cliente"
                  className="w-9 h-9 rounded-full bg-[#F3EDE4] text-[#61554E] flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
                <div className="grid grid-cols-2 gap-3 tabular-nums">
                  <div className="rounded-2xl bg-[#FFFFFF] border border-[#1F1714]/[0.08] shadow-[0_2px_8px_-4px_rgba(31,23,20,0.08)] p-4">
                    <p className="text-xs font-medium text-[#5C504A]">Total gasto</p>
                    <p className="font-display text-xl font-bold text-[#1F1714] mt-1">
                      {formatBRL(activeClient.totalSpentCents)}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-[#FFFFFF] border border-[#1F1714]/[0.08] shadow-[0_2px_8px_-4px_rgba(31,23,20,0.08)] p-4">
                    <p className="text-xs font-medium text-[#5C504A]">Encomendas</p>
                    <p className="font-display text-xl font-bold text-[#1F1714] mt-1">
                      {activeClient.orderCount}
                    </p>
                  </div>
                </div>

                {activeClient.allergies.length > 0 && (
                  <div className="rounded-2xl bg-[#FEE2E2] p-3.5 text-xs font-semibold text-[#B91C1C] flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>
                      Alergias registradas: {activeClient.allergies.join(', ')}
                    </span>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const target = {
                        name: activeClient.name,
                        phone: activeClient.phone,
                      };
                      setActiveClientKey(null);
                      onNewOrderForClient(target);
                    }}
                    className="flex-1 min-h-[44px] px-4 rounded-full bg-[#C92A4F] hover:bg-[#AD2041] text-[#FFFDF9] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Novo pedido</span>
                  </button>
                  <a
                    href={buildWhatsAppHref(
                      activeClient.phone,
                      `Oi, ${activeClient.name.split(' ')[0]}! Aqui é da ${profile.atelierName}. Tudo bem?`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] px-4 rounded-full bg-[#1F1714] text-[#FFFDF9] text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>WhatsApp</span>
                  </a>
                </div>

                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-[#61554E]">
                    Encomendas anteriores
                  </p>
                  {activeClient.orders.map((ord) => {
                    const statusTokens = getStatusColorTokens(ord.status);
                    return (
                      <button
                        key={ord.id}
                        type="button"
                        onClick={() => {
                          setActiveClientKey(null);
                          onSelectOrder(ord);
                        }}
                        className="w-full text-left rounded-2xl bg-[#FFFFFF] border border-[#1F1714]/[0.08] shadow-[0_2px_8px_-4px_rgba(31,23,20,0.08)] hover:border-[#1F1714]/30 p-4 space-y-1.5 cursor-pointer"
                      >
                        <div className="flex items-center justify-between text-xs tabular-nums">
                          <span className="font-bold text-[#1F1714]">
                            {formatFriendlyDate(ord.deliveryDate, todayIso)} · {ord.time}
                          </span>
                          <span className="font-bold text-[#1F1714]">
                            {formatBRL(ord.totalCents)}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-[#1F1714]">
                          {ord.productName} · {ord.sizeLabel}
                        </p>
                        <span
                          style={{
                            backgroundColor: statusTokens.badgeBg,
                            color: statusTokens.badgeText,
                          }}
                          className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold"
                        >
                          {ord.status}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
