import { useSyncExternalStore } from "react"
import { phone } from "../device"
import type { Position } from "../geo"
import { demUrl, coverUrl, opticalUrl } from "../globe/tiles"
import { english, t } from "../i18n"
import { readStored, store } from "../ui/common"
import { areaTiles, filesOf, MAX_AREAS } from "./packs"
import type { Area, FileList, PackId } from "./packs"

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
type Job = { done: number; total: number; preparing?: boolean }
type State = {
  /** The browser can keep Orbe, and this is a published copy of it. */
  supported: boolean
  online: boolean
  installed: boolean
  canInstall: boolean
  /** A newer version is ready to open. */
  update: boolean
  kept: PackId[]
  sizes?: Record<PackId, number>
  jobs: Partial<Record<PackId | "area", Job>>
  areas: Area[]
  used?: number
  problem?: string
}

const standalone = () =>
  matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches ||
  !!(navigator as { standalone?: boolean }).standalone
const device = { phone, english }
const version = document.querySelector<HTMLMetaElement>('meta[name="orbe-version"]')?.content
const base = new URL("./", location.href)
const contentName = "orbe-content"
const areasName = "orbe-areas"
const known: PackId[] = ["world", "close", "sound"]

const savedPacks = () => {
  const saved = readStored<unknown>("offline", [])
  return Array.isArray(saved) ? known.filter((id) => saved.includes(id)) : []
}
const savedAreas = () => {
  const saved = readStored<unknown>("areas", [])
  return Array.isArray(saved)
    ? (saved as Area[]).filter((a) => a && typeof a.name === "string" && Array.isArray(a.tiles))
    : []
}

let state: State = {
  supported: !!version && "serviceWorker" in navigator && "caches" in globalThis,
  online: navigator.onLine,
  installed: standalone(),
  canInstall: false,
  update: false,
  kept: savedPacks(),
  jobs: {},
  areas: savedAreas(),
}
const listeners = new Set<() => void>()
function set(change: Partial<State>) {
  state = { ...state, ...change }
  listeners.forEach((f) => f())
}
const subscribe = (f: () => void) => {
  listeners.add(f)
  return () => void listeners.delete(f)
}
export const useOffline = () => useSyncExternalStore(subscribe, () => state)

let invitation: InstallPrompt | undefined
let registration: ServiceWorkerRegistration | undefined
let registerOnDemand: (() => void) | undefined
let list: Promise<FileList> | undefined
const cancelled = new Map<string, AbortController>()

/** The list has to describe this very version. Otherwise files of the next
 * one would be stored under the name of an old one. */
function files() {
  list ??= fetch("./offline.json", { cache: "no-cache" })
    .then((reply) => {
      if (!reply.ok) throw new Error("offline.json")
      return reply.json()
    })
    .then((data: { version: string; files: FileList }) => {
      if (data.version !== version) throw new Error("version")
      return data.files
    })
    .catch((error) => {
      list = undefined
      throw error
    })
  return list
}

async function measure() {
  try {
    const { usage } = await navigator.storage.estimate()
    set({ used: usage })
  } catch {
    // Some browsers do not tell. The panel leaves the figure out.
  }
}

/** Get many files a few at a time. Whatever has arrived stays, so trying
 * again continues where it stopped. */
async function fetchAll<T>(
  items: T[],
  signal: AbortSignal,
  get: (item: T) => Promise<void>,
  step: () => void,
) {
  const queue = [...items]
  let failures = 0
  const lane = async () => {
    for (let item = queue.shift(); item !== undefined; item = queue.shift()) {
      signal.throwIfAborted()
      try {
        await get(item)
        step()
      } catch (error) {
        if (signal.aborted) throw error
        if ((error as Error).name === "QuotaExceededError") throw error
        if (++failures > 8) throw error
      }
    }
  }
  await Promise.all(Array.from({ length: 6 }, lane))
  return failures
}

const explain = (error: unknown) =>
  (error as Error).name === "QuotaExceededError"
    ? t("No queda espacio en el dispositivo.", "There is no space left on the device.")
    : (error as Error).message === "version"
      ? t(
          "Hay una versión nueva de Orbe. Ábrela y vuelve a intentarlo.",
          "There is a new version of Orbe. Open it and try again.",
        )
      : t(
          "La descarga se ha interrumpido. Lo que ya ha llegado se conserva.",
          "The download was interrupted. Whatever has arrived is kept.",
        )

function progress(id: PackId | "area", job?: Job) {
  const jobs = { ...state.jobs }
  if (job) jobs[id] = job
  else delete jobs[id]
  set({ jobs })
}

// On a fresh visit, a small pack can finish before the worker takes
// control. Until clients.claim() succeeds even a cached MP3 needs the network.
async function readyToUse(id: PackId | "area", signal: AbortSignal) {
  signal.throwIfAborted()
  const workers = navigator.serviceWorker
  if (workers.controller) return
  if (!state.supported) throw new Error("blocked")
  progress(id, { done: 1, total: 1, preparing: true })
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(fail, 30_000)
    const unsubscribe = subscribe(() => {
      if (!state.supported) fail()
    })
    function finish() {
      clearTimeout(timer)
      unsubscribe()
      workers.removeEventListener("controllerchange", check)
      signal.removeEventListener("abort", fail)
    }
    function check() {
      if (!workers.controller) return
      finish()
      resolve()
    }
    function fail() {
      finish()
      reject(new Error("offline"))
    }
    signal.addEventListener("abort", fail)
    workers.addEventListener("controllerchange", check)
    check()
  })
}

export async function keepPack(id: PackId) {
  if (state.jobs[id]) return
  const control = new AbortController()
  cancelled.set(id, control)
  progress(id, { done: 0, total: 1 })
  set({ problem: undefined })
  try {
    // Ask the browser not to clear a deliberate download by itself.
    void navigator.storage?.persist?.().catch(() => {})
    const all = await files()
    const cache = await caches.open(contentName)
    const stored = new Set((await cache.keys()).map((r) => r.url))
    const keyOf = (path: string) => new URL(path, base).href + "?v=" + all[path][0]
    const wanted = filesOf(id, device, all)
    const total = wanted.reduce((sum, path) => sum + all[path][1], 0)
    const missing = wanted.filter((path) => !stored.has(keyOf(path)))
    let done = total - missing.reduce((sum, path) => sum + all[path][1], 0)
    let drawn = 0
    const show = () => {
      if (performance.now() - drawn < 120) return
      drawn = performance.now()
      progress(id, { done, total })
    }
    const failures = await fetchAll(
      missing,
      control.signal,
      async (path) => {
        const reply = await fetch(new URL(path, base), { cache: "no-cache", signal: control.signal })
        if (reply.status !== 200) throw new Error(path)
        await cache.put(keyOf(path), reply)
        done += all[path][1]
      },
      show,
    )
    if (failures) throw new Error("incomplete")
    await readyToUse(id, control.signal)
    const kept = known.filter((k) => k === id || state.kept.includes(k))
    store("offline", kept)
    set({ kept })
  } catch (error) {
    if (!control.signal.aborted) set({ problem: explain(error) })
  } finally {
    cancelled.delete(id)
    progress(id)
    void measure()
  }
}

export const stopDownload = (id: PackId | "area") => cancelled.get(id)?.abort()

export async function dropPack(id: PackId) {
  const kept = state.kept.filter((k) => k !== id)
  store("offline", kept)
  set({ kept })
  const cache = await caches.open(contentName)
  const all = await files().catch(() => ({}) as FileList)
  for (const path of filesOf(id, device, all))
    await cache.delete(new URL(path, base).href + "?v=" + all[path][0])
  void measure()
}

const tileUrls = (tiles: ReturnType<typeof areaTiles>, natural: boolean) =>
  tiles.flatMap(({ z, x, y }) => {
    const id = [z, x, y].join("/")
    // The same levels that TileCache asks for while flying.
    return [demUrl(id), ...(z <= 12 ? [coverUrl(id)] : []), ...(natural && z >= 8 ? [opticalUrl(id)] : [])]
  })

export async function keepArea(name: string, center: Position, radius: number, natural: boolean) {
  if (state.jobs.area || state.areas.length >= MAX_AREAS) return
  const control = new AbortController()
  cancelled.set("area", control)
  const urls = tileUrls(areaTiles(center, radius), natural)
  const total = urls.length
  let done = 0
  set({ problem: undefined })
  progress("area", { done, total })
  try {
    void navigator.storage?.persist?.().catch(() => {})
    const cache = await caches.open(areasName)
    const arrived: string[] = []
    await fetchAll(
      urls,
      control.signal,
      async (url) => {
        if (!(await cache.match(url))) {
          const reply = await fetch(url, {
            signal: control.signal,
            credentials: "same-origin",
            referrerPolicy: "no-referrer",
          })
          // Open sea and the poles have no squares in some collections.
          if (reply.status !== 200 && reply.status !== 404) throw new Error(url)
          if (reply.status === 200) await cache.put(url, reply)
          else return
        }
        arrived.push(url)
      },
      () => progress("area", { done: ++done, total }),
    )
    if (!arrived.length) throw new Error("empty")
    await readyToUse("area", control.signal)
    const areas = [...state.areas, { ...center, name, radius, tiles: arrived }]
    store("areas", areas)
    set({ areas })
  } catch (error) {
    if (!control.signal.aborted) set({ problem: explain(error) })
  } finally {
    cancelled.delete("area")
    progress("area")
    void measure()
  }
}

export async function dropArea(area: Area) {
  const areas = state.areas.filter((a) => a !== area)
  store("areas", areas)
  set({ areas })
  const shared = new Set(areas.flatMap((a) => a.tiles))
  const cache = await caches.open(areasName)
  for (const url of area.tiles) if (!shared.has(url)) await cache.delete(url)
  void measure()
}

export async function install() {
  if (!invitation) return
  await invitation.prompt()
  await invitation.userChoice
  invitation = undefined
  set({ canInstall: false })
}

/** Open the version that is waiting. */
export function openUpdate() {
  if (!registration?.waiting) return location.reload()
  navigator.serviceWorker.addEventListener("controllerchange", () => location.reload(), { once: true })
  registration.waiting.postMessage("takeover")
  // Some browsers let the old worker finish first. The page itself always
  // comes from the network when it is newer, so there is no need to wait.
  setTimeout(() => location.reload(), 2500)
}

/** What a panel shows about sizes. */
export async function readSizes() {
  void measure()
  registerOnDemand?.()
  if (state.sizes || !state.supported) return
  try {
    const all = await files()
    const sum = (id: PackId) => filesOf(id, device, all).reduce((n, path) => n + all[path][1], 0)
    set({ sizes: { world: sum("world"), close: sum("close"), sound: sum("sound") } })
  } catch (error) {
    if ((error as Error).message === "version") set({ update: true })
  }
}

// The first visit happens before anything can be kept. Store what it has
// just used, straight from the browser's own cache.
async function keepFirstVisit() {
  const saver = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData
  if (saver) return
  const all = await files()
  const cache = await caches.open(contentName)
  const seen = performance
    .getEntriesByType("resource")
    .map(({ name }) => (name.startsWith(base.href) ? decodeURIComponent(name.slice(base.href.length)) : ""))
  const prose = english ? "atlas/en/chronicles.json" : "atlas/chronicles.json"
  const wanted = new Set([...seen, prose, "atlas/profiles.json"].filter((path) => Object.hasOwn(all, path)))
  for (const path of wanted) {
    const key = new URL(path, base).href + "?v=" + all[path][0]
    if (await cache.match(key)) continue
    const reply = await fetch(new URL(path, base), { cache: "force-cache" })
    if (reply.status === 200) await cache.put(key, reply)
  }
}

export function startOffline() {
  window.addEventListener("online", () => set({ online: true }))
  window.addEventListener("offline", () => set({ online: false }))
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault()
    invitation = event as InstallPrompt
    set({ canInstall: true })
  })
  window.addEventListener("appinstalled", () => set({ canInstall: false, installed: true }))
  if (!state.supported) return

  const notice = async (worker: ServiceWorker) => {
    if (!navigator.serviceWorker.controller) return
    // If this page already is the new version, let its worker take over.
    const reply = await fetch("./?check", { cache: "no-store" }).catch(() => undefined)
    const html = (await reply?.text()) ?? ""
    if (html.includes(`name="orbe-version" content="${version}"`)) worker.postMessage("takeover")
    else set({ update: true })
  }
  const begin = async () => {
    try {
      registration = await navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" })
      // Browsers that block these workers may answer with nothing at all.
      if (!registration) throw new Error("blocked")
    } catch {
      set({ supported: false })
      return
    }
    const follow = (worker: ServiceWorker | null) =>
      worker?.addEventListener("statechange", () => {
        if (worker.state === "installed") void notice(worker)
      })
    // The new worker may already be on its way when the page gets here.
    if (registration.waiting) void notice(registration.waiting)
    follow(registration.installing)
    registration.addEventListener("updatefound", () => follow(registration!.installing))
    // An installed app can stay open for days.
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && navigator.onLine) void registration!.update().catch(() => {})
    })
    await navigator.serviceWorker.ready
    if (!state.online) return
    await keepFirstVisit().catch(() => {})
    // A new version changes some files. Bring the kept packs up to date.
    if (state.kept.length && readStored("offline-version", "") !== version) {
      for (const id of state.kept) await keepPack(id)
      if (!state.problem) store("offline-version", version)
    }
  }
  // Keep the first view first, unless someone opens the offline panel.
  registerOnDemand = () => {
    registerOnDemand = undefined
    void begin()
  }
  const later = () => setTimeout(() => registerOnDemand?.(), 2500)
  if (document.readyState === "complete") later()
  else window.addEventListener("load", later, { once: true })
}
