import { useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  Fire,
  Minus,
  Pause,
  Play,
  Plus,
  Warning,
  WhatsappLogo,
} from '@phosphor-icons/react';
import { toast as sonnerToast } from 'sonner';
import { useConfeitaStore } from '../../store/confeitaStore';
import { getStorefrontDisplayUrl } from '../../utils/brand';
import { formatBRL } from '../../utils/confeita';
import {
  buildOvenStatusSnapshot,
  buildPitangaWhatsAppMessage,
  buildQuickStoreProduct,
  type WhatsAppScenario,
} from '../../utils/pitangaAgent';
import type { PitangaState } from './Pitanga3D';

export type PitangaToolKind =
  | 'pause-flavor'
  | 'oven-status'
  | 'new-product'
  | 'whatsapp-msg';

interface PitangaToolProps {
  kind: PitangaToolKind;
  onCelebrate: (next?: PitangaState) => void;
  onCompleteNote?: (note: string) => void;
}

const CATEGORIES = [
  'Bolos de festa',
  'Docinhos',
  'Presentes',
  'Tortas & sobremesas',
] as const;

export function PitangaPanelToolCard({
  kind,
  onCelebrate,
  onCompleteNote,
}: PitangaToolProps) {
  if (kind === 'pause-flavor') {
    return <PauseFlavorTool onCelebrate={onCelebrate} />;
  }
  if (kind === 'oven-status') {
    return <OvenStatusTool onCelebrate={onCelebrate} />;
  }
  if (kind === 'new-product') {
    return (
      <NewProductTool
        onCelebrate={onCelebrate}
        onCompleteNote={onCompleteNote}
      />
    );
  }
  return <WhatsAppMessageTool onCelebrate={onCelebrate} />;
}

function PauseFlavorTool({
  onCelebrate,
}: {
  onCelebrate: (next?: PitangaState) => void;
}) {
  const { products, toggleProductActive } = useConfeitaStore();

  function handleToggle(id: string, name: string, currentlyActive: boolean) {
    toggleProductActive(id);
    onCelebrate('celebrating');
    sonnerToast(
      currentlyActive
        ? `${name} pausado na sua vitrine.`
        : `${name} reativado na sua vitrine.`,
      {
        action: {
          label: 'Desfazer',
          onClick: () => toggleProductActive(id),
        },
      }
    );
  }

  return (
    <div
      data-testid="pitanga-tool-pause"
      className="rounded-[14px] bg-[#FFFFFF] border border-[#1F1714]/[0.1] confeita-card-surface overflow-hidden"
    >
      <div className="px-3.5 py-2.5 bg-[#F5F0E8]/65 border-b border-[#1F1714]/[0.08] flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#1F1714]">
          Seu cardápio · toque para pausar
        </span>
        <span className="text-xs font-medium text-[#5C504A] tabular-nums">
          {products.filter((p) => p.active).length}/{products.length} ativos
        </span>
      </div>

      {products.length === 0 ? (
        <p className="p-3.5 text-xs text-[#5C504A]">
          Você ainda não tem doces cadastrados. Use &ldquo;Cadastrar novo doce&rdquo; abaixo.
        </p>
      ) : (
        <ul className="divide-y divide-[#1F1714]/[0.07]">
          {products.map((prod) => (
            <li
              key={prod.id}
              className="px-3.5 py-2.5 flex items-center justify-between gap-2.5"
            >
              <div className="min-w-0">
                <p
                  className={`text-xs font-semibold truncate ${
                    prod.active ? 'text-[#1F1714]' : 'line-through text-[#887B73]'
                  }`}
                >
                  {prod.name}
                </p>
                <p className="text-xs font-medium text-[#5C504A] tabular-nums">
                  {formatBRL(prod.basePriceCents)} ·{' '}
                  <span className={prod.active ? 'text-[#1E6B52] font-semibold' : 'text-[#B45309] font-semibold'}>
                    {prod.active ? 'Visível na bio' : 'Pausado'}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleToggle(prod.id, prod.name, prod.active)}
                aria-label={`${prod.active ? 'Pausar' : 'Ativar'} ${prod.name}`}
                className={`min-h-[34px] px-3 rounded-[10px] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer ${
                  prod.active
                    ? 'bg-[#F5F0E8] hover:bg-[#1F1714] text-[#1F1714] hover:text-[#FEFCF9]'
                    : 'bg-[#1E6B52] hover:bg-[#185642] text-[#FEFCF9]'
                }`}
              >
                {prod.active ? (
                  <>
                    <Pause size={12} weight="fill" aria-hidden="true" />
                    <span>Pausar</span>
                  </>
                ) : (
                  <>
                    <Play size={12} weight="fill" aria-hidden="true" />
                    <span>Ativar</span>
                  </>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function OvenStatusTool({
  onCelebrate,
}: {
  onCelebrate: (next?: PitangaState) => void;
}) {
  const { orders, profile, updateProfile } = useConfeitaStore();

  const snap = useMemo(
    () => buildOvenStatusSnapshot(orders, profile),
    [orders, profile]
  );

  function adjustDailyLimit(delta: number) {
    const next = Math.max(1, Math.min(20, profile.dailyLimit + delta));
    if (next === profile.dailyLimit) return;
    updateProfile({ dailyLimit: next });
    const nextRatio = next > 0 ? snap.booked / next : 0;
    onCelebrate(nextRatio > 0.8 ? 'alert' : 'celebrating');
    sonnerToast(`Limite do forno atualizado para ${next} encomendas/dia.`);
  }

  return (
    <div
      data-testid="pitanga-tool-oven"
      className="rounded-[14px] bg-[#FFFFFF] border border-[#1F1714]/[0.1] confeita-card-surface p-3.5 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F1714]">
          <Fire
            size={15}
            weight="fill"
            className={snap.isHot ? 'text-[#B91C1C]' : 'text-[#C63B19]'}
            aria-hidden="true"
          />
          <span>Termômetro de Forno · Hoje</span>
        </span>
        <span
          className={`text-xs font-bold tabular-nums ${
            snap.isHot ? 'text-[#B91C1C]' : 'text-[#1E6B52]'
          }`}
        >
          {snap.booked}/{snap.limit} ({snap.percent}%)
        </span>
      </div>

      <div className="h-2 rounded-full bg-[#F5F0E8] overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            snap.isHot ? 'bg-[#B91C1C]' : 'bg-[#1E6B52]'
          }`}
          style={{ width: `${snap.percent}%` }}
        />
      </div>

      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-[10px] bg-[#FEFCF9] border border-[#1F1714]/[0.08] py-2 px-1">
          <p className="text-xs font-medium text-[#887B73]">Vagas livres</p>
          <p className="text-sm font-bold text-[#1F1714] tabular-nums">{snap.freeSlots}</p>
        </div>
        <div className="rounded-[10px] bg-[#FEFCF9] border border-[#1F1714]/[0.08] py-2 px-1">
          <p className="text-xs font-medium text-[#887B73]">Novos/Pix</p>
          <p className="text-sm font-bold text-[#B45309] tabular-nums">
            {snap.pendingConfirmations + snap.pendingPixChecks}
          </p>
        </div>
        <div className="rounded-[10px] bg-[#FEFCF9] border border-[#1F1714]/[0.08] py-2 px-1">
          <p className="text-xs font-medium text-[#887B73]">Em atraso</p>
          <p
            className={`text-sm font-bold tabular-nums ${
              snap.overdueCount > 0 ? 'text-[#B91C1C]' : 'text-[#1E6B52]'
            }`}
          >
            {snap.overdueCount}
          </p>
        </div>
      </div>

      {snap.isHot && (
        <p className="px-2.5 py-2 rounded-[10px] bg-[#FEE2E2] text-[#B91C1C] text-xs font-semibold flex items-center gap-1.5">
          <Warning size={14} weight="fill" className="shrink-0" aria-hidden="true" />
          <span>Forno acima de 80% hoje. Avalie manter ou reduzir novas vagas.</span>
        </p>
      )}

      <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#1F1714]/[0.07]">
        <span className="text-xs font-medium text-[#5C504A]">Ajustar limite diário:</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => adjustDailyLimit(-1)}
            aria-label="Diminuir limite diário do forno"
            className="w-8 h-8 rounded-[10px] border border-[#1F1714]/[0.12] bg-[#FEFCF9] hover:bg-[#F5F0E8] text-[#1F1714] inline-flex items-center justify-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer"
          >
            <Minus size={13} weight="bold" />
          </button>
          <span className="min-w-[44px] text-center text-xs font-bold tabular-nums text-[#1F1714]">
            {profile.dailyLimit}/dia
          </span>
          <button
            type="button"
            onClick={() => adjustDailyLimit(1)}
            aria-label="Aumentar limite diário do forno"
            className="w-8 h-8 rounded-[10px] border border-[#1F1714]/[0.12] bg-[#FEFCF9] hover:bg-[#F5F0E8] text-[#1F1714] inline-flex items-center justify-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer"
          >
            <Plus size={13} weight="bold" />
          </button>
        </div>
      </div>
    </div>
  );
}

function NewProductTool({
  onCelebrate,
  onCompleteNote,
}: {
  onCelebrate: (next?: PitangaState) => void;
  onCompleteNote?: (note: string) => void;
}) {
  const { upsertProduct } = useConfeitaStore();
  const [name, setName] = useState('');
  const [priceText, setPriceText] = useState('');
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [savedName, setSavedName] = useState<string | null>(null);

  function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    const created = buildQuickStoreProduct({
      name,
      priceText,
      category,
      description,
    });
    if (!created) {
      setError('Preencha o nome do doce e o preço (ex.: 145,00).');
      return;
    }
    upsertProduct(created);
    setSavedName(created.name);
    onCelebrate('celebrating');
    onCompleteNote?.(
      `${created.name} (${formatBRL(created.basePriceCents)}) já está ativo no seu cardápio e na vitrine.`
    );
  }

  if (savedName) {
    return (
      <div className="rounded-[14px] bg-[#E7F3EE] border border-[#1E6B52]/20 px-3.5 py-3 flex items-center gap-2 text-xs font-semibold text-[#1E6B52]">
        <Check size={15} weight="bold" aria-hidden="true" />
        <span>{savedName} publicado na vitrine.</span>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleCreate}
      data-testid="pitanga-tool-new-product"
      className="rounded-[14px] bg-[#FFFFFF] border border-[#1F1714]/[0.1] confeita-card-surface p-3.5 space-y-3"
    >
      <p className="text-xs font-semibold text-[#1F1714]">Novo item no cardápio</p>

      <div className="grid grid-cols-3 gap-2">
        <div className="col-span-2">
          <label htmlFor="pitanga-quick-prod-name" className="sr-only">
            Nome do doce
          </label>
          <input
            id="pitanga-quick-prod-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex.: Pavlova de Frutas Vermelhas"
            className="w-full min-h-[40px] px-3 rounded-[10px] bg-[#FEFCF9] border border-[#1F1714]/[0.14] text-xs text-[#1F1714] placeholder:text-[#887B73] focus:outline-none focus:ring-2 focus:ring-[#C92A4F] focus:border-transparent"
          />
        </div>
        <div>
          <label htmlFor="pitanga-quick-prod-price" className="sr-only">
            Preço base
          </label>
          <input
            id="pitanga-quick-prod-price"
            type="text"
            inputMode="decimal"
            value={priceText}
            onChange={(e) => setPriceText(e.target.value)}
            placeholder="R$ 148,00"
            className="w-full min-h-[40px] px-3 rounded-[10px] bg-[#FEFCF9] border border-[#1F1714]/[0.14] text-xs tabular-nums text-[#1F1714] placeholder:text-[#887B73] focus:outline-none focus:ring-2 focus:ring-[#C92A4F] focus:border-transparent"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {CATEGORIES.map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-2.5 py-1 rounded-[10px] text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer ${
                active
                  ? 'bg-[#1F1714] text-[#FEFCF9]'
                  : 'bg-[#F5F0E8] text-[#5C504A] hover:text-[#1F1714]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      <input
        aria-label="Descrição rápida do doce"
        type="text"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="Descrição curta (opcional)"
        className="w-full min-h-[38px] px-3 rounded-[10px] bg-[#FEFCF9] border border-[#1F1714]/[0.14] text-xs text-[#1F1714] placeholder:text-[#887B73] focus:outline-none focus:ring-2 focus:ring-[#C92A4F] focus:border-transparent"
      />

      {error && (
        <p role="alert" className="text-xs font-semibold text-[#B91C1C]">
          {error}
        </p>
      )}

      <button
        type="submit"
        className="w-full min-h-[40px] px-4 rounded-[10px] bg-[#C92A4F] hover:bg-[#AD2041] text-[#FEFCF9] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer"
      >
        <Plus size={14} weight="bold" aria-hidden="true" />
        <span>Salvar no cardápio agora</span>
      </button>
    </form>
  );
}

function WhatsAppMessageTool({
  onCelebrate,
}: {
  onCelebrate: (next?: PitangaState) => void;
}) {
  const { profile, orders, updateProfile } = useConfeitaStore();
  const [scenario, setScenario] = useState<WhatsAppScenario>('agenda-aberta');
  const [copied, setCopied] = useState(false);

  const sampleOrder = useMemo(
    () => orders.find((o) => o.status !== 'Cancelado') ?? null,
    [orders]
  );

  const storefrontUrl = useMemo(
    () => getStorefrontDisplayUrl(profile.slug),
    [profile.slug]
  );

  const message = useMemo(
    () => buildPitangaWhatsAppMessage(scenario, profile, storefrontUrl, sampleOrder),
    [scenario, profile, storefrontUrl, sampleOrder]
  );

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(message);
    } catch {
      // Fallback gracefully when clipboard permissions are restricted
    }
    setCopied(true);
    onCelebrate('celebrating');
    sonnerToast('Mensagem copiada. Pronta para colar no WhatsApp.');
    window.setTimeout(() => setCopied(false), 2400);
  }

  return (
    <div
      data-testid="pitanga-tool-whatsapp"
      className="rounded-[14px] bg-[#FFFFFF] border border-[#1F1714]/[0.1] confeita-card-surface p-3.5 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F1714]">
          <WhatsappLogo size={15} weight="fill" className="text-[#1E6B52]" aria-hidden="true" />
          <span>Mensagem pronta</span>
        </span>
        <button
          type="button"
          onClick={() => {
            const nextTone =
              profile.whatsappTone === 'carinhoso' ? 'direto' : 'carinhoso';
            updateProfile({ whatsappTone: nextTone });
            sonnerToast(
              `Tom alterado para ${nextTone === 'carinhoso' ? 'Carinhoso' : 'Direto'}.`
            );
          }}
          className="px-2.5 py-1 rounded-full bg-[#F5F0E8] hover:bg-[#EAE1D5] text-xs font-semibold text-[#1F1714] cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98]"
        >
          Tom: {profile.whatsappTone === 'carinhoso' ? 'Carinhoso' : 'Direto'}
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: 'agenda-aberta', label: 'Agenda aberta' },
            { id: 'cobranca-sinal', label: 'Cobrar sinal Pix' },
            { id: 'bolo-pronto', label: 'Bolo pronto' },
          ] as const
        ).map((item) => {
          const active = scenario === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setScenario(item.id)}
              className={`px-2.5 py-1 rounded-[10px] text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer ${
                active
                  ? 'bg-[#1F1714] text-[#FEFCF9]'
                  : 'bg-[#F5F0E8] text-[#5C504A] hover:text-[#1F1714]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="rounded-[10px] bg-[#FEFCF9] border border-[#1F1714]/[0.09] p-3 text-xs leading-relaxed text-[#1F1714] whitespace-pre-line">
        {message}
      </div>

      <button
        type="button"
        onClick={() => void handleCopy()}
        className="w-full min-h-[40px] px-4 rounded-[10px] bg-[#1F1714] hover:bg-[#332722] text-[#FEFCF9] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer"
      >
        {copied ? (
          <>
            <Check size={14} weight="bold" aria-hidden="true" />
            <span>Copiado para o WhatsApp</span>
          </>
        ) : (
          <>
            <Copy size={14} weight="bold" aria-hidden="true" />
            <span>Copiar mensagem</span>
          </>
        )}
      </button>
    </div>
  );
}
