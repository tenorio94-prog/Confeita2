import { useEffect, useState } from 'react';
import {
  Check,
  DownloadSimple,
  InstagramLogo,
  ShareNetwork,
  X,
} from '@phosphor-icons/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useConfeitaStore } from '../../store/confeitaStore';
import {
  generateAvailabilityStoryBlob,
  type GeneratedStoryCard,
  type StoryTemplateId,
} from '../../utils/storyCardGenerator';

interface StoryCardModalProps {
  open: boolean;
  onClose: () => void;
}

const TEMPLATES: Array<{ id: StoryTemplateId; label: string }> = [
  { id: 'week', label: 'Vagas da semana' },
  { id: 'weekend', label: 'Últimas vagas do fim de semana' },
];

export function StoryCardModal({ open, onClose }: StoryCardModalProps) {
  const { profile, orders, todayIso, showToast } = useConfeitaStore();
  const prefersReducedMotion = useReducedMotion();

  const [template, setTemplate] = useState<StoryTemplateId>('week');
  const [card, setCard] = useState<GeneratedStoryCard | null>(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [downloaded, setDownloaded] = useState(false);
  const [canNativeShare, setCanNativeShare] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setGenerating(true);
    setError('');
    setDownloaded(false);

    void generateAvailabilityStoryBlob({
      profile,
      orders,
      todayIso,
      template,
    })
      .then((res) => {
        if (cancelled) return;
        setCard(res);
        try {
          const testFile = new File([res.blob], res.filename, { type: 'image/png' });
          const supported =
            typeof navigator !== 'undefined' &&
            typeof navigator.share === 'function' &&
            typeof navigator.canShare === 'function' &&
            navigator.canShare({ files: [testFile] });
          setCanNativeShare(Boolean(supported));
        } catch {
          setCanNativeShare(false);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Não conseguimos gerar a imagem agora.'
        );
      })
      .finally(() => {
        if (!cancelled) setGenerating(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, profile, orders, todayIso, template]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  function handleDownload() {
    if (!card) return;
    const url = URL.createObjectURL(card.blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = card.filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    setDownloaded(true);
    showToast('Story 9:16 baixado! Agora é só postar no Instagram ou WhatsApp.');
    window.setTimeout(() => setDownloaded(false), 2000);
  }

  async function handleNativeShare() {
    if (!card || typeof navigator === 'undefined' || !navigator.share) return;
    try {
      const file = new File([card.blob], card.filename, { type: 'image/png' });
      await navigator.share({
        title: `Vagas abertas — ${profile.atelierName}`,
        text: `Agenda aberta da ${profile.atelierName}! Peça direto pelo link da bio.`,
        files: [file],
      });
    } catch {
      // User dismissed native share sheet
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="story-modal-title"
          data-testid="story-card-modal"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#1F1714]/50 backdrop-blur-[2px]"
          />

          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.97, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 10 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-lg max-h-[92dvh] bg-[#FEFCF9] border border-[#1F1714]/[0.12] rounded-[18px] shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-5 sm:px-6 py-4 border-b border-[#1F1714]/[0.08] flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#C92A4F] inline-flex items-center gap-1.5">
                  <InstagramLogo className="w-3.5 h-3.5" weight="fill" aria-hidden="true" />
                  <span>Pronto para Stories (9:16)</span>
                </p>
                <h2
                  id="story-modal-title"
                  className="font-display text-xl font-bold text-[#1F1714] truncate"
                >
                  Criar Stories de vagas
                </h2>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar gerador de Stories"
                className="w-9 h-9 rounded-[10px] bg-[#F5F0E8] hover:bg-[#1F1714] active:scale-[0.98] text-[#5C504A] hover:text-[#FEFCF9] flex items-center justify-center transition-all cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
              >
                <X className="w-4 h-4" weight="bold" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-4">
              {/* Template Switcher */}
              <div
                role="tablist"
                aria-label="Modelo de Stories"
                className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 p-1 rounded-[14px] bg-[#F6F1E9] border border-[#1F1714]/[0.08]"
              >
                {TEMPLATES.map((tpl) => {
                  const active = template === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setTemplate(tpl.id)}
                      className={`min-h-[38px] px-3 rounded-[10px] text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 ${
                        active
                          ? 'bg-[#FFFFFF] text-[#1F1714] shadow-[0_1px_4px_rgba(31,23,20,0.1)]'
                          : 'text-[#5C504A] hover:text-[#1F1714]'
                      }`}
                    >
                      {tpl.label}
                    </button>
                  );
                })}
              </div>

              {/* 9:16 Crisp Preview */}
              <div className="flex justify-center">
                <div className="w-full max-w-[270px] aspect-[9/16] rounded-[14px] bg-[#F6F1E9] border border-[#1F1714]/[0.1] shadow-[0_14px_32px_-16px_rgba(31,23,20,0.3)] overflow-hidden flex items-center justify-center">
                  {generating && !card ? (
                    <p className="text-xs font-medium text-[#5C504A] px-4 text-center">
                      Desenhando seu card 9:16…
                    </p>
                  ) : error ? (
                    <p className="text-xs font-semibold text-[#B91C1C] px-4 text-center">
                      {error}
                    </p>
                  ) : card ? (
                    <img
                      src={card.dataUrl}
                      alt={`Prévia de Stories de vagas da ${profile.atelierName}`}
                      data-testid="story-card-preview-img"
                      className="w-full h-full object-cover"
                    />
                  ) : null}
                </div>
              </div>

              <p className="text-xs font-medium text-[#5C504A] text-center">
                Gerado com as vagas reais do seu Termômetro de Forno e a cor da sua vitrine.
              </p>
            </div>

            {/* Footer CTAs */}
            <div className="px-5 sm:px-6 py-4 bg-[#FEFCF9] border-t border-[#1F1714]/[0.08] flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={!card || generating}
                onClick={handleDownload}
                data-testid="story-download-btn"
                className="flex-1 min-h-[44px] px-4 rounded-[10px] bg-[#C92A4F] hover:bg-[#AD2041] active:scale-[0.98] disabled:opacity-50 text-[#FEFCF9] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
              >
                {downloaded ? (
                  <Check className="w-4 h-4" weight="bold" aria-hidden="true" />
                ) : (
                  <DownloadSimple className="w-4 h-4" weight="bold" aria-hidden="true" />
                )}
                <span>{downloaded ? 'Imagem baixada!' : 'Baixar imagem (9:16)'}</span>
              </button>

              {canNativeShare && (
                <button
                  type="button"
                  disabled={!card || generating}
                  onClick={() => void handleNativeShare()}
                  className="min-h-[44px] px-4 rounded-[10px] bg-[#1F1714] hover:bg-[#332722] active:scale-[0.98] disabled:opacity-50 text-[#FEFCF9] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                >
                  <ShareNetwork className="w-4 h-4" weight="bold" aria-hidden="true" />
                  <span>Compartilhar no Instagram / WhatsApp</span>
                </button>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
