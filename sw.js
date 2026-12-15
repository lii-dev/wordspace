const assets=["app.js", "icon-192.png", "icon-512.png", "index.html", "lex.js", "manifest.webmanifest", "ocr/NOTICE.txt", "ocr/eng.traineddata.gz", "ocr/tesseract-core-lstm.wasm.js", "ocr/tesseract.js-core-license.txt", "ocr/tesseract.min.js", "ocr/worker.min.js", "recentData.js", "senseData.js", "word-binary.js", "word-zip.js"]
const prefix='wordspace:'+self.registration.scope+':'
const key=prefix+'2e18d1c891ea'

self.addEventListener('install',event=>event.waitUntil(caches.open(key).then(cache=>cache.addAll(assets.map(f=>new Request(new URL(f,self.registration.scope),{cache:'reload'}))))))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const id of await caches.keys())if(id.startsWith(prefix)&&id!==key)await caches.delete(id)
  await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
  const req=event.request
  if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return
  const path=req.url.slice(self.registration.scope.length).split('?')[0]||'index.html'
  if(!assets.includes(path))return
  event.respondWith(caches.open(key).then(async cache=>(await cache.match(new URL(path,self.registration.scope)))||fetch(req)))
})
