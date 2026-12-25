import { parseIsoDateLocal } from './appEngine';

export interface ClientExtraMetadata {
  birthdayMmDd?: string; // DD/MM format
  notes?: string;
}

export type ClientNotesMap = Record<string, ClientExtraMetadata>;

/**
 * Formats free-typed birthday input progressively into DD/MM (max 5 chars).
 */
export function formatBirthdayMask(raw: string): string {
  const digits = (raw || '').replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

/**
 * Validates a DD/MM string as a real calendar day/month (accepts 29/02).
 */
export function isValidBirthdayDdMm(value?: string): boolean {
  if (!value) return false;
  const match = /^(\d{2})\/(\d{2})$/.exec(value.trim());
  if (!match) return false;
  const day = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12 || day < 1) return false;
  const maxDays = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  return day <= maxDays;
}

/**
 * Computes how many days until the next occurrence of a DD/MM birthday from todayIso.
 * Returns null if birthday is missing or invalid.
 */
export function getDaysUntilBirthday(
  birthdayDdMm: string | undefined,
  todayIso: string
): number | null {
  if (!isValidBirthdayDdMm(birthdayDdMm)) return null;
  const [dayStr, monthStr] = birthdayDdMm!.trim().split('/');
  const bDay = Number(dayStr);
  const bMonth = Number(monthStr);

  const today = parseIsoDateLocal(todayIso);
  const todayMidnight = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );

  let next = new Date(today.getFullYear(), bMonth - 1, bDay);
  // Handle Feb 29 on non-leap years -> treat as Feb 28
  if (bMonth === 2 && bDay === 29 && next.getMonth() !== 1) {
    next = new Date(today.getFullYear(), 1, 28);
  }

  if (next.getTime() < todayMidnight.getTime()) {
    const nextYear = today.getFullYear() + 1;
    next = new Date(nextYear, bMonth - 1, bDay);
    if (bMonth === 2 && bDay === 29 && next.getMonth() !== 1) {
      next = new Date(nextYear, 1, 28);
    }
  }

  const diffMs = next.getTime() - todayMidnight.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

export function isUpcomingBirthday(
  birthdayDdMm: string | undefined,
  todayIso: string,
  windowDays = 15
): boolean {
  const days = getDaysUntilBirthday(birthdayDdMm, todayIso);
  return days !== null && days >= 0 && days <= windowDays;
}

export function buildClientReengagementWhatsAppMessage(params: {
  clientName: string;
  atelierName: string;
  favoriteProduct: string;
  upcomingBirthday: boolean;
  daysUntilBirthday: number | null;
  storefrontUrl?: string;
}): string {
  const firstName = params.clientName.trim().split(/\s+/)[0] || 'querida';

  if (params.upcomingBirthday) {
    const whenText =
      params.daysUntilBirthday === 0
        ? 'hoje é seu aniversário'
        : params.daysUntilBirthday === 1
          ? 'amanhã é seu aniversário'
          : 'seu aniversário tá chegando';
    const linkSuffix = params.storefrontUrl
      ? ` Se quiser dar uma olhada no cardápio: ${params.storefrontUrl}`
      : '';
    return `Oi, ${firstName}! Vi aqui na agenda da ${params.atelierName} que ${whenText} — se quiser garantir seu bolo com calma, já deixei a agenda aberta pra você.${linkSuffix}`;
  }

  const linkSuffix = params.storefrontUrl
    ? ` Dá pra ver as vagas da semana por aqui: ${params.storefrontUrl}`
    : '';
  return `Oi, ${firstName}! Tudo bem? Passando pra dar um oi aqui da ${params.atelierName} — estamos com a agenda da semana aberta caso dê vontade daquele ${params.favoriteProduct}.${linkSuffix}`;
}
