import { useState, type FormEvent } from 'react';
import {
  ArrowSquareOut as ExternalLink,
  Check,
  Copy,
  Eye,
  EyeSlash as EyeOff,
  PencilSimple as Pencil,
  Plus,
  ShareNetwork as Share2,
  Trash as Trash2,
  X,
} from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { IMAGES, STORE_PALETTES } from '../../data/confeitaData';
import { useConfeitaStore } from '../../store/confeitaStore';
import { type StoreProduct } from '../../utils/appEngine';
import { getPublicAppOrigin, resolveBrandDomain } from '../../utils/brand';
import { formatBRL } from '../../utils/confeita';
import { useRouter } from '../../utils/router';
import { ResilientImage } from '../ResilientImage';

const PHOTO_OPTIONS = [
  { label: 'Bolo Morango', src: IMAGES.boloMorango },
  { label: 'Brigadeiros', src: IMAGES.brigadeirosBox },
  { label: 'Bento Cake', src: IMAGES.bentoCake },
  { label: 'Torta Pistache', src: IMAGES.tortaPistache },
];

const CATEGORIES = [
  'Bolos de festa',
  'Docinhos',
  'Presentes',
  'Tortas & sobremesas',
  'Sazonais',
];

export function LinkCatalogView() {
  const {
    profile,
    products,
    updateProfile,
    upsertProduct,
    toggleProductActive,
    deleteProduct,
    showToast,
  } = useConfeitaStore();
  const { navigate } = useRouter();

  const [copiedLink, setCopiedLink] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Product form state
  const [pName, setPName] = useState('');
  const [pCategory, setPCategory] = useState('Bolos de festa');
  const [pSubtitle, setPSubtitle] = useState('');
  const [pPriceReais, setPPriceReais] = useState('145,00');
  const [pImage, setPImage] = useState<string>(IMAGES.boloMorango);
  const [pSizesText, setPSizesText] = useState('1,5 kg (15 fatias), 2 kg (20 fatias)');
  const [pBattersText, setPBattersText] = useState('Baunilha amanteigada, Chocolate 50%');
  const [pFillingsText, setPFillingsText] = useState('Ninho com morangos, Brigadeiro belga');

  const storefrontPath = `/p/${profile.slug}`;
  const brandDomain = resolveBrandDomain();
  const fullStoreUrl = `${getPublicAppOrigin()}${storefrontPath}`;

  const activePalette =
    STORE_PALETTES.find((p) => p.id === profile.paletteId) ?? STORE_PALETTES[0];

  function handleCopyLink() {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(fullStoreUrl).catch(() => {});
    }
    setCopiedLink(true);
    showToast('Link da sua vitrine copiado!');
    window.setTimeout(() => setCopiedLink(false), 1800);
  }

  function openNewProduct() {
    setEditingId(null);
    setPName('');
    setPCategory('Bolos de festa');
    setPSubtitle('');
    setPPriceReais('145,00');
    setPImage(IMAGES.boloMorango);
    setPSizesText('1,5 kg (15 fatias), 2 kg (20 fatias)');
    setPBattersText('Baunilha amanteigada, Chocolate 50%');
    setPFillingsText('Ninho com morangos, Brigadeiro belga');
    setEditorOpen(true);
  }

  function openEditProduct(prod: StoreProduct) {
    setEditingId(prod.id);
    setPName(prod.name);
    setPCategory(prod.category);
    setPSubtitle(prod.subtitle);
    setPPriceReais((prod.basePriceCents / 100).toFixed(2).replace('.', ','));
    setPImage(prod.image);
    setPSizesText(prod.sizes.map((s) => s.label).join(', '));
    setPBattersText(prod.batters.join(', '));
    setPFillingsText(prod.fillings.join(', '));
    setEditorOpen(true);
  }

  function handleSaveProduct(e: FormEvent) {
    e.preventDefault();
    const numeric = Number.parseFloat(
      pPriceReais.replace(/[^\d,.-]/g, '').replace(',', '.')
    );
    const basePriceCents =
      Number.isFinite(numeric) && numeric > 0 ? Math.round(numeric * 100) : 10000;

    const sizesList = pSizesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((label, idx) => ({
        label,
        addCents: idx === 0 ? 0 : idx * 4500,
      }));

    const batters = pBattersText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const fillings = pFillingsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const existing = editingId ? products.find((p) => p.id === editingId) : null;

    upsertProduct({
      id: editingId ?? `prod-${Date.now()}`,
      name: pName.trim(),
      category: pCategory,
      subtitle: pSubtitle.trim() || 'Feito artesanalmente sob encomenda',
      basePriceCents,
      image: pImage,
      alt: `${pName.trim()} — ${profile.atelierName}`,
      active: existing ? existing.active : true,
      sizes: sizesList.length > 0 ? sizesList : [{ label: 'Tamanho padrão', addCents: 0 }],
      batters: batters.length > 0 ? batters : ['Massa da casa'],
      fillings: fillings.length > 0 ? fillings : ['Recheio tradicional'],
    });
    setEditorOpen(false);
  }

  const shareWhatsAppHref = `https://wa.me/?text=${encodeURIComponent(
    `Oi! Já dá para ver fotos, sabores e fazer sua encomenda da ${profile.atelierName} pelo nosso cardápio online: ${fullStoreUrl}`
  )}`;

  return (
    <div className="space-y-6">
      {/* Shareable Storefront Banner */}
      <section className="rounded-3xl bg-[#1F1714] text-[#FFFDF9] p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-[0_20px_50px_-24px_rgba(31,23,20,0.35)]">
        <div className="space-y-2 min-w-0">
          <p className="text-xs font-semibold text-[#F6C8D2]">
            Seu link pronto para a bio do Instagram
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-medium tracking-[-0.02em] truncate">
            {brandDomain}
            {storefrontPath}
          </h2>
          <p className="text-xs sm:text-sm text-[#FFFDF9]/75 max-w-xl">
            Cada pedido feito aqui cai direto na sua aba Agenda com data, recheios, alergias e o sinal do Pix calculado.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleCopyLink}
            className="min-h-[44px] px-5 rounded-full bg-[#FFFDF9] hover:bg-[#F3EDE4] text-[#1F1714] text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            {copiedLink ? (
              <Check className="w-4 h-4 text-[#1E6B52]" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
            <span>{copiedLink ? 'Link copiado' : 'Copiar link'}</span>
          </button>

          <button
            type="button"
            onClick={() => navigate(storefrontPath)}
            className="min-h-[44px] px-5 rounded-full bg-[#C92A4F] hover:bg-[#AD2041] text-[#FFFDF9] text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer shadow-[0_6px_18px_rgba(201,42,79,0.35)]"
          >
            <span>Abrir minha vitrine</span>
            <ExternalLink className="w-4 h-4" />
          </button>

          <a
            href={shareWhatsAppHref}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-4 rounded-full bg-[#FFFDF9]/12 hover:bg-[#FFFDF9]/20 text-[#FFFDF9] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>WhatsApp</span>
          </a>
        </div>
      </section>

      {/* Storefront Identity + Flavor Palette Swatches */}
      <section className="rounded-3xl bg-[#FFFDF9] border border-[#1F1714]/[0.09] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-xl font-medium text-[#1F1714]">
              Identidade da vitrine
            </h3>
            <p className="text-xs text-[#61554E]">
              As alterações aparecem na hora para suas clientes.
            </p>
          </div>
          <span
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold self-start sm:self-auto"
            style={{
              backgroundColor: activePalette.softHex,
              color: activePalette.accentHex,
            }}
          >
            <span
              className="w-2.5 h-2.5 rounded-full"
              style={{ backgroundColor: activePalette.accentHex }}
            />
            Tema da vitrine: {activePalette.label}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#61554E]">
              Nome da confeitaria
            </label>
            <input
              type="text"
              value={profile.atelierName}
              onChange={(e) => updateProfile({ atelierName: e.target.value })}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF7F2] border border-[#1F1714]/[0.12] text-sm text-[#1F1714] focus:outline-none focus:border-[#1F1714]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#61554E]">
              Instagram
            </label>
            <input
              type="text"
              value={profile.instagram}
              onChange={(e) => updateProfile({ instagram: e.target.value })}
              placeholder="@suaconfeitaria"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF7F2] border border-[#1F1714]/[0.12] text-sm text-[#1F1714] focus:outline-none focus:border-[#1F1714]"
            />
          </div>

          <div className="md:col-span-2 space-y-1.5">
            <label className="text-xs font-semibold text-[#61554E]">
              Apresentação curta no topo da loja
            </label>
            <textarea
              rows={2}
              value={profile.bio}
              onChange={(e) => updateProfile({ bio: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#1F1714]/[0.12] text-sm text-[#1F1714] focus:outline-none focus:border-[#1F1714]"
            />
          </div>
        </div>

        <div className="space-y-2.5 pt-2 border-t border-[#1F1714]/[0.08]">
          <p className="text-xs font-semibold text-[#61554E]">
            Paleta de sabor da vitrine (aplicada exclusivamente na loja da cliente)
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {STORE_PALETTES.map((pal) => {
              const selected = profile.paletteId === pal.id;
              return (
                <button
                  key={pal.id}
                  type="button"
                  onClick={() => updateProfile({ paletteId: pal.id })}
                  className={`min-h-[46px] px-3.5 rounded-2xl border flex items-center gap-2.5 transition-all cursor-pointer ${
                    selected
                      ? 'bg-[#1F1714] text-[#FFFDF9] border-[#1F1714]'
                      : 'bg-[#FAF7F2] text-[#1F1714] border-[#1F1714]/[0.1] hover:border-[#1F1714]/35'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full shrink-0 ring-2 ${
                      selected ? 'ring-[#FFFDF9]' : 'ring-[#1F1714]/15'
                    }`}
                    style={{ backgroundColor: pal.accentHex }}
                  />
                  <span className="text-xs font-semibold">{pal.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Catalog CRUD */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-xl font-medium text-[#1F1714]">
              Seu cardápio ({products.filter((p) => p.active).length} ativos de{' '}
              {products.length})
            </h3>
            <p className="text-xs text-[#61554E]">
              Pause itens fora de época ou edite preços e tamanhos em segundos.
            </p>
          </div>
          <button
            type="button"
            onClick={openNewProduct}
            className="min-h-[44px] px-5 rounded-full bg-[#C92A4F] hover:bg-[#AD2041] text-[#FFFDF9] text-xs font-semibold inline-flex items-center justify-center gap-2 shadow-[0_6px_18px_rgba(201,42,79,0.24)] cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Adicionar doce</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {products.map((prod) => (
            <article
              key={prod.id}
              className={`rounded-3xl bg-[#FFFDF9] border border-[#1F1714]/[0.09] p-4 flex gap-4 transition-opacity ${
                prod.active ? 'opacity-100' : 'opacity-65'
              }`}
            >
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden bg-[#F3EDE4] border border-[#1F1714]/[0.08] shrink-0">
                <ResilientImage
                  src={prod.image}
                  alt={prod.alt}
                  fallbackTitle={prod.name}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="flex-1 min-w-0 flex flex-col justify-between gap-2.5">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-[#8C7E75]">
                      {prod.category}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        prod.active
                          ? 'bg-[#E7F3EE] text-[#1E6B52]'
                          : 'bg-[#F3EDE4] text-[#61554E]'
                      }`}
                    >
                      {prod.active ? 'Na vitrine' : 'Pausado'}
                    </span>
                  </div>
                  <h4 className="font-display text-base font-medium text-[#1F1714] leading-snug">
                    {prod.name}
                  </h4>
                  <p className="text-sm font-bold text-[#1F1714] tabular-nums">
                    A partir de {formatBRL(prod.basePriceCents)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditProduct(prod)}
                    className="min-h-[36px] px-3 rounded-full bg-[#F3EDE4] hover:bg-[#1F1714] text-[#1F1714] hover:text-[#FFFDF9] text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Editar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleProductActive(prod.id)}
                    className="min-h-[36px] px-3 rounded-full bg-[#FAF7F2] border border-[#1F1714]/[0.1] text-[#61554E] hover:text-[#1F1714] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    {prod.active ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>Pausar</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>Ativar</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteProduct(prod.id)}
                    aria-label={`Remover ${prod.name}`}
                    className="min-h-[36px] px-2.5 rounded-full text-[#8C7E75] hover:bg-[#FEE2E2] hover:text-[#B91C1C] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Product Editor Modal */}
      <AnimatePresence>
        {editorOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-modal-title"
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setEditorOpen(false)}
              className="fixed inset-0 bg-[#1F1714]/45 backdrop-blur-[2px]"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 10 }}
              className="relative z-10 w-full max-w-lg max-h-[90vh] bg-[#FFFDF9] border border-[#1F1714]/[0.12] rounded-3xl shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="px-6 py-4 border-b border-[#1F1714]/[0.09] flex items-center justify-between">
                <h3
                  id="product-modal-title"
                  className="font-display text-2xl font-medium text-[#1F1714]"
                >
                  {editingId ? 'Editar doce' : 'Novo doce no cardápio'}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  aria-label="Fechar"
                  className="w-9 h-9 rounded-full bg-[#F3EDE4] text-[#61554E] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form
                onSubmit={handleSaveProduct}
                className="flex-1 overflow-y-auto px-6 py-5 space-y-4"
              >
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#61554E]">
                    Nome do doce *
                  </label>
                  <input
                    required
                    type="text"
                    value={pName}
                    onChange={(e) => setPName(e.target.value)}
                    placeholder="Ex: Bolo Red Velvet com Frutas Vermelhas"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF7F2] border border-[#1F1714]/[0.12] text-sm text-[#1F1714] focus:outline-none focus:border-[#1F1714]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#61554E]">
                      Categoria
                    </label>
                    <select
                      value={pCategory}
                      onChange={(e) => setPCategory(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF7F2] border border-[#1F1714]/[0.12] text-sm text-[#1F1714]"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#61554E]">
                      Preço inicial (R$) *
                    </label>
                    <input
                      required
                      type="text"
                      value={pPriceReais}
                      onChange={(e) => setPPriceReais(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF7F2] border border-[#1F1714]/[0.12] text-sm font-semibold tabular-nums text-[#1F1714]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#61554E]">
                    Descrição editorial
                  </label>
                  <input
                    type="text"
                    value={pSubtitle}
                    onChange={(e) => setPSubtitle(e.target.value)}
                    placeholder="Massa úmida, cream cheese leve e frutas frescas"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF7F2] border border-[#1F1714]/[0.12] text-sm text-[#1F1714]"
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="text-xs font-semibold text-[#61554E]">
                    Fotografia do cardápio
                  </span>
                  <div className="grid grid-cols-4 gap-2">
                    {PHOTO_OPTIONS.map((opt) => {
                      const active = pImage === opt.src;
                      return (
                        <button
                          key={opt.src}
                          type="button"
                          onClick={() => setPImage(opt.src)}
                          className={`rounded-xl overflow-hidden border-2 aspect-square cursor-pointer transition-all ${
                            active
                              ? 'border-[#C92A4F] ring-2 ring-[#C92A4F]/25'
                              : 'border-transparent opacity-75 hover:opacity-100'
                          }`}
                        >
                          <ResilientImage
                            src={opt.src}
                            alt={opt.label}
                            className="w-full h-full object-cover"
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#61554E]">
                    Tamanhos (separados por vírgula)
                  </label>
                  <input
                    type="text"
                    value={pSizesText}
                    onChange={(e) => setPSizesText(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#FAF7F2] border border-[#1F1714]/[0.12] text-xs text-[#1F1714]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#61554E]">
                      Massas
                    </label>
                    <input
                      type="text"
                      value={pBattersText}
                      onChange={(e) => setPBattersText(e.target.value)}
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#FAF7F2] border border-[#1F1714]/[0.12] text-xs text-[#1F1714]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#61554E]">
                      Recheios
                    </label>
                    <input
                      type="text"
                      value={pFillingsText}
                      onChange={(e) => setPFillingsText(e.target.value)}
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#FAF7F2] border border-[#1F1714]/[0.12] text-xs text-[#1F1714]"
                    />
                  </div>
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditorOpen(false)}
                    className="min-h-[44px] px-5 rounded-full bg-[#F3EDE4] text-[#61554E] text-xs font-semibold cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="min-h-[44px] px-6 rounded-full bg-[#C92A4F] hover:bg-[#AD2041] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                  >
                    Salvar no cardápio
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
