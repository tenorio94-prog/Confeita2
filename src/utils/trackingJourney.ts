import type { OrderStatus } from './appEngine';

export interface TrackingStageMeta {
  status: Exclude<OrderStatus, 'Cancelado'>;
  shortLabel: string;
  title: string;
  warmMessage: string;
  progressPercent: number;
}

export const TRACKING_STAGES: TrackingStageMeta[] = [
  {
    status: 'Solicitado',
    shortLabel: 'Enviado',
    title: 'Encomenda recebida',
    warmMessage: 'Seu pedido chegou direitinho. A confeitaria já vai confirmar sua vaga no forno.',
    progressPercent: 12,
  },
  {
    status: 'Confirmado',
    shortLabel: 'Aceito',
    title: 'Vaga garantida na agenda',
    warmMessage: 'Tudo confirmado por aqui! Sua data já está reservada com cuidado.',
    progressPercent: 38,
  },
  {
    status: 'Em produção',
    shortLabel: 'Na cozinha',
    title: 'Mãos na massa',
    warmMessage: 'Sua encomenda já está na bancada sendo preparada com carinho.',
    progressPercent: 66,
  },
  {
    status: 'Pronto',
    shortLabel: 'Pronto',
    title: 'Acabou de ficar pronto',
    warmMessage: 'Seu doce já está finalizadinho e esperando o momento da entrega ou retirada.',
    progressPercent: 90,
  },
  {
    status: 'Entregue',
    shortLabel: 'Entregue',
    title: 'Pedido entregue',
    warmMessage: 'Bom apetite! Que esse doce deixe o seu momento ainda mais especial.',
    progressPercent: 100,
  },
];

export function getTrackingStageIndex(status: OrderStatus): number {
  if (status === 'Cancelado') return -1;
  return TRACKING_STAGES.findIndex((s) => s.status === status);
}

export function getTrackingStageMeta(status: OrderStatus): TrackingStageMeta | null {
  const idx = getTrackingStageIndex(status);
  return idx >= 0 ? TRACKING_STAGES[idx] : null;
}

export function canAttachReadyPhoto(status: OrderStatus): boolean {
  return status === 'Em produção' || status === 'Pronto' || status === 'Entregue';
}
