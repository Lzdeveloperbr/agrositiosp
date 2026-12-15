import type { Plugin } from "vite";

/**
 * Deixa o código do servidor menor (o plano grátis do Cloudflare Workers aceita até 3 MB
 * compactados). Bibliotecas que só rodam no navegador (diagramas do chat e geração de
 * PDF) são trocadas por versões vazias APENAS no servidor; no celular continuam completas.
 */
const SO_NO_NAVEGADOR: Record<string, string> = {
  mermaid: `const m = { initialize() {}, async parse() { return true; }, async render() { return { svg: "" }; } };
export default m;`,
  jspdf: `export class jsPDF { constructor() { throw new Error("PDF só é gerado no aparelho."); } }
export default jsPDF;`,
};

const PREFIXO = "\0so-no-navegador:";

export function servidorLeve(): Plugin {
  return {
    name: "aviario-servidor-leve",
    enforce: "pre",
    resolveId(id) {
      if (!(id in SO_NO_NAVEGADOR)) return null;
      if (this.environment?.config.consumer !== "server") return null;
      return PREFIXO + id;
    },
    load(id) {
      if (!id.startsWith(PREFIXO)) return null;
      return SO_NO_NAVEGADOR[id.slice(PREFIXO.length)];
    },
  };
}
