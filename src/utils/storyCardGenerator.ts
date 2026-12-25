import { STORE_PALETTES } from '../data/confeitaData';
import {
  addDaysIso,
  computeDayCapacity,
  formatShortDateParts,
  type AppOrder,
  type AtelierProfile,
  type DayCapacityInfo,
} from './appEngine';
import { getStorefrontDisplayUrl } from './brand';

export type StoryTemplateId = 'week' | 'weekend';

export interface StoryAvailabilitySlot {
  iso: string;
  weekday: string;
  shortSlash: string;
  cap: DayCapacityInfo;
  statusLabel: string;
  tone: 'open' | 'last' | 'full' | 'closed';
}

export interface GeneratedStoryCard {
  blob: Blob;
  dataUrl: string;
  filename: string;
  slots: StoryAvailabilitySlot[];
}

export function buildStoryAvailabilitySlots(
  orders: AppOrder[],
  profile: AtelierProfile,
  todayIso: string,
  template: StoryTemplateId
): StoryAvailabilitySlot[] {
  const candidates = Array.from({ length: 10 }, (_, idx) => {
    const iso = addDaysIso(todayIso, idx);
    const cap = computeDayCapacity(iso, orders, profile);
    const parts = formatShortDateParts(iso);
    const d = new Date(`${iso}T12:00:00`);
    const weekdayIdx = d.getDay(); // 0=Dom, 5=Sex, 6=Sab
    return { iso, cap, parts, weekdayIdx };
  });

  let picked = candidates;
  if (template === 'weekend') {
    const weekendOnly = candidates.filter(
      (c) => c.weekdayIdx === 5 || c.weekdayIdx === 6 || c.weekdayIdx === 0
    );
    picked = weekendOnly.length >= 3 ? weekendOnly.slice(0, 4) : candidates.slice(0, 4);
  } else {
    // Prefer upcoming 4 days (starting today, skipping closed-only if there are plenty of open days, but keeping at least 4 sequential days)
    picked = candidates.slice(0, 4);
  }

  return picked.map(({ iso, cap, parts }) => {
    if (cap.closed) {
      return {
        iso,
        weekday: parts.weekday,
        shortSlash: parts.shortSlash,
        cap,
        statusLabel: 'Folga',
        tone: 'closed' as const,
      };
    }
    if (cap.full || cap.remaining === 0) {
      return {
        iso,
        weekday: parts.weekday,
        shortSlash: parts.shortSlash,
        cap,
        statusLabel: 'Lotado',
        tone: 'full' as const,
      };
    }
    if (cap.remaining === 1) {
      return {
        iso,
        weekday: parts.weekday,
        shortSlash: parts.shortSlash,
        cap,
        statusLabel: 'Última vaga!',
        tone: 'last' as const,
      };
    }
    return {
      iso,
      weekday: parts.weekday,
      shortSlash: parts.shortSlash,
      cap,
      statusLabel: `${cap.remaining} vagas`,
      tone: 'open' as const,
    };
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length >= maxLines - 1) {
        const remaining = [current, ...words.slice(i + 1)].join(' ');
        current = remaining;
        break;
      }
    }
  }
  lines.push(current);
  return lines.slice(0, maxLines);
}

/**
 * Generates an editorial 1080x1920 (9:16) Instagram Stories availability PNG completely client-side.
 */
export async function generateAvailabilityStoryBlob(params: {
  profile: AtelierProfile;
  orders: AppOrder[];
  todayIso: string;
  template: StoryTemplateId;
}): Promise<GeneratedStoryCard> {
  const { profile, orders, todayIso, template } = params;
  const palette =
    STORE_PALETTES.find((p) => p.id === profile.paletteId) ?? STORE_PALETTES[0];
  const slots = buildStoryAvailabilitySlots(orders, profile, todayIso, template);
  const displayUrl = getStorefrontDisplayUrl(profile.slug);

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready.catch(() => {});
  }

  const width = 1080;
  const height = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D não disponível neste navegador.');
  }

  // 1. Warm porcelain paper background
  ctx.fillStyle = '#FEFCF9';
  ctx.fillRect(0, 0, width, height);

  // Subtle sand editorial mat
  ctx.fillStyle = '#F6F1E9';
  drawRoundedRect(ctx, 44, 44, width - 88, height - 88, 56);
  ctx.fill();

  // Inner porcelain editorial sheet
  ctx.fillStyle = '#FEFCF9';
  drawRoundedRect(ctx, 72, 72, width - 144, height - 144, 44);
  ctx.fill();
  ctx.strokeStyle = 'rgba(31, 23, 20, 0.09)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Top palette accent bar inside sheet
  ctx.fillStyle = palette.accentHex;
  drawRoundedRect(ctx, 132, 136, width - 264, 10, 5);
  ctx.fill();

  // 2. Editorial badge ("Agenda aberta" or "Últimas vagas")
  const badgeText =
    template === 'weekend' ? 'ÚLTIMAS VAGAS DO FIM DE SEMANA' : 'AGENDA ABERTA';
  ctx.font = '700 28px "Plus Jakarta Sans", -apple-system, sans-serif';
  const badgeWidth = Math.min(width - 264, ctx.measureText(badgeText).width + 76);
  const badgeX = (width - badgeWidth) / 2;
  const badgeY = 196;

  ctx.fillStyle = palette.softHex;
  drawRoundedRect(ctx, badgeX, badgeY, badgeWidth, 68, 34);
  ctx.fill();

  ctx.fillStyle = palette.accentHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, width / 2, badgeY + 35);

  // 3. Atelier name (Fraunces serif)
  ctx.fillStyle = '#1F1714';
  ctx.font = '700 78px "Fraunces", Georgia, serif';
  const titleLines = wrapTextLines(ctx, profile.atelierName || 'Minha Confeitaria', width - 240, 2);
  let cursorY = 352;
  for (const line of titleLines) {
    ctx.fillText(line, width / 2, cursorY);
    cursorY += 92;
  }

  // Subtitle / Instagram
  ctx.fillStyle = '#5C504A';
  ctx.font = '500 32px "Plus Jakarta Sans", -apple-system, sans-serif';
  const subLine =
    template === 'weekend'
      ? 'Garanta sua encomenda antes que o forno lote'
      : 'Confira as vagas disponíveis na nossa cozinha';
  ctx.fillText(subLine, width / 2, cursorY + 12);
  cursorY += 76;

  if (profile.instagram?.trim()) {
    ctx.fillStyle = palette.accentHex;
    ctx.font = '600 30px "Plus Jakarta Sans", -apple-system, sans-serif';
    ctx.fillText(profile.instagram.trim(), width / 2, cursorY);
    cursorY += 56;
  }

  // Hairline divider
  ctx.strokeStyle = 'rgba(31, 23, 20, 0.09)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(152, cursorY + 14);
  ctx.lineTo(width - 152, cursorY + 14);
  ctx.stroke();

  // 4. Availability slots block (3–4 days)
  const cardX = 132;
  const cardW = width - 264;
  const cardH = 166;
  const cardGap = 28;
  let slotY = cursorY + 64;

  for (const slot of slots) {
    // Card container
    ctx.fillStyle = slot.tone === 'closed' ? '#F5F0E8' : '#FFFFFF';
    drawRoundedRect(ctx, cardX, slotY, cardW, cardH, 30);
    ctx.fill();
    ctx.strokeStyle =
      slot.tone === 'last'
        ? 'rgba(180, 83, 9, 0.28)'
        : slot.tone === 'full'
          ? 'rgba(185, 28, 28, 0.18)'
          : 'rgba(31, 23, 20, 0.09)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Left text: Weekday + Date
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#1F1714';
    ctx.font = '700 44px "Fraunces", Georgia, serif';
    ctx.fillText(`${slot.weekday} · ${slot.shortSlash}`, cardX + 42, slotY + 64);

    // Sub-caption: capacity progress or closed note
    ctx.fillStyle = '#5C504A';
    ctx.font = '500 26px "Plus Jakarta Sans", -apple-system, sans-serif';
    const capacityHint =
      slot.tone === 'closed'
        ? 'Dia de descanso do forno'
        : slot.tone === 'full'
          ? 'Todas as vagas preenchidas'
          : `${slot.cap.booked} de ${slot.cap.limit} vagas reservadas`;
    ctx.fillText(capacityHint, cardX + 42, slotY + 118);

    // Right status pill
    const pillBg =
      slot.tone === 'open'
        ? '#E7F3EE'
        : slot.tone === 'last'
          ? '#FEF3C7'
          : slot.tone === 'full'
            ? '#FEE2E2'
            : '#EBE3D7';
    const pillText =
      slot.tone === 'open'
        ? '#1E6B52'
        : slot.tone === 'last'
          ? '#B45309'
          : slot.tone === 'full'
            ? '#B91C1C'
            : '#5C504A';

    ctx.font = '700 30px "Plus Jakarta Sans", -apple-system, sans-serif';
    const statusW = Math.max(176, ctx.measureText(slot.statusLabel).width + 52);
    const pillX = cardX + cardW - statusW - 38;
    const pillY = slotY + 34;

    ctx.fillStyle = pillBg;
    drawRoundedRect(ctx, pillX, pillY, statusW, 62, 31);
    ctx.fill();

    ctx.fillStyle = pillText;
    ctx.textAlign = 'center';
    ctx.fillText(slot.statusLabel, pillX + statusW / 2, pillY + 32);

    // Subtle progress track on right bottom
    if (slot.tone !== 'closed') {
      const barW = statusW;
      const barX = pillX;
      const barY = slotY + 114;
      ctx.fillStyle = '#F0E9DD';
      drawRoundedRect(ctx, barX, barY, barW, 12, 6);
      ctx.fill();

      const fillRatio = Math.min(1, slot.cap.booked / Math.max(1, slot.cap.limit));
      if (fillRatio > 0) {
        ctx.fillStyle =
          slot.tone === 'full'
            ? '#C92A4F'
            : slot.tone === 'last'
              ? '#B45309'
              : '#1E6B52';
        drawRoundedRect(ctx, barX, barY, Math.max(18, barW * fillRatio), 12, 6);
        ctx.fill();
      }
    }

    slotY += cardH + cardGap;
  }

  // 5. Editorial Footer CTA ("Peça direto pelo link da bio")
  const footerBoxY = 1520;
  ctx.fillStyle = '#1F1714';
  drawRoundedRect(ctx, 132, footerBoxY, width - 264, 210, 34);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#F6C8D2';
  ctx.font = '600 28px "Plus Jakarta Sans", -apple-system, sans-serif';
  ctx.fillText('PEÇA DIRETO PELO LINK DA BIO', width / 2, footerBoxY + 64);

  ctx.fillStyle = '#FEFCF9';
  ctx.font = '700 38px "Fraunces", Georgia, serif';
  const clippedUrl =
    displayUrl.length > 34 ? `${displayUrl.slice(0, 33)}…` : displayUrl;
  ctx.fillText(clippedUrl, width / 2, footerBoxY + 134);

  // Subtle bottom Confeita editorial signature
  ctx.fillStyle = '#887B73';
  ctx.font = '600 24px "Plus Jakarta Sans", -apple-system, sans-serif';
  ctx.fillText('Encomendas organizadas com confeita.', width / 2, 1796);

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Falha ao gerar imagem PNG do Story.'));
      },
      'image/png',
      1
    );
  });

  const slugClean = (profile.slug || 'atelier').replace(/[^a-z0-9-]/gi, '');
  const filename = `stories-vagas-${slugClean}-${todayIso}.png`;

  return { blob, dataUrl, filename, slots };
}
