// Caches the app shell only. Audio never enters the cache: it streams from
// archive.org, and range (206) responses are never stored.
var CACHE = 'az-shell-v11';
var SHELL = ['./', 'index.html', 'app.js', 'app.css', 'privacy.html', 'data/tracks.json',
             'assets/portrait.jpg', 'assets/portrait-art.jpg', 'assets/ms.woff2', 'fonts.css', 'dark.css',
             'fonts/Amiri-400-arabic.woff2', 'fonts/IBMPlexSansArabic-400-arabic.woff2', 'fonts/IBMPlexSansArabic-600-arabic.woff2'];

self.addEventListener('install', function(e){
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function(c){ return c.addAll(SHELL).catch(function(){}); }));
});

self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){ return k !== CACHE; }).map(function(k){ return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});

self.addEventListener('fetch', function(e){
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  // Audio and any other origin: straight to the network, never cached.
  if (url.origin !== location.origin) return;
  if (req.headers.has('range')) return;          // never touch range requests
  e.respondWith(
    fetch(req).then(function(res){
      if (res && res.status === 200 && res.headers.get('accept-ranges') === null){
        var copy = res.clone();
        caches.open(CACHE).then(function(c){ c.put(req, copy); });
      }
      return res;
    }).catch(function(){
      return caches.match(req).then(function(hit){ return hit || caches.match('index.html'); });
    })
  );
});
