import { useEffect, useState } from "react";
import {
  Outlet,
  Link,
  createRootRoute,
  HeadContent,
  Scripts,
  useRouter,
  useRouterState,
} from "@tanstack/react-router";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import { FazendaProvider, useFazenda } from "@/lib/cloud/fazenda";
import { aoTocarNotificacao, registrarServiceWorker } from "@/lib/notifications";
import { EntrarFazenda } from "@/components/EntrarFazenda";
import { Apresentacao } from "@/components/Apresentacao";

import appCss from "../styles.css?url";
import fonteTexto from "@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2?url";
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
      // Fonte do texto pré-carregada: as fontes vêm do próprio site (styles.css), sem Google Fonts.
      {
        rel: "preload",
        href: fonteTexto,
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous",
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
  // Depois de uma publicação, um pedaço do app aberto aqui (gerar PDF, por exemplo) pode não
  // existir mais no servidor. Em vez de recarregar sozinho e perder o que está sendo digitado,
  // avisa e deixa a pessoa recarregar; a tela que não abriu recarrega sozinha (router.tsx).
  useEffect(() => {
    const aoFalhar = () => {
      toast("O Aviário Pro foi atualizado", {
        id: "versao-nova",
        description: "Recarregue para usar a versão nova.",
        duration: Number.POSITIVE_INFINITY,
        action: { label: "Recarregar", onClick: () => window.location.reload() },
      });
    };
    window.addEventListener("vite:preloadError", aoFalhar);
    return () => window.removeEventListener("vite:preloadError", aoFalhar);
  }, []);
  // O service worker mostra os avisos no celular (no Chrome do Android não há outro jeito);
  // registrado depois da carga para não disputar a conexão com a primeira tela.
  const router = useRouter();
  useEffect(() => {
    const registrar = () => void registrarServiceWorker();
    if (document.readyState === "complete") registrar();
    else window.addEventListener("load", registrar, { once: true });
    const parar = aoTocarNotificacao((url) => {
      if (url !== window.location.pathname + window.location.search) router.history.push(url);
    });
    return () => {
      window.removeEventListener("load", registrar);
      parar();
    };
  }, [router]);
  return (
    <FazendaProvider>
      <Gate />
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
