import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import {
  ArrowLeft,
  Check,
  CircleNotch,
  EnvelopeSimple,
  Eye,
  EyeSlash,
  Sparkle,
} from '@phosphor-icons/react';
import { motion } from 'motion/react';
import heroStudioCardWebp from '../assets/images/hero_studio_card.webp';
import { ResilientImage } from '../components/ResilientImage';
import { useConfeitaStore } from '../store/confeitaStore';
import {
  resolveAccountPlan,
  validateLoginForm,
  validateResetEmail,
  validateSignupForm,
  type SignupFormErrors,
} from '../utils/authValidation';
import { getStorefrontDisplayUrl } from '../utils/brand';
import { AppLink, useRouter } from '../utils/router';

interface AccountPageProps {
  initialMode?: 'signup' | 'login';
}

type AuthMode = 'signup' | 'login';

const TABS: ReadonlyArray<{ id: AuthMode; label: string }> = [
  { id: 'signup', label: 'Criar conta' },
  { id: 'login', label: 'Entrar' },
];

function GoogleGlyph() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="w-4 h-4 shrink-0"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.51 5.51 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3a7.17 7.17 0 0 1-10.67-3.77H1.39v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.39 14.33a7.21 7.21 0 0 1 0-4.66V6.57H1.39a12 12 0 0 0 0 10.86l4-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.39 6.57l4 3.1A7.16 7.16 0 0 1 12 4.75Z"
      />
    </svg>
  );
}

export function AccountPage({ initialMode = 'signup' }: AccountPageProps) {
  const {
    authReady,
    firebaseUser,
    profile,
    signInWithGoogle,
    signUpWithEmail,
    signInWithEmail,
    sendPasswordReset,
  } = useConfeitaStore();
  const { search, navigate } = useRouter();

  const planInfo = useMemo(() => resolveAccountPlan(search), [search]);
  const storefrontDisplayUrl = useMemo(
    () => getStorefrontDisplayUrl(profile.slug),
    [profile.slug]
  );

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [forgotPassword, setForgotPassword] = useState(false);

  const [atelierName, setAtelierName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<SignupFormErrors>({});
  const [formError, setFormError] = useState('');
  const [resetSuccessEmail, setResetSuccessEmail] = useState('');

  const [googleLoading, setGoogleLoading] = useState(false);
  const [emailLoading, setEmailLoading] = useState(false);

  const tabRefs = useRef<Record<AuthMode, HTMLButtonElement | null>>({
    signup: null,
    login: null,
  });

  const isBusy = googleLoading || emailLoading;

  useEffect(() => {
    setMode(initialMode);
    setForgotPassword(false);
    setFieldErrors({});
    setFormError('');
    setResetSuccessEmail('');
  }, [initialMode]);

  useEffect(() => {
    if (authReady && firebaseUser) {
      navigate('/app', { replace: true });
    }
  }, [authReady, firebaseUser, navigate]);

  function switchMode(nextMode: AuthMode) {
    if (nextMode === mode && !forgotPassword) return;
    setMode(nextMode);
    setForgotPassword(false);
    setFieldErrors({});
    setFormError('');
    setResetSuccessEmail('');
  }

  function handleTabKeyDown(e: KeyboardEvent<HTMLButtonElement>, currentIndex: number) {
    let targetIndex: number | null = null;
    if (e.key === 'ArrowRight') {
      targetIndex = (currentIndex + 1) % TABS.length;
    } else if (e.key === 'ArrowLeft') {
      targetIndex = (currentIndex - 1 + TABS.length) % TABS.length;
    } else if (e.key === 'Home') {
      targetIndex = 0;
    } else if (e.key === 'End') {
      targetIndex = TABS.length - 1;
    }

    if (targetIndex !== null) {
      e.preventDefault();
      const targetTab = TABS[targetIndex];
      switchMode(targetTab.id);
      tabRefs.current[targetTab.id]?.focus();
    }
  }

  async function handleGoogleAuth() {
    setFormError('');
    setFieldErrors({});
    setGoogleLoading(true);
    try {
      const result = await signInWithGoogle(
        mode === 'signup' ? { plan: planInfo.id } : undefined
      );
      if (result.ok) {
        navigate('/app');
      } else {
        setFormError(
          result.error ||
            'O Google não respondeu agora — tenta de novo ou entra com seu e-mail.'
        );
      }
    } finally {
      setGoogleLoading(false);
    }
  }

  async function handleEmailSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError('');
    setResetSuccessEmail('');

    if (mode === 'login' && forgotPassword) {
      const emailErr = validateResetEmail(email);
      if (emailErr) {
        setFieldErrors({ email: emailErr });
        return;
      }
      setFieldErrors({});
      setEmailLoading(true);
      try {
        const result = await sendPasswordReset(email);
        if (result.ok) {
          setResetSuccessEmail(email.trim());
        } else {
          setFormError(
            result.error ||
              'Não consegui mandar o link agora — tenta outra vez em instantes.'
          );
        }
      } finally {
        setEmailLoading(false);
      }
      return;
    }

    if (mode === 'signup') {
      const errors = validateSignupForm({ atelierName, email, password });
      if (Object.keys(errors).length > 0) {
        setFieldErrors(errors);
        return;
      }
      setFieldErrors({});
      setEmailLoading(true);
      try {
        const result = await signUpWithEmail({
          atelierName,
          email,
          password,
          plan: planInfo.id,
        });
        if (result.ok) {
          navigate('/app');
        } else {
          setFormError(
            result.error ||
              'Não consegui criar sua conta agora — tenta de novo daqui a pouquinho.'
          );
        }
      } finally {
        setEmailLoading(false);
      }
      return;
    }

    const errors = validateLoginForm({ email, password });
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    setEmailLoading(true);
    try {
      const result = await signInWithEmail({ email, password });
      if (result.ok) {
        navigate('/app');
      } else {
        setFormError(
          result.error ||
            'Não deu pra entrar agora — confere se o e-mail e a senha estão certinhos.'
        );
      }
    } finally {
      setEmailLoading(false);
    }
  }

  const activePanelId = mode === 'signup' ? 'panel-signup' : 'panel-login';
  const activeTabId = mode === 'signup' ? 'tab-signup' : 'tab-login';

  return (
    <div className="min-h-screen bg-[#FEFCF9] text-[#1F1714] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Editorial Panel (Desktop) — Print 4 balanced 2-column rhythm */}
      <div className="hidden lg:flex lg:col-span-6 relative px-10 py-8 xl:px-14 xl:py-9 flex-col justify-between bg-[#F5F0E8] border-r border-[#1F1714]/[0.09] overflow-hidden">
        <div className="flex items-center justify-between gap-4">
          <AppLink
            to="/"
            className="font-display font-semibold text-2xl tracking-[-0.03em] text-[#1F1714]"
          >
            confeita<span className="text-[#C92A4F]">.</span>
          </AppLink>
          <AppLink
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#61554E] hover:text-[#1F1714] transition-colors"
          >
            <ArrowLeft size={14} weight="bold" aria-hidden="true" />
            <span>Voltar para a página inicial</span>
          </AppLink>
        </div>

        <div className="space-y-5 my-4">
          <div className="relative aspect-[16/10] rounded-2xl overflow-hidden border border-[#1F1714]/[0.09]">
            <ResilientImage
              src={heroStudioCardWebp}
              alt="Confeiteira finalizando bolo artesanal com morangos frescos"
              fallbackTitle="Confeita"
              width={1050}
              height={654}
              loading="eager"
              className="w-full h-full object-cover"
            />
            <div className="absolute bottom-3.5 left-3.5 right-3.5 rounded-xl bg-[#FEFCF9]/95 backdrop-blur-md border border-[#1F1714]/[0.09] px-4 py-3 flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-0.5">
                <p
                  data-testid="card-storefront-url"
                  className="text-xs font-semibold text-[#1F1714] break-all sm:break-normal"
                >
                  {storefrontDisplayUrl}
                </p>
                <p className="text-[11px] leading-snug text-[#61554E]">
                  Salvo na nuvem em tempo real para usar no celular e no computador
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-md bg-[#E7F3EE] text-[#1E6B52] text-[11px] font-semibold whitespace-nowrap shrink-0 mt-0.5">
                Pronta para a bio
              </span>
            </div>
          </div>

          <div className="space-y-3.5">
            <h2 className="font-display text-3xl font-medium tracking-[-0.025em] leading-[1.1] text-[#1F1714]">
              O cardápio responde o preço. Você decide a hora de{' '}
              <em className="italic font-normal text-[#C92A4F]">assar</em>.
            </h2>
            <ul className="space-y-2.5 text-sm text-[#61554E]">
              {[
                'Suas encomendas, clientes e cardápio sincronizados na nuvem',
                'Zero comissão sobre os seus bolos — Pix direto na sua conta',
                'Trava as vagas sozinha quando o dia lota',
              ].map((line) => (
                <li key={line} className="flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="w-5 h-5 rounded-md bg-[#E7F3EE] text-[#1E6B52] flex items-center justify-center shrink-0"
                  >
                    <Check size={12} weight="bold" />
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
      <div className="lg:col-span-6 flex flex-col justify-between p-5 pb-24 sm:p-8 sm:pb-24 lg:px-10 lg:py-8 lg:pb-16 xl:px-14 xl:py-9 xl:pb-16 bg-[#FEFCF9]">
        {/* Mobile Header (desktop already displays logo & back link on the editorial panel) */}
        <div className="flex items-center justify-between lg:hidden">
          <AppLink
            to="/"
            className="font-display font-semibold text-2xl tracking-[-0.03em] text-[#1F1714]"
          >
            confeita<span className="text-[#C92A4F]">.</span>
          </AppLink>

          <AppLink
            to="/"
            className="min-h-[40px] px-3 rounded-[10px] text-xs font-semibold text-[#61554E] hover:text-[#1F1714] hover:bg-[#F5F0E8] inline-flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft size={14} weight="bold" aria-hidden="true" />
            <span>Início</span>
          </AppLink>
        </div>

        <div className="w-full max-w-[420px] mx-auto my-5 lg:my-auto space-y-4">
          {/* Accessible Segmented Tablist with crisp studio radius & sliding espresso indicator */}
          <div
            role="tablist"
            aria-label="Escolha entre criar conta ou entrar"
            className="relative p-1 rounded-[10px] bg-[#F5F0E8] border border-[#1F1714]/[0.09] grid grid-cols-2"
          >
            {TABS.map((tab, index) => {
              const isSelected = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[tab.id] = el;
                  }}
                  id={`tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls={`panel-${tab.id}`}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => switchMode(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                  className={`relative z-10 min-h-[40px] rounded-[8px] text-xs font-semibold cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C92A4F] ${
                    isSelected
                      ? 'text-[#FEFCF9]'
                      : 'text-[#61554E] hover:text-[#1F1714]'
                  }`}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="account-mode-pill"
                      transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                      className="absolute inset-0 -z-10 rounded-[8px] bg-[#1F1714]"
                    />
                  )}
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div
            id={activePanelId}
            role="tabpanel"
            aria-labelledby={activeTabId}
            className="rounded-2xl bg-[#FFFFFF] border border-[#1F1714]/[0.09] p-5 sm:p-7 space-y-4"
          >
            <div className="space-y-1.5">
              <p
                data-testid="plan-badge"
                className="text-xs font-semibold text-[#C92A4F]"
              >
                {mode === 'signup'
                  ? planInfo.badgeText
                  : forgotPassword
                    ? 'Recuperação de acesso'
                    : 'Bem-vinda de volta'}
              </p>
              <h1 className="font-display text-[28px] sm:text-3xl font-medium tracking-[-0.025em] leading-[1.1] text-[#1F1714]">
                {mode === 'signup'
                  ? 'Crie a conta da sua confeitaria'
                  : forgotPassword
                    ? 'Recuperar sua senha'
                    : 'Acesse sua agenda'}
              </h1>
              <p className="text-sm text-[#61554E] leading-relaxed">
                {mode === 'signup'
                  ? 'Cadastre seu e-mail ou continue com Google para salvar cardápio, encomendas e clientes na nuvem.'
                  : forgotPassword
                    ? 'Coloca o e-mail cadastrado pra receber o link de recuperação.'
                    : 'Acesse seu painel para acompanhar encomendas, cardápio e clientes.'}
              </p>
            </div>

            {formError && (
              <div
                role="alert"
                className="px-3.5 py-2.5 rounded-[10px] bg-[#FEE2E2] border border-[#B91C1C]/15 text-[#B91C1C] text-xs font-semibold leading-relaxed"
              >
                {formError}
              </div>
            )}

            {resetSuccessEmail && (
              <div
                role="status"
                className="px-3.5 py-3 rounded-[10px] bg-[#E7F3EE] border border-[#1E6B52]/15 text-[#1E6B52] text-xs font-semibold leading-relaxed flex items-start gap-2.5"
              >
                <EnvelopeSimple size={16} weight="bold" className="shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Enviamos um link de recuperação para{' '}
                  <strong className="font-bold">{resetSuccessEmail}</strong>. Confira sua caixa de entrada e o spam.
                </span>
              </div>
            )}

            {/* Print 4 hierarchy: Clean form fields + Primary CTA first, Secondary Google underneath */}
            <form onSubmit={(e) => void handleEmailSubmit(e)} noValidate className="space-y-4">
              {mode === 'signup' && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="signup-atelier"
                    className="block text-xs font-semibold text-[#1F1714]"
                  >
                    Nome da confeitaria
                  </label>
                  <input
                    id="signup-atelier"
                    name="atelierName"
                    type="text"
                    required
                    autoComplete="organization"
                    placeholder="Ex.: Doceria da Marina"
                    value={atelierName}
                    onChange={(e) => {
                      setAtelierName(e.target.value);
                      if (fieldErrors.atelierName) {
                        setFieldErrors((prev) => ({ ...prev, atelierName: undefined }));
                      }
                    }}
                    aria-invalid={Boolean(fieldErrors.atelierName)}
                    aria-describedby={
                      fieldErrors.atelierName ? 'signup-atelier-error' : undefined
                    }
                    className={`w-full min-h-[44px] px-3.5 rounded-[10px] bg-[#FEFCF9] border text-sm text-[#1F1714] placeholder:text-[#8C7E75] focus:bg-[#FFFFFF] focus:outline-none focus:ring-2 transition-colors ${
                      fieldErrors.atelierName
                        ? 'border-[#B91C1C] focus:ring-[#B91C1C]/25'
                        : 'border-[#1F1714]/[0.14] focus:ring-[#1F1714] focus:border-transparent'
                    }`}
                  />
                  {fieldErrors.atelierName && (
                    <p
                      id="signup-atelier-error"
                      role="alert"
                      className="text-xs font-medium text-[#B91C1C]"
                    >
                      {fieldErrors.atelierName}
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-semibold text-[#1F1714]"
                >
                  E-mail
                </label>
                <input
                  id="auth-email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  inputMode="email"
                  placeholder="voce@suaconfeitaria.com.br"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (fieldErrors.email) {
                      setFieldErrors((prev) => ({ ...prev, email: undefined }));
                    }
                  }}
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? 'auth-email-error' : undefined}
                  className={`w-full min-h-[44px] px-3.5 rounded-[10px] bg-[#FEFCF9] border text-sm text-[#1F1714] placeholder:text-[#8C7E75] focus:bg-[#FFFFFF] focus:outline-none focus:ring-2 transition-colors ${
                    fieldErrors.email
                      ? 'border-[#B91C1C] focus:ring-[#B91C1C]/25'
                      : 'border-[#1F1714]/[0.14] focus:ring-[#1F1714] focus:border-transparent'
                  }`}
                />
                {fieldErrors.email && (
                  <p
                    id="auth-email-error"
                    role="alert"
                    className="text-xs font-medium text-[#B91C1C]"
                  >
                    {fieldErrors.email}
                  </p>
                )}
              </div>

              {!forgotPassword && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="auth-password"
                      className="block text-xs font-semibold text-[#1F1714]"
                    >
                      Senha
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => {
                          setForgotPassword(true);
                          setFieldErrors({});
                          setFormError('');
                          setResetSuccessEmail('');
                        }}
                        className="text-xs font-semibold text-[#C92A4F] hover:text-[#AD2041] underline underline-offset-2 cursor-pointer"
                      >
                        Esqueci minha senha
                      </button>
                    )}
                  </div>

                  <div className="relative">
                    <input
                      id="auth-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete={
                        mode === 'signup' ? 'new-password' : 'current-password'
                      }
                      placeholder={
                        mode === 'signup' ? 'Mínimo de 6 caracteres' : 'Sua senha'
                      }
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (fieldErrors.password) {
                          setFieldErrors((prev) => ({ ...prev, password: undefined }));
                        }
                      }}
                      aria-invalid={Boolean(fieldErrors.password)}
                      aria-describedby={
                        fieldErrors.password ? 'auth-password-error' : undefined
                      }
                      className={`w-full min-h-[44px] pl-3.5 pr-12 rounded-[10px] bg-[#FEFCF9] border text-sm text-[#1F1714] placeholder:text-[#8C7E75] focus:bg-[#FFFFFF] focus:outline-none focus:ring-2 transition-colors ${
                        fieldErrors.password
                          ? 'border-[#B91C1C] focus:ring-[#B91C1C]/25'
                          : 'border-[#1F1714]/[0.14] focus:ring-[#1F1714] focus:border-transparent'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                      className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[38px] min-h-[38px] rounded-[8px] text-[#61554E] hover:text-[#1F1714] inline-flex items-center justify-center cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeSlash size={16} weight="regular" aria-hidden="true" />
                      ) : (
                        <Eye size={16} weight="regular" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  {fieldErrors.password && (
                    <p
                      id="auth-password-error"
                      role="alert"
                      className="text-xs font-medium text-[#B91C1C]"
                    >
                      {fieldErrors.password}
                    </p>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={isBusy}
                className="w-full min-h-[48px] px-5 rounded-[10px] bg-[#C92A4F] hover:bg-[#AD2041] disabled:opacity-65 text-[#FEFCF9] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {emailLoading && (
                  <CircleNotch size={16} weight="bold" className="animate-spin" aria-hidden="true" />
                )}
                <span>
                  {emailLoading
                    ? forgotPassword
                      ? 'Enviando link...'
                      : mode === 'signup'
                        ? 'Criando conta...'
                        : 'Entrando...'
                    : forgotPassword
                      ? 'Enviar link de recuperação'
                      : mode === 'signup'
                        ? 'Criar conta com e-mail'
                        : 'Entrar com e-mail'}
                </span>
              </button>

              {forgotPassword && (
                <button
                  type="button"
                  onClick={() => {
                    setForgotPassword(false);
                    setFieldErrors({});
                    setFormError('');
                    setResetSuccessEmail('');
                  }}
                  className="w-full min-h-[40px] rounded-[10px] text-xs font-semibold text-[#61554E] hover:text-[#1F1714] hover:bg-[#F5F0E8] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ArrowLeft size={14} weight="bold" aria-hidden="true" />
                  <span>Voltar para entrar</span>
                </button>
              )}
            </form>

            {!forgotPassword && (
              <>
                <div className="relative flex items-center gap-3" aria-hidden="true">
                  <span className="h-px flex-1 bg-[#1F1714]/[0.09]" />
                  <span className="text-[11px] font-medium text-[#8C7E75]">ou</span>
                  <span className="h-px flex-1 bg-[#1F1714]/[0.09]" />
                </div>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleGoogleAuth()}
                  className="w-full min-h-[46px] px-5 rounded-[10px] bg-[#FFFFFF] hover:bg-[#F5F0E8] disabled:opacity-65 text-[#1F1714] border border-[#1F1714]/[0.14] hover:border-[#1F1714]/25 text-sm font-semibold inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
                >
                  {googleLoading ? (
                    <CircleNotch size={16} weight="bold" className="animate-spin text-[#C92A4F]" aria-hidden="true" />
                  ) : (
                    <GoogleGlyph />
                  )}
                  <span>
                    {googleLoading
                      ? 'Conectando com Google...'
                      : mode === 'signup'
                        ? 'Continuar com Google'
                        : 'Entrar com Google'}
                  </span>
                </button>
              </>
            )}

            {mode === 'signup' && (
              <div className="pt-2.5 border-t border-[#1F1714]/[0.08] text-center">
                <AppLink
                  to="/demo"
                  className="min-h-[38px] px-3 rounded-[10px] text-xs font-semibold text-[#61554E] hover:text-[#1F1714] hover:bg-[#F5F0E8] inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Sparkle size={14} weight="fill" className="text-[#C92A4F]" aria-hidden="true" />
                  <span>Prefere testar antes? Abrir painel demo</span>
                </AppLink>
              </div>
            )}

            <p className="text-[11px] text-center text-[#8C7E75] leading-relaxed">
              Ao continuar, você concorda com nossos{' '}
              <AppLink to="/termos" className="underline text-[#1F1714] hover:text-[#C92A4F]">
                Termos de Uso
              </AppLink>{' '}
              e{' '}
              <AppLink to="/privacidade" className="underline text-[#1F1714] hover:text-[#C92A4F]">
                Política de Privacidade
              </AppLink>
              .
            </p>
          </div>
        </div>

        <div className="text-center lg:text-right lg:pr-24 text-xs text-[#8C7E75] pt-4">
          Quer ver como fica para suas clientes?{' '}
          <AppLink
            to={`/p/${profile.slug}`}
            className="font-semibold text-[#1F1714] hover:text-[#C92A4F] underline underline-offset-2 transition-colors"
          >
            Ver vitrine de exemplo
          </AppLink>
        </div>
      </div>
    </div>
  );
}
