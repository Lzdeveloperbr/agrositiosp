import { createFileRoute, Link } from "@tanstack/react-router";
import { PaginaPublica } from "@/components/PaginaPublica";
import { EMAIL_CONTATO, NOME_APP, RESPONSAVEL, VIGENCIA_POLITICA } from "@/lib/legal";

export const Route = createFileRoute("/privacidade")({
  head: () => ({
    meta: [
      { title: `Política de privacidade — ${NOME_APP}` },
      {
        name: "description",
        content: `Como o ${NOME_APP} coleta, usa, guarda e protege os dados da granja e dos usuários.`,
      },
    ],
  }),
  component: Privacidade,
});

function H2({ children }: { children: React.ReactNode }) {
  return <h2 className="pt-4 text-xl font-bold">{children}</h2>;
}

function Privacidade() {
  return (
    <PaginaPublica titulo="Política de privacidade">
      <p className="text-sm text-muted-foreground">Em vigor desde {VIGENCIA_POLITICA}.</p>
      <p>
        Esta política explica como o aplicativo <strong>{NOME_APP}</strong> trata os dados de quem o
        utiliza, de acordo com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018 — LGPD). O
        responsável pelo tratamento (controlador) é <strong>{RESPONSAVEL}</strong>, contato:{" "}
        <a className="text-primary underline" href={`mailto:${EMAIL_CONTATO}`}>
          {EMAIL_CONTATO}
        </a>
        .
      </p>

      <H2>1. Como funciona o acesso</H2>
      <p>
        O {NOME_APP} não usa cadastro com senha pessoal. Cada granja tem um{" "}
        <strong>código de acesso</strong>, e todas as pessoas que conhecem esse código (família,
        funcionários) acessam os mesmos dados da granja. Por isso, compartilhe o código só com quem
        trabalha na granja.
      </p>

      <H2>2. Dados que coletamos</H2>
      <ul className="list-disc space-y-1 pl-6">
        <li>
          <strong>Identificação da granja:</strong> nome e código de acesso da granja, e o nome do
          operador informado ao entrar.
        </li>
        <li>
          <strong>Dados de produção que você lança:</strong> lotes, mortalidade, eliminados,
          pesagens, medições do galpão (temperatura, umidade, água, ração), entregas de ração,
          estoque, tarefas, diário, calendário sanitário e lançamentos financeiros da granja.
        </li>
        <li>
          <strong>Fotos que você envia:</strong> no diário, em notas de ração e na análise das aves.
        </li>
        <li>
          <strong>Localização:</strong> as coordenadas da granja, quando você as informa, para
          mostrar o clima da região; e a posição GPS no diário, quando você permite.
        </li>
        <li>
          <strong>Mensagens do chat da equipe</strong> da granja.
        </li>
        <li>
          <strong>Assinatura:</strong> plano, situação, data de vencimento, o identificador da
          assinatura ou do pagamento no Mercado Pago (ou no Google Play) e, se você assinar no
          cartão, o e-mail informado ao Mercado Pago.{" "}
          <strong>Não recebemos nem guardamos dados de cartão</strong>; o pagamento é feito e
          processado pelo Mercado Pago (ou pelo Google Play).
        </li>
        <li>
          <strong>Dados guardados só no seu aparelho:</strong> preferências, rascunhos de pesagem,
          lançamentos ainda não enviados por falta de internet, parâmetros de planejamento e a
          última situação da assinatura (para funcionar sem sinal).
        </li>
      </ul>

      <H2>3. Para que usamos os dados</H2>
      <ul className="list-disc space-y-1 pl-6">
        <li>
          Fazer o aplicativo funcionar: guardar e sincronizar os lançamentos entre as pessoas da
          granja.
        </li>
        <li>
          Calcular indicadores (peso previsto, conversão, estoque do silo, plano de ação,
          planejamento de abate) e enviar alertas.
        </li>
        <li>Mostrar o clima da região da granja.</li>
        <li>
          Responder perguntas no assistente de inteligência artificial e analisar fotos, quando você
          usa esses recursos.
        </li>
        <li>Controlar a assinatura e liberar os recursos do plano contratado.</li>
        <li>Dar suporte quando você entra em contato.</li>
      </ul>
      <p>
        As bases legais são a execução do contrato de uso do aplicativo e, quando for o caso, o seu
        consentimento (por exemplo, localização e fotos).
      </p>

      <H2>4. Com quem os dados são compartilhados</H2>
      <p>
        Não vendemos dados e não usamos os dados para publicidade. Eles são tratados apenas pelos
        serviços necessários para o app funcionar:
      </p>
      <ul className="list-disc space-y-1 pl-6">
        <li>
          <strong>Hospedagem e banco de dados</strong> (Lovable Cloud, Supabase e Cloudflare), onde
          os dados da granja ficam armazenados.
        </li>
        <li>
          <strong>Mercado Pago</strong> (ou Google Play, quando o app vier da loja), para cobrança e
          gestão da assinatura.
        </li>
        <li>
          <strong>Provedor de inteligência artificial</strong> (por meio do Lovable AI), que recebe
          os dados do lote e as fotos somente quando você usa o assistente, a voz ou a análise de
          fotos.
        </li>
        <li>
          <strong>Open-Meteo</strong>, que recebe apenas as coordenadas da granja para fornecer a
          previsão do tempo.
        </li>
        <li>
          <strong>Microsoft OneDrive</strong>, somente se você conectar essa integração.
        </li>
        <li>Autoridades, quando exigido por lei ou ordem judicial.</li>
      </ul>

      <H2>5. Por quanto tempo guardamos</H2>
      <p>
        Os dados da granja ficam guardados enquanto a granja estiver em uso. Quando você pede a
        exclusão, apagamos os dados em até 15 dias, exceto o que a lei obriga a manter. Os registros
        de pagamento são mantidos pelo Mercado Pago (ou Google Play) conforme as regras deles e a
        lei.
      </p>

      <H2>6. Seus direitos</H2>
      <p>
        Você pode pedir a qualquer momento: confirmação de que tratamos seus dados, acesso,
        correção, cópia, anonimização ou exclusão, informação sobre compartilhamento e revogação do
        consentimento (art. 18 da LGPD). Escreva para{" "}
        <a className="text-primary underline" href={`mailto:${EMAIL_CONTATO}`}>
          {EMAIL_CONTATO}
        </a>
        . Para apagar a granja na hora, use{" "}
        <Link to="/excluir-conta" className="text-primary underline">
          Excluir conta e dados
        </Link>
        . Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).
      </p>

      <H2>7. Segurança</H2>
      <p>
        Os dados trafegam com criptografia (HTTPS), e as tabelas do banco aplicam regras de acesso
        por granja. As fotos, porém, são servidas por URLs públicas diretas: qualquer pessoa que
        tenha o link de uma imagem pode visualizá-la, mesmo sem o código da granja. O aplicativo não
        oferece listagem pública dessas imagens, mas isso não equivale a armazenamento privado.
        Evite compartilhar links diretos de fotos publicamente. Arquivos já enviados para serviços
        externos conectados, como OneDrive ou Google Drive, e cópias baixadas para o aparelho
        permanecem nesses locais e precisam ser removidos diretamente pelo titular. A assinatura só
        pode ser alterada pelo servidor depois de confirmada pelo Google Play ou Mercado Pago.
        Nenhum sistema é totalmente imune a falhas; se ocorrer um incidente relevante, avisaremos os
        afetados e a ANPD conforme a lei.
      </p>

      <H2>8. Público</H2>
      <p>
        O {NOME_APP} é um aplicativo profissional para produtores rurais e não é destinado a menores
        de 18 anos.
      </p>

      <H2>9. Alterações</H2>
      <p>
        Esta política pode ser atualizada. A data no topo mostra a versão em vigor; mudanças
        importantes serão avisadas no aplicativo.
      </p>
    </PaginaPublica>
  );
}
