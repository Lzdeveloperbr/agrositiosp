import { useEffect, useState } from "react";
import {
  Outlet,
  Link,
  createRootRoute,
  HeadContent,
  Scripts,
  useRouterState,
} from "@tanstack/react-router";
import { Toaster } from "@/components/ui/sonner";
import { FazendaProvider, useFazenda } from "@/lib/cloud/fazenda";
import { EntrarFazenda } from "@/components/EntrarFazenda";
import { Apresentacao } from "@/components/Apresentacao";
import { VitrinePlanos } from "@/components/VitrinePlanos";
import { AvisoAssinatura } from "@/components/AvisoAssinatura";
import { AssinaturaProvider, useAssinatura } from "@/lib/cloud/assinatura";

import appCss from "../styles.css?url";
import logoUrl from "@/assets/logo-aviario-pro.webp";
import { ROTAS_PUBLICAS } from "@/lib/legal";

/** Endereço público do site (definido na publicação quando houver domínio próprio). */
const SITE_URL = (import.meta.env.VITE_SITE_URL as string | undefined)?.replace(/\/+$/, "");

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Página não encontrada</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Esta página não existe ou foi removida.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Voltar à central
          </Link>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { name: "theme-color", content: "#f7faf7" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { name: "apple-mobile-web-app-title", content: "Aviário Pro" },
      { name: "mobile-web-app-capable", content: "yes" },
      { title: "Aviário Pro — Gestão de frango de corte" },
      {
        name: "description",
        content: "Gestão profissional de frango de corte: lotes, manejo, peso, silo e sanidade.",
      },
      { name: "author", content: "Aviário Pro" },
      { property: "og:site_name", content: "Aviário Pro" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@600;700;800&display=swap",
      },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "icon", type: "image/png", sizes: "192x192", href: "/icon-192.png" },
      { rel: "icon", type: "image/png", sizes: "512x512", href: "/icon-512.png" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: "Aviário Pro",
          ...(SITE_URL ? { url: SITE_URL } : {}),
          applicationCategory: "BusinessApplication",
          description: "Gestão profissional de frango de corte.",
          inLanguage: "pt-BR",
        }),
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Toaster richColors position="top-right" />
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  return (
    <FazendaProvider>
      <AssinaturaProvider>
        <Gate />
      </AssinaturaProvider>
    </FazendaProvider>
  );
}

function Gate() {
  const { fazendaId, pronto } = useFazenda();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const pediuEntrar = useRouterState({ select: (s) => s.location.searchStr.includes("entrar") });
  const [entrando, setEntrando] = useState(false);
  // Apresentação, privacidade e exclusão de dados abrem para qualquer pessoa.
  if (ROTAS_PUBLICAS.includes(pathname)) return <Outlet />;
  if (!pronto) return <Splash />;
  if (!fazendaId) {
    // Na raiz, quem ainda não tem granja vê a apresentação antes de entrar.
    if (pathname === "/" && !entrando && !pediuEntrar)
      return <Apresentacao onComecar={() => setEntrando(true)} />;
    return <EntrarFazenda onVoltar={pathname === "/" ? () => setEntrando(false) : undefined} />;
  }
  return <PortaoAssinatura />;
}

/** O app só abre com assinatura ativa; sem ela, mostra a vitrine de planos. */
function PortaoAssinatura() {
  const { carregando, plano } = useAssinatura();
  const { client, fazendaId } = useFazenda();
  // Granja que já usava o app (tem lotes) e ainda não viu o aviso da mudança para assinatura.
  const [aviso, setAviso] = useState<"verificando" | "mostrar" | "nao">("verificando");
  useEffect(() => {
    if (carregando || plano || !fazendaId) return;
    const chave = `aviso-assinatura:${fazendaId}`;
    try {
      if (localStorage.getItem(chave)) return setAviso("nao");
    } catch {
      /* sem armazenamento: verifica pelos lotes */
    }
    let cancel = false;
    void client
      .from("lotes")
      .select("id", { count: "exact", head: true })
      .then(({ count, error }) => {
        if (!cancel) setAviso(!error && (count ?? 0) > 0 ? "mostrar" : "nao");
      });
    return () => {
      cancel = true;
    };
  }, [carregando, plano, fazendaId, client]);

  if (carregando) return <Splash />;
  if (!plano) {
    if (aviso === "verificando") return <Splash />;
    if (aviso === "mostrar")
      return (
        <AvisoAssinatura
          onVerPlanos={() => {
            try {
              localStorage.setItem(`aviso-assinatura:${fazendaId}`, "visto");
            } catch {
              /* sem armazenamento: mostra de novo na próxima vez */
            }
            setAviso("nao");
          }}
        />
      );
    return <VitrinePlanos obrigatoria />;
  }
  return <Outlet />;
}

function Splash() {
  return (
    <div className="app-splash" role="status" aria-label="Carregando Aviário Pro">
      <img src={logoUrl} alt="" width={88} height={88} />
      <span className="app-splash-bar" />
    </div>
  );
}
