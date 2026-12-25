import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowSquareOut as ExternalLink,
  Calculator,
  Camera,
  CaretDown,
  Check,
  Copy,
  CopySimple,
  Eye,
  EyeSlash as EyeOff,
  InstagramLogo,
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
import {
  compressImageFileToDataUrl,
  estimateDataUrlBytes,
  formatFileSizeKb,
} from '../../utils/imageCompress';
import {
  calculateSuggestedPrice,
  parseBrlToCents,
  type PricingMultiplier,
} from '../../utils/pricingHelper';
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

interface LinkCatalogViewProps {
  onOpenStoryModal?: () => void;
}

export function LinkCatalogView({ onOpenStoryModal }: LinkCatalogViewProps) {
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
  const [pPhotoBytes, setPPhotoBytes] = useState<number | null>(null);
  const [compressingPhoto, setCompressingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [pSizesText, setPSizesText] = useState('1,5 kg (15 fatias), 2 kg (20 fatias)');
  const [pBattersText, setPBattersText] = useState('Baunilha amanteigada, Chocolate 50%');
  const [pFillingsText, setPFillingsText] = useState('Ninho com morangos, Brigadeiro belga');
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  // Optional collapsed pricing & profit mini-calculator state
  const [calcOpen, setCalcOpen] = useState(false);
  const [calcIngredients, setCalcIngredients] = useState('');
  const [calcPackaging, setCalcPackaging] = useState('');
  const [calcMultiplier, setCalcMultiplier] = useState<PricingMultiplier>(2.5);

  const calcResult = useMemo(
    () =>
      calculateSuggestedPrice({
        ingredientsCents: parseBrlToCents(calcIngredients),
        packagingCents: parseBrlToCents(calcPackaging),
        multiplier: calcMultiplier,
      }),
    [calcIngredients, calcPackaging, calcMultiplier]
  );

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
    showToast('Link da sua vitrine copiado.');
    window.setTimeout(() => setCopiedLink(false), 1800);
  }

  function resetPricingCalc() {
    setCalcOpen(false);
    setCalcIngredients('');
    setCalcPackaging('');
    setCalcMultiplier(2.5);
  }

  function openNewProduct() {
    setEditingId(null);
    setPName('');
    setPCategory('Bolos de festa');
    setPSubtitle('');
    setPPriceReais('145,00');
    setPImage(IMAGES.boloMorango);
    setPPhotoBytes(null);
    setPhotoError('');
    setPSizesText('1,5 kg (15 fatias), 2 kg (20 fatias)');
    setPBattersText('Baunilha amanteigada, Chocolate 50%');
    setPFillingsText('Ninho com morangos, Brigadeiro belga');
    resetPricingCalc();
    setEditorOpen(true);
  }

  function openEditProduct(prod: StoreProduct) {
    setEditingId(prod.id);
    setPName(prod.name);
    setPCategory(prod.category);
    setPSubtitle(prod.subtitle);
    setPPriceReais((prod.basePriceCents / 100).toFixed(2).replace('.', ','));
    setPImage(prod.image);
    setPPhotoBytes(
      prod.image.startsWith('data:image/') ? estimateDataUrlBytes(prod.image) : null
    );
    setPhotoError('');
    setPSizesText(prod.sizes.map((s) => s.label).join(', '));
    setPBattersText(prod.batters.join(', '));
    setPFillingsText(prod.fillings.join(', '));
    resetPricingCalc();
    setEditorOpen(true);
  }

  function openDuplicateProduct(prod: StoreProduct) {
    setEditingId(null);
    setPName(`${prod.name} (cópia)`);
    setPCategory(prod.category);
    setPSubtitle(prod.subtitle);
    setPPriceReais((prod.basePriceCents / 100).toFixed(2).replace('.', ','));
    setPImage(prod.image);
    setPPhotoBytes(
      prod.image.startsWith('data:image/') ? estimateDataUrlBytes(prod.image) : null
    );
    setPhotoError('');
    setPSizesText(prod.sizes.map((s) => s.label).join(', '));
    setPBattersText(prod.batters.join(', '));
    setPFillingsText(prod.fillings.join(', '));
    resetPricingCalc();
    setEditorOpen(true);
  }

  async function handlePhotoSelected(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    // Reset input value so selecting the same file again still triggers onChange
    e.target.value = '';
    if (!file) return;

    setCompressingPhoto(true);
    setPhotoError('');
    try {
      const compressed = await compressImageFileToDataUrl(file, {
        maxDimension: 840,
        quality: 0.82,
        maxBytes: 110 * 1024,
      });
      setPImage(compressed.dataUrl);
      setPPhotoBytes(compressed.bytes);
      showToast(`Foto otimizada (${formatFileSizeKb(compressed.bytes)}) e pronta pro cardápio.`);
    } catch (err) {
      setPhotoError(
        err instanceof Error
          ? err.message
          : 'Não conseguimos ler essa foto. Tente outra imagem.'
      );
    } finally {
      setCompressingPhoto(false);
    }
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
      subtitle: pSubtitle.trim() || 'Feito sob encomenda na nossa cozinha',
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
      <section className="rounded-[18px] bg-[#1F1714] text-[#FEFCF9] p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-[0_20px_50px_-24px_rgba(31,23,20,0.35)]">
        <div className="space-y-2 min-w-0">
          <p className="text-xs font-semibold text-[#F6C8D2]">
            Seu link pronto para a bio do Instagram
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.02em] truncate">
            {brandDomain}
            {storefrontPath}
          </h2>
          <p className="text-xs sm:text-sm font-medium text-[#FEFCF9]/75 max-w-xl">
            Cada encomenda feita aqui cai direto em Hoje na cozinha com data, recheios, alergias e sinal no Pix calculado.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleCopyLink}
            className="min-h-[44px] px-4 rounded-[10px] bg-[#FEFCF9] hover:bg-[#F5F0E8] active:scale-[0.98] text-[#1F1714] text-xs font-semibold inline-flex items-center gap-2 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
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
            className="min-h-[44px] px-4 rounded-[10px] bg-[#C92A4F] hover:bg-[#AD2041] active:scale-[0.98] text-[#FEFCF9] text-xs font-semibold inline-flex items-center gap-2 transition-all cursor-pointer shadow-[0_6px_18px_rgba(201,42,79,0.35)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
          >
            <span>Abrir minha vitrine</span>
            <ExternalLink className="w-4 h-4" />
          </button>

          {onOpenStoryModal && (
            <button
              type="button"
              onClick={onOpenStoryModal}
              data-testid="link-open-story-btn"
              className="min-h-[44px] px-4 rounded-[10px] bg-[#FEFCF9]/14 hover:bg-[#FEFCF9]/22 active:scale-[0.98] text-[#FEFCF9] text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
            >
              <InstagramLogo className="w-4 h-4 text-[#F6C8D2]" weight="fill" aria-hidden="true" />
              <span>Criar Stories de vagas</span>
            </button>
          )}

          <a
            href={shareWhatsAppHref}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-4 rounded-[10px] bg-[#FEFCF9]/12 hover:bg-[#FEFCF9]/20 active:scale-[0.98] text-[#FEFCF9] text-xs font-semibold inline-flex items-center gap-1.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>WhatsApp</span>
          </a>
        </div>
      </section>

      {/* Storefront Identity + Flavor Palette Swatches */}
      <section className="rounded-[18px] bg-[#FFFFFF] border border-[#1F1714]/[0.09] confeita-card-surface p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-xl font-bold text-[#1F1714]">
              Identidade da vitrine
            </h3>
            <p className="text-xs font-medium text-[#5C504A]">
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
            <label className="text-xs font-semibold text-[#5C504A]">
              Nome da confeitaria
            </label>
            <input
              type="text"
              value={profile.atelierName}
              onChange={(e) => updateProfile({ atelierName: e.target.value })}
              className="w-full min-h-[44px] px-3.5 rounded-[10px] bg-[#FEFCF9] border border-[#1F1714]/[0.12] text-sm text-[#1F1714] focus:outline-none focus:border-[#1F1714] focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#5C504A]">
              Instagram
            </label>
            <input
              type="text"
              value={profile.instagram}
              onChange={(e) => updateProfile({ instagram: e.target.value })}
              placeholder="@suaconfeitaria"
              className="w-full min-h-[44px] px-3.5 rounded-[10px] bg-[#FEFCF9] border border-[#1F1714]/[0.12] text-sm text-[#1F1714] focus:outline-none focus:border-[#1F1714] focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
            />
          </div>

          <div className="md:col-span-2 space-y-1.5">
            <label className="text-xs font-semibold text-[#5C504A]">
              Apresentação curta no topo da vitrine
            </label>
            <textarea
              rows={2}
              value={profile.bio}
              onChange={(e) => updateProfile({ bio: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-[10px] bg-[#FEFCF9] border border-[#1F1714]/[0.12] text-sm text-[#1F1714] focus:outline-none focus:border-[#1F1714] focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
            />
          </div>
        </div>

        <div className="space-y-2.5 pt-2 border-t border-[#1F1714]/[0.08]">
          <p className="text-xs font-semibold text-[#5C504A]">
            Cor da vitrine (aparece só na página da cliente)
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {STORE_PALETTES.map((pal) => {
              const selected = profile.paletteId === pal.id;
              return (
                <button
                  key={pal.id}
                  type="button"
                  onClick={() => updateProfile({ paletteId: pal.id })}
                  className={`min-h-[46px] px-3.5 rounded-[14px] border flex items-center gap-2.5 transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 ${
                    selected
                      ? 'bg-[#1F1714] text-[#FEFCF9] border-[#1F1714]'
                      : 'bg-[#FEFCF9] text-[#1F1714] border-[#1F1714]/[0.1] hover:border-[#1F1714]/35'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full shrink-0 ring-2 ${
                      selected ? 'ring-[#FEFCF9]' : 'ring-[#1F1714]/15'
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
            <h3 className="font-display text-xl font-bold text-[#1F1714]">
              Seu cardápio ({products.filter((p) => p.active).length} ativos de{' '}
              {products.length})
            </h3>
            <p className="text-xs font-medium text-[#5C504A]">
              Pause itens fora de época ou ajuste preços e tamanhos quando precisar.
            </p>
          </div>
          <button
            type="button"
            onClick={openNewProduct}
            className="min-h-[44px] px-5 rounded-[10px] bg-[#C92A4F] hover:bg-[#AD2041] active:scale-[0.98] text-[#FEFCF9] text-xs font-semibold inline-flex items-center justify-center gap-2 shadow-[0_6px_18px_rgba(201,42,79,0.24)] transition-all cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
          >
            <Plus className="w-4 h-4" />
            <span>Adicionar doce</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {products.map((prod) => (
            <article
              key={prod.id}
              className={`rounded-[18px] bg-[#FFFFFF] border border-[#1F1714]/[0.09] confeita-card-surface p-4 flex gap-4 transition-opacity ${
                prod.active ? 'opacity-100' : 'opacity-65'
              }`}
            >
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-[14px] overflow-hidden bg-[#F5F0E8] border border-[#1F1714]/[0.08] shrink-0">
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
                    <span className="text-xs font-medium text-[#887B73]">
                      {prod.category}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        prod.active
                          ? 'bg-[#E7F3EE] text-[#1E6B52]'
                          : 'bg-[#F5F0E8] text-[#5C504A]'
                      }`}
                    >
                      {prod.active ? 'Na vitrine' : 'Pausado'}
                    </span>
                  </div>
                  <h4 className="font-display text-base font-semibold text-[#1F1714] leading-snug">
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
                    className="min-h-[36px] px-3 rounded-[10px] bg-[#F5F0E8] hover:bg-[#1F1714] text-[#1F1714] hover:text-[#FEFCF9] text-xs font-semibold inline-flex items-center gap-1 transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Editar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openDuplicateProduct(prod)}
                    data-testid={`duplicate-product-${prod.id}`}
                    className="min-h-[36px] px-3 rounded-[10px] bg-[#FEFCF9] border border-[#1F1714]/[0.1] text-[#5C504A] hover:text-[#1F1714] hover:border-[#1F1714]/30 text-xs font-semibold inline-flex items-center gap-1 transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                  >
                    <CopySimple className="w-3.5 h-3.5" />
                    <span>Duplicar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleProductActive(prod.id)}
                    className="min-h-[36px] px-3 rounded-[10px] bg-[#FEFCF9] border border-[#1F1714]/[0.1] text-[#5C504A] hover:text-[#1F1714] active:scale-[0.98] text-xs font-semibold inline-flex items-center gap-1 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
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
                    className="min-h-[36px] w-9 rounded-[10px] text-[#887B73] hover:bg-[#FEE2E2] hover:text-[#B91C1C] active:scale-[0.98] inline-flex items-center justify-center transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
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
              className="relative z-10 w-full max-w-lg max-h-[90vh] bg-[#FEFCF9] border border-[#1F1714]/[0.12] rounded-[18px] shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="px-6 py-4 border-b border-[#1F1714]/[0.09] flex items-center justify-between">
                <h3
                  id="product-modal-title"
                  className="font-display text-2xl font-bold text-[#1F1714]"
                >
                  {editingId ? 'Editar doce' : 'Novo doce no cardápio'}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  aria-label="Fechar"
                  className="w-9 h-9 rounded-[10px] bg-[#F5F0E8] hover:bg-[#1F1714] active:scale-[0.98] text-[#5C504A] hover:text-[#FEFCF9] flex items-center justify-center transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form
                onSubmit={handleSaveProduct}
                className="flex-1 overflow-y-auto px-6 py-5 space-y-4"
              >
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#5C504A]">
                    Nome do doce *
                  </label>
                  <input
                    required
                    type="text"
                    value={pName}
                    onChange={(e) => setPName(e.target.value)}
                    placeholder="Ex: Bolo Red Velvet com Frutas Vermelhas"
                    className="w-full min-h-[44px] px-3.5 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.12] text-sm text-[#1F1714] focus:outline-none focus:border-[#1F1714] focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#5C504A]">
                      Categoria
                    </label>
                    <select
                      value={pCategory}
                      onChange={(e) => setPCategory(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.12] text-sm text-[#1F1714] focus:outline-none focus:border-[#1F1714] focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#5C504A]">
                      Preço inicial (R$) *
                    </label>
                    <input
                      required
                      type="text"
                      value={pPriceReais}
                      onChange={(e) => setPPriceReais(e.target.value)}
                      data-testid="product-price-input"
                      className="w-full min-h-[44px] px-3.5 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.12] text-sm font-semibold tabular-nums text-[#1F1714] focus:outline-none focus:border-[#1F1714] focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                    />
                  </div>
                </div>

                {/* Optional Collapsed-by-Default Cost & Profit Mini-Calculator */}
                <div className="rounded-[14px] bg-[#F5F0E8]/60 border border-[#1F1714]/[0.1] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setCalcOpen((prev) => !prev)}
                    aria-expanded={calcOpen}
                    data-testid="pricing-calc-toggle"
                    className="w-full min-h-[42px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold text-[#1F1714] hover:bg-[#F5F0E8] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-inset"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Calculator className="w-4 h-4 text-[#C92A4F]" weight="duotone" aria-hidden="true" />
                      <span>Calcular preço e lucro</span>
                    </span>
                    <CaretDown
                      className={`w-3.5 h-3.5 text-[#5C504A] transition-transform ${
                        calcOpen ? 'rotate-180' : ''
                      }`}
                      weight="bold"
                      aria-hidden="true"
                    />
                  </button>

                  {calcOpen && (
                    <div
                      data-testid="pricing-calc-panel"
                      className="px-3.5 pb-3.5 pt-2 border-t border-[#1F1714]/[0.08] space-y-3"
                    >
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <label
                            htmlFor="calc-ingredients-input"
                            className="text-xs font-medium text-[#5C504A]"
                          >
                            Ingredientes (R$)
                          </label>
                          <input
                            id="calc-ingredients-input"
                            data-testid="calc-ingredients-input"
                            type="text"
                            inputMode="decimal"
                            value={calcIngredients}
                            onChange={(e) => setCalcIngredients(e.target.value)}
                            placeholder="Ex: 42,00"
                            className="w-full min-h-[38px] px-3 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.12] text-xs font-semibold tabular-nums text-[#1F1714] focus:outline-none focus:border-[#1F1714] focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                          />
                        </div>
                        <div className="space-y-1">
                          <label
                            htmlFor="calc-packaging-input"
                            className="text-xs font-medium text-[#5C504A]"
                          >
                            Embalagem / topo (R$)
                          </label>
                          <input
                            id="calc-packaging-input"
                            data-testid="calc-packaging-input"
                            type="text"
                            inputMode="decimal"
                            value={calcPackaging}
                            onChange={(e) => setCalcPackaging(e.target.value)}
                            placeholder="Ex: 11,00"
                            className="w-full min-h-[38px] px-3 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.12] text-xs font-semibold tabular-nums text-[#1F1714] focus:outline-none focus:border-[#1F1714] focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <span className="text-xs font-medium text-[#5C504A]">
                          Margem sugerida (multiplicador)
                        </span>
                        <div className="grid grid-cols-3 gap-1.5">
                          {([2, 2.5, 3] as const).map((mult) => (
                            <button
                              key={mult}
                              type="button"
                              onClick={() => setCalcMultiplier(mult)}
                              className={`min-h-[36px] rounded-[10px] text-xs font-semibold tabular-nums transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 ${
                                calcMultiplier === mult
                                  ? 'bg-[#1F1714] text-[#FEFCF9]'
                                  : 'bg-[#FFFFFF] border border-[#1F1714]/[0.1] text-[#5C504A] hover:text-[#1F1714]'
                              }`}
                            >
                              {mult}x {mult === 2.5 ? '· Padrão' : ''}
                            </button>
                          ))}
                        </div>
                      </div>

                      {calcResult.suggestedPriceCents > 0 ? (
                        <div className="rounded-[14px] bg-[#E7F3EE]/65 border border-[#1E6B52]/20 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                          <div className="space-y-0.5 tabular-nums">
                            <p className="text-xs font-bold text-[#1E6B52]">
                              Sugerido: {formatBRL(calcResult.suggestedPriceCents)}
                            </p>
                            <p className="text-xs font-medium text-[#1F1714]/80">
                              Lucro líquido: <strong>{formatBRL(calcResult.netProfitCents)}</strong> ({calcResult.marginPercent}%)
                            </p>
                          </div>
                          <button
                            type="button"
                            data-testid="pricing-calc-apply-btn"
                            onClick={() => {
                              setPPriceReais(
                                (calcResult.suggestedPriceCents / 100).toFixed(2).replace('.', ',')
                              );
                              showToast(
                                `Preço preenchido com ${formatBRL(calcResult.suggestedPriceCents)}.`
                              );
                            }}
                            className="min-h-[36px] px-3.5 rounded-[10px] bg-[#1E6B52] hover:bg-[#16523F] text-[#FEFCF9] text-xs font-semibold whitespace-nowrap cursor-pointer shrink-0 transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                          >
                            Usar este preço
                          </button>
                        </div>
                      ) : (
                        <p className="text-xs font-medium text-[#5C504A]">
                          Coloca o custo aproximado dos ingredientes e da caixa pra ver o preço sugerido arredondado de R$ 5 em R$ 5.
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#5C504A]">
                    Descrição curta do item
                  </label>
                  <input
                    type="text"
                    value={pSubtitle}
                    onChange={(e) => setPSubtitle(e.target.value)}
                    placeholder="Massa úmida, cream cheese leve e frutas frescas"
                    className="w-full min-h-[44px] px-3.5 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.12] text-sm text-[#1F1714] focus:outline-none focus:border-[#1F1714] focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                  />
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#5C504A]">
                      Foto do cardápio
                    </span>
                    {pPhotoBytes !== null && (
                      <span
                        data-testid="product-photo-size-badge"
                        className="px-2.5 py-0.5 rounded-full bg-[#E7F3EE] text-[#1E6B52] text-xs font-semibold tabular-nums"
                      >
                        Otimizada · {formatFileSizeKb(pPhotoBytes)}
                      </span>
                    )}
                  </div>

                  {/* Tactile Camera / Gallery Uploader with Instant Preview */}
                  <div className="rounded-[14px] bg-[#F5F0E8]/60 border border-[#1F1714]/[0.1] p-3 flex items-center gap-3.5">
                    <div className="w-20 h-20 rounded-[10px] overflow-hidden bg-[#F5F0E8] border border-[#1F1714]/[0.08] shrink-0">
                      <ResilientImage
                        src={pImage}
                        alt={pName || 'Prévia da foto do doce'}
                        fallbackTitle={pName || 'Foto do doce'}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="flex-1 min-w-0 space-y-2">
                      <input
                        ref={photoInputRef}
                        type="file"
                        accept="image/*"
                        onChange={(e) => void handlePhotoSelected(e)}
                        data-testid="product-photo-upload-input"
                        className="sr-only"
                      />
                      <button
                        type="button"
                        disabled={compressingPhoto}
                        onClick={() => photoInputRef.current?.click()}
                        className="w-full min-h-[42px] px-3.5 rounded-[10px] bg-[#1F1714] hover:bg-[#332722] active:scale-[0.98] disabled:opacity-60 text-[#FEFCF9] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                      >
                        <Camera className="w-4 h-4 shrink-0" weight="bold" aria-hidden="true" />
                        <span>
                          {compressingPhoto
                            ? 'Otimizando foto…'
                            : 'Tirar foto ou escolher da galeria'}
                        </span>
                      </button>

                      <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#5C504A]">
                        <span>Leve e rápida pro celular (até 110 KB)</span>
                        {pImage.startsWith('data:image/') && (
                          <button
                            type="button"
                            onClick={() => {
                              setPImage(IMAGES.boloMorango);
                              setPPhotoBytes(null);
                              setPhotoError('');
                            }}
                            className="font-semibold text-[#B91C1C] hover:underline cursor-pointer shrink-0"
                          >
                            Remover
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {photoError && (
                    <p className="text-xs font-semibold text-[#B91C1C]">{photoError}</p>
                  )}

                  <div className="space-y-1">
                    <p className="text-xs font-medium text-[#887B73]">
                      Ou escolha uma foto pronta de exemplo:
                    </p>
                    <div className="grid grid-cols-4 gap-2">
                      {PHOTO_OPTIONS.map((opt) => {
                        const active = pImage === opt.src;
                        return (
                          <button
                            key={opt.src}
                            type="button"
                            onClick={() => {
                              setPImage(opt.src);
                              setPPhotoBytes(null);
                              setPhotoError('');
                            }}
                            className={`rounded-[10px] overflow-hidden border-2 aspect-square cursor-pointer transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 ${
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
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#5C504A]">
                    Tamanhos (separados por vírgula)
                  </label>
                  <input
                    type="text"
                    value={pSizesText}
                    onChange={(e) => setPSizesText(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.12] text-xs text-[#1F1714] focus:outline-none focus:border-[#1F1714] focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#5C504A]">
                      Massas
                    </label>
                    <input
                      type="text"
                      value={pBattersText}
                      onChange={(e) => setPBattersText(e.target.value)}
                      className="w-full min-h-[42px] px-3.5 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.12] text-xs text-[#1F1714] focus:outline-none focus:border-[#1F1714] focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#5C504A]">
                      Recheios
                    </label>
                    <input
                      type="text"
                      value={pFillingsText}
                      onChange={(e) => setPFillingsText(e.target.value)}
                      className="w-full min-h-[42px] px-3.5 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.12] text-xs text-[#1F1714] focus:outline-none focus:border-[#1F1714] focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                    />
                  </div>
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditorOpen(false)}
                    className="min-h-[44px] px-5 rounded-[10px] bg-[#F5F0E8] hover:bg-[#EBE3D7] active:scale-[0.98] text-[#5C504A] hover:text-[#1F1714] text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="min-h-[44px] px-6 rounded-[10px] bg-[#C92A4F] hover:bg-[#AD2041] active:scale-[0.98] text-[#FEFCF9] text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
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
