import { useId, useRef, useState } from 'react';
import { Check, Copy, DownloadSimple, Sparkle } from '@phosphor-icons/react';
import {
  BENTO_FONT_STYLES,
  BENTO_FROSTING_OPTIONS,
  BENTO_INK_OPTIONS,
  BENTO_MAX_CHARS,
  formatBentoOrderSummary,
  getBentoFontStyle,
  getBentoFrosting,
  getContrastRatio,
  resolveEffectiveBentoInk,
  sanitizeBentoPhrase,
  splitBentoPhraseLines,
  type BentoCakeConfig,
} from '../../utils/bentoCake';

interface BentoCakeCustomizerProps {
  value: BentoCakeConfig;
  onChange: (next: BentoCakeConfig) => void;
  onToast?: (msg: string) => void;
}

export function BentoCakeCustomizer({
  value,
  onChange,
  onToast,
}: BentoCakeCustomizerProps) {
  const inputId = useId();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const frosting = getBentoFrosting(value.frostingId);
  const effectiveInk = resolveEffectiveBentoInk(value);
  const fontStyle = getBentoFontStyle(value.fontStyleId);
  const lines = splitBentoPhraseLines(value.phrase);
  const hasPhrase = lines.length > 0;
  const displayLines = hasPhrase ? lines : ['Sua frase', 'aqui...'];
  const contrastRatio = getContrastRatio(frosting.hex, effectiveInk.hex);
  const lowManualContrast = !value.useAutoInk && contrastRatio < 3.0;

  const fontSize =
    displayLines.length === 1 ? 18 : displayLines.length === 2 ? 15.5 : 13.5;
  const lineHeight = fontSize * 1.24;
  const startY = 122 - ((displayLines.length - 1) * lineHeight) / 2;

  function handleCopySummary() {
    const summary = formatBentoOrderSummary(value);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(summary).catch(() => {});
    }
    setCopiedSummary(true);
    onToast?.('Resumo da marmitinha copiado.');
    window.setTimeout(() => setCopiedSummary(false), 1800);
  }

  function handleDownloadPreview() {
    const svgEl = svgRef.current;
    if (!svgEl) return;
    try {
      const serializer = new XMLSerializer();
      const svgString = serializer.serializeToString(svgEl);
      const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 720;
        canvas.height = 720;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#F6F1E9';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const pngUrl = canvas.toDataURL('image/png');
          const link = document.createElement('a');
          link.href = pngUrl;
          link.download = 'previa-bento-cake.png';
          link.click();
          onToast?.('Prévia da marmitinha salva.');
        }
        URL.revokeObjectURL(url);
      };
      img.onerror = () => URL.revokeObjectURL(url);
      img.src = url;
    } catch {
      onToast?.('Não foi possível baixar a prévia agora.');
    }
  }

  // Generate 16 piping shell dots around the cake top rim
  const pipingShells = Array.from({ length: 16 }, (_, idx) => {
    const angle = (idx / 16) * Math.PI * 2;
    return {
      cx: 120 + Math.cos(angle) * 68,
      cy: 120 + Math.sin(angle) * 68,
    };
  });

  return (
    <section
      data-testid="bento-customizer"
      aria-label="Prévia da marmitinha ao vivo"
      className="rounded-[14px] bg-[#FFFFFF] border border-[#1F1714]/[0.1] confeita-card-surface p-4 space-y-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5">
          <Sparkle
            className="w-4 h-4 store-accent-text shrink-0"
            weight="duotone"
            aria-hidden="true"
          />
          <h3 className="text-xs font-bold text-[#1F1714]">
            Prévia da Marmitinha ao vivo
          </h3>
        </div>
        <span className="text-xs font-medium text-[#887B73] tabular-nums">
          {value.phrase.length}/{BENTO_MAX_CHARS}
        </span>
      </div>

      {/* Live Bento Clamshell SVG Preview */}
      <div className="rounded-[14px] bg-[#F6F1E9] border border-[#1F1714]/[0.07] py-4 px-3 flex flex-col items-center justify-center">
        <svg
          ref={svgRef}
          viewBox="0 0 240 240"
          className="w-[206px] h-[206px] sm:w-[220px] sm:h-[220px] drop-shadow-[0_12px_20px_rgba(31,23,20,0.12)]"
          role="img"
          aria-label={
            hasPhrase
              ? `Prévia do Bento Cake com cobertura ${frosting.label} e frase ${lines.join(' ')}`
              : `Prévia do Bento Cake com cobertura ${frosting.label}`
          }
        >
          <defs>
            <radialGradient id="bentoFrostingSheen" cx="38%" cy="32%" r="68%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.28" />
              <stop offset="65%" stopColor="#FFFFFF" stopOpacity="0.03" />
              <stop offset="100%" stopColor="#1F1714" stopOpacity="0.1" />
            </radialGradient>
            <radialGradient id="bentoBoxShadow" cx="50%" cy="54%" r="50%">
              <stop offset="72%" stopColor="#1F1714" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#1F1714" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Clamshell kraft/biodegradable marmita rim */}
          <rect
            x="14"
            y="14"
            width="212"
            height="212"
            rx="38"
            fill="#EFE7DB"
            stroke="#D6C8B4"
            strokeWidth="2"
          />
          <rect
            x="22"
            y="22"
            width="196"
            height="196"
            rx="31"
            fill="#FAF6EE"
            stroke="#E5D9C7"
            strokeWidth="1.5"
          />
          {/* Subtle waxed paper liner folds */}
          <path
            d="M36 42 L52 34 M204 42 L188 34 M36 198 L52 206 M204 198 L188 206"
            stroke="#DECDB7"
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.7"
          />

          {/* Soft cake contact shadow */}
          <circle cx="120" cy="124" r="80" fill="url(#bentoBoxShadow)" />

          {/* Round Bento Cake body */}
          <circle
            cx="120"
            cy="120"
            r="76"
            fill={frosting.hex}
            stroke={frosting.borderHex}
            strokeWidth="2"
          />

          {/* Subtle buttercream texture & swirl */}
          <circle cx="120" cy="120" r="75" fill="url(#bentoFrostingSheen)" />
          <path
            d="M74 96 C94 82, 146 82, 166 96"
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity="0.22"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M78 148 C100 160, 140 160, 162 148"
            fill="none"
            stroke="#1F1714"
            strokeOpacity="0.06"
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* Delicate buttercream piping border */}
          {pipingShells.map((dot, idx) => (
            <circle
              key={idx}
              cx={dot.cx}
              cy={dot.cy}
              r="5.5"
              fill={frosting.pipingHex}
              stroke={frosting.borderHex}
              strokeWidth="0.9"
            />
          ))}

          {/* Tiny decorative hearts/dots near top & bottom */}
          <circle cx="120" cy="69" r="2.2" fill={effectiveInk.hex} opacity="0.45" />
          <circle cx="112" cy="71" r="1.4" fill={effectiveInk.hex} opacity="0.32" />
          <circle cx="128" cy="71" r="1.4" fill={effectiveInk.hex} opacity="0.32" />
          <circle cx="120" cy="171" r="2" fill={effectiveInk.hex} opacity="0.38" />

          {/* Centered live lettering */}
          <text
            x="120"
            y={startY}
            textAnchor="middle"
            fill={effectiveInk.hex}
            opacity={hasPhrase ? 0.94 : 0.38}
            style={{
              fontFamily: fontStyle.svgFontFamily,
              fontWeight: fontStyle.svgFontWeight,
              fontStyle: fontStyle.svgFontStyle,
              fontSize: `${fontSize}px`,
              letterSpacing: fontStyle.svgLetterSpacing,
            }}
          >
            {displayLines.map((line, idx) => (
              <tspan key={idx} x="120" dy={idx === 0 ? 0 : lineHeight}>
                {line}
              </tspan>
            ))}
          </text>
        </svg>
      </div>

      {/* Phrase Input */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={inputId} className="text-xs font-semibold text-[#5C504A]">
            Frase na marmitinha
          </label>
          <span className="text-xs font-medium text-[#887B73]">
            Até 3 linhas
          </span>
        </div>
        <textarea
          id={inputId}
          data-testid="bento-phrase-input"
          rows={2}
          maxLength={BENTO_MAX_CHARS}
          value={value.phrase}
          onChange={(e) =>
            onChange({
              ...value,
              phrase: sanitizeBentoPhrase(e.target.value),
            })
          }
          placeholder="Ex: Parabéns, Ana!"
          className="w-full px-3.5 py-2 rounded-[10px] bg-[#FEFCF9] border border-[#1F1714]/[0.14] text-sm text-[#1F1714] placeholder:text-[#887B73] focus:outline-none focus:border-[#1F1714] focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 resize-none"
        />
      </div>

      {/* Frosting Color Selector */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#5C504A]">
            Cor da cobertura
          </span>
          <span className="text-xs font-semibold text-[#1F1714]">
            {frosting.label}
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {BENTO_FROSTING_OPTIONS.map((opt) => {
            const active = value.frostingId === opt.id;
            const checkDark = opt.id !== 'chocolate';
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                data-testid={`bento-frosting-${opt.id}`}
                onClick={() =>
                  onChange({
                    ...value,
                    frostingId: opt.id,
                  })
                }
                className={`min-h-[42px] px-3 sm:px-2 py-2 rounded-[10px] border text-xs font-semibold flex flex-row sm:flex-col items-center justify-start sm:justify-center gap-2 sm:gap-1 transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 ${
                  active
                    ? 'border-[#1F1714] bg-[#F6F1E9]'
                    : 'border-[#1F1714]/[0.1] bg-[#FFFFFF] hover:border-[#1F1714]/30'
                }`}
              >
                <span
                  className="w-5 h-5 rounded-full border flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: opt.hex,
                    borderColor: opt.borderHex,
                  }}
                >
                  {active && (
                    <Check
                      className={`w-3 h-3 ${checkDark ? 'text-[#1F1714]' : 'text-[#FEFCF9]'}`}
                      weight="bold"
                      aria-hidden="true"
                    />
                  )}
                </span>
                <span className="text-xs font-medium text-[#1F1714] whitespace-nowrap">
                  {opt.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Lettering Style + Writing Ink Contrast Toggle */}
      <div className="space-y-3">
        <div className="space-y-1.5">
          <span className="text-xs font-semibold text-[#5C504A]">
            Estilo da letra
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {BENTO_FONT_STYLES.map((st) => {
              const active = value.fontStyleId === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  aria-pressed={active}
                  data-testid={`bento-font-${st.id}`}
                  onClick={() =>
                    onChange({
                      ...value,
                      fontStyleId: st.id,
                    })
                  }
                  className={`min-h-[38px] px-2.5 rounded-[10px] border text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 ${
                    active
                      ? 'bg-[#1F1714] text-[#FEFCF9] border-[#1F1714]'
                      : 'bg-[#FFFFFF] text-[#5C504A] border-[#1F1714]/[0.1] hover:border-[#1F1714]/30 hover:text-[#1F1714]'
                  }`}
                >
                  {st.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#5C504A]">
              Cor da escrita
            </span>
            <button
              type="button"
              data-testid="bento-ink-mode-toggle"
              onClick={() =>
                onChange({
                  ...value,
                  useAutoInk: !value.useAutoInk,
                  inkId: value.useAutoInk ? effectiveInk.id : value.inkId,
                })
              }
              className="text-xs font-semibold store-accent-text hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 rounded-[10px] px-1"
            >
              {value.useAutoInk ? 'Escolher manualmente' : 'Voltar ao automático'}
            </button>
          </div>

          {value.useAutoInk ? (
            <div className="rounded-[10px] bg-[#F6F1E9]/85 border border-[#1F1714]/[0.07] px-3 py-2 flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-2 font-medium text-[#5C504A]">
                <span
                  className="w-3.5 h-3.5 rounded-full border border-[#1F1714]/20 shrink-0"
                  style={{ backgroundColor: effectiveInk.hex }}
                />
                <span>Automática: {effectiveInk.label}</span>
              </span>
              <span className="text-xs font-semibold text-[#1E6B52]">Bom contraste</span>
            </div>
          ) : (
            <div className="space-y-1.5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {BENTO_INK_OPTIONS.map((ink) => {
                  const active = value.inkId === ink.id;
                  const checkLight = ink.id !== 'creme';
                  return (
                    <button
                      key={ink.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        onChange({
                          ...value,
                          useAutoInk: false,
                          inkId: ink.id,
                        })
                      }
                      className={`min-h-[38px] px-2.5 rounded-[10px] border text-xs font-semibold inline-flex items-center justify-start sm:justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 ${
                        active
                          ? 'border-[#1F1714] bg-[#F6F1E9] text-[#1F1714]'
                          : 'border-[#1F1714]/[0.1] bg-[#FFFFFF] text-[#5C504A] hover:border-[#1F1714]/30'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-[#1F1714]/20 flex items-center justify-center shrink-0"
                        style={{ backgroundColor: ink.hex }}
                      >
                        {active && (
                          <Check
                            className={`w-2.5 h-2.5 ${checkLight ? 'text-[#FEFCF9]' : 'text-[#1F1714]'}`}
                            weight="bold"
                            aria-hidden="true"
                          />
                        )}
                      </span>
                      <span className="whitespace-nowrap">{ink.label}</span>
                    </button>
                  );
                })}
              </div>
              {lowManualContrast && (
                <p className="text-xs font-medium text-[#B45309]">
                  Essa combinação fica bem suave — o modo automático garante leitura mais nítida.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Subtle Copy Summary & Download Preview Actions */}
      <div className="pt-2.5 border-t border-[#1F1714]/[0.07] grid grid-cols-2 sm:flex sm:items-center sm:justify-end gap-2">
        <button
          type="button"
          onClick={handleCopySummary}
          className="min-h-[40px] px-3 rounded-[10px] bg-[#F6F1E9] hover:bg-[#EBE3D7] active:scale-[0.98] text-xs font-semibold text-[#1F1714] inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
        >
          {copiedSummary ? (
            <Check className="w-3.5 h-3.5 text-[#1E6B52]" weight="bold" aria-hidden="true" />
          ) : (
            <Copy className="w-3.5 h-3.5 text-[#5C504A]" aria-hidden="true" />
          )}
          <span>{copiedSummary ? 'Resumo copiado' : 'Copiar resumo'}</span>
        </button>
        <button
          type="button"
          onClick={handleDownloadPreview}
          className="min-h-[40px] px-3 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.12] hover:border-[#1F1714]/35 active:scale-[0.98] text-xs font-semibold text-[#1F1714] inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
        >
          <DownloadSimple className="w-3.5 h-3.5 text-[#5C504A]" aria-hidden="true" />
          <span>Baixar prévia</span>
        </button>
      </div>
    </section>
  );
}
