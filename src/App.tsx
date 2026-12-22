import { useEffect, useEffectEvent, useRef, useState } from "react"
import { Bookmark, Check, CircleHelp, Eye, Maximize, Minimize, SlidersHorizontal } from "lucide-react"
import { categories, fetchAreas, fetchAtlas, types } from "./atlas"
import type { Areas, Atlas, Category, Selection } from "./atlas"
import { byChapter, chapters, forMap, fromLink, linkOf } from "./explore"
import type { Destination } from "./explore"
import { HOME } from "./geo"
import type { Pose } from "./globe/camera"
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

type WindowName = "settings" | "search" | "music" | "legend" | "catalog" | "help" | "method"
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
  const [panel, setPanel] = useState<WindowName>()
  const [catalog, setCatalog] = useState<CatalogStart>({ tab: "viajes" })
  const [hover, setHover] = useState<Hover>()
  const [target, setTarget] = useState<Destination>()
  const [trail, setTrail] = useState<Destination[]>([])
  const [shown, setShown] = useState<Category[]>(types)
  const [enabled, setEnabled] = useState(true)
  const [byOrigin, setByOrigin] = useState(false)
  const [layers, setLayers] = useState<Layers>(() => ({
    ...initialLayers,
    motion: !matchMedia("(prefers-reduced-motion: reduce)").matches,
  }))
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
      change: (p, failed) => {
        setPose(p)
        setLocalOnly(failed)
      },
      pick: (s) => onPick.current(s),
      hover: setHover,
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
      { enabled, shown, byOrigin, selection: forMap(target), relief: layers.relief },
      layers,
      !!target && !hidden,
      spin,
    )
  }, [enabled, shown, byOrigin, target, layers, spin, hidden])

  function notify(text: string) {
    clearTimeout(toastTimer.current)
    setToast(text)
    toastTimer.current = setTimeout(() => setToast(""), 2600)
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

  function visit(next: Destination, back = false, automatic = false) {
    if (!atlas) return
    if (!back && target && linkOf(target) !== linkOf(next)) {
      setTrail((prev) => [...prev.slice(-29), target])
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
    close()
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
    visit(prev, true)
  }

  onPick.current = (s) => {
    if (hidden || panel || !atlas) return
    if (s) visit(s)
    else dismiss()
  }

  useEffect(() => {
    if (!atlas) return
    const followLink = () => {
      const next = fromLink(location.hash, atlas)
      if (next) visit(next)
      else if (location.hash) changeHash()
    }
    followLink()
    window.addEventListener("hashchange", followLink)
    return () => window.removeEventListener("hashchange", followLink)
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
  function changeLayer(key: keyof Layers, value: boolean) {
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
        else if (target) dismiss()
        return
      }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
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
    hover && atlas ? (byOrigin ? atlas.borders[hover.section.pair].origin : hover.section.type) : undefined

  return (
    <main
      className={
        "app" +
        (target ? " has-detail" : "") +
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
            {...{ layers, hardware, spin, enabled, setEnabled, hide }}
            onClose={close}
            setLayer={changeLayer}
            setSpin={(v) => {
              if (v) home()
              setSpin(v)
              close()
            }}
          />
        )}
        {atlas && target ? (
          <Details
            key={target.kind}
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
          selected={!!target}
          onlineIssue={localOnly}
          explore={() => openCatalog()}
          help={() => open("help")}
        />
        {hover && hoverType && enabled && !windows && atlas && (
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
