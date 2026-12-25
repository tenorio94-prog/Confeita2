import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Cake,
  CaretRight as ChevronRight,
  ChatCircle as MessageCircle,
  Check,
  MagnifyingGlass as Search,
  NotePencil,
  Phone,
  Plus,
  Repeat,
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
import { getPublicAppOrigin } from '../../utils/brand';
import {
  buildClientReengagementWhatsAppMessage,
  formatBirthdayMask,
  getDaysUntilBirthday,
  isUpcomingBirthday,
  isValidBirthdayDdMm,
} from '../../utils/clientMetadata';
import { formatBRL } from '../../utils/confeita';

interface ClientsViewProps {
  onSelectOrder: (order: AppOrder) => void;
  onNewOrderForClient: (client: { name: string; phone: string }) => void;
}

export function ClientsView({
  onSelectOrder,
  onNewOrderForClient,
}: ClientsViewProps) {
  const { todayIso, profile, orders, clientNotesByKey, updateClientNotes } =
    useConfeitaStore();
  const [search, setSearch] = useState('');
  const [activeClientKey, setActiveClientKey] = useState<string | null>(null);

  // Drawer form state for lightweight birthday + preference notes
  const [birthdayInput, setBirthdayInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [birthdayError, setBirthdayError] = useState('');
  const [savedNotesFeedback, setSavedNotesFeedback] = useState(false);

  const clients = useMemo(() => buildClientsDirectory(orders), [orders]);
  const storefrontUrl = useMemo(
    () => `${getPublicAppOrigin()}/p/${profile.slug}`,
    [profile.slug]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter((c) => {
      const meta = clientNotesByKey[c.key];
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        c.favoriteProduct.toLowerCase().includes(q) ||
        c.allergies.some((a) => a.toLowerCase().includes(q)) ||
        (meta?.notes ?? '').toLowerCase().includes(q) ||
        (meta?.birthdayMmDd ?? '').includes(q)
      );
    });
  }, [clients, search, clientNotesByKey]);

  const activeClient: ClientSummary | null = useMemo(
    () => clients.find((c) => c.key === activeClientKey) ?? null,
    [clients, activeClientKey]
  );

  useEffect(() => {
    if (!activeClient) return;
    const meta = clientNotesByKey[activeClient.key];
    setBirthdayInput(meta?.birthdayMmDd ?? '');
    setNoteInput(meta?.notes ?? '');
    setBirthdayError('');
    setSavedNotesFeedback(false);
  }, [activeClient, clientNotesByKey]);

  function handleSaveClientMeta(e: FormEvent) {
    e.preventDefault();
    if (!activeClient) return;
    const trimmedBday = birthdayInput.trim();
    if (trimmedBday && !isValidBirthdayDdMm(trimmedBday)) {
      setBirthdayError('Use o formato DD/MM (ex: 14/05).');
      return;
    }
    setBirthdayError('');
    updateClientNotes(activeClient.key, {
      birthdayMmDd: trimmedBday,
      notes: noteInput.trim(),
    });
    setSavedNotesFeedback(true);
    window.setTimeout(() => setSavedNotesFeedback(false), 1800);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#1F1714]">
            Suas clientes ({clients.length})
          </h2>
          <p className="text-xs font-medium text-[#5C504A]">
            Preenchida a cada encomenda, com sabores favoritos, alergias e aniversários.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="w-4 h-4 text-[#887B73] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cliente, nota ou alergia"
            className="w-full min-h-[42px] pl-10 pr-4 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.1] confeita-card-surface text-sm text-[#1F1714] placeholder:text-[#887B73] focus:outline-none focus:border-[#1F1714] focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((client) => {
          const avatarTone = getClientAvatarTone(client.name);
          const initials = getClientInitials(client.name);
          const meta = clientNotesByKey[client.key];
          const daysUntilBirthday = getDaysUntilBirthday(meta?.birthdayMmDd, todayIso);
          const upcomingBirthday = isUpcomingBirthday(meta?.birthdayMmDd, todayIso, 15);
          const isReturning = client.orderCount >= 2;

          const reengagementMsg = buildClientReengagementWhatsAppMessage({
            clientName: client.name,
            atelierName: profile.atelierName,
            favoriteProduct: client.favoriteProduct,
            upcomingBirthday,
            daysUntilBirthday,
            storefrontUrl,
          });

          return (
            <article
              key={client.key}
              data-testid={`client-card-${client.key}`}
              className="rounded-[14px] bg-[#FFFFFF] border border-[#1F1714]/[0.08] confeita-card-surface hover:border-[#1F1714]/25 hover:shadow-[0_8px_20px_-8px_rgba(31,23,20,0.14)] p-5 transition-all flex flex-col justify-between gap-3"
            >
              <button
                type="button"
                onClick={() => setActiveClientKey(client.key)}
                className="text-left w-full space-y-3 cursor-pointer group"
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
                        <Phone className="w-3.5 h-3.5 text-[#887B73]" />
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

                {(upcomingBirthday || isReturning || meta?.birthdayMmDd) && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {upcomingBirthday && (
                      <span
                        data-testid="client-upcoming-birthday-tag"
                        className="px-2.5 py-0.5 rounded-full bg-[#FDF0F3] border border-[#C92A4F]/20 text-[#9B1C3A] text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <Cake className="w-3.5 h-3.5 text-[#C92A4F]" weight="fill" aria-hidden="true" />
                        <span>
                          Aniversário próximo
                          {daysUntilBirthday === 0
                            ? ' · hoje'
                            : daysUntilBirthday === 1
                              ? ' · amanhã'
                              : meta?.birthdayMmDd
                                ? ` · ${meta.birthdayMmDd}`
                                : ''}
                        </span>
                      </span>
                    )}
                    {!upcomingBirthday && meta?.birthdayMmDd && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#F5F0E8] text-[#5C504A] text-xs font-medium inline-flex items-center gap-1 tabular-nums">
                        <Cake className="w-3.5 h-3.5 text-[#887B73]" aria-hidden="true" />
                        <span>Aniver. {meta.birthdayMmDd}</span>
                      </span>
                    )}
                    {isReturning && (
                      <span
                        data-testid="client-returning-tag"
                        className="px-2.5 py-0.5 rounded-full bg-[#E7F3EE] text-[#1E6B52] text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <Repeat className="w-3.5 h-3.5" weight="bold" aria-hidden="true" />
                        <span>Recorrente</span>
                      </span>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#1F1714]/[0.07] text-xs font-medium text-[#5C504A]">
                  <span className="truncate">
                    Favorito: <strong className="text-[#1F1714]">{client.favoriteProduct}</strong>
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#887B73] shrink-0" />
                </div>

                {meta?.notes && (
                  <p className="text-xs font-medium text-[#5C504A] bg-[#F5F0E8]/70 rounded-[10px] px-3 py-1.5 line-clamp-2">
                    {meta.notes}
                  </p>
                )}

                {client.allergies.length > 0 && (
                  <div className="px-3 py-1 rounded-full bg-[#FEE2E2] text-[#B91C1C] text-xs font-semibold inline-flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" weight="fill" />
                    <span>Restrições: {client.allergies.join(', ')}</span>
                  </div>
                )}
              </button>

              <div className="pt-2 border-t border-[#1F1714]/[0.06] flex items-center justify-between gap-2">
                <a
                  href={buildWhatsAppHref(client.phone, reengagementMsg)}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="client-whatsapp-hi-btn"
                  className="min-h-[38px] px-3.5 rounded-[10px] bg-[#E7F3EE] hover:bg-[#1E6B52] active:scale-[0.98] text-[#1E6B52] hover:text-[#FEFCF9] text-xs font-semibold inline-flex items-center gap-1.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                >
                  <MessageCircle className="w-3.5 h-3.5 shrink-0" weight="fill" aria-hidden="true" />
                  <span>Mandar oi no WhatsApp</span>
                </a>
                <button
                  type="button"
                  onClick={() => setActiveClientKey(client.key)}
                  className="min-h-[38px] px-3 rounded-[10px] text-xs font-semibold text-[#5C504A] hover:text-[#1F1714] hover:bg-[#F5F0E8] active:scale-[0.98] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                >
                  Ver ficha
                </button>
              </div>
            </article>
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
              className="relative z-10 w-full max-w-md h-full bg-[#F6F1E9] border-l border-[#1F1714]/[0.1] shadow-2xl flex flex-col"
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
                  className="w-9 h-9 rounded-[10px] bg-[#F5F0E8] hover:bg-[#1F1714] active:scale-[0.98] text-[#5C504A] hover:text-[#FEFCF9] flex items-center justify-center transition-all cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
                <div className="grid grid-cols-2 gap-3 tabular-nums">
                  <div className="rounded-[14px] bg-[#FFFFFF] border border-[#1F1714]/[0.08] confeita-card-surface p-4">
                    <p className="text-xs font-medium text-[#5C504A]">Total gasto</p>
                    <p className="font-display text-xl font-bold text-[#1F1714] mt-1">
                      {formatBRL(activeClient.totalSpentCents)}
                    </p>
                  </div>
                  <div className="rounded-[14px] bg-[#FFFFFF] border border-[#1F1714]/[0.08] confeita-card-surface p-4">
                    <p className="text-xs font-medium text-[#5C504A]">Encomendas</p>
                    <p className="font-display text-xl font-bold text-[#1F1714] mt-1">
                      {activeClient.orderCount}
                    </p>
                  </div>
                </div>

                {activeClient.allergies.length > 0 && (
                  <div className="rounded-[14px] bg-[#FEE2E2] p-3.5 text-xs font-semibold text-[#B91C1C] flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>
                      Alergias registradas: {activeClient.allergies.join(', ')}
                    </span>
                  </div>
                )}

                {/* Lightweight Birthday & Preferences Form */}
                <form
                  onSubmit={handleSaveClientMeta}
                  data-testid="client-notes-form"
                  className="rounded-[14px] bg-[#FFFFFF] border border-[#1F1714]/[0.08] confeita-card-surface p-4 space-y-3"
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-[#1F1714]">
                    <NotePencil className="w-4 h-4 text-[#C92A4F]" weight="duotone" aria-hidden="true" />
                    <span>Aniversário e preferências</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-[120px_1fr] gap-2.5">
                    <div className="space-y-1">
                      <label
                        htmlFor="client-birthday-input"
                        className="text-xs font-semibold text-[#5C504A]"
                      >
                        Aniversário
                      </label>
                      <input
                        id="client-birthday-input"
                        type="text"
                        inputMode="numeric"
                        maxLength={5}
                        value={birthdayInput}
                        onChange={(e) => {
                          setBirthdayInput(formatBirthdayMask(e.target.value));
                          setBirthdayError('');
                        }}
                        placeholder="DD/MM"
                        data-testid="client-birthday-input"
                        className="w-full min-h-[40px] px-3 rounded-[10px] bg-[#FEFCF9] border border-[#1F1714]/[0.12] text-sm font-semibold tabular-nums text-[#1F1714] placeholder:text-[#887B73] focus:outline-none focus:border-[#1F1714] focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                      />
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor="client-note-input"
                        className="text-xs font-semibold text-[#5C504A]"
                      >
                        Preferência / nota
                      </label>
                      <input
                        id="client-note-input"
                        type="text"
                        value={noteInput}
                        onChange={(e) => setNoteInput(e.target.value)}
                        placeholder="Ex: Prefere pouco doce, pede pro filho"
                        data-testid="client-note-input"
                        className="w-full min-h-[40px] px-3 rounded-[10px] bg-[#FEFCF9] border border-[#1F1714]/[0.12] text-sm text-[#1F1714] placeholder:text-[#887B73] focus:outline-none focus:border-[#1F1714] focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                      />
                    </div>
                  </div>

                  {birthdayError && (
                    <p className="text-xs font-semibold text-[#B91C1C]">{birthdayError}</p>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <p className="text-xs font-medium text-[#887B73]">
                      Destacamos aqui 15 dias antes da data.
                    </p>
                    <button
                      type="submit"
                      data-testid="client-notes-save-btn"
                      className="min-h-[36px] px-4 rounded-[10px] bg-[#1F1714] hover:bg-[#332722] active:scale-[0.98] text-[#FEFCF9] text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                    >
                      {savedNotesFeedback ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#86EFAC]" weight="bold" />
                          <span>Salvo</span>
                        </>
                      ) : (
                        <span>Salvar</span>
                      )}
                    </button>
                  </div>
                </form>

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
                    className="flex-1 min-h-[44px] px-4 rounded-[10px] bg-[#C92A4F] hover:bg-[#AD2041] active:scale-[0.98] text-[#FEFCF9] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Novo pedido</span>
                  </button>
                  {(() => {
                    const meta = clientNotesByKey[activeClient.key];
                    const daysUntil = getDaysUntilBirthday(meta?.birthdayMmDd, todayIso);
                    const upcoming = isUpcomingBirthday(meta?.birthdayMmDd, todayIso, 15);
                    const msg = buildClientReengagementWhatsAppMessage({
                      clientName: activeClient.name,
                      atelierName: profile.atelierName,
                      favoriteProduct: activeClient.favoriteProduct,
                      upcomingBirthday: upcoming,
                      daysUntilBirthday: daysUntil,
                      storefrontUrl,
                    });
                    return (
                      <a
                        href={buildWhatsAppHref(activeClient.phone, msg)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[44px] px-4 rounded-[10px] bg-[#1F1714] hover:bg-[#332722] active:scale-[0.98] text-[#FEFCF9] text-xs font-semibold inline-flex items-center gap-1.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>Mandar oi</span>
                      </a>
                    );
                  })()}
                </div>

                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-[#5C504A]">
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
                        className="w-full text-left rounded-[14px] bg-[#FFFFFF] border border-[#1F1714]/[0.08] confeita-card-surface hover:border-[#1F1714]/30 active:scale-[0.99] p-4 space-y-1.5 cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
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
