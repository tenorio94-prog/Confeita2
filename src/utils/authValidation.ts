export type AccountPlanId = 'gratis' | 'mensal' | 'anual';

export interface AccountPlanInfo {
  id: AccountPlanId;
  badgeText: string;
}

const PLAN_MAP: Record<AccountPlanId, AccountPlanInfo> = {
  gratis: {
    id: 'gratis',
    badgeText: 'Plano Grátis · sem cartão de crédito',
  },
  mensal: {
    id: 'mensal',
    badgeText: 'Plano Profissional Mensal · 7 dias grátis',
  },
  anual: {
    id: 'anual',
    badgeText: 'Plano Profissional Anual · 7 dias grátis',
  },
};

export function resolveAccountPlan(search: string): AccountPlanInfo {
  try {
    const params = new URLSearchParams(search);
    const raw = (params.get('plano') ?? '').trim().toLowerCase();
    if (raw === 'mensal' || raw === 'anual' || raw === 'gratis') {
      return PLAN_MAP[raw];
    }
  } catch {
    // Fallback safely to gratis
  }
  return PLAN_MAP.gratis;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const MIN_PASSWORD_LENGTH = 6;

export function isValidEmail(email: string): boolean {
  return EMAIL_PATTERN.test(email.trim());
}

export interface SignupFormErrors {
  atelierName?: string;
  email?: string;
  password?: string;
}

export interface LoginFormErrors {
  email?: string;
  password?: string;
}

export function validateSignupForm(input: {
  atelierName: string;
  email: string;
  password: string;
}): SignupFormErrors {
  const errors: SignupFormErrors = {};
  const trimmedName = input.atelierName.trim();
  const trimmedEmail = input.email.trim();

  if (!trimmedName) {
    errors.atelierName = 'Informe o nome da sua confeitaria.';
  } else if (trimmedName.length < 2) {
    errors.atelierName = 'O nome da confeitaria precisa ter pelo menos 2 caracteres.';
  }

  if (!trimmedEmail) {
    errors.email = 'Informe seu e-mail.';
  } else if (!isValidEmail(trimmedEmail)) {
    errors.email = 'Digite um e-mail válido, como voce@exemplo.com.';
  }

  if (!input.password) {
    errors.password = 'Crie uma senha para acessar sua conta.';
  } else if (input.password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `A senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`;
  }

  return errors;
}

export function validateLoginForm(input: {
  email: string;
  password: string;
}): LoginFormErrors {
  const errors: LoginFormErrors = {};
  const trimmedEmail = input.email.trim();

  if (!trimmedEmail) {
    errors.email = 'Informe o e-mail da sua conta.';
  } else if (!isValidEmail(trimmedEmail)) {
    errors.email = 'Digite um e-mail válido.';
  }

  if (!input.password) {
    errors.password = 'Informe sua senha.';
  } else if (input.password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `A senha deve ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`;
  }

  return errors;
}

export function validateResetEmail(email: string): string | null {
  const trimmed = email.trim();
  if (!trimmed) {
    return 'Informe o e-mail cadastrado para receber o link de recuperação.';
  }
  if (!isValidEmail(trimmed)) {
    return 'Digite um e-mail válido para enviarmos a recuperação.';
  }
  return null;
}

export function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';

  switch (code) {
    case 'auth/email-already-in-use':
      return 'Este e-mail já está cadastrado. Clique na aba "Entrar" para acessar sua conta.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'E-mail ou senha incorretos. Confira os dados ou clique em "Esqueci minha senha".';
    case 'auth/weak-password':
      return 'Escolha uma senha um pouco mais forte, com pelo menos 6 caracteres.';
    case 'auth/invalid-email':
      return 'O endereço de e-mail informado não parece válido.';
    case 'auth/too-many-requests':
      return 'Muitas tentativas em sequência. Aguarde alguns minutos e tente novamente.';
    case 'auth/network-request-failed':
      return 'Sem conexão no momento. Verifique sua internet e tente novamente.';
    case 'auth/popup-closed-by-user':
      return 'A janela do Google foi fechada antes de concluir o acesso. Tente novamente ou entre com e-mail e senha.';
    case 'auth/popup-blocked':
      return 'O navegador bloqueou a janela do Google. Libere o pop-up ou entre com e-mail e senha logo abaixo.';
    case 'auth/cancelled-popup-request':
      return 'Outra janela de login já está aberta. Conclua ou tente novamente.';
    case 'auth/operation-not-allowed':
      return 'O acesso com e-mail e senha ainda precisa ser habilitado no painel do Firebase. Você pode usar "Continuar com Google" enquanto isso.';
    case 'auth/unauthorized-domain':
      return 'Este domínio ainda não foi autorizado no Firebase Authentication. Tente novamente após autorizar o domínio.';
    default:
      return 'Não foi possível concluir o acesso agora. Tente novamente em instantes.';
  }
}
