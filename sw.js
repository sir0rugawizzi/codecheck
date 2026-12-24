const C='codecheck-v9',B='https://cdnjs.cloudflare.com/ajax/libs/js-beautify/1.15.1/';
const FILES=['./','index.html','app.js','run.js','worker.js','extra.js','manifest.webmanifest','icon.svg','icon-192.png','icon-512.png','ui.js',B+'beautify.min.js',B+'beautify-css.min.js',B+'beautify-html.min.js','https://cdn.jsdelivr.net/npm/acorn@8.11.3/dist/acorn.js'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(FILES))));
self.addEventListener('fetch',e=>{const u=e.request.url;
 if(e.request.method!=='GET'||u.includes('generativelanguage')||u.includes('/submissions'))return;
 e.respondWith(fetch(e.request).then(r=>{if(r.ok){const x=r.clone();caches.open(C).then(c=>c.put(e.request,x))}return r}).catch(()=>caches.match(e.request,{ignoreVary:true})))});
