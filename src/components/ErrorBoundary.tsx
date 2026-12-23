import { Component, type ErrorInfo, type ReactNode } from 'react';
import {
  ArrowCounterClockwise as RotateCcw,
  Warning as AlertTriangle,
} from '@phosphor-icons/react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Ocorreu um erro inesperado.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isQuota = this.state.message.toLowerCase().includes('quota exceeded');

    return (
      <div className="min-h-screen bg-[#FAF7F2] text-[#1F1714] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl bg-[#FFFDF9] border border-[#1F1714]/[0.1] p-7 space-y-5 shadow-xl text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#FEE2E2] text-[#B91C1C] flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-2xl font-medium text-[#1F1714]">
              {isQuota
                ? 'Limite diário de acessos atingido'
                : 'Algo saiu do esperado'}
            </h1>
            <p className="text-sm text-[#61554E] leading-relaxed">
              {isQuota
                ? 'O limite diário de sincronização na nuvem foi atingido hoje. Mais tarde ele libera sozinho — suas mudanças sobem automaticamente.'
                : 'Tivemos um contratempo ao carregar os dados. Recarregue a página para tentar novamente.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-[46px] px-6 rounded-full bg-[#C92A4F] hover:bg-[#AD2041] text-[#FFFDF9] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Recarregar</span>
          </button>
        </div>
      </div>
    );
  }
}
