import { createFileRoute, Link } from "@tanstack/react-router";
import { Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PaginaPublica } from "@/components/PaginaPublica";
import { EMAIL_CONTATO, NOME_APP } from "@/lib/legal";
import { linkGerenciarAssinatura } from "@/lib/play-billing";
import { ExcluirGranjaCard } from "@/components/ExcluirGranjaCard";
import { useFazenda } from "@/lib/cloud/fazenda";

export const Route = createFileRoute("/excluir-conta")({
  head: () => ({
    meta: [
      { title: `Excluir conta e dados — ${NOME_APP}` },
      {
        name: "description",
        content: `Como pedir a exclusão da granja e de todos os dados no ${NOME_APP}.`,
      },
    ],
  }),
  component: ExcluirConta,
});

const ASSUNTO = `Excluir granja — ${NOME_APP}`;
const CORPO = [
  "Quero excluir minha granja e todos os dados do Aviário Pro.",
  "",
  "Código da granja: ",
  "Nome da granja: ",
  "Meu nome: ",
].join("\n");

function ExcluirConta() {
  const { fazendaId } = useFazenda();
  const mailto = `mailto:${EMAIL_CONTATO}?subject=${encodeURIComponent(ASSUNTO)}&body=${encodeURIComponent(CORPO)}`;
  return (
    <PaginaPublica titulo="Excluir conta e dados">
      <p>
        No {NOME_APP}, a "conta" é a <strong>granja</strong>, identificada pelo código de acesso.
        Você pode pedir a exclusão da granja e de todos os dados dela a qualquer momento.
      </p>

      {fazendaId ? (
        <ExcluirGranjaCard />
      ) : (
        <p className="rounded-lg border border-border bg-muted/40 p-3 text-sm">
          Para excluir na hora, entre na granja pelo app e abra o menu{" "}
          <strong>Privacidade e dados</strong> → <strong>Excluir conta e dados</strong>. Se não
          conseguir entrar, peça por e-mail como explicado abaixo.
        </p>
      )}

      <h2 className="pt-4 text-xl font-bold">Ou peça por e-mail</h2>
      <ol className="list-decimal space-y-1 pl-6">
        <li>
          Envie um e-mail para <strong>{EMAIL_CONTATO}</strong> com o assunto "{ASSUNTO}".
        </li>
        <li>
          Informe o <strong>código da granja</strong>, o nome da granja e o seu nome.
        </li>
        <li>Para proteger a granja, podemos pedir uma confirmação antes de apagar.</li>
      </ol>
      <Button asChild className="h-12">
        <a href={mailto}>
          <Mail className="h-4 w-4" /> Pedir exclusão por e-mail
        </a>
      </Button>

      <h2 className="pt-4 text-xl font-bold">O que é apagado</h2>
      <p>
        Todos os dados da granja: lotes, lançamentos diários, pesagens, medições, silo e entregas de
        ração, estoque, tarefas, diário e fotos, chat da equipe, finanças e o registro da
        assinatura. Pelo app, a exclusão é feita na hora; por e-mail, em até{" "}
        <strong>15 dias</strong>. Não pode ser desfeita. Antes, se quiser, exporte seus dados em{" "}
        <strong>Backup</strong> dentro do app.
      </p>

      <h2 className="pt-4 text-xl font-bold">O que pode ser mantido</h2>
      <p>
        Apenas o que a lei obrigar a guardar. Os registros de pagamento ficam com o Mercado Pago (ou
        Google Play), conforme as regras deles; não temos acesso a dados de cartão.
      </p>

      <h2 className="pt-4 text-xl font-bold">E a cobrança?</h2>
      <p>
        Assinatura no cartão pelo <strong>Mercado Pago</strong>: ao excluir a granja pelo app, a
        renovação é cancelada automaticamente. Se pedir por e-mail, cancelamos junto. Também dá para
        cancelar em{" "}
        <a
          className="text-primary underline"
          href="https://www.mercadopago.com.br/subscriptions"
          target="_blank"
          rel="noreferrer"
        >
          mercadopago.com.br/subscriptions
        </a>
        . Pix e boleto não renovam sozinhos.
      </p>
      <h2 className="pt-4 text-xl font-bold">Se o app veio do Google Play</h2>
      <p>
        Apagar a granja <strong>não cancela a cobrança do Google Play</strong>. Cancele lá para não
        ser cobrado no próximo mês:{" "}
        <a
          className="text-primary underline"
          href={linkGerenciarAssinatura()}
          target="_blank"
          rel="noreferrer"
        >
          gerenciar assinaturas
        </a>
        .
      </p>

      <p className="text-sm text-muted-foreground">
        Saiba mais na{" "}
        <Link to="/privacidade" className="text-primary underline">
          política de privacidade
        </Link>
        .
      </p>
    </PaginaPublica>
  );
}
