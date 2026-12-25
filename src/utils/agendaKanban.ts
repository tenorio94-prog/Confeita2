import { getOrderBalance, type AppOrder, type OrderStatus, type StoreProduct } from './appEngine';

export type KanbanStageStatus = 'Solicitado' | 'Confirmado' | 'Em produção' | 'Pronto';

export interface StatusColorTokens {
  columnBg: string;
  columnBorder: string;
  accentColor: string;
  badgeBg: string;
  badgeText: string;
  buttonHoverBg: string;
}

export interface KanbanColumnDef extends StatusColorTokens {
  status: KanbanStageStatus;
  label: string;
  dotColor: string;
  emptyHint: string;
}

export const KANBAN_COLUMNS: ReadonlyArray<KanbanColumnDef> = [
  {
    status: 'Solicitado',
    label: 'A confirmar',
    dotColor: '#B45309',
    emptyHint: 'Nenhum pedido esperando confirmação.',
    columnBg: '#FDF6E7',
    columnBorder: 'rgba(180, 83, 9, 0.18)',
    accentColor: '#B45309',
    badgeBg: '#FEF0CE',
    badgeText: '#92400E',
    buttonHoverBg: '#B45309',
  },
  {
    status: 'Confirmado',
    label: 'Confirmado',
    dotColor: '#2E5A88',
    emptyHint: 'Nenhuma encomenda confirmada nesta fila.',
    columnBg: '#EEF4FA',
    columnBorder: 'rgba(46, 90, 136, 0.18)',
    accentColor: '#2E5A88',
    badgeBg: '#DCE9F5',
    badgeText: '#1E4268',
    buttonHoverBg: '#2E5A88',
  },
  {
    status: 'Em produção',
    label: 'Em produção',
    dotColor: '#E24A24',
    emptyHint: 'Nenhum doce em preparo agora.',
    columnBg: '#FDF1EC',
    columnBorder: 'rgba(226, 74, 36, 0.18)',
    accentColor: '#E24A24',
    badgeBg: '#FCE1D6',
    badgeText: '#A83214',
    buttonHoverBg: '#C63A17',
  },
  {
    status: 'Pronto',
    label: 'Pronto',
    dotColor: '#1E6B52',
    emptyHint: 'Nada aguardando retirada ou entrega.',
    columnBg: '#ECF6F1',
    columnBorder: 'rgba(30, 107, 82, 0.18)',
    accentColor: '#1E6B52',
    badgeBg: '#D5EDE2',
    badgeText: '#14533E',
    buttonHoverBg: '#1E6B52',
  },
];

const EXTRA_STATUS_TOKENS: Record<'Entregue' | 'Cancelado', StatusColorTokens> = {
  Entregue: {
    columnBg: '#ECF6F1',
    columnBorder: 'rgba(30, 107, 82, 0.18)',
    accentColor: '#1E6B52',
    badgeBg: '#E7F3EE',
    badgeText: '#1E6B52',
    buttonHoverBg: '#1E6B52',
  },
  Cancelado: {
    columnBg: '#F3EFEA',
    columnBorder: 'rgba(136, 123, 115, 0.2)',
    accentColor: '#887B73',
    badgeBg: '#F3EFEA',
    badgeText: '#887B73',
    buttonHoverBg: '#5C504A',
  },
};

export function getStatusColorTokens(status: OrderStatus): StatusColorTokens {
  const kanbanMatch = KANBAN_COLUMNS.find((col) => col.status === status);
  if (kanbanMatch) {
    return {
      columnBg: kanbanMatch.columnBg,
      columnBorder: kanbanMatch.columnBorder,
      accentColor: kanbanMatch.accentColor,
      badgeBg: kanbanMatch.badgeBg,
      badgeText: kanbanMatch.badgeText,
      buttonHoverBg: kanbanMatch.buttonHoverBg,
    };
  }
  if (status === 'Entregue') return EXTRA_STATUS_TOKENS.Entregue;
  return EXTRA_STATUS_TOKENS.Cancelado;
}

export interface ClientAvatarTone {
  bg: string;
  text: string;
  border: string;
}

export const CLIENT_AVATAR_PALETTE: ReadonlyArray<ClientAvatarTone> = [
  { bg: '#FBECEF', text: '#9E1D3B', border: 'rgba(158, 29, 59, 0.14)' },
  { bg: '#FDF1EC', text: '#A83214', border: 'rgba(168, 50, 20, 0.14)' },
  { bg: '#EEF4FA', text: '#1E4268', border: 'rgba(30, 66, 104, 0.14)' },
  { bg: '#ECF6F1', text: '#14533E', border: 'rgba(20, 83, 62, 0.14)' },
  { bg: '#FDF6E7', text: '#92400E', border: 'rgba(146, 64, 14, 0.14)' },
];

export function getClientAvatarTone(name: string): ClientAvatarTone {
  const clean = name.trim().toLowerCase();
  let hash = 0;
  for (let i = 0; i < clean.length; i += 1) {
    hash = (hash * 31 + clean.charCodeAt(i)) >>> 0;
  }
  return CLIENT_AVATAR_PALETTE[hash % CLIENT_AVATAR_PALETTE.length];
}

export function getClientInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'CL';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function getNextKanbanStatus(status: OrderStatus): OrderStatus | null {
  switch (status) {
    case 'Solicitado':
      return 'Confirmado';
    case 'Confirmado':
      return 'Em produção';
    case 'Em produção':
      return 'Pronto';
    case 'Pronto':
      return 'Entregue';
    default:
      return null;
  }
}

export function getKanbanAdvanceLabel(status: OrderStatus): string {
  return status === 'Pronto' ? 'Entregar ✓' : 'Avançar →';
}

export function hasOpenBalance(order: AppOrder): boolean {
  if (order.status === 'Cancelado') return false;
  return getOrderBalance(order).dueCents > 0;
}

export function findOrderProductImage(
  order: Pick<AppOrder, 'productId' | 'productName'>,
  products: ReadonlyArray<Pick<StoreProduct, 'id' | 'name' | 'image'>>
): string | null {
  if (order.productId) {
    const byId = products.find((p) => p.id === order.productId);
    if (byId?.image) return byId.image;
  }
  const normalizedName = order.productName.trim().toLowerCase();
  if (!normalizedName) return null;

  const exact = products.find((p) => p.name.trim().toLowerCase() === normalizedName);
  if (exact?.image) return exact.image;

  const partial = products.find((p) => {
    const prodName = p.name.trim().toLowerCase();
    return prodName.includes(normalizedName) || normalizedName.includes(prodName);
  });
  return partial?.image || null;
}
