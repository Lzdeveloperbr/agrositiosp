const CACHE_NAME = "aviario-pro-pwa-v3";
const APP_ICONS = ["/icon-192.png", "/icon-512.png", "/apple-touch-icon.png"];

// Instala sem baixar nada: numa conexão fraca do campo, um ícone que não baixou não pode
// impedir o service worker (que mostra as notificações no Android) de entrar.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("aviario-pro-pwa-") && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

// Cache somente os ícones públicos, guardados na primeira vez que são pedidos. Não armazenar
// páginas, dados da granja, respostas autenticadas ou APIs em cache compartilhado neste
// dispositivo.
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !APP_ICONS.includes(url.pathname)) return;
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request);
      if (cached) return cached;
      const resposta = await fetch(request);
      if (resposta.ok) cache.put(request, resposta.clone()).catch(() => undefined);
      return resposta;
    }),
  );
});

// Tocar num aviso traz o app para a frente na tela do aviso. Com o app já aberto, quem troca
// de tela é o próprio app (sem recarregar a página, para não perder o que estiver digitado).
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const pedido = event.notification.data && event.notification.data.url;
  const url =
    typeof pedido === "string" && pedido.startsWith("/") && !pedido.startsWith("//") ? pedido : "/";
  event.waitUntil(
    (async () => {
      const janelas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const janela =
        janelas.find((c) => c.focused) ||
        janelas.find((c) => c.visibilityState === "visible") ||
        janelas[0];
      if (!janela) {
        await self.clients.openWindow(url);
        return;
      }
      await janela.focus().catch(() => undefined);
      janela.postMessage({ tipo: "abrir-tela", url });
    })(),
  );
});
