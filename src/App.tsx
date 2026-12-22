import { useEffect, useEffectEvent, useRef, useState } from "react"
import { Bookmark, Check, CircleHelp, Eye, Maximize, Minimize, SlidersHorizontal } from "lucide-react"
import { categories, fetchAreas, fetchAtlas, types } from "./atlas"
import type { Areas, Atlas, Category, Selection } from "./atlas"
import { byChapter, chapters, forMap, fromLink, linkOf } from "./explore"
import type { Destination } from "./explore"
import { HOME, clamp } from "./geo"
import type { Pose } from "./globe/camera"
import { sunBearing } from "./globe/lighting"
import { Flight } from "./ui/Flight"
import { Expedition } from "./globe/flight"
import type { Stop } from "./records"
import { Globe } from "./globe/engine"
import { initialLayers } from "./globe/renderer"
import type { Layers } from "./globe/renderer"
import { IconButton, readStored, store, Stroke } from "./ui/common"
import { Footer, Legend, Settings } from "./ui/MapControls"
import { NavControls } from "./ui/CameraControls"
import { SearchBox, Catalog } from "./ui/Explore"
import type { CatalogStart } from "./ui/Explore"
import { Details } from "./ui/Details"
import { Help } from "./ui/Help"
import { Music } from "./ui/Music"
import { atRest } from "./score"

import { LayerDock, LayerPanel, Finding, Timeline, SymbolFor } from "./ui/Layers"
import { useLayers } from "./ui/useLayers"
import { collection, epochByYear, groups, groupKeys, planetLink } from "./layers"
import type { Discovery, Group } from "./layers"

type WindowName = "layers" | "settings" | "search" | "music" | "legend" | "catalog" | "help" | "method"
type Hover = Parameters<ConstructorParameters<typeof Globe>[3]["hover"]>[0]
const startPose = { ...HOME, bearing: 0, tilt: 0, range: 23500 }
const savedList = () => {
  const values = readStored<unknown>("saved", [])
  return Array.isArray(values) ? values.filter((value): value is string => typeof value === "string") : []
}

export default function App() {
  const view = useRef<HTMLDivElement>(null)
  const map = useRef<Globe | undefined>(undefined)
  const [pose, setPose] = useState<Pose>(startPose)
  const [hardware, setHardware] = useState(true)
  const [ready, setReady] = useState(false)
  const [atlas, setAtlas] = useState<Atlas>()
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState("")
  const [localOnly, setLocalOnly] = useState(false)
  const [showingPhoto, setShowingPhoto] = useState(false)
  const [edition, setEdition] = useState<string>()
  const [panel, setPanel] = useState<WindowName>()
  const [catalog, setCatalog] = useState<CatalogStart>({ tab: "viajes" })
  const [hover, setHover] = useState<Hover>()
  const [target, setTarget] = useState<Destination>()
  const [trail, setTrail] = useState<(Destination | { flight: string })[]>([])
  const [shown, setShown] = useState<Category[]>(types)
  const [enabled, setEnabled] = useState(true)
  const [byOrigin, setByOrigin] = useState(false)
  const [layers, setLayers] = useState<Layers>(() => ({
    ...initialLayers,
    motion: !matchMedia("(prefers-reduced-motion: reduce)").matches,
  }))
  const cycle = layers.cycle
  const setCycle = (v: boolean) => {
    if (v && target?.kind === "chapter" && location.hash.startsWith(linkOf(target) + "/")) changeHash(target)
    setLayers((prev) => ({ ...prev, cycle: v }))
  }
  const [spin, setSpin] = useState(false)
  const [tour, setTour] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [saved, setSaved] = useState(savedList)
  const [toast, setToast] = useState("")
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const recent = useRef<string[]>([])
  const onPick = useRef<(s?: Selection) => void>(() => {})
  const toggleMusic = useRef<() => void>(() => {})
  const world = useLayers(notify)
  const { overlay, selected: discovery, epoch } = world
  const [expedition, setExpedition] = useState<Expedition>()
  const sheet = (!!target || !!discovery) && !epoch && !expedition
  const onDiscover = useRef<(item: Discovery) => void>(() => {})
  const close = () => setPanel(undefined)
  const interrupt = () => {
    setSpin(false)
    setTour(false)
  }

  useEffect(() => {
    const node = view.current!
    const canvas = node.querySelectorAll("canvas")
    const globe = (map.current = new Globe(node, canvas[0], canvas[1], {
      ready: (h) => {
        setReady(true)
        setHardware(h)
      },
      change: (p, failed, photo, year) => {
        setEdition(year)
        setShowingPhoto(photo)
        setPose(p)
        setLocalOnly(failed)
      },
      pick: (s) => onPick.current(s),
      hover: setHover,
      discover: (item) => onDiscover.current(item),
      territory: world.setSpot,
      error: setError,
      interrupt,
    }))
    let mounted = true
    const loadData = async () => {
      try {
        const data = await fetchAtlas()
        if (!mounted) return
        setAtlas(data)
        let areas: Areas = []
        globe.setAtlas(data, areas)
        areas = await fetchAreas()
        if (!mounted) return
        globe.setAtlas(data, areas)
        setLoaded(true)
      } catch {
        if (mounted) setError("No se pudieron leer los datos del atlas.")
      }
    }
    void loadData()
    const changed = () => setFullscreen(!!document.fullscreenElement)
    document.addEventListener("fullscreenchange", changed)
    return () => {
      mounted = false
      clearTimeout(toastTimer.current)
      globe.destroy()
      document.removeEventListener("fullscreenchange", changed)
    }
  }, [])

  useEffect(() => {
    map.current?.styleMap(
      {
        enabled,
        shown,
        byOrigin,
        selection: epoch
          ? undefined
          : expedition
            ? { kind: "border", id: expedition.course.border.pair }
            : forMap(target),
        relief: layers.relief,
        overlay: expedition ? undefined : overlay,
      },
      layers,
      sheet && !hidden,
      spin,
    )
  }, [enabled, shown, byOrigin, target, layers, spin, hidden, sheet, overlay, epoch, expedition])

  function notify(text: string) {
    clearTimeout(toastTimer.current)
    setToast(text)
    toastTimer.current = setTimeout(() => setToast(""), 2600)
  }

  function setHash(hash: string) {
    history.replaceState(null, "", location.pathname + location.search + hash)
  }

  function changeHash(destination?: Destination) {
    history.replaceState(
      null,
      "",
      location.pathname + location.search + (destination ? linkOf(destination) : ""),
    )
  }

  function focus(destination: Destination, automatic = false) {
    const globe = map.current
    if (!globe || !atlas) return
    globe.rig.sheet = !hidden
    if (!automatic) interrupt()
    if (destination.kind === "landscape") {
      const place = atlas.landscapes[destination.id]
      globe.fly(place, globe.hardware ? (place.landform === "Cumbre" ? 62 : undefined) : 0)
    } else if (destination.kind === "chapter") {
      const chapter = byChapter.get(destination.id)!
      globe.fly(chapter, globe.hardware ? chapter.tilt : 0, chapter.bearing)
    } else if (destination.kind === "border") {
      const b = atlas.borders[destination.id]
      const place = destination.section === undefined ? b.frame : b.sections[destination.section].frame
      globe.fly(place, globe.hardware ? undefined : 0)
    } else globe.fly(atlas.countries[destination.id], globe.hardware ? undefined : 0)
  }

  function stopExpedition() {
    const globe = map.current
    if (globe?.expedition) {
      globe.expedition = undefined
      globe.rig.cancel()
      setExpedition(undefined)
    }
  }

  function flyBorder(pair: string, section?: number, distance?: number, options?: string, stop?: Stop) {
    const globe = map.current,
      border = atlas?.borders[pair]
    if (!globe || !border) return
    interrupt()
    close()
    world.reset()
    setShown(types)
    setByOrigin(false)
    setEnabled(true)
    setTarget({ kind: "border", id: pair, section })
    const trip = new Expedition(border, globe.rig, globe.hardware, section, distance === undefined)
    globe.expedition = trip
    if (stop) trip.restore(trip.course.nearest(stop), "1,0,1")
    else if (distance !== undefined) trip.restore(distance, options)
    setExpedition(trip)
    setHash(trip.link())
  }
  useEffect(() => {
    if (!expedition) return
    return expedition.subscribe(() => {
      if (!expedition.playing && map.current?.expedition === expedition) setHash(expedition.link())
    })
  }, [expedition])
  function reopenFlight(link: string) {
    const [, id, value, options] = link.split("/")
    if (!atlas || !Object.hasOwn(atlas.borders, id)) return false
    const distance = Number(value)
    flyBorder(id, undefined, Number.isFinite(distance) ? distance : 0, options)
    return true
  }
  function finishFlight() {
    stopExpedition()
    if (target) {
      focus(target)
      changeHash(target)
    } else changeHash()
  }

  function find(item: Discovery) {
    stopExpedition()
    interrupt()
    close()
    world.exitTime()
    world.switchLayer(item.group, true)
    world.select(item)
    setTarget(undefined)
    setTrail([])
    setHash(planetLink(item))
    centerItem(item)
  }

  function centerItem(item: Discovery) {
    const globe = map.current
    if (!globe) return
    globe.rig.sheet = !hidden
    globe.fly(
      item,
      globe.hardware ? (item.group === "active" || item.group === "extinct" ? 57 : undefined) : 0,
    )
  }

  function showLayers(group?: Group) {
    world.showGroup(group)
    setPanel("layers")
  }
  function timeHash(year: number, p = map.current?.rig.pose) {
    const tail = p
      ? "/" +
        [
          p.lat.toFixed(4),
          p.lon.toFixed(4),
          Math.round(p.range),
          Math.round(p.tilt),
          Math.round(p.bearing),
        ].join(",")
      : ""
    const point = world.spot
    const options =
      year && (world.compare || point)
        ? "/" +
          (world.compare ? "comparar" : "ver") +
          (point ? "/" + [point.lat.toFixed(4), point.lon.toFixed(4)].join(",") : "")
        : ""
    return "#tiempo/" + (year || "hoy") + tail + options
  }
  function time(year: number, remote?: Pose) {
    const globe = map.current
    if (!globe || !epochByYear.has(year)) return
    stopExpedition()
    close()
    interrupt()
    world.setYear(year)
    if (!year) {
      setEnabled(true)
      setShown(types)
    }
    globe.rig.sheet = false
    const here = remote ?? globe.rig.pose
    const regional = !remote && !epoch && (target || discovery) && here.range < 1400
    const p = regional ? { ...here, range: 1400, tilt: 10 } : here
    if (remote || regional) globe.rig.move(p)
    setHash(timeHash(year, p))
  }
  // Keep the focus and the comparison in links copied from the address bar
  // as well as in those copied with the share button.
  useEffect(() => {
    if (epoch) setHash(timeHash(epoch.year, map.current?.rig.flying?.to ?? map.current?.rig.pose))
  }, [epoch, world.compare, world.spot])
  // Update address-bar links after manual camera changes as well. Limit
  // history writes while panning and leave a new deep link untouched.
  useEffect(() => {
    if (!epoch) return
    const expected = location.hash
    const timer = setTimeout(() => {
      if (location.hash !== expected || !expected.startsWith("#tiempo/")) return
      const link = timeHash(epoch.year, map.current?.rig.flying?.to ?? map.current?.rig.pose)
      if (link !== expected) setHash(link)
    }, 400)
    return () => clearTimeout(timer)
  }, [epoch, world.compare, world.spot, pose.lat, pose.lon, pose.tilt, pose.bearing, pose.range])

  function leaveTime() {
    world.exitTime()
    if (target) {
      changeHash(target)
      focus(target)
    } else if (discovery) {
      setHash(planetLink(discovery))
      centerItem(discovery)
    } else changeHash()
  }

  function visit(next: Destination, back = false, automatic = false) {
    if (!atlas) return
    stopExpedition()
    world.reset()
    if (!back && target && linkOf(target) !== linkOf(next)) {
      const previous = expedition ? { flight: expedition.link() } : target
      setTrail((prev) => [...prev.slice(-29), previous])
    }
    if (next.kind === "chapter") recent.current = [...recent.current.slice(-12), next.id]
    if (next.kind === "chapter" || (next.kind === "border" && next.section !== undefined)) setByOrigin(false)
    close()
    setShown(types)
    if (next.kind === "country" || next.kind === "border") setEnabled(true)
    setTarget(next)
    changeHash(next)
    focus(next, automatic)
  }

  const advance = useEffectEvent(() => {
    if (!tour || target?.kind !== "chapter") return
    const index = chapters.indexOf(byChapter.get(target.id)!)
    visit({ kind: "chapter", id: chapters[(index + 1) % chapters.length].id }, false, true)
  })

  useEffect(() => {
    const globe = map.current
    if (!globe || !tour || target?.kind !== "chapter" || panel) return
    let timer: ReturnType<typeof setTimeout>
    const schedule = () => {
      clearTimeout(timer)
      globe.touring = !document.hidden
      if (globe.touring) timer = setTimeout(advance, 30_000)
    }
    schedule()
    document.addEventListener("visibilitychange", schedule)
    return () => {
      globe.touring = false
      clearTimeout(timer)
      document.removeEventListener("visibilitychange", schedule)
    }
  }, [tour, target, panel])

  function dismiss() {
    stopExpedition()
    close()
    world.reset()
    setTour(false)
    setTarget(undefined)
    setTrail([])
    changeHash()
    if (map.current?.rig.flying) map.current.rig.cancel()
  }

  function home() {
    interrupt()
    dismiss()
    setShown(types)
    map.current?.rig.reset()
  }

  function back() {
    const prev = trail[trail.length - 1]
    if (!prev) return
    setTrail(trail.slice(0, -1))
    if ("flight" in prev) reopenFlight(prev.flight)
    else visit(prev, true)
  }

  onDiscover.current = (item) => {
    if (!hidden && !panel) find(item)
  }
  onPick.current = (s) => {
    if (hidden || panel || !atlas) return
    if (s) visit(s)
    else if (!epoch) dismiss()
  }

  const followLink = useEffectEvent(() => {
    if (!atlas) return
    const hash = location.hash
    const [, key, values, options, point] = hash.split("/")
    if (hash.startsWith("#vuelo/") && reopenFlight(hash)) return
    if (hash.startsWith("#capa/") && groupKeys.includes(key as Group) && values) {
      collection(key as Group)
        .then((items) => {
          if (location.hash !== hash) return
          const item = items.find((e) => e.id === values)
          if (item) find(item)
          else {
            changeHash()
            notify("Lugar desconocido")
          }
        })
        .catch(() => notify("No se pudo abrir la capa."))
      return
    }
    const y = key === "hoy" ? 0 : Number(key)
    if (hash.startsWith("#tiempo/") && epochByYear.has(y)) {
      const v = values?.split(",").map(Number)
      const pose =
        v?.length === 5 && v.every(Number.isFinite)
          ? {
              lat: clamp(v[0], -89.99, 89.99),
              lon: clamp(v[1], -180, 180),
              range: clamp(v[2], 10, 70000),
              tilt: map.current?.hardware ? clamp(v[3], 0, 81) : 0,
              bearing: clamp(v[4], -180, 180),
            }
          : undefined
      setTarget(undefined)
      world.reset()
      world.setCompare(options === "comparar")
      const coords = point?.split(",").map(Number)
      if (coords?.length === 2 && Math.abs(coords[0]) <= 90 && Math.abs(coords[1]) <= 180)
        world.setSpot({ lat: coords[0], lon: coords[1] })
      time(y, pose)
      if (pose) setHash(hash)
      return
    }
    const next = fromLink(location.hash, atlas)
    if (next) {
      visit(next)
      if (next.kind === "chapter" && (values === "amanecer" || values === "atardecer")) {
        const chapter = byChapter.get(next.id)!
        solarView({ ...chapter, range: 28 }, values === "amanecer", next)
      }
    } else if (location.hash) changeHash()
    else home()
  })
  useEffect(() => {
    if (!atlas) return
    const handle = () => followLink()
    if (location.hash) handle()
    window.addEventListener("hashchange", handle)
    return () => window.removeEventListener("hashchange", handle)
  }, [atlas])

  useEffect(() => {
    if (!panel || panel === "catalog" || panel === "help" || panel === "method") return
    const outside = (e: PointerEvent) => {
      if (!(e.target as Element).closest("[data-window]")) {
        if (view.current?.contains(e.target as Node)) e.stopPropagation()
        close()
      }
    }
    document.addEventListener("pointerdown", outside, true)
    return () => document.removeEventListener("pointerdown", outside, true)
  }, [panel])

  function openCatalog(start: CatalogStart = { tab: "viajes" }) {
    if (!atlas) {
      notify("Cargando el atlas…")
      return
    }
    setCatalog(start)
    setPanel("catalog")
  }

  function random() {
    const candidates = chapters.filter((c) => !recent.current.includes(c.id))
    const next = candidates[Math.floor(Math.random() * candidates.length)]
    visit({ kind: "chapter", id: next.id })
  }

  function bookmark() {
    if (!target) return
    const hash = linkOf(target)
    const exists = saved.includes(hash)
    const list = exists ? saved.filter((s) => s !== hash) : [hash, ...saved]
    setSaved(list)
    const stored = store("saved", list)
    notify(
      stored
        ? exists
          ? "Eliminado de guardados"
          : "Guardado en tu colección"
        : "Colección disponible en esta sesión",
    )
  }

  async function copy() {
    if (epoch) setHash(timeHash(epoch.year))
    if (expedition) setHash(expedition.link())
    try {
      await navigator.clipboard.writeText(location.href)
      notify("Enlace copiado")
    } catch {
      const input = document.createElement("textarea")
      input.value = location.href
      input.style.position = "fixed"
      input.style.left = "-200vw"
      document.body.append(input)
      input.select()
      const success = document.execCommand("copy")
      input.remove()
      notify(success ? "Enlace copiado" : "Copia la dirección de esta página")
    }
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else if (document.fullscreenEnabled) await document.documentElement.requestFullscreen()
      else hide()
    } catch {
      hide()
    }
  }

  function hide() {
    close()
    setHidden((h) => !h)
    setHover(undefined)
  }
  useEffect(() => {
    if (!cycle) return
    let last = performance.now()
    const lightStep = view.current?.classList.contains("software") ? 850 : 125
    const timer = setInterval(() => {
      const now = performance.now()
      const delta = Math.min(2 * lightStep, now - last)
      last = now
      if (!document.hidden) setLayers((prev) => ({ ...prev, hour: (prev.hour + delta / 5000) % 24 }))
    }, lightStep)
    return () => clearInterval(timer)
  }, [cycle])

  function solarView(here: Pose, dawn: boolean, destination?: Destination) {
    const globe = map.current
    if (!globe?.hardware) return
    interrupt()
    globe.expedition?.interrupt()
    close()
    const hour = dawn ? 6.05 : 17.95
    setLayers((prev) => ({ ...prev, hour, cycle: false }))
    globe.rig.move({ ...here, range: Math.min(here.range, 28), tilt: 81, bearing: sunBearing(here, hour) })
    if (destination?.kind === "chapter") {
      const chapter = byChapter.get(destination.id)!
      if (Math.abs(here.lat - chapter.lat) < 0.0001 && Math.abs(here.lon - chapter.lon) < 0.0001)
        setHash(linkOf(destination) + (dawn ? "/amanecer" : "/atardecer"))
    }
  }

  function sunset() {
    const rig = map.current?.rig
    if (rig)
      solarView(
        rig.flying?.to ?? rig.pose,
        layers.hour >= 3 && layers.hour < 12,
        epoch || expedition ? undefined : target,
      )
  }

  function changeLayer<K extends keyof Layers>(key: K, value: Layers[K]) {
    if (key === "hour") {
      setCycle(false)
      if (target?.kind === "chapter" && location.hash.startsWith(linkOf(target) + "/")) changeHash(target)
    }
    setLayers((prev) => ({ ...prev, [key]: value }))
  }

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const isDialog = panel === "catalog" || panel === "method" || panel === "help"
      if (e.metaKey || e.ctrlKey || e.altKey || isDialog) return
      const k = e.key.toLowerCase()
      if (k === "escape") {
        if (hidden) hide()
        else if (panel) close()
        else if (expedition) finishFlight()
        else if (epoch) leaveTime()
        else if (target || discovery) dismiss()
        return
      }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
      if (expedition && k === " " && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        expedition.toggle()
        return
      }
      if (e.shiftKey && e.key.startsWith("Arrow") && e.target !== view.current && !panel) {
        e.preventDefault()
        view.current?.dispatchEvent(new KeyboardEvent("keydown", { key: e.key, shiftKey: true }))
      } else if (k === "h") hide()
      else if (k === "m") toggleMusic.current()
      else if (k === "f") void toggleFullscreen()
      else if (k === "b") setEnabled(!enabled)
      else if (k === "r") home()
      else if ((k === "/" || k === "k") && !hidden) {
        e.preventDefault()
        setPanel("search")
      } else if (k === "+" || k === "=") map.current?.zoom(1 / 1.5)
      else if (k === "-") map.current?.zoom(1.5)
      else if (e.key.startsWith("Arrow") && e.target === document.body) {
        view.current?.focus({ preventScroll: true })
        view.current?.dispatchEvent(new KeyboardEvent("keydown", { key: e.key, shiftKey: e.shiftKey }))
      }
    }
    window.addEventListener("keydown", down)
    return () => window.removeEventListener("keydown", down)
  })

  const globe = map.current
  const windows = panel !== undefined
  const status = ready ? (hardware ? "3d" : "2d") : undefined
  const open = (name: WindowName) => setPanel((p) => (p === name ? undefined : name))
  const hoverType =
    hover?.section && atlas
      ? byOrigin
        ? atlas.borders[hover.section.pair].origin
        : hover.section.type
      : undefined

  return (
    <main
      className={
        "app" +
        (sheet ? " has-detail" : "") +
        (epoch ? " history-mode" : "") +
        (expedition ? " on-flight" : "") +
        (hidden ? " cinema" : "") +
        (layers.motion ? " moving" : "") +
        (panel === "search" ? " searching" : "") +
        (pose.range < 12500 ? " local" : "") +
        (windows ? " popup" : "")
      }
    >
      <div className="sky" aria-hidden />
      <div
        ref={view}
        className="globe"
        tabIndex={0}
        role="application"
        aria-label="Globo interactivo. Usa las flechas para desplazarte, Mayús y flechas para girar o inclinar, más y menos para el zoom."
        data-ready={status}
        data-loaded={loaded || undefined}
      >
        <canvas aria-hidden />
        <canvas aria-hidden />
      </div>
      {!ready && !error && (
        <div className="loader" role="status" aria-label="Preparando la navegación en 3D" />
      )}
      {error && (
        <div className="error glass" role="alert">
          {error}
          <button onClick={() => location.reload()}>Volver a cargar</button>
        </div>
      )}
      {showingPhoto && (
        <a
          className="earth-credit"
          href="https://cloudless.eox.at/"
          target="_blank"
          rel="noopener noreferrer"
          title={
            "EOxCloudless by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016) · CC BY 4.0" +
            (edition ? " · Contains modified Copernicus Sentinel data " + edition : "")
          }
        >
          EOxCloudless · Sentinel-2 2016{edition && " · Copernicus " + edition}
        </a>
      )}
      <div className="interface" inert={hidden}>
        <header>
          <button className="brand" aria-label="Orbe, vista inicial" onClick={home}>
            <img src="./orbe.svg" alt="" />
            <span>
              <strong>Orbe</strong>
              <small>Atlas de fronteras</small>
            </span>
          </button>
          <SearchBox
            {...{ atlas, close }}
            activate={() => setPanel("search")}
            go={visit}
            open={panel === "search"}
          />
          <div className="top-controls" data-window>
            <Music
              open={panel === "music"}
              togglePanel={() => open("music")}
              close={close}
              action={toggleMusic}
              where={() => map.current?.soundscape() ?? atRest}
              notify={notify}
            />
            <IconButton
              label="Guardados"
              className="round glass saved-btn"
              onClick={() => openCatalog({ tab: "guardados" })}
            >
              <Bookmark size={18} />
              {saved.length > 0 && <i />}
            </IconButton>
            <IconButton
              label="Ajustes del mapa"
              className="round glass settings-btn"
              aria-expanded={panel === "settings"}
              onClick={() => open("settings")}
            >
              <SlidersHorizontal size={19} />
            </IconButton>
            <IconButton
              label={fullscreen ? "Salir de pantalla completa" : "Pantalla completa"}
              className="round glass screen-btn"
              onClick={toggleFullscreen}
            >
              {fullscreen ? <Minimize /> : <Maximize />}
            </IconButton>
            <IconButton label="Ayuda" className="round glass phone-help" onClick={() => open("help")}>
              <CircleHelp size={18} />
            </IconButton>
          </div>
        </header>
        {panel === "settings" && (
          <Settings
            {...{ layers, hardware, spin, enabled, setEnabled, hide, cycle, setCycle, sunset }}
            onClose={close}
            setLayer={changeLayer}
            setSpin={(v) => {
              if (v) home()
              setSpin(v)
              close()
            }}
          />
        )}
        {!sheet && !expedition && (
          <LayerDock
            state={world}
            open={panel === "layers"}
            layers={() => (panel === "layers" ? close() : showLayers())}
            time={() => (epoch ? leaveTime() : time(1914))}
          />
        )}
        {panel === "layers" && (
          <LayerPanel state={world} close={close} open={find} enabled={enabled} changeBorders={setEnabled} />
        )}
        {expedition && atlas ? (
          <Flight
            key={expedition.course.border.pair}
            atlas={atlas}
            flight={expedition}
            read={(event) => visit({ kind: "border", id: expedition.course.border.pair, event })}
            close={finishFlight}
            copy={copy}
          />
        ) : epoch ? (
          <Timeline state={world} change={time} close={leaveTime} copy={copy} />
        ) : discovery ? (
          <Finding
            key={discovery.id}
            item={discovery}
            close={dismiss}
            center={() => centerItem(discovery)}
            copy={copy}
            time={time}
            layers={() => {
              dismiss()
              showLayers(discovery.group)
            }}
          />
        ) : atlas && target ? (
          <Details
            key={target.kind}
            actions={{
              fly: (stop) => {
                if (target.kind === "border") flyBorder(target.id, target.section, undefined, undefined, stop)
              },
              time,
            }}
            {...{ target, atlas, bookmark, copy, tour, setTour }}
            colors={{
              byOrigin,
              selected: shown.length === 1 ? shown[0] : undefined,
              change: (origin) => {
                setByOrigin(origin)
                setShown(types)
                setEnabled(true)
              },
              isolate: (type) => {
                setShown(type ? [type] : types)
                setEnabled(true)
              },
            }}
            back={trail.length ? back : undefined}
            close={dismiss}
            go={visit}
            saved={saved.includes(linkOf(target))}
            refocus={() => focus(target)}
            method={() => open("method")}
          />
        ) : (
          <Legend
            {...{ enabled, shown, setEnabled, setShown, byOrigin, setByOrigin }}
            browse={(category) => openCatalog({ tab: "fronteras", category })}
            mobileOpen={panel === "legend"}
            setMobileOpen={(b) => setPanel(b ? "legend" : undefined)}
          />
        )}
        <NavControls {...{ globe, home, pose, hardware }} />
        <Footer
          {...{ pose, hide, random }}
          selected={sheet || !!epoch || !!expedition}
          onlineIssue={localOnly}
          explore={() => openCatalog()}
          help={() => open("help")}
        />
        {hover?.item && !windows && (
          <div
            className="hover-label glass"
            style={{
              left: clampLabel(hover.point.x, 260),
              top: hover.point.y < 104 ? hover.point.y + 24 : hover.point.y - 84,
            }}
          >
            <strong>{hover.item.title}</strong>
            <span>
              <SymbolFor group={hover.item.group} />
              {groups[hover.item.group].one} · {hover.item.badge}
            </span>
          </div>
        )}
        {hover?.section && hoverType && enabled && !windows && atlas && (
          <div
            className="hover-label glass"
            style={{
              left: clampLabel(hover.point.x, 260),
              top: hover.point.y < 104 ? hover.point.y + 24 : hover.point.y - 84,
            }}
          >
            <strong>{atlas.borders[hover.section.pair].title}</strong>
            <span>
              <Stroke small type={hoverType} />
              {categories[hoverType].label}
            </span>
          </div>
        )}
        {atlas && panel === "catalog" && (
          <Catalog {...{ atlas, saved, random, close }} go={visit} start={catalog} />
        )}
        {(panel === "method" || panel === "help") && <Help method={panel === "method"} close={close} />}
      </div>
      {hidden && (
        <IconButton className="reveal round glass" tip="left" label="Mostrar controles" onClick={hide}>
          <Eye />
        </IconButton>
      )}
      {toast && (
        <div className="toast glass" role="status">
          <Check size={16} />
          {toast}
        </div>
      )}
    </main>
  )
}

function clampLabel(x: number, w: number) {
  return Math.max(12, Math.min(innerWidth - w - 12, x + 20))
}
