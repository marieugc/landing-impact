// Service worker du Pilotage : outil installable sur l'écran d'accueil, utilisable avec une connexion faible.
// Séparé de celui de l'app de coaching (portée limitée au dossier pilotage/).
// Pense à changer le numéro de version à chaque mise à jour (et VERSION dans js/config.js).
const VERSION = 'pilotage-v1';
const FICHIERS = [
  './', './index.html', './manifest.webmanifest', './css/styles.css?v=1',
  './js/app.js?v=1', './js/config.js', './js/ui.js', './js/calcul.js', './js/donnees.js', './js/ecrans.js',
  './img/banniere.jpg', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(FICHIERS.map((f) => new Request(f, { cache: 'reload' })))));
  self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((cles) => Promise.all(cles.filter((c) => c.startsWith('pilotage-') && c !== VERSION).map((c) => caches.delete(c)))));
  self.clients.claim();
});
// Réseau d'abord (toujours la dernière version), cache si hors ligne. Jamais les données Supabase.
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(event.request, { cache: 'no-cache' })
      .then((reponse) => { const copie = reponse.clone(); caches.open(VERSION).then((c) => c.put(event.request, copie)); return reponse; })
      .catch(() => caches.match(event.request).then((r) => r || caches.match('./index.html')))
  );
});
