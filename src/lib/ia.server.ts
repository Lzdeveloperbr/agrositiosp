/**
 * Provedor de IA do servidor. Sem o Lovable: Google Gemini pela API compatível com OpenAI
 * (GEMINI_API_KEY). Com o Lovable: o gateway de IA dele (LOVABLE_API_KEY). Todas as
 * funções de IA passam por aqui, para trocar de provedor sem mexer nas telas.
 */
export type ProvedorIa = {
  nome: "gemini" | "lovable";
  baseURL: string;
  key: string;
  headers: Record<string, string>;
};

const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/openai";
const LOVABLE_URL = "https://ai.gateway.lovable.dev/v1";

export function provedorIa(): ProvedorIa | null {
  const gemini = process.env["GEMINI_API_KEY"];
  if (gemini)
    return {
      nome: "gemini",
      baseURL: GEMINI_URL,
      key: gemini,
      headers: { Authorization: `Bearer ${gemini}` },
    };
  const lovable = process.env["LOVABLE_API_KEY"];
  if (lovable)
    return {
      nome: "lovable",
      baseURL: LOVABLE_URL,
      key: lovable,
      headers: { Authorization: `Bearer ${lovable}`, "Lovable-API-Key": lovable },
    };
  return null;
}

export function exigirProvedorIa(): ProvedorIa {
  const p = provedorIa();
  if (!p) throw new Error("O serviço de IA ainda não está configurado.");
  return p;
}

/** "rapido" para textos e notas; "forte" para laudos com fotos. */
export type NivelIa = "rapido" | "forte";

export function modeloIa(p: ProvedorIa, nivel: NivelIa, modeloLovable?: string): string {
  if (p.nome === "gemini")
    return nivel === "forte"
      ? (process.env["GEMINI_MODEL_PRO"] ?? "gemini-2.5-pro")
      : (process.env["GEMINI_MODEL"] ?? "gemini-2.5-flash");
  return modeloLovable ?? (nivel === "forte" ? "google/gemini-2.5-pro" : "google/gemini-2.5-flash");
}

type Parte = { type: string; image_url?: { url: string }; [k: string]: unknown };
type Mensagem = { role: string; content: string | Parte[] };

const MAX_IMAGEM = 8 * 1024 * 1024;

/** O Gemini só aceita imagem embutida: baixa fotos por link e envia em base64. */
async function embutirImagens(mensagens: Mensagem[]): Promise<Mensagem[]> {
  return Promise.all(
    mensagens.map(async (m) => {
      if (typeof m.content === "string") return m;
      const content = await Promise.all(
        m.content.map(async (p) => {
          const url = p.image_url?.url;
          if (p.type !== "image_url" || !url || !/^https?:\/\//i.test(url)) return p;
          const r = await fetch(url);
          if (!r.ok) throw new Error("Não foi possível ler uma das fotos.");
          const buf = await r.arrayBuffer();
          if (buf.byteLength > MAX_IMAGEM) throw new Error("Foto grande demais para análise.");
          const tipo = r.headers.get("content-type")?.split(";")[0] || "image/jpeg";
          return {
            ...p,
            image_url: { url: `data:${tipo};base64,${Buffer.from(buf).toString("base64")}` },
          };
        }),
      );
      return { ...m, content };
    }),
  );
}

/** Chat completions no provedor configurado (mesmo formato da API da OpenAI). */
export async function chatIa(o: {
  nivel: NivelIa;
  messages: Mensagem[];
  modeloLovable?: string;
  response_format?: { type: "json_object" };
}): Promise<Response> {
  const p = exigirProvedorIa();
  const messages = p.nome === "gemini" ? await embutirImagens(o.messages) : o.messages;
  return fetch(`${p.baseURL}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...p.headers },
    body: JSON.stringify({
      model: modeloIa(p, o.nivel, o.modeloLovable),
      messages,
      ...(o.response_format ? { response_format: o.response_format } : {}),
    }),
  });
}
