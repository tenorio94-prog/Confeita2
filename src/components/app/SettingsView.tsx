import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  ArrowCounterClockwise as RotateCcw,
  Check,
  DownloadSimple as Download,
  SignOut as LogOut,
  Truck,
  UploadSimple,
  WarningCircle,
} from '@phosphor-icons/react';
import { useConfeitaStore } from '../../store/confeitaStore';
import type { DeliveryFeeMode } from '../../utils/appEngine';
import {
  parseConfeitaBackupJson,
  type ParsedConfeitaBackup,
} from '../../utils/backupCodec';
import { formatBRL } from '../../utils/confeita';
import { parseBrlToCents } from '../../utils/pricingHelper';
import { useRouter } from '../../utils/router';

const WEEKDAYS = [
  { num: 0, label: 'Dom' },
  { num: 1, label: 'Seg' },
  { num: 2, label: 'Ter' },
  { num: 3, label: 'Qua' },
  { num: 4, label: 'Qui' },
  { num: 5, label: 'Sex' },
  { num: 6, label: 'Sáb' },
];

const DELIVERY_OPTIONS: Array<{
  mode: DeliveryFeeMode;
  title: string;
  desc: string;
}> = [
  { mode: 'none', title: 'Entrega grátis', desc: 'Sem taxa extra no pedido' },
  { mode: 'fixed', title: 'Taxa fixa', desc: 'Soma automático na Entrega' },
  { mode: 'consult', title: 'Combinar no WhatsApp', desc: 'Calculado por bairro depois' },
];

export function SettingsView() {
  const {
    profile,
    products,
    orders,
    clientNotesByKey,
    updateProfile,
    restoreBackup,
    resetDemoData,
    logout,
    showToast,
  } = useConfeitaStore();
  const { navigate } = useRouter();

  const deliveryMode: DeliveryFeeMode = profile.deliveryFeeMode ?? 'consult';
  const [feeInput, setFeeInput] = useState(() =>
    ((profile.deliveryFeeCents ?? 0) / 100).toFixed(2).replace('.', ',')
  );

  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingBackup, setPendingBackup] = useState<ParsedConfeitaBackup | null>(null);
  const [backupError, setBackupError] = useState('');

  useEffect(() => {
    const formatted = ((profile.deliveryFeeCents ?? 0) / 100).toFixed(2).replace('.', ',');
    setFeeInput((curr) => (parseBrlToCents(curr) === (profile.deliveryFeeCents ?? 0) ? curr : formatted));
  }, [profile.deliveryFeeCents]);

  function toggleClosedWeekday(dayNum: number) {
    const exists = profile.closedWeekdays.includes(dayNum);
    const next = exists
      ? profile.closedWeekdays.filter((d) => d !== dayNum)
      : [...profile.closedWeekdays, dayNum].sort();
    updateProfile({ closedWeekdays: next });
  }

  function handleDeliveryFeeChange(raw: string) {
    setFeeInput(raw);
    const cents = Math.min(500000, parseBrlToCents(raw));
    updateProfile({ deliveryFeeMode: 'fixed', deliveryFeeCents: cents });
  }

  function handleExportJson() {
    const payload = JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        profile,
        products,
        orders,
        clientNotesByKey,
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup-${profile.slug || 'confeita'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup baixado em JSON.');
  }

  async function handleBackupFileSelected(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBackupError('');
    setPendingBackup(null);

    try {
      const text = await file.text();
      const parsed = parseConfeitaBackupJson(text, profile);
      if (!parsed.ok) {
        setBackupError(parsed.error);
        return;
      }
      setPendingBackup(parsed.data);
    } catch {
      setBackupError('Não conseguimos ler esse arquivo agora. Tente selecionar o .json novamente.');
    }
  }

  function handleConfirmRestoreBackup() {
    if (!pendingBackup) return;
    restoreBackup(pendingBackup);
    setPendingBackup(null);
    setBackupError('');
  }

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Pix & Deposit Rules */}
      <section className="rounded-[18px] bg-[#FFFFFF] border border-[#1F1714]/[0.09] confeita-card-surface p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#1F1714]">
            Pix e sinal de reserva
          </h2>
          <p className="text-xs font-medium text-[#5C504A]">
            Sem intermediário: a cliente manda o Pix direto pra sua conta — e sua chave só aparece depois que você confirmar a encomenda.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#5C504A]">
              Sua chave Pix
            </label>
            <input
              type="text"
              value={profile.pixKey}
              onChange={(e) => updateProfile({ pixKey: e.target.value })}
              className="w-full min-h-[44px] px-3.5 rounded-[10px] bg-[#FEFCF9] border border-[#1F1714]/[0.12] text-sm text-[#1F1714] focus:outline-none focus:border-[#1F1714] focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#5C504A]">
              Nome do titular (aparece pra cliente)
            </label>
            <input
              type="text"
              value={profile.pixRecipient}
              onChange={(e) => updateProfile({ pixRecipient: e.target.value })}
              className="w-full min-h-[44px] px-3.5 rounded-[10px] bg-[#FEFCF9] border border-[#1F1714]/[0.12] text-sm text-[#1F1714] focus:outline-none focus:border-[#1F1714] focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
            />
          </div>
        </div>

        <div className="space-y-2 pt-1">
          <span className="text-xs font-semibold text-[#5C504A]">
            Percentual padrão do sinal
          </span>
          <div className="grid grid-cols-3 gap-2">
            {([30, 50, 100] as const).map((pct) => (
              <button
                key={pct}
                type="button"
                onClick={() => updateProfile({ depositPercent: pct })}
                className={`min-h-[44px] rounded-[10px] text-xs font-semibold tabular-nums transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 ${
                  profile.depositPercent === pct
                    ? 'bg-[#1F1714] text-[#FEFCF9]'
                    : 'bg-[#F5F0E8] text-[#5C504A] hover:text-[#1F1714]'
                }`}
              >
                {pct}% {pct === 50 ? '· Padrão' : pct === 100 ? '· Integral' : ''}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Delivery Fee Rules */}
      <section className="rounded-[18px] bg-[#FFFFFF] border border-[#1F1714]/[0.09] confeita-card-surface p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-[#1F1714] flex items-center gap-2">
              <Truck className="w-5 h-5 text-[#C92A4F]" weight="duotone" aria-hidden="true" />
              <span>Taxa de entrega</span>
            </h2>
            <p className="text-xs font-medium text-[#5C504A] mt-0.5">
              Quando a cliente escolher Entrega na vitrine ou no lançamento manual, aplicamos esta regra. Na Retirada é sempre grátis.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {DELIVERY_OPTIONS.map((opt) => {
            const active = deliveryMode === opt.mode;
            return (
              <button
                key={opt.mode}
                type="button"
                data-testid={`delivery-mode-${opt.mode}`}
                onClick={() => {
                  updateProfile({
                    deliveryFeeMode: opt.mode,
                    deliveryFeeCents:
                      opt.mode === 'fixed'
                        ? profile.deliveryFeeCents && profile.deliveryFeeCents > 0
                          ? profile.deliveryFeeCents
                          : 1500
                        : opt.mode === 'none'
                          ? 0
                          : profile.deliveryFeeCents ?? 0,
                  });
                }}
                className={`p-3.5 rounded-[14px] text-left border transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 ${
                  active
                    ? 'bg-[#1F1714] text-[#FEFCF9] border-[#1F1714]'
                    : 'bg-[#FEFCF9] text-[#1F1714] border-[#1F1714]/[0.1] hover:border-[#1F1714]/30'
                }`}
              >
                <p className="text-xs font-bold">{opt.title}</p>
                <p
                  className={`text-xs mt-0.5 ${
                    active ? 'text-[#FEFCF9]/75' : 'text-[#5C504A]'
                  }`}
                >
                  {opt.desc}
                </p>
              </button>
            );
          })}
        </div>

        {deliveryMode === 'fixed' && (
          <div className="rounded-[14px] bg-[#FEFCF9] border border-[#1F1714]/[0.1] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <label
                htmlFor="settings-delivery-fee-input"
                className="text-xs font-bold text-[#1F1714]"
              >
                Valor fixo da entrega (R$)
              </label>
              <p className="text-xs font-medium text-[#5C504A]">
                Somado automaticamente ao total e ao cálculo do sinal quando a cliente marcar Entrega.
              </p>
            </div>
            <div className="relative w-full sm:w-36 shrink-0">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#5C504A]">
                R$
              </span>
              <input
                id="settings-delivery-fee-input"
                data-testid="delivery-fee-input"
                type="text"
                inputMode="decimal"
                value={feeInput}
                onChange={(e) => handleDeliveryFeeChange(e.target.value)}
                placeholder="15,00"
                className="w-full min-h-[42px] pl-9 pr-3 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.14] text-sm font-bold tabular-nums text-[#1F1714] focus:outline-none focus:border-[#1F1714] focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
              />
            </div>
          </div>
        )}

        {deliveryMode === 'fixed' && (profile.deliveryFeeCents ?? 0) > 0 && (
          <p className="text-xs font-semibold text-[#1E6B52] tabular-nums">
            Ativo na vitrine: entregas somam {formatBRL(profile.deliveryFeeCents ?? 0)} automaticamente.
          </p>
        )}
      </section>

      {/* Oven Limit & Closed Days */}
      <section className="rounded-[18px] bg-[#FFFFFF] border border-[#1F1714]/[0.09] confeita-card-surface p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="font-display text-xl font-bold text-[#1F1714]">
            Capacidade do forno e dias de folga
          </h2>
          <p className="text-xs font-medium text-[#5C504A]">
            Quando o limite diário lotar, sua vitrine bloqueia a data sozinha.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <span className="text-xs font-semibold text-[#5C504A]">
              Máximo de encomendas por dia
            </span>
            <div className="flex items-center gap-2">
              {[2, 3, 4, 5, 6, 8].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => updateProfile({ dailyLimit: n })}
                  className={`flex-1 min-h-[42px] rounded-[10px] text-xs font-bold tabular-nums transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 ${
                    profile.dailyLimit === n
                      ? 'bg-[#1F1714] text-[#FEFCF9]'
                      : 'bg-[#F5F0E8] text-[#5C504A] hover:text-[#1F1714]'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-semibold text-[#5C504A]">
              Antecedência mínima na vitrine
            </span>
            <div className="grid grid-cols-3 gap-2">
              {([24, 48, 72] as const).map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => updateProfile({ minLeadHours: h })}
                  className={`min-h-[42px] rounded-[10px] text-xs font-semibold tabular-nums transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 ${
                    profile.minLeadHours === h
                      ? 'bg-[#1F1714] text-[#FEFCF9]'
                      : 'bg-[#F5F0E8] text-[#5C504A] hover:text-[#1F1714]'
                  }`}
                >
                  {h}h
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <span className="text-xs font-semibold text-[#5C504A]">
            Dias da semana fechados (folga / compras)
          </span>
          <div className="grid grid-cols-7 gap-1.5">
            {WEEKDAYS.map((wd) => {
              const closed = profile.closedWeekdays.includes(wd.num);
              return (
                <button
                  key={wd.num}
                  type="button"
                  onClick={() => toggleClosedWeekday(wd.num)}
                  className={`min-h-[44px] rounded-[10px] text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 ${
                    closed
                      ? 'bg-[#FEE2E2] text-[#B91C1C] line-through'
                      : 'bg-[#E7F3EE]/70 text-[#1E6B52]'
                  }`}
                >
                  {wd.label}
                </button>
              );
            })}
          </div>
          <p className="text-xs font-medium text-[#887B73]">
            Verde = aberto para encomendas · Vermelho = dia fechado na vitrine.
          </p>
        </div>
      </section>

      {/* WhatsApp Tone */}
      <section className="rounded-[18px] bg-[#FFFFFF] border border-[#1F1714]/[0.09] confeita-card-surface p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#1F1714]">
            Jeito de falar no WhatsApp
          </h2>
          <p className="text-xs font-medium text-[#5C504A]">
            Define o tom das mensagens prontas na ficha de cada encomenda.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {(
            [
              {
                id: 'carinhoso',
                title: 'Carinhoso',
                desc: 'Próximo e simpático, como no dia a dia',
              },
              {
                id: 'direto',
                title: 'Direto',
                desc: 'Curto e direto ao ponto',
              },
            ] as const
          ).map((tone) => {
            const active = profile.whatsappTone === tone.id;
            return (
              <button
                key={tone.id}
                type="button"
                onClick={() => updateProfile({ whatsappTone: tone.id })}
                className={`p-4 rounded-[14px] text-left border transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 ${
                  active
                    ? 'bg-[#1F1714] text-[#FEFCF9] border-[#1F1714]'
                    : 'bg-[#FEFCF9] text-[#1F1714] border-[#1F1714]/[0.1] hover:border-[#1F1714]/30'
                }`}
              >
                <p className="text-sm font-semibold">{tone.title}</p>
                <p
                  className={`text-xs mt-0.5 ${
                    active ? 'text-[#FEFCF9]/75' : 'text-[#5C504A]'
                  }`}
                >
                  {tone.desc}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Plan, Backup Export/Restore & Account */}
      <section className="rounded-[18px] bg-[#F5F0E8] border border-[#1F1714]/[0.09] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-[#5C504A]">Plano atual</p>
            <h2 className="font-display text-xl font-bold text-[#1F1714]">
              {profile.plan === 'anual'
                ? 'Profissional Anual'
                : profile.plan === 'mensal'
                  ? 'Profissional Mensal'
                  : 'Plano Grátis (até 10 encomendas/mês)'}
            </h2>
          </div>
          <span className="px-3 py-1 rounded-full bg-[#E7F3EE] text-[#1E6B52] text-xs font-semibold self-start sm:self-auto">
            Ativo
          </span>
        </div>

        <input
          ref={backupInputRef}
          type="file"
          accept="application/json,.json"
          onChange={(e) => void handleBackupFileSelected(e)}
          data-testid="restore-backup-file-input"
          className="sr-only"
        />

        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#1F1714]/[0.09]">
          <button
            type="button"
            onClick={handleExportJson}
            data-testid="export-backup-btn"
            className="min-h-[42px] px-4 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.12] hover:border-[#1F1714]/35 text-xs font-semibold text-[#1F1714] inline-flex items-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
          >
            <Download className="w-3.5 h-3.5" weight="bold" />
            <span>Baixar backup (.json)</span>
          </button>

          <button
            type="button"
            onClick={() => backupInputRef.current?.click()}
            data-testid="restore-backup-btn"
            className="min-h-[42px] px-4 rounded-[10px] bg-[#1F1714] hover:bg-[#332722] text-xs font-semibold text-[#FEFCF9] inline-flex items-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
          >
            <UploadSimple className="w-3.5 h-3.5" weight="bold" />
            <span>Restaurar backup (.json)</span>
          </button>

          <button
            type="button"
            onClick={resetDemoData}
            className="min-h-[42px] px-4 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.12] hover:border-[#1F1714]/35 active:scale-[0.98] text-xs font-semibold text-[#5C504A] hover:text-[#1F1714] inline-flex items-center gap-1.5 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restaurar demonstração</span>
          </button>

          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/');
            }}
            className="min-h-[42px] px-4 rounded-[10px] bg-[#FEE2E2]/80 hover:bg-[#FEE2E2] active:scale-[0.98] text-xs font-semibold text-[#B91C1C] inline-flex items-center gap-1.5 transition-all cursor-pointer ml-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sair da conta</span>
          </button>
        </div>

        {backupError && (
          <div
            role="alert"
            data-testid="restore-backup-error"
            className="rounded-[14px] bg-[#FEE2E2] border border-[#B91C1C]/20 p-3.5 text-xs font-semibold text-[#B91C1C] flex items-start gap-2"
          >
            <WarningCircle className="w-4 h-4 shrink-0 mt-0.5" weight="fill" aria-hidden="true" />
            <span>{backupError}</span>
          </div>
        )}

        {pendingBackup && (
          <div
            role="region"
            aria-label="Confirmação de restauração de backup"
            data-testid="restore-backup-confirm"
            className="rounded-[14px] bg-[#FFFFFF] border border-[#C92A4F]/25 confeita-card-surface p-4 space-y-3"
          >
            <div className="space-y-1">
              <p className="text-xs font-bold text-[#C92A4F]">
                Conferir backup antes de substituir seus dados
              </p>
              <p className="text-sm font-bold text-[#1F1714]">
                {pendingBackup.summary.atelierName}
              </p>
              <p className="text-xs font-medium text-[#5C504A] tabular-nums">
                {pendingBackup.summary.productsCount}{' '}
                {pendingBackup.summary.productsCount === 1 ? 'doce no cardápio' : 'doces no cardápio'} ·{' '}
                {pendingBackup.summary.ordersCount}{' '}
                {pendingBackup.summary.ordersCount === 1 ? 'encomenda' : 'encomendas'}
                {pendingBackup.summary.clientNotesCount > 0
                  ? ` · ${pendingBackup.summary.clientNotesCount} notas de clientes`
                  : ''}
              </p>
              <p className="text-xs font-medium text-[#887B73]">
                Ao confirmar, os dados atuais serão substituídos por este arquivo.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleConfirmRestoreBackup}
                data-testid="confirm-restore-backup-btn"
                className="min-h-[40px] px-4 rounded-[10px] bg-[#1E6B52] hover:bg-[#16523F] text-[#FEFCF9] text-xs font-semibold inline-flex items-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
              >
                <Check className="w-4 h-4" weight="bold" aria-hidden="true" />
                <span>Confirmar e restaurar</span>
              </button>
              <button
                type="button"
                onClick={() => setPendingBackup(null)}
                className="min-h-[40px] px-4 rounded-[10px] bg-[#F5F0E8] hover:bg-[#EBE3D7] active:scale-[0.98] text-[#5C504A] text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
