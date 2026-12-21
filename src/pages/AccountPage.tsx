import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, Loader2, Sparkles } from 'lucide-react';
import { ResilientImage } from '../components/ResilientImage';
import { IMAGES } from '../data/confeitaData';
import { useConfeitaStore } from '../store/confeitaStore';
import { AppLink, useRouter } from '../utils/router';

interface AccountPageProps {
  initialMode?: 'signup' | 'login';
}

export function AccountPage({ initialMode = 'signup' }: AccountPageProps) {
  const { authReady, firebaseUser, profile, signInWithGoogle } = useConfeitaStore();
  const { search, navigate } = useRouter();

  const initialPlan = useMemo<'gratis' | 'mensal' | 'anual'>(() => {
    const params = new URLSearchParams(search);
    const p = params.get('plano');
    if (p === 'mensal' || p === 'anual') return p;
    return 'gratis';
  }, [search]);

  const [mode, setMode] = useState<'signup' | 'login'>(initialMode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (authReady && firebaseUser) {
      navigate('/app', { replace: true });
    }
  }, [authReady, firebaseUser, navigate]);

  async function handleGoogleAuth() {
    setError('');
    setLoading(true);
    try {
      const ok = await signInWithGoogle();
      if (ok) {
        navigate('/app');
      } else {
        setError(
          'Não foi possível concluir o login com Google. Verifique se o pop-up não foi bloqueado e tente novamente.'
        );
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1F1714] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Editorial Panel (Desktop) */}
      <div className="hidden lg:flex lg:col-span-6 relative p-10 xl:p-14 flex-col justify-between bg-[#F3EDE4] border-r border-[#1F1714]/[0.09] overflow-hidden">
        <div className="flex items-center justify-between">
          <AppLink
            to="/"
            className="font-display font-semibold text-2xl tracking-[-0.03em] text-[#1F1714]"
          >
            confeita<span className="text-[#C92A4F]">.</span>
          </AppLink>
          <AppLink
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#61554E] hover:text-[#1F1714]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Voltar para a página inicial</span>
          </AppLink>
        </div>

        <div className="space-y-6 my-8">
          <div className="relative aspect-[16/10] rounded-3xl overflow-hidden border border-[#1F1714]/[0.09] shadow-[0_24px_56px_-26px_rgba(31,23,20,0.24)]">
            <ResilientImage
              src={IMAGES.heroStudio}
              alt="Confeiteira finalizando bolo artesanal com morangos frescos"
              fallbackTitle="Confeita"
              className="w-full h-full object-cover"
            />
            <div className="absolute bottom-4 left-4 right-4 rounded-2xl bg-[#FFFDF9]/92 backdrop-blur-md border border-white/60 p-4 flex items-center justify-between gap-3 shadow-lg">
              <div>
                <p className="text-xs font-bold text-[#1F1714]">
                  lucast.app/p/{profile.slug}
                </p>
                <p className="text-[11px] text-[#61554E]">
                  Salvo na nuvem em tempo real para usar no celular e no computador
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-[#E7F3EE] text-[#1E6B52] text-[11px] font-semibold whitespace-nowrap">
                Pronta pra bio
              </span>
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="font-display text-3xl font-medium tracking-[-0.025em] leading-[1.1] text-[#1F1714]">
              Menos tempo respondendo tabela, mais tempo no{' '}
              <em className="italic font-normal text-[#C92A4F]">forno</em>.
            </h2>
            <ul className="space-y-2 text-sm text-[#61554E]">
              {[
                'Seus pedidos, clientes e cardápio sincronizados na nuvem',
                'Zero comissão sobre os seus bolos — Pix direto na sua conta',
                'Trava automática de vagas quando o dia lotar',
              ].map((line) => (
                <li key={line} className="flex items-center gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#E7F3EE] text-[#1E6B52] flex items-center justify-center shrink-0">
                    <Check className="w-3 h-3 stroke-[2.5]" />
                  </span>
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <p className="text-xs text-[#8C7E75]">
          © 2026 Confeita · Feito para confeiteiras artesanais brasileiras.
        </p>
      </div>

      {/* Right Auth Column */}
      <div className="lg:col-span-6 flex flex-col justify-between p-6 sm:p-10 lg:p-14">
        <div className="flex items-center justify-between lg:justify-end">
          <AppLink
            to="/"
            className="lg:hidden font-display font-semibold text-2xl tracking-[-0.03em] text-[#1F1714]"
          >
            confeita<span className="text-[#C92A4F]">.</span>
          </AppLink>

          <AppLink
            to="/demo"
            className="min-h-[38px] px-3.5 rounded-full bg-[#F3EDE4] hover:bg-[#1F1714] text-[#61554E] hover:text-[#FFFDF9] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Ver demonstração</span>
          </AppLink>
        </div>

        <div className="w-full max-w-md mx-auto my-8 space-y-6">
          {/* Segmented Toggle */}
          <div className="p-1 rounded-full bg-[#F3EDE4] border border-[#1F1714]/[0.08] grid grid-cols-2">
            {(
              [
                { id: 'signup', label: 'Criar conta' },
                { id: 'login', label: 'Entrar' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setMode(tab.id);
                  setError('');
                }}
                className={`min-h-[42px] rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  mode === tab.id
                    ? 'bg-[#1F1714] text-[#FFFDF9] shadow-sm'
                    : 'text-[#61554E] hover:text-[#1F1714]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="rounded-3xl bg-[#FFFDF9] border border-[#1F1714]/[0.09] shadow-[0_20px_50px_-28px_rgba(31,23,20,0.14)] p-6 sm:p-8 space-y-6">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#C92A4F]">
                {mode === 'signup'
                  ? initialPlan === 'anual'
                    ? 'Plano Profissional Anual · 7 dias grátis'
                    : initialPlan === 'mensal'
                      ? 'Plano Profissional Mensal · 7 dias grátis'
                      : 'Plano Grátis · sem cartão de crédito'
                  : 'Bem-vinda de volta'}
              </p>
              <h1 className="font-display text-3xl font-medium tracking-[-0.02em] text-[#1F1714]">
                {mode === 'signup'
                  ? 'Crie sua confeitaria em 1 toque'
                  : 'Acesse sua agenda'}
              </h1>
              <p className="text-sm text-[#61554E] leading-relaxed">
                Entre com sua conta Google para salvar seu cardápio, encomendas e clientes na nuvem com segurança.
              </p>
            </div>

            {error && (
              <p
                role="alert"
                className="px-3.5 py-2.5 rounded-xl bg-[#FEE2E2] text-[#B91C1C] text-xs font-semibold"
              >
                {error}
              </p>
            )}

            <div className="space-y-3">
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleGoogleAuth()}
                className="w-full min-h-[52px] px-6 rounded-full bg-[#C92A4F] hover:bg-[#AD2041] disabled:opacity-65 text-[#FFFDF9] text-sm font-semibold shadow-[0_8px_22px_rgba(201,42,79,0.25)] inline-flex items-center justify-center gap-3 transition-colors cursor-pointer"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <span className="w-5 h-5 rounded-full bg-[#FFFDF9] text-[#1F1714] flex items-center justify-center text-xs font-bold">
                    G
                  </span>
                )}
                <span>
                  {loading
                    ? 'Conectando...'
                    : mode === 'signup'
                      ? 'Continuar com Google'
                      : 'Entrar com Google'}
                </span>
              </button>

              <AppLink
                to="/demo"
                className="w-full min-h-[46px] px-5 rounded-full bg-[#F3EDE4] hover:bg-[#1F1714] text-[#1F1714] hover:text-[#FFFDF9] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Testar painel de demonstração sem criar conta</span>
              </AppLink>
            </div>

            <p className="text-[11px] text-center text-[#8C7E75] leading-relaxed">
              Ao continuar, você concorda com nossa{' '}
              <AppLink to="/privacidade" className="underline text-[#1F1714]">
                Política de Privacidade
              </AppLink>
              .
            </p>
          </div>
        </div>

        <div className="text-center lg:text-right text-xs text-[#8C7E75]">
          Já tem link publicado?{' '}
          <AppLink
            to={`/p/${profile.slug}`}
            className="font-semibold text-[#1F1714] underline"
          >
            Ver vitrine de exemplo
          </AppLink>
        </div>
      </div>
    </div>
  );
}
