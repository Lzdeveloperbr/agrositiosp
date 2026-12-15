import { createFileRoute } from "@tanstack/react-router";
import { Apresentacao } from "@/components/Apresentacao";
import { NOME_APP } from "@/lib/legal";

const DESCRICAO =
  "App de gestão de frango de corte: lançamento do dia até sem internet, previsão de peso, silo ao vivo, piloto automático do lote e melhor dia de abate.";

export const Route = createFileRoute("/conheca")({
  head: () => ({
    meta: [
      { title: `${NOME_APP} — Gestão de frango de corte no celular` },
      { name: "description", content: DESCRICAO },
      { property: "og:title", content: `${NOME_APP} — Gestão de frango de corte no celular` },
      { property: "og:description", content: DESCRICAO },
    ],
  }),
  component: () => <Apresentacao />,
});
