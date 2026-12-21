// Avisa (notificação do sistema) quando chega mensagem nova no chat da equipe.
// Funciona no computador e no celular com o app aberto/instalado.
import { useEffect, useRef } from "react";
import { useRouterState } from "@tanstack/react-router";
import { useFazenda } from "@/lib/cloud/fazenda";
import { notificar, notifSupportada } from "@/lib/notifications";

const SEEN_KEY = "agro:chat-last-seen";

export function ChatNotifier() {
  const { client, fazendaId, operador } = useFazenda();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const pathRef = useRef(pathname);
  const operadorRef = useRef(operador);
  pathRef.current = pathname;
  operadorRef.current = operador;

  useEffect(() => {
    if (!fazendaId || !notifSupportada()) return;

    let cancel = false;
    // Por granja: a última mensagem vista numa granja não esconde as novas de outra.
    const chave = `${SEEN_KEY}:${fazendaId}`;
    let ultimo = localStorage.getItem(chave) || "";

    const checar = async () => {
      // Sem permissão não há como avisar: nem consulta (a permissão é pedida no cartão da central).
      if (Notification.permission !== "granted") return;
      const { data, error } = await client
        .from("mensagens")
        .select("id, autor, texto, created_at")
        .order("created_at", { ascending: false })
        .limit(10);
      if (cancel || error || !data) return;

      // Na primeira checagem deste aparelho só marca o ponto de partida: mensagens antigas
      // não viram aviso. Com o chat vazio, a primeira mensagem que chegar já é nova ("0").
      const primeiraVez = !ultimo;
      const novas = data
        .filter((m) => m.created_at > ultimo)
        .filter((m) => (m.autor || "").trim() !== (operadorRef.current || "").trim())
        .reverse();

      ultimo = data[0]?.created_at ?? "0";
      localStorage.setItem(chave, ultimo);
      if (primeiraVez) return;

      const noChat = pathRef.current === "/chat" && !document.hidden;
      if (noChat) return;

      for (const m of novas.slice(-3)) {
        void notificar(`chat:${m.id}`, `💬 ${m.autor}`, String(m.texto).slice(0, 140), "/chat");
      }
    };

    void checar();
    // Não consulta com o app em segundo plano: economiza bateria e dados.
    const timer = setInterval(() => {
      if (!document.hidden) void checar();
    }, 10000);
    const onFocus = () => {
      if (!document.hidden) void checar();
    };
    document.addEventListener("visibilitychange", onFocus);

    return () => {
      cancel = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [client, fazendaId]);

  return null;
}
