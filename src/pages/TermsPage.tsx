import { ArrowLeft } from '@phosphor-icons/react';
import { AppLink } from '../utils/router';

export function TermsPage() {
  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1F1714]">
      <header className="sticky top-0 z-30 h-16 bg-[#FAF7F2]/85 backdrop-blur-md border-b border-[#1F1714]/[0.08]">
        <div className="max-w-3xl mx-auto h-full px-5 sm:px-8 flex items-center justify-between gap-4">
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
            <ArrowLeft className="w-4 h-4" />
            <span>Voltar ao início</span>
          </AppLink>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-10">
        <div className="space-y-3 border-b border-[#1F1714]/[0.09] pb-8">
          <p className="text-xs font-semibold text-[#C92A4F]">
            Regras de uso da plataforma
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-medium tracking-[-0.025em] leading-[1.08] text-[#1F1714]">
            Termos de Uso
          </h1>
          <p className="text-sm text-[#61554E]">
            Última atualização: 2026 · Regras simples, transparentes e sem letra miúda.
          </p>
        </div>

        <article className="space-y-8 text-sm sm:text-base leading-relaxed text-[#61554E]">
          <section className="space-y-2.5">
            <h2 className="font-display text-2xl font-medium text-[#1F1714]">
              1. O que é o Confeita
            </h2>
            <p>
              O Confeita é uma plataforma de cardápio online, agenda de produção e organização de encomendas feita para confeiteiras artesanais. Ao criar uma conta ou acessar uma vitrine pública, você concorda com estes Termos de Uso.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-2xl font-medium text-[#1F1714]">
              2. Conta e responsabilidade sobre o cardápio
            </h2>
            <p>
              A confeiteira é responsável pelas informações cadastradas em sua vitrine, incluindo preços, fotos, prazos de antecedência, disponibilidade de datas, ingredientes, avisos sobre alergênicos e entrega ou retirada dos produtos. Mantenha seus dados de acesso protegidos e atualizados.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-2xl font-medium text-[#1F1714]">
              3. Pagamentos via Pix e zero comissão
            </h2>
            <p>
              O Confeita não intermedia pagamentos nem cobra comissão sobre os bolos e doces vendidos. O sinal ou pagamento integral via Pix é combinado e transferido diretamente para a conta informada pela confeiteira, cabendo a ela confirmar o recebimento e emitir eventual comprovante ou nota fiscal.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-2xl font-medium text-[#1F1714]">
              4. Planos, testes e cancelamento
            </h2>
            <p>
              O Plano Grátis pode ser usado sem cartão de crédito dentro do limite mensal informado na página de planos. Nos planos profissionais, você pode cancelar a renovação a qualquer momento sem multa, mantendo acesso até o fim do período contratado.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-2xl font-medium text-[#1F1714]">
              5. Privacidade e proteção de dados
            </h2>
            <p>
              O tratamento de dados pessoais da confeiteira e de suas clientes segue nossa{' '}
              <AppLink to="/privacidade" className="underline font-semibold text-[#1F1714]">
                Política de Privacidade
              </AppLink>{' '}
              e a Lei Geral de Proteção de Dados (LGPD).
            </p>
          </section>
        </article>
      </main>
    </div>
  );
}
