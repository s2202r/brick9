/** The app's service worker: opens the saved day without a network, and shows notifications.
    It stores the app's own files and one page that holds nobody's data. What the phone knows about the day is kept by lib/client/phone-store.ts. */
const worker = String.raw`
const SHELL = 'shell-2', FILES = 'files-2', PAGE = '/app/offline'

async function refresh() {
  const page = await fetch(PAGE, { cache: 'reload' })
  if (!page.ok || page.redirected) return
  const html = await page.clone().text()
  const names = new Set([...html.matchAll(/static\/(?:chunks|css|media)\/[^"'\\\s<>?]+\.(?:js|css|woff2)/g)].map((m) => '/_next/' + m[0]))
  const files = await caches.open(FILES)
  if ((await files.keys()).length > 400) await caches.delete(FILES)
  const store = await caches.open(FILES)
  await Promise.all([...names].map(async (name) => {
    if (await store.match(name, { ignoreSearch: true })) return
    const file = await fetch(name)
    if (!file.ok) throw new Error(name)
    await store.put(name, file)
  }))
  // Last, so that a saved page never lacks one of its files.
  await (await caches.open(SHELL)).put(PAGE, page)
}

self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(refresh()) })
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k !== SHELL && k !== FILES).map((k) => caches.delete(k)))).then(() => self.clients.claim())))
self.addEventListener('message', (e) => { if (e.data === 'refresh') e.waitUntil(refresh().catch(() => {})) })

const saved = () => caches.match(PAGE, { ignoreVary: true, ignoreSearch: true })
const patient = (request) => Promise.race([fetch(request), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 20000))])

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  if (e.request.mode === 'navigate') {
    // Moves to the page's own address, so that it starts up as itself.
    e.respondWith(patient(e.request).catch(async (error) => { const page = await saved(); if (!page) throw error; return url.pathname === PAGE ? page : Response.redirect(PAGE) }))
    return
  }
  if (url.pathname.startsWith('/_next/static/')) {
    e.respondWith(caches.match(e.request, { ignoreSearch: true, ignoreVary: true }).then((hit) => hit || fetch(e.request).then((r) => {
      if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(FILES).then((c) => c.put(e.request, copy))) }
      return r
    })))
  }
})

self.addEventListener('push', (e) => {
  let news = {}
  try { news = e.data.json() } catch {}
  e.waitUntil(self.registration.showNotification(news.title || '', { body: news.body, tag: news.tag, data: news.url, icon: '/app-icon/192' }))
})
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const to = new URL(e.notification.data || '/app', location.origin)
  if (to.origin !== location.origin) return
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(async (open) => {
    const app = open.find((c) => new URL(c.url).pathname.startsWith('/app'))
    if (app) { await app.focus(); return app.navigate(to.href) }
    return self.clients.openWindow(to.href)
  }))
})
`
export const GET = () => new Response(worker, { headers: { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-cache', 'Service-Worker-Allowed': '/app' } })
