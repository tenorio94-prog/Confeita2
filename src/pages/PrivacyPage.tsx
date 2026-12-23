import { ArrowLeft } from '@phosphor-icons/react';
import { AppLink } from '../utils/router';

export function PrivacyPage() {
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
            Transparência e LGPD
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-medium tracking-[-0.025em] leading-[1.08] text-[#1F1714]">
            Política de Privacidade
          </h1>
          <p className="text-sm text-[#61554E]">
            Última atualização: 2026 · Como o Confeita trata seus dados — em português claro, sem letra miúda.
          </p>
        </div>

        <article className="space-y-8 text-sm sm:text-base leading-relaxed text-[#61554E]">
          <section className="space-y-2.5">
            <h2 className="font-display text-2xl font-medium text-[#1F1714]">
              1. Quais dados coletamos
            </h2>
            <p>
              Para que a confeiteira organize encomendas e para que a cliente receba seu doce no horário combinado, coletamos apenas o essencial: nome da confeitaria, e-mail, WhatsApp, chave Pix cadastrada pela própria confeiteira e os dados de cada encomenda (nome da cliente, telefone, endereço quando houver entrega e observações sobre alergias).
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-2xl font-medium text-[#1F1714]">
              2. Pagamentos e Pix
            </h2>
            <p>
              O Confeita não intermedia pagamentos, não cobra comissão por bolo vendido e nunca armazena dados bancários sigilosos ou senhas de banco. A chave Pix exibida na vitrine pertence diretamente à confeiteira.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-2xl font-medium text-[#1F1714]">
              3. Uso dos dados das clientes
            </h2>
            <p>
              Os dados enviados por uma cliente em uma vitrine pública (<strong className="text-[#1F1714]">/p/nome-da-confeitaria</strong>) são utilizados exclusivamente pela confeitaria escolhida para confirmar a encomenda, verificar restrições alimentares, enviar atualizações no WhatsApp e concluir a entrega ou retirada. Nunca vendemos ou compartilhamos listas de clientes com terceiros.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-2xl font-medium text-[#1F1714]">
              4. Seus direitos pela LGPD
            </h2>
            <p>
              A qualquer momento, tanto a confeiteira quanto suas clientes podem solicitar acesso, exportação (disponível em JSON dentro da aba Ajustes), correção ou exclusão definitiva dos dados cadastrados. Consulte também nossos{' '}
              <AppLink to="/termos" className="underline font-semibold text-[#1F1714]">
                Termos de Uso
              </AppLink>
              .
            </p>
          </section>
        </article>
      </main>
    </div>
  );
}
