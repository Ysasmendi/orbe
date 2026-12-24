/* Keeps Orbe on the device. tools/offline.ts replaces the three constants.
 *
 * - The shell (pages, code, fonts) belongs to one version and is stored whole.
 * - Maps and images are stored one by one under the hash of their contents,
 *   so a new version only downloads what has changed.
 * - Each visit asks the network for the page. If it is newer than this
 *   worker, that visit goes straight to the network, and the new worker takes
 *   over afterwards. Without a quick answer, the stored version opens.
 */
const VERSION = "__VERSION__"
const SHELL = __SHELL__
const FILES = __FILES__

const shellName = "orbe-shell-" + VERSION
const contentName = "orbe-content"
const tilesName = "orbe-tiles"
const areasName = "orbe-areas"
const stateName = "orbe-state"
const scope = new URL("./", self.location.href)
const pages = ["index.html", "en.html"]
const PATIENCE = 1500
const TILE_LIMIT = 700
const tileHosts = ["s3.amazonaws.com", "wmts.terrascope.be", "tiles.maps.eox.at"]

const local = (path) => new URL(path, scope).href
const keyOf = (path) => local(path) + "?v=" + FILES[path]
const versionIn = (html) => /<meta name="orbe-version" content="(\w+)"/.exec(html)?.[1]

// Some hosts answer en.html with a redirect to /en. Browsers refuse to open a
// page from a redirected reply, so the stored copy must not remember it.
function direct(reply) {
  if (!reply.redirected) return reply
  const headers = new Headers(reply.headers)
  headers.delete("content-encoding")
  headers.delete("content-length")
  return new Response(reply.body, { headers })
}

// The first published worker stored redirected pages and cannot open them.
async function replaceBroken() {
  for (const name of await caches.keys()) {
    if (!name.startsWith("orbe-shell-") || name === shellName) continue
    const page = await caches.match(local("index.html"), { cacheName: name })
    if (page?.redirected) return self.skipWaiting()
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(shellName).then((cache) =>
      Promise.all(
        SHELL.map(async (path) => {
          // Files in assets/ carry their hash in the name. The rest must
          // not come from a stale copy in the browser's own cache.
          const reply = await fetch(local(path), { cache: path.startsWith("assets/") ? "default" : "reload" })
          if (!reply.ok) throw new Error(path)
          if (path.endsWith(".html") && versionIn(await reply.clone().text()) !== VERSION)
            throw new Error("Another version is being published")
          await cache.put(local(path), direct(reply))
        }),
      )
        .then(carryOver)
        .then(replaceBroken),
    ),
  )
})

// Whatever the visitor already had stays available without a connection.
// If a changed file does not arrive, the previous version keeps its place
// and the browser tries again on another visit.
async function carryOver() {
  const cache = await caches.open(contentName)
  const have = new Set((await cache.keys()).map((request) => request.url))
  const changed = new Set()
  for (const address of have) {
    const path = decodeURIComponent(new URL(address).pathname.slice(scope.pathname.length))
    if (Object.hasOwn(FILES, path) && !have.has(keyOf(path))) changed.add(path)
  }
  const queue = [...changed]
  const lane = async () => {
    for (let path = queue.shift(); path; path = queue.shift()) {
      const reply = await fetch(local(path), { cache: "no-cache" })
      if (reply.status !== 200) throw new Error(path)
      await cache.put(keyOf(path), reply)
    }
  }
  await Promise.all([lane(), lane(), lane(), lane()])
}

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // A tab that was already open may still ask for the previous code.
      const shells = (await caches.keys()).filter((n) => n.startsWith("orbe-shell-") && n !== shellName)
      await Promise.all(shells.slice(0, -1).map((n) => caches.delete(n)))
      await caches.delete(stateName)
      const content = await caches.open(contentName)
      for (const request of await content.keys()) {
        const url = new URL(request.url)
        const path = decodeURIComponent(url.pathname.slice(scope.pathname.length))
        if (url.searchParams.get("v") !== FILES[path]) await content.delete(request)
      }
      await self.clients.claim()
    })(),
  )
})

self.addEventListener("message", ({ data }) => {
  if (data === "takeover") void self.skipWaiting()
})

// Pages newer than this worker. The browser may stop the worker at any time,
// so the list is also written down.
const newer = new Map()
const note = (id) => local("__newer/" + id)
async function markNewer(id) {
  newer.set(id, true)
  await (await caches.open(stateName)).put(note(id), new Response("1"))
}
async function isNewer(id) {
  if (!id) return false
  if (!newer.has(id)) newer.set(id, !!(await caches.match(note(id), { cacheName: stateName })))
  if (newer.get(id)) return true
  // A background calculation belongs to a page, but has its own identity.
  const client = await self.clients.get(id)
  return client?.type === "worker" && [...newer.values()].includes(true)
}

async function openPage(event, path) {
  const stored = await caches.match(local(path), { cacheName: shellName })
  const fresh = (async () => {
    const reply = await fetch(event.request.url, { cache: "no-cache", credentials: "same-origin" })
    const html = await reply.text()
    const version = reply.ok && versionIn(html)
    // Hotel and train networks answer with a page of their own.
    if (!version) throw new Error("Not Orbe")
    if (version === VERSION) return
    void self.registration.update().catch(() => {})
    const headers = new Headers(reply.headers)
    headers.delete("content-encoding")
    headers.delete("content-length")
    return new Response(html, { headers })
  })()
  event.waitUntil(fresh.catch(() => {}))
  if (!stored) return (await fresh.catch(() => undefined)) ?? fetch(event.request)
  if (!self.navigator.onLine) return stored
  const answer = await Promise.race([
    fresh.catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, PATIENCE)),
  ])
  if (!answer) return stored
  await markNewer(event.resultingClientId)
  return answer
}

// Shared links use a small page that only adds a preview and moves on.
async function openShared(event, path) {
  try {
    return await fetch(event.request)
  } catch (error) {
    const pair = /^traza\/([A-Z0-9]{3}-[A-Z0-9]{3})\.html$/.exec(path)?.[1]
    const target = pair ? "../#traza/" + pair : path === "mundo.html" ? "./#mundo" : undefined
    if (!target) throw error
    return new Response(
      `<!doctype html><meta charset="utf-8"><script>location.replace(${JSON.stringify(target)} + (/^#[\\w.,;:~-]+$/.test(location.hash) ? "/" + location.hash.slice(1) : ""))</script>`,
      { headers: { "content-type": "text/html" } },
    )
  }
}

async function part(reply, range) {
  const bounds = /^bytes=(\d*)-(\d*)$/.exec(range)
  if (!bounds) return reply
  const body = await reply.blob()
  const start = bounds[1] ? Number(bounds[1]) : Math.max(0, body.size - Number(bounds[2]))
  const end = bounds[1] && bounds[2] ? Math.min(Number(bounds[2]), body.size - 1) : body.size - 1
  if (start > end) return new Response(null, { status: 416 })
  return new Response(body.slice(start, end + 1), {
    status: 206,
    headers: {
      "content-type": reply.headers.get("content-type") ?? "application/octet-stream",
      "content-range": `bytes ${start}-${end}/${body.size}`,
      "content-length": String(end - start + 1),
      "accept-ranges": "bytes",
    },
  })
}

async function asset(event, path) {
  const { request } = event
  // Code carries its hash in the name. The rest belongs to one version.
  const code = path.startsWith("assets/")
  if (!code && (await isNewer(event.clientId))) return fetch(request)
  const stored = await caches.match(local(path), code ? {} : { cacheName: shellName })
  if (stored) return stored
  const reply = await fetch(request)
  if (reply.ok) {
    const copy = reply.clone()
    event.waitUntil(
      caches
        .open(shellName)
        .then((cache) => cache.put(local(path), copy))
        .catch(() => {}),
    )
  }
  return reply
}

async function content(event, path) {
  const { request } = event
  if (await isNewer(event.clientId)) return fetch(request)
  const cache = await caches.open(contentName)
  const range = request.headers.get("range")
  const stored = await cache.match(keyOf(path))
  if (stored) return range ? part(stored, range) : stored
  if (range) return fetch(request)
  const reply = await fetch(new Request(request, { cache: "no-cache" }))
  if (reply.status === 200) {
    const copy = reply.clone()
    // A full disk or a cancelled request only means it is not kept.
    event.waitUntil(cache.put(keyOf(path), copy).catch(() => {}))
  }
  return reply
}

let writes = 0
async function tile(event) {
  const { request } = event
  const stored =
    (await caches.match(request.url, { cacheName: areasName })) ??
    (await caches.match(request.url, { cacheName: tilesName }))
  if (stored) return stored
  const reply = await fetch(request)
  if (reply.status === 200 && reply.type !== "opaque") {
    const copy = reply.clone()
    event.waitUntil(
      (async () => {
        const cache = await caches.open(tilesName)
        await cache.put(request.url, copy)
        if (++writes % 40) return
        const keys = await cache.keys()
        for (const old of keys.slice(0, Math.max(0, keys.length - TILE_LIMIT))) await cache.delete(old)
      })().catch(() => {}),
    )
  }
  return reply
}

self.addEventListener("fetch", (event) => {
  const { request } = event
  if (request.method !== "GET") return
  const url = new URL(request.url)
  if (tileHosts.includes(url.hostname)) {
    event.respondWith(tile(event))
    return
  }
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return
  const path = decodeURIComponent(url.pathname.slice(scope.pathname.length))
  if (request.mode === "navigate") {
    // The same page can be asked for as en.html or as en.
    const page = !path ? "index.html" : /\.\w+$/.test(path) ? path : path + ".html"
    if (pages.includes(page)) event.respondWith(openPage(event, page))
    else if (page.endsWith(".html")) event.respondWith(openShared(event, page))
    return
  }
  if (path === "sw.js") return
  // Leave a newer page alone. Passing its downloads through here would keep
  // this worker busy, and its successor waiting.
  if (newer.get(event.clientId)) return
  if (path.startsWith("assets/") || SHELL.includes(path)) event.respondWith(asset(event, path))
  else if (Object.hasOwn(FILES, path)) event.respondWith(content(event, path))
})
