// Service worker do UniDiFranco: só recebe as notificações (Web Push) e abre o sistema ao tocar.
// Não guarda páginas nem dados em cache.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let dados = {};
  try {
    dados = event.data ? event.data.json() : {};
  } catch {
    dados = {};
  }
  const url = typeof dados.url === "string" && dados.url.startsWith("/") ? dados.url : "/";
  event.waitUntil(
    self.registration.showNotification(dados.title || "UniDiFranco", {
      body: dados.body || "",
      icon: "/icones/icone-192.png",
      badge: "/icones/badge-96.png",
      tag: dados.tag || undefined,
      data: { url },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const destino = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((janelas) => {
      for (const janela of janelas) {
        if (janela.url.startsWith(self.location.origin) && "focus" in janela) {
          return janela.focus().then((j) => (j && "navigate" in j ? j.navigate(destino) : j));
        }
      }
      return self.clients.openWindow(destino);
    }),
  );
});
