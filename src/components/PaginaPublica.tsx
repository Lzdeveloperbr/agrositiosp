import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import logoUrl from "@/assets/logo-aviario-pro.webp";
import { EMAIL_CONTATO, NOME_APP, RESPONSAVEL } from "@/lib/legal";

/** Moldura das páginas públicas (sem login): política de privacidade e exclusão de dados. */
export function PaginaPublica({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="min-h-[100dvh] bg-background px-4 pb-12 pt-[max(1.5rem,env(safe-area-inset-top))]">
      <article className="mx-auto max-w-3xl">
        <header className="mb-6 flex items-center gap-3 border-b border-border pb-5">
          <img src={logoUrl} alt={NOME_APP} width={56} height={56} className="h-14 w-14" />
          <div>
            <p className="eyebrow">{NOME_APP}</p>
            <h1 className="text-2xl md:text-3xl">{titulo}</h1>
          </div>
        </header>
        <div className="legal space-y-4 text-[15px] leading-relaxed text-foreground/90">
          {children}
        </div>
        <footer className="mt-10 flex flex-wrap gap-x-5 gap-y-2 border-t border-border pt-5 text-sm text-muted-foreground">
          <span>
            {RESPONSAVEL} ·{" "}
            <a className="text-primary underline" href={`mailto:${EMAIL_CONTATO}`}>
              {EMAIL_CONTATO}
            </a>
          </span>
          <Link to="/privacidade" className="text-primary underline">
            Política de privacidade
          </Link>
          <Link to="/excluir-conta" className="text-primary underline">
            Excluir conta e dados
          </Link>
          <Link to="/" className="text-primary underline">
            Abrir o app
          </Link>
        </footer>
      </article>
    </div>
  );
}
