import { createFileRoute, Link } from "@tanstack/react-router";
import { Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PaginaPublica } from "@/components/PaginaPublica";
import { EMAIL_CONTATO, NOME_APP } from "@/lib/legal";
import { linkGerenciarAssinatura } from "@/lib/play-billing";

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
  const mailto = `mailto:${EMAIL_CONTATO}?subject=${encodeURIComponent(ASSUNTO)}&body=${encodeURIComponent(CORPO)}`;
  return (
    <PaginaPublica titulo="Excluir conta e dados">
      <p>
        No {NOME_APP}, a "conta" é a <strong>granja</strong>, identificada pelo código de acesso.
        Você pode pedir a exclusão da granja e de todos os dados dela a qualquer momento.
      </p>

      <h2 className="pt-4 text-xl font-bold">Como pedir</h2>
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
        assinatura. A exclusão é feita em até <strong>15 dias</strong> e não pode ser desfeita.
        Antes, se quiser, exporte seus dados em <strong>Backup</strong> dentro do app.
      </p>

      <h2 className="pt-4 text-xl font-bold">O que pode ser mantido</h2>
      <p>
        Apenas o que a lei obrigar a guardar. Os registros de pagamento ficam com o Google Play,
        conforme as regras dele; não temos acesso a dados de cartão.
      </p>

      <h2 className="pt-4 text-xl font-bold">Cancele a assinatura no Google Play</h2>
      <p>
        Apagar a granja <strong>não cancela a cobrança</strong>. Cancele a assinatura no Google Play
        para não ser cobrado no próximo mês:{" "}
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
