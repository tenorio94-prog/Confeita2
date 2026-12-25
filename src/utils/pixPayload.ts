/**
 * Pure EMVCo / Banco Central BR Code (Static Pix Copia e Cola) generator.
 * Zero external dependencies — runs 100% client-side with CRC16-CCITT (0x1021).
 */

export interface PixPayloadParams {
  pixKey: string;
  merchantName: string;
  merchantCity?: string;
  amountCents?: number;
  txid?: string;
}

function formatEmvField(id: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${id}${len}${value}`;
}

/**
 * Strips diacritics and non-ASCII characters to satisfy EMVCo / BCB BR Code limits.
 */
export function normalizeEmvText(
  raw: string,
  maxLength: number,
  fallback: string
): string {
  const normalized = (raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9 .\-&]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();

  const clipped = normalized.slice(0, maxLength).trim();
  return clipped || fallback;
}

/**
 * Sanitizes a Brazilian Pix key (email, EVP UUID, CPF, CNPJ, or phone) into BCB wire format.
 */
export function sanitizePixKey(rawKey: string): string {
  const trimmed = (rawKey || '').trim();
  if (!trimmed) return '';

  // Email key
  if (trimmed.includes('@')) {
    return trimmed.toLowerCase();
  }

  // Random EVP UUID key (8-4-4-4-12)
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed)) {
    return trimmed.toLowerCase();
  }

  // Explicit E.164 phone key (+55...)
  if (trimmed.startsWith('+')) {
    const digits = trimmed.replace(/\D/g, '');
    return digits ? `+${digits}` : '';
  }

  const digits = trimmed.replace(/\D/g, '');

  // Formatted phone with parentheses like (11) 98765-4321 -> +5511987654321
  if (/[()]/.test(trimmed) && (digits.length === 10 || digits.length === 11)) {
    return `+55${digits}`;
  }

  // Formatted CPF (000.000.000-00) or CNPJ (00.000.000/0000-00) or raw digits
  if (digits.length === 11 || digits.length === 14) {
    return digits;
  }

  // Brazilian phone with country code already included without '+'
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) {
    return `+${digits}`;
  }

  return trimmed;
}

/**
 * Validates common Brazilian Pix key formats:
 * - Email
 * - CPF (11 digits) or CNPJ (14 digits)
 * - E.164 Phone (+55 + 10 or 11 digits)
 * - EVP random UUID key
 */
export function isValidPixKey(rawKey: string): boolean {
  const key = sanitizePixKey(rawKey);
  if (!key || key.length > 77) return false;

  // Email
  if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(key)) return true;

  // Random EVP UUID
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(key)) {
    return true;
  }

  // CPF (11 digits) or CNPJ (14 digits)
  if (/^\d{11}$/.test(key) || /^\d{14}$/.test(key)) return true;

  // Phone (+55 + DDD + 8 or 9 digits)
  if (/^\+55\d{10,11}$/.test(key)) return true;

  return false;
}

/**
 * Cleans an order code (e.g. "#CF-1042") into a valid EMVCo txid (1..25 alphanumeric chars).
 */
export function normalizePixTxid(rawTxid?: string): string {
  const clean = (rawTxid || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase()
    .slice(0, 25);

  return clean || '***';
}

/**
 * Standard CRC16-CCITT (FALSE): polynomial 0x1021, initial value 0xFFFF.
 */
export function computeCrc16Ccitt(payload: string): string {
  let crc = 0xffff;
  const bytes = new TextEncoder().encode(payload);

  for (let i = 0; i < bytes.length; i += 1) {
    crc ^= bytes[i] << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }

  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/**
 * Builds a complete EMVCo static Pix BR Code ("Pix Copia e Cola") string.
 * Returns an empty string if the provided Pix key is invalid/empty.
 */
export function buildPixCopyPasteCode(params: PixPayloadParams): string {
  const cleanKey = sanitizePixKey(params.pixKey);
  if (!cleanKey || !isValidPixKey(cleanKey)) {
    return '';
  }

  const gui = formatEmvField('00', 'br.gov.bcb.pix');
  const keyField = formatEmvField('01', cleanKey);
  const merchantAccountInfo = formatEmvField('26', `${gui}${keyField}`);

  const merchantName = normalizeEmvText(params.merchantName, 25, 'CONFEITARIA');
  const merchantCity = normalizeEmvText(params.merchantCity || 'BRASIL', 15, 'BRASIL');
  const txid = normalizePixTxid(params.txid);
  const additionalData = formatEmvField('62', formatEmvField('05', txid));

  const amountField =
    typeof params.amountCents === 'number' &&
    Number.isFinite(params.amountCents) &&
    params.amountCents > 0
      ? formatEmvField('54', (Math.round(params.amountCents) / 100).toFixed(2))
      : '';

  const payloadWithoutCrc = [
    formatEmvField('00', '01'),
    merchantAccountInfo,
    formatEmvField('52', '0000'),
    formatEmvField('53', '986'),
    amountField,
    formatEmvField('58', 'BR'),
    formatEmvField('59', merchantName),
    formatEmvField('60', merchantCity),
    additionalData,
    '6304',
  ].join('');

  const crc = computeCrc16Ccitt(payloadWithoutCrc);
  return `${payloadWithoutCrc}${crc}`;
}
