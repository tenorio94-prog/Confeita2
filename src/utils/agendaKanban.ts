import { getOrderBalance, type AppOrder, type OrderStatus, type StoreProduct } from './appEngine';

export type KanbanStageStatus = 'Solicitado' | 'Confirmado' | 'Em produção' | 'Pronto';

export interface KanbanColumnDef {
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
  },
  {
    status: 'Confirmado',
    label: 'Confirmado',
    dotColor: '#2E5A88',
    emptyHint: 'Nenhuma encomenda confirmada nesta fila.',
  },
  {
    status: 'Em produção',
    label: 'Em produção',
    dotColor: '#E24A24',
    emptyHint: 'Nenhum doce em preparo agora.',
  },
  {
    status: 'Pronto',
    label: 'Pronto',
    dotColor: '#1E6B52',
    emptyHint: 'Nada aguardando retirada ou entrega.',
  },
];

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
