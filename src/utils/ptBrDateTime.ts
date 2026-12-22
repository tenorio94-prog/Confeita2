/**
 * Explicit pt-BR date (dd/mm/aaaa) and 24-hour time (HH:mm) utilities
 * independent of browser/OS locale settings.
 */

export function isoToPtBrDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return '';
  const [, yyyy, mm, dd] = match;
  return `${dd}/${mm}/${yyyy}`;
}

export function formatPtBrDateMask(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

export function parsePtBrDateToIso(display: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(display.trim());
  if (!match) return null;
  const dd = Number.parseInt(match[1], 10);
  const mm = Number.parseInt(match[2], 10);
  const yyyy = Number.parseInt(match[3], 10);
  if (yyyy < 2020 || yyyy > 2099 || mm < 1 || mm > 12 || dd < 1 || dd > 31) {
    return null;
  }
  const date = new Date(yyyy, mm - 1, dd);
  if (
    date.getFullYear() !== yyyy ||
    date.getMonth() !== mm - 1 ||
    date.getDate() !== dd
  ) {
    return null;
  }
  return `${String(yyyy).padStart(4, '0')}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
}

export const PT_BR_TIME_SLOTS: readonly string[] = Array.from(
  { length: 28 },
  (_, index) => {
    const totalMinutes = 8 * 60 + index * 30;
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  }
);

export function buildPtBrTimeOptions(currentValue?: string): string[] {
  const normalized = currentValue?.trim() ?? '';
  const isValid24h = /^([01]\d|2[0-3]):[0-5]\d$/.test(normalized);
  if (!isValid24h || PT_BR_TIME_SLOTS.includes(normalized)) {
    return [...PT_BR_TIME_SLOTS];
  }
  return [...PT_BR_TIME_SLOTS, normalized].sort((a, b) => a.localeCompare(b));
}
