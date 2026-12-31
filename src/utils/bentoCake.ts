import type { StoreProduct } from './appEngine';

export const BENTO_MAX_CHARS = 28;
export const BENTO_MAX_LINES = 3;

export type BentoFrostingId = 'creme' | 'rosa' | 'pistache' | 'chocolate';
export type BentoInkId = 'espresso' | 'creme' | 'framboesa' | 'caramelo';
export type BentoFontStyleId = 'manuscrita' | 'delicada' | 'divertida';

export interface BentoFrostingOption {
  id: BentoFrostingId;
  label: string;
  hex: string;
  pipingHex: string;
  borderHex: string;
  autoInkId: BentoInkId;
}

export interface BentoInkOption {
  id: BentoInkId;
  label: string;
  hex: string;
}

export interface BentoFontStyleOption {
  id: BentoFontStyleId;
  label: string;
  svgFontFamily: string;
  svgFontWeight: string;
  svgFontStyle: string;
  svgLetterSpacing: string;
}

export interface BentoCakeConfig {
  phrase: string;
  frostingId: BentoFrostingId;
  useAutoInk: boolean;
  inkId: BentoInkId;
  fontStyleId: BentoFontStyleId;
}

export const BENTO_FROSTING_OPTIONS: BentoFrostingOption[] = [
  {
    id: 'creme',
    label: 'Creme',
    hex: '#FFF8EE',
    pipingHex: '#F7EBD8',
    borderHex: '#E4D6C2',
    autoInkId: 'espresso',
  },
  {
    id: 'rosa',
    label: 'Rosa morango',
    hex: '#F8C8D4',
    pipingHex: '#F3B4C5',
    borderHex: '#E29CB0',
    autoInkId: 'espresso',
  },
  {
    id: 'pistache',
    label: 'Pistache',
    hex: '#CFE1C5',
    pipingHex: '#BBD3AE',
    borderHex: '#A6C296',
    autoInkId: 'espresso',
  },
  {
    id: 'chocolate',
    label: 'Chocolate',
    hex: '#5C3B2E',
    pipingHex: '#6F493A',
    borderHex: '#432A20',
    autoInkId: 'creme',
  },
];

export const BENTO_INK_OPTIONS: BentoInkOption[] = [
  { id: 'espresso', label: 'Marrom escuro', hex: '#2B1B15' },
  { id: 'creme', label: 'Creme claro', hex: '#FFF9F0' },
  { id: 'framboesa', label: 'Framboesa', hex: '#B42043' },
  { id: 'caramelo', label: 'Caramelo', hex: '#8C4D14' },
];

export const BENTO_FONT_STYLES: BentoFontStyleOption[] = [
  {
    id: 'manuscrita',
    label: 'Manuscrita',
    svgFontFamily: '"Fraunces", Georgia, serif',
    svgFontWeight: '500',
    svgFontStyle: 'italic',
    svgLetterSpacing: '-0.01em',
  },
  {
    id: 'delicada',
    label: 'Delicada',
    svgFontFamily: '"Fraunces", Georgia, serif',
    svgFontWeight: '400',
    svgFontStyle: 'normal',
    svgLetterSpacing: '0.03em',
  },
  {
    id: 'divertida',
    label: 'Divertida',
    svgFontFamily: '"Plus Jakarta Sans", -apple-system, sans-serif',
    svgFontWeight: '700',
    svgFontStyle: 'normal',
    svgLetterSpacing: '0.01em',
  },
];

export const DEFAULT_BENTO_CONFIG: BentoCakeConfig = {
  phrase: '',
  frostingId: 'creme',
  useAutoInk: true,
  inkId: 'espresso',
  fontStyleId: 'manuscrita',
};

export function isBentoCustomizableProduct(
  product: Pick<StoreProduct, 'name' | 'category' | 'allowCustomPhrase'> | null | undefined
): boolean {
  if (!product) return false;
  if (typeof product.allowCustomPhrase === 'boolean') {
    return product.allowCustomPhrase;
  }
  const normalize = (val: string) =>
    val
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  return /\bbento\b/.test(normalize(product.name)) || /\bbento\b/.test(normalize(product.category));
}

export function getBentoFrosting(id: BentoFrostingId): BentoFrostingOption {
  return BENTO_FROSTING_OPTIONS.find((f) => f.id === id) ?? BENTO_FROSTING_OPTIONS[0];
}

export function getBentoInk(id: BentoInkId): BentoInkOption {
  return BENTO_INK_OPTIONS.find((i) => i.id === id) ?? BENTO_INK_OPTIONS[0];
}

export function getBentoFontStyle(id: BentoFontStyleId): BentoFontStyleOption {
  return BENTO_FONT_STYLES.find((s) => s.id === id) ?? BENTO_FONT_STYLES[0];
}

export function resolveEffectiveBentoInk(config: Pick<BentoCakeConfig, 'frostingId' | 'useAutoInk' | 'inkId'>): BentoInkOption {
  if (config.useAutoInk) {
    const frosting = getBentoFrosting(config.frostingId);
    return getBentoInk(frosting.autoInkId);
  }
  return getBentoInk(config.inkId);
}

function hexToRelativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 0.5;
  const r = Number.parseInt(clean.slice(0, 2), 16) / 255;
  const g = Number.parseInt(clean.slice(2, 4), 16) / 255;
  const b = Number.parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const l1 = hexToRelativeLuminance(hexA);
  const l2 = hexToRelativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function sanitizeBentoPhrase(raw: string): string {
  const normalizedNewlines = raw.replace(/\r\n?/g, '\n');
  const limitedLines = normalizedNewlines
    .split('\n')
    .slice(0, BENTO_MAX_LINES)
    .join('\n');
  return limitedLines.slice(0, BENTO_MAX_CHARS);
}

/**
 * Splits a short Bento Cake phrase into up to 3 visually balanced lines for the round SVG top.
 */
export function splitBentoPhraseLines(rawPhrase: string): string[] {
  const clean = sanitizeBentoPhrase(rawPhrase).trim();
  if (!clean) return [];

  const manualLines = clean
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  if (manualLines.length > 1) {
    return manualLines.slice(0, BENTO_MAX_LINES);
  }

  const single = manualLines[0] ?? '';
  if (single.length <= 12) {
    return [single];
  }

  const words = single.split(/\s+/).filter(Boolean);
  if (words.length <= 1) {
    // Long single word without spaces: break cleanly across up to 3 slices
    const chunk = Math.ceil(single.length / Math.min(BENTO_MAX_LINES, Math.ceil(single.length / 10)));
    const slices: string[] = [];
    for (let i = 0; i < single.length && slices.length < BENTO_MAX_LINES; i += chunk) {
      slices.push(single.slice(i, i + chunk));
    }
    return slices;
  }

  const maxLineChars = single.length > 21 ? 11 : 13;
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
      continue;
    }
    if (`${current} ${word}`.length <= maxLineChars || lines.length === BENTO_MAX_LINES - 1) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);

  return lines.slice(0, BENTO_MAX_LINES);
}

export function formatBentoOrderSummary(config: BentoCakeConfig): string {
  const phrase = sanitizeBentoPhrase(config.phrase).replace(/\n+/g, ' / ').trim();
  const frosting = getBentoFrosting(config.frostingId);
  const ink = resolveEffectiveBentoInk(config);
  const style = getBentoFontStyle(config.fontStyleId);

  if (!phrase) {
    return `Bento: sem frase · Cobertura ${frosting.label}`;
  }
  return `Bento: "${phrase}" · Cobertura ${frosting.label} · Escrita ${ink.label} (${style.label})`;
}

/**
 * Combines Bento Cake personalization with customer notes cleanly, avoiding duplicate prefixes
 * and never injecting allergy keywords.
 */
export function mergeBentoIntoNotes(
  config: BentoCakeConfig,
  userNotes: string,
  includeWhenEmpty = false
): string {
  const phrase = sanitizeBentoPhrase(config.phrase).trim();
  const cleanNotes = userNotes.trim();
  const isCustomDecor =
    phrase.length > 0 ||
    config.frostingId !== DEFAULT_BENTO_CONFIG.frostingId ||
    !config.useAutoInk ||
    config.fontStyleId !== DEFAULT_BENTO_CONFIG.fontStyleId;

  if (!includeWhenEmpty && !isCustomDecor) {
    return cleanNotes;
  }

  const summary = formatBentoOrderSummary(config);
  if (!cleanNotes) return summary;
  return `${summary}\n${cleanNotes}`;
}
