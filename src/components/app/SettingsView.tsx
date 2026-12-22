import {
  ArrowCounterClockwise as RotateCcw,
  DownloadSimple as Download,
  SignOut as LogOut,
} from '@phosphor-icons/react';
import { useConfeitaStore } from '../../store/confeitaStore';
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

export function SettingsView() {
  const {
    profile,
    products,
    orders,
    updateProfile,
    resetDemoData,
    logout,
    showToast,
  } = useConfeitaStore();
  const { navigate } = useRouter();

  function toggleClosedWeekday(dayNum: number) {
    const exists = profile.closedWeekdays.includes(dayNum);
    const next = exists
      ? profile.closedWeekdays.filter((d) => d !== dayNum)
      : [...profile.closedWeekdays, dayNum].sort();
    updateProfile({ closedWeekdays: next });
  }

  function handleExportJson() {
    const payload = JSON.stringify(
      { exportedAt: new Date().toISOString(), profile, products, orders },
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

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Pix & Deposit Rules */}
      <section className="rounded-3xl bg-[#FFFDF9] border border-[#1F1714]/[0.09] p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="font-display text-xl font-medium text-[#1F1714]">
            Pix e sinal de reserva
          </h2>
          <p className="text-xs text-[#61554E]">
            Zero intermediação: a cliente envia o Pix direto para a sua conta.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#61554E]">
              Sua chave Pix
            </label>
            <input
              type="text"
              value={profile.pixKey}
              onChange={(e) => updateProfile({ pixKey: e.target.value })}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF7F2] border border-[#1F1714]/[0.12] text-sm text-[#1F1714]"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#61554E]">
              Nome do titular (aparece pra cliente)
            </label>
            <input
              type="text"
              value={profile.pixRecipient}
              onChange={(e) => updateProfile({ pixRecipient: e.target.value })}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF7F2] border border-[#1F1714]/[0.12] text-sm text-[#1F1714]"
            />
          </div>
        </div>

        <div className="space-y-2 pt-1">
          <span className="text-xs font-semibold text-[#61554E]">
            Percentual padrão do sinal
          </span>
          <div className="grid grid-cols-3 gap-2">
            {([30, 50, 100] as const).map((pct) => (
              <button
                key={pct}
                type="button"
                onClick={() => updateProfile({ depositPercent: pct })}
                className={`min-h-[44px] rounded-2xl text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                  profile.depositPercent === pct
                    ? 'bg-[#1F1714] text-[#FFFDF9]'
                    : 'bg-[#F3EDE4] text-[#61554E] hover:text-[#1F1714]'
                }`}
              >
                {pct}% {pct === 50 ? '· Padrão' : pct === 100 ? '· Integral' : ''}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Oven Limit & Closed Days */}
      <section className="rounded-3xl bg-[#FFFDF9] border border-[#1F1714]/[0.09] p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="font-display text-xl font-medium text-[#1F1714]">
            Capacidade do forno e dias de folga
          </h2>
          <p className="text-xs text-[#61554E]">
            Quando o limite diário lotar, sua vitrine bloqueia a data sozinha.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <span className="text-xs font-semibold text-[#61554E]">
              Máximo de encomendas por dia
            </span>
            <div className="flex items-center gap-2">
              {[2, 3, 4, 5, 6, 8].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => updateProfile({ dailyLimit: n })}
                  className={`flex-1 min-h-[42px] rounded-xl text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                    profile.dailyLimit === n
                      ? 'bg-[#1F1714] text-[#FFFDF9]'
                      : 'bg-[#F3EDE4] text-[#61554E]'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-semibold text-[#61554E]">
              Antecedência mínima na vitrine
            </span>
            <div className="grid grid-cols-3 gap-2">
              {([24, 48, 72] as const).map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => updateProfile({ minLeadHours: h })}
                  className={`min-h-[42px] rounded-xl text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                    profile.minLeadHours === h
                      ? 'bg-[#1F1714] text-[#FFFDF9]'
                      : 'bg-[#F3EDE4] text-[#61554E]'
                  }`}
                >
                  {h}h
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <span className="text-xs font-semibold text-[#61554E]">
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
                  className={`min-h-[44px] rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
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
          <p className="text-[11px] text-[#8C7E75]">
            Verde = aberto para encomendas · Vermelho = dia fechado na vitrine.
          </p>
        </div>
      </section>

      {/* WhatsApp Tone */}
      <section className="rounded-3xl bg-[#FFFDF9] border border-[#1F1714]/[0.09] p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="font-display text-xl font-medium text-[#1F1714]">
            Jeito de falar no WhatsApp
          </h2>
          <p className="text-xs text-[#61554E]">
            Define o tom das mensagens prontas na ficha de cada pedido.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {(
            [
              {
                id: 'carinhoso',
                title: 'Carinhoso',
                desc: 'Próximo, acolhedor e artesanal',
              },
              {
                id: 'direto',
                title: 'Direto',
                desc: 'Objetivo, curto e rápido de ler',
              },
            ] as const
          ).map((tone) => {
            const active = profile.whatsappTone === tone.id;
            return (
              <button
                key={tone.id}
                type="button"
                onClick={() => updateProfile({ whatsappTone: tone.id })}
                className={`p-4 rounded-2xl text-left border transition-all cursor-pointer ${
                  active
                    ? 'bg-[#1F1714] text-[#FFFDF9] border-[#1F1714]'
                    : 'bg-[#FAF7F2] text-[#1F1714] border-[#1F1714]/[0.1]'
                }`}
              >
                <p className="text-sm font-semibold">{tone.title}</p>
                <p
                  className={`text-xs mt-0.5 ${
                    active ? 'text-[#FFFDF9]/75' : 'text-[#61554E]'
                  }`}
                >
                  {tone.desc}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Plan, Backup & Account */}
      <section className="rounded-3xl bg-[#F3EDE4] border border-[#1F1714]/[0.09] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-[#8C7E75]">Plano atual</p>
            <h2 className="font-display text-xl font-medium text-[#1F1714]">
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

        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#1F1714]/[0.09]">
          <button
            type="button"
            onClick={handleExportJson}
            className="min-h-[42px] px-4 rounded-full bg-[#FFFDF9] border border-[#1F1714]/[0.12] text-xs font-semibold text-[#1F1714] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Baixar backup (.json)</span>
          </button>

          <button
            type="button"
            onClick={resetDemoData}
            className="min-h-[42px] px-4 rounded-full bg-[#FFFDF9] border border-[#1F1714]/[0.12] text-xs font-semibold text-[#61554E] hover:text-[#1F1714] inline-flex items-center gap-1.5 cursor-pointer"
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
            className="min-h-[42px] px-4 rounded-full bg-[#FEE2E2]/80 hover:bg-[#FEE2E2] text-xs font-semibold text-[#B91C1C] inline-flex items-center gap-1.5 cursor-pointer ml-auto"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sair da conta</span>
          </button>
        </div>
      </section>
    </div>
  );
}
