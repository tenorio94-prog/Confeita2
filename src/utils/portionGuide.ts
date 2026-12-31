export type PortionKind = 'cake' | 'bento' | 'sweets' | 'fallback';

export interface PortionGuideInfo {
  kind: PortionKind;
  yieldLabel: string;
  occasionLabel: string;
  /** Relative visual scale from 1 (mini/individual) to 4 (large celebration). */
  scale: 1 | 2 | 3 | 4;
  /** True when the size label was parsed with confidence. */
  confident: boolean;
}

function parsePtBrNumber(raw: string): number {
  const normalized = raw.replace(',', '.');
  const num = Number.parseFloat(normalized);
  return Number.isFinite(num) ? num : 0;
}

function classifySlices(slices: number): { occasion: string; scale: 1 | 2 | 3 | 4 } {
  if (slices <= 6) return { occasion: 'Ideal para presentear ou dividir a dois', scale: 1 };
  if (slices <= 12) return { occasion: 'Ideal para café ou encontro íntimo', scale: 2 };
  if (slices <= 22) return { occasion: 'Ideal para festa em casa', scale: 3 };
  return { occasion: 'Perfeito para comemoração grande', scale: 4 };
}

function classifySweetsUnits(units: number): { occasion: string; scale: 1 | 2 | 3 | 4 } {
  if (units <= 20) return { occasion: 'Perfeito para presentear', scale: 1 };
  if (units <= 55) return { occasion: 'Ideal para festa íntima em casa', scale: 2 };
  if (units <= 120) return { occasion: 'Ideal para mesa de festa média', scale: 3 };
  return { occasion: 'Perfeito para evento ou festa grande', scale: 4 };
}

/**
 * Interprets Brazilian bakery size labels (kg, g, fatias, unidades/cento, aro/cm, bento, P/M/G)
 * into a friendly portion guide with relative visual scale and safe fallback.
 */
export function analyzePortionSize(
  sizeLabel: string,
  productHint?: { name?: string; category?: string }
): PortionGuideInfo {
  const clean = (sizeLabel ?? '').trim();
  const lower = clean.toLowerCase();
  const stripAccents = (val: string) =>
    val
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  const hintText = stripAccents(`${productHint?.name ?? ''} ${productHint?.category ?? ''}`);
  const isBentoContext = /\bbento\b/.test(stripAccents(lower)) || /\bbento\b/.test(hintText);

  if (!clean) {
    return {
      kind: 'fallback',
      yieldLabel: 'Confirme o rendimento com a confeitaria',
      occasionLabel: 'Cada receita tem seu rendimento ideal',
      scale: 2,
      confident: false,
    };
  }

  // 1. Explicit sweets / units (e.g., "16 unidades", "Caixa 16", "50 unidades (meio cento)", "100 unidades (cento)")
  const unitsMatch = lower.match(/\b(\d{1,4})\s*(?:un(?:id(?:ades?)?)?|docinhos?|brigadeiros?)\b/);
  const boxMatch = lower.match(/\bcaixa\s*(?:com\s*)?(\d{1,3})\b/);
  const isMeioCento = /\bmeio\s+cento\b/.test(lower);
  const isCento = !isMeioCento && /\bcento\b/.test(lower);
  const isSweetsContext =
    Boolean(unitsMatch || boxMatch || isMeioCento || isCento) &&
    !isBentoContext &&
    !/\bkg\b|\bfatias?\b/.test(lower);

  if (isSweetsContext) {
    const qty = unitsMatch
      ? Number.parseInt(unitsMatch[1], 10)
      : boxMatch
        ? Number.parseInt(boxMatch[1], 10)
        : isMeioCento
          ? 50
          : 100;
    if (qty > 0 && qty <= 2000) {
      const { occasion, scale } = classifySweetsUnits(qty);
      const peopleMin = Math.max(2, Math.floor(qty / 5));
      const peopleMax = Math.max(peopleMin + 1, Math.ceil(qty / 3));
      const yieldLabel =
        qty <= 24
          ? `${qty} docinhos · rende ${peopleMin} a ${peopleMax} pessoas`
          : `${qty} unidades · serve cerca de ${peopleMin} a ${peopleMax} convidados`;
      return {
        kind: 'sweets',
        yieldLabel,
        occasionLabel: occasion,
        scale,
        confident: true,
      };
    }
  }

  // 2. Explicit slices (e.g., "15 fatias", "10 a 12 fatias", "14 fatias")
  const sliceRangeMatch = lower.match(/\b(\d{1,3})\s*(?:a|-|–)\s*(\d{1,3})\s*fatias?\b/);
  if (sliceRangeMatch) {
    const minS = Number.parseInt(sliceRangeMatch[1], 10);
    const maxS = Number.parseInt(sliceRangeMatch[2], 10);
    if (minS > 0 && maxS >= minS && maxS <= 200) {
      const { occasion, scale } = classifySlices(Math.round((minS + maxS) / 2));
      return {
        kind: isBentoContext ? 'bento' : 'cake',
        yieldLabel: `Rende ${minS} a ${maxS} fatias de festa`,
        occasionLabel: occasion,
        scale,
        confident: true,
      };
    }
  }

  const singleSliceMatch = lower.match(/\b(\d{1,3})\s*fatias?\b/);
  if (singleSliceMatch) {
    const s = Number.parseInt(singleSliceMatch[1], 10);
    if (s > 0 && s <= 200) {
      const minS = Math.max(1, s - (s >= 14 ? 2 : 1));
      const maxS = s + (s >= 14 ? 2 : 1);
      const { occasion, scale } = classifySlices(s);
      return {
        kind: isBentoContext ? 'bento' : 'cake',
        yieldLabel: `Rende cerca de ${minS} a ${maxS} fatias`,
        occasionLabel: occasion,
        scale,
        confident: true,
      };
    }
  }

  // 3. Explicit people count (e.g., "3 a 4 pessoas", "6 pessoas")
  const peopleRangeMatch = lower.match(/\b(\d{1,3})\s*(?:a|-|–)\s*(\d{1,3})\s*pessoas?\b/);
  if (peopleRangeMatch) {
    const minP = Number.parseInt(peopleRangeMatch[1], 10);
    const maxP = Number.parseInt(peopleRangeMatch[2], 10);
    if (minP > 0 && maxP >= minP && maxP <= 200) {
      const { occasion, scale } = classifySlices(Math.round((minP + maxP) / 2));
      return {
        kind: isBentoContext ? 'bento' : 'cake',
        yieldLabel: `Rende ${minP} a ${maxP} porções`,
        occasionLabel: isBentoContext ? 'Marmitinha perfeita para presentear' : occasion,
        scale: isBentoContext ? (maxP <= 4 ? 1 : 2) : scale,
        confident: true,
      };
    }
  }

  // 4. Weight in grams (e.g., "450 g", "650g + 4 brigadeiros")
  const gramsMatch = lower.match(/\b(\d{2,4})\s*g(?:ramas?)?\b/);
  if (gramsMatch) {
    const grams = Number.parseInt(gramsMatch[1], 10);
    if (grams >= 150 && grams <= 1500) {
      const hasBrigadeiros = /\bbrigadeiros?\b/.test(lower);
      if (isBentoContext || grams <= 750) {
        const minP = Math.max(2, Math.round(grams / 150));
        const maxP = minP + 2;
        return {
          kind: isBentoContext ? 'bento' : 'cake',
          yieldLabel: hasBrigadeiros
            ? `Rende ${minP} a ${maxP} porções + brigadeiros`
            : `Rende ${minP} a ${maxP} fatias pequenas`,
          occasionLabel:
            grams >= 600 ? 'Ótimo para presente caprichado' : 'Marmitinha perfeita para presentear',
          scale: grams >= 600 ? 2 : 1,
          confident: true,
        };
      }
      const approxSlices = Math.round(grams / 100);
      const { occasion, scale } = classifySlices(approxSlices);
      return {
        kind: 'cake',
        yieldLabel: `Rende ${Math.max(4, approxSlices - 2)} a ${approxSlices + 2} fatias`,
        occasionLabel: occasion,
        scale,
        confident: true,
      };
    }
  }

  // 5. Weight in kilograms (e.g., "1 kg", "1,5 kg", "2 kg", "3 kg")
  const kgMatch = lower.match(/\b(\d+(?:[.,]\d+)?)\s*kg\b/);
  if (kgMatch) {
    const kg = parsePtBrNumber(kgMatch[1]);
    if (kg >= 0.5 && kg <= 20) {
      const approxSlices = Math.round(kg * 10);
      const minS = Math.max(5, approxSlices - 2);
      const maxS = approxSlices + 2;
      const { occasion, scale } = classifySlices(approxSlices);
      return {
        kind: 'cake',
        yieldLabel: `Rende ${minS} a ${maxS} fatias de festa`,
        occasionLabel: occasion,
        scale,
        confident: true,
      };
    }
  }

  // 6. Pan diameter / aro (e.g., "aro 15", "18 cm", "24cm")
  const aroMatch = lower.match(/\b(?:aro\s*(\d{2})|(\d{2})\s*cm)\b/);
  if (aroMatch) {
    const cm = Number.parseInt(aroMatch[1] ?? aroMatch[2], 10);
    if (cm >= 10 && cm <= 40) {
      let minS = 10;
      let maxS = 12;
      let scale: 1 | 2 | 3 | 4 = 2;
      let occasion = 'Ideal para encontro em casa';
      if (cm <= 13) {
        minS = 4;
        maxS = 6;
        scale = 1;
        occasion = 'Ideal para presentear ou dividir a dois';
      } else if (cm <= 16) {
        minS = 10;
        maxS = 12;
        scale = 2;
        occasion = 'Ideal para café ou encontro íntimo';
      } else if (cm <= 20) {
        minS = 14;
        maxS = 18;
        scale = 3;
        occasion = 'Ideal para festa em casa';
      } else if (cm <= 25) {
        minS = 22;
        maxS = 28;
        scale = 4;
        occasion = 'Perfeito para comemoração média';
      } else {
        minS = 32;
        maxS = 40;
        scale = 4;
        occasion = 'Perfeito para festa grande';
      }
      return {
        kind: isBentoContext ? 'bento' : 'cake',
        yieldLabel: `Rende ${minS} a ${maxS} fatias de festa`,
        occasionLabel: occasion,
        scale,
        confident: true,
      };
    }
  }

  // 7. Standalone P / M / G / GG size codes (e.g. "P", "Tamanho M", "G (festa)")
  const letterMatch = clean.match(/^(?:tamanho\s+)?(PP|P|M|G|GG)\b/i);
  if (letterMatch) {
    const code = letterMatch[1].toUpperCase();
    if (code === 'PP' || code === 'P') {
      return {
        kind: isBentoContext ? 'bento' : 'cake',
        yieldLabel: 'Rende cerca de 8 a 10 fatias',
        occasionLabel: 'Ideal para encontro íntimo',
        scale: 1,
        confident: true,
      };
    }
    if (code === 'M') {
      return {
        kind: 'cake',
        yieldLabel: 'Rende cerca de 14 a 18 fatias',
        occasionLabel: 'Ideal para festa em casa',
        scale: 2,
        confident: true,
      };
    }
    if (code === 'G') {
      return {
        kind: 'cake',
        yieldLabel: 'Rende cerca de 22 a 28 fatias',
        occasionLabel: 'Perfeito para comemoração com amigos',
        scale: 3,
        confident: true,
      };
    }
    return {
      kind: 'cake',
      yieldLabel: 'Rende cerca de 32 a 40 fatias',
      occasionLabel: 'Perfeito para festa grande',
      scale: 4,
      confident: true,
    };
  }

  // 8. Safe fallback — never invent absurd yields
  return {
    kind: 'fallback',
    yieldLabel: 'Confirme o rendimento com a confeitaria',
    occasionLabel: 'Cada receita tem seu rendimento ideal',
    scale: 2,
    confident: false,
  };
}
