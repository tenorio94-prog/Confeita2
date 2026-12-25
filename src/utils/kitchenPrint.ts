import {
  formatFriendlyDate,
  getOrderBalance,
  type AppOrder,
  type AtelierProfile,
} from './appEngine';
import { detectAllergyAlerts, formatBRL } from './confeita';

const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);
}

export function formatPrintTimestamp(date: Date): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} às ${hh}:${min}`;
}

export interface KitchenTicketParams {
  order: AppOrder;
  profile: Pick<AtelierProfile, 'atelierName'>;
  todayIso: string;
  printedAt?: Date;
}

export function buildKitchenTicketHtml({
  order,
  profile,
  todayIso,
  printedAt = new Date(),
}: KitchenTicketParams): string {
  const balance = getOrderBalance(order);
  const allergies = detectAllergyAlerts(order.notes);
  const deliveryLabel = formatFriendlyDate(order.deliveryDate, todayIso);
  const safeAtelier = escapeHtml(profile.atelierName || 'Confeitaria');
  const safeDelivery = escapeHtml(deliveryLabel);
  const safeTime = escapeHtml(order.time);
  const safeFulfillment = escapeHtml(order.fulfillment);
  const safeCustomer = escapeHtml(order.customerName);
  const safePhone = escapeHtml(order.phone);
  const safeProduct = escapeHtml(order.productName);
  const safeSize = escapeHtml(order.sizeLabel);
  const safeBatter = order.batter ? escapeHtml(order.batter) : '';
  const safeFilling = order.filling ? escapeHtml(order.filling) : '';
  const safeExtras =
    order.extras && order.extras.length > 0
      ? order.extras.map((item) => escapeHtml(item)).join(', ')
      : '';
  const safeAddress =
    order.fulfillment === 'Entrega' && order.address ? escapeHtml(order.address) : '';
  const safeNotes = order.notes?.trim() ? escapeHtml(order.notes.trim()) : '';
  const safeCode = escapeHtml(order.code);
  const safePrintedAt = escapeHtml(formatPrintTimestamp(printedAt));

  const allergyBlock =
    allergies.length > 0
      ? `<section class="allergy-box" role="alert">
          <div class="allergy-title">RESTRIÇÃO ALIMENTAR</div>
          <div class="allergy-text">${escapeHtml(allergies.join(' · ').toUpperCase())}</div>
        </section>`
      : '';

  const specRows = [
    `<div class="row"><span class="label">Tamanho</span><span class="val">${safeSize}</span></div>`,
    safeBatter
      ? `<div class="row"><span class="label">Massa / Base</span><span class="val">${safeBatter}</span></div>`
      : '',
    safeFilling
      ? `<div class="row"><span class="label">Recheio</span><span class="val">${safeFilling}</span></div>`
      : '',
    safeExtras
      ? `<div class="row"><span class="label">Adicionais</span><span class="val">${safeExtras}</span></div>`
      : '',
  ]
    .filter(Boolean)
    .join('');

  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Comanda · ${safeCustomer}</title>
  <style>
    @page {
      margin: 8mm;
    }
    * {
      box-sizing: border-box;
    }
    body {
      margin: 0;
      padding: 16px;
      background: #ffffff;
      color: #000000;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      font-size: 13px;
      line-height: 1.4;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .ticket {
      max-width: 360px;
      margin: 0 auto;
    }
    @media print {
      body {
        padding: 0;
      }
      .ticket {
        max-width: 100%;
      }
    }
    .header {
      text-align: center;
      border-bottom: 2px solid #000;
      padding-bottom: 10px;
      margin-bottom: 12px;
    }
    .atelier {
      font-size: 16px;
      font-weight: 800;
      letter-spacing: -0.01em;
    }
    .subtitle {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      margin-top: 2px;
    }
    .schedule {
      border: 1.5px solid #000;
      padding: 10px 12px;
      margin-bottom: 12px;
    }
    .schedule-when {
      font-size: 18px;
      font-weight: 800;
      line-height: 1.2;
      font-variant-numeric: tabular-nums;
    }
    .schedule-mode {
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      margin-top: 4px;
    }
    .schedule-address {
      font-size: 12px;
      margin-top: 4px;
      padding-top: 4px;
      border-top: 1px dashed #000;
    }
    .allergy-box {
      border: 3px solid #000;
      padding: 10px 12px;
      margin-bottom: 12px;
    }
    .allergy-title {
      font-size: 12px;
      font-weight: 900;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
    .allergy-text {
      font-size: 14px;
      font-weight: 800;
      margin-top: 3px;
      text-transform: uppercase;
    }
    .section {
      border-bottom: 1px dashed #000;
      padding-bottom: 10px;
      margin-bottom: 10px;
    }
    .section-title {
      font-size: 10px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      margin-bottom: 5px;
    }
    .customer-name {
      font-size: 15px;
      font-weight: 800;
    }
    .customer-phone {
      font-size: 12px;
      font-variant-numeric: tabular-nums;
      margin-top: 2px;
    }
    .product-name {
      font-size: 15px;
      font-weight: 800;
      margin-bottom: 6px;
    }
    .row {
      display: flex;
      justify-content: space-between;
      gap: 10px;
      margin-top: 3px;
      font-size: 12px;
    }
    .label {
      font-weight: 600;
    }
    .val {
      text-align: right;
      font-variant-numeric: tabular-nums;
    }
    .notes {
      margin-top: 8px;
      padding: 8px;
      border: 1px solid #000;
      font-size: 12px;
    }
    .notes strong {
      display: block;
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      margin-bottom: 2px;
    }
    .finance-total {
      font-weight: 800;
      font-size: 13px;
      margin-top: 5px;
      padding-top: 5px;
      border-top: 1px solid #000;
    }
    .footer {
      text-align: center;
      font-size: 10px;
      margin-top: 12px;
      font-variant-numeric: tabular-nums;
    }
  </style>
</head>
<body>
  <article class="ticket">
    <header class="header">
      <div class="atelier">${safeAtelier}</div>
      <div class="subtitle">Comanda de Produção</div>
    </header>

    <section class="schedule">
      <div class="schedule-when">${safeDelivery} · ${safeTime}</div>
      <div class="schedule-mode">${safeFulfillment}</div>
      ${safeAddress ? `<div class="schedule-address">${safeAddress}</div>` : ''}
    </section>

    ${allergyBlock}

    <section class="section">
      <div class="section-title">Cliente</div>
      <div class="customer-name">${safeCustomer}</div>
      <div class="customer-phone">WhatsApp: ${safePhone}</div>
    </section>

    <section class="section">
      <div class="section-title">Pedido</div>
      <div class="product-name">${safeProduct}</div>
      ${specRows}
      ${safeNotes ? `<div class="notes"><strong>Observações</strong>${safeNotes}</div>` : ''}
    </section>

    <section class="section">
      <div class="section-title">Resumo financeiro</div>
      <div class="row"><span class="label">Total do pedido</span><span class="val">${escapeHtml(formatBRL(balance.totalCents))}</span></div>
      <div class="row"><span class="label">Sinal pago (conferido)</span><span class="val">${escapeHtml(formatBRL(balance.confirmedCents))}</span></div>
      <div class="row finance-total"><span class="label">Saldo restante</span><span class="val">${escapeHtml(formatBRL(balance.dueCents))}</span></div>
    </section>

    <footer class="footer">
      Ref. ${safeCode} · Impresso em ${safePrintedAt}
    </footer>
  </article>
</body>
</html>`;
}

function printViaHiddenIframe(html: string): boolean {
  if (typeof document === 'undefined') return false;
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';

  document.body.appendChild(iframe);

  const cleanup = () => {
    window.setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 800);
  };

  try {
    const doc = iframe.contentDocument;
    const win = iframe.contentWindow;
    if (!doc || !win) {
      cleanup();
      return false;
    }
    doc.open();
    doc.write(html);
    doc.close();

    window.setTimeout(() => {
      try {
        win.focus();
        win.print();
      } catch {
        // Ignore print dialog cancellation errors
      } finally {
        cleanup();
      }
    }, 120);
    return true;
  } catch {
    cleanup();
    return false;
  }
}

export function printKitchenTicket(params: KitchenTicketParams): boolean {
  if (typeof window === 'undefined') return false;
  const html = buildKitchenTicketHtml(params);

  try {
    const popup = window.open('', '_blank', 'width=420,height=680');
    if (popup && popup.document) {
      popup.document.open();
      popup.document.write(html);
      popup.document.close();
      window.setTimeout(() => {
        try {
          popup.focus();
          popup.print();
        } catch {
          // Ignore popup print cancellation
        }
      }, 150);
      return true;
    }
  } catch {
    // Popup blocked or disallowed in sandboxed iframe — fall back below
  }

  return printViaHiddenIframe(html);
}
