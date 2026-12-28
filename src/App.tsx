import {
  Fragment,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"
import {
  ArrowLeft,
  SunMoon,
  Bookmark,
  Check,
  Compass,
  CircleHelp,
  Eye,
  EyeOff,
  Maximize,
  Menu,
  Minimize,
  SlidersHorizontal,
  X,
} from "lucide-react"
import { addressIn, lang, localized, same, t } from "./i18n"
import { categories, fetchAreas, fetchAtlas, types } from "./atlas"
import type { Areas, Atlas, Category, Selection } from "./atlas"
import { byChapter, chapters, describe, forMap, fromLink, linkOf } from "./explore"
import type { Destination } from "./explore"
import { linesArrived, planetArrived } from "./device"
import { HOME, R, angular, clamp, coordinate, wrap } from "./geo"
import { panoramas, reliefLevels } from "./globe/camera"
import type { Pose, Viewport, Panorama } from "./globe/camera"
import { sunBearing } from "./globe/lighting"
import { Course, Expedition } from "./globe/flight"
import { Pilot, SPEEDS, readSpot } from "./globe/pilot"
import type { Spot } from "./globe/pilot"
import { fetchProse, routeById, trackOf } from "./flights"
import type { Note } from "./flights"
import { borderTrack, heading } from "./flights/track"
import { fetchBook } from "./records"
import type { Stop } from "./records"
import { Tracer } from "./globe/tracer"
import { nameSpots, readTrace, routeOf, writeTrace } from "./trace"
import { mapcard, postcard, worldcard } from "./postcard"
import type { Attempts } from "./ui/Trace"
import { Lab } from "./worlds/lab"
import { cleanName, firstPlan, readPlan } from "./worlds/plan"
import type { Plan } from "./worlds/plan"
import { readVeil, Veil } from "./invisible/veil"
import type { Start } from "./invisible/veil"
import { origins } from "./invisible/stories"
import { themeNames } from "./invisible/names"
import { loadProse } from "./invisible/prose"
import { Mosaic, readTheme } from "./themes/mosaic"
import type { Start as ThemeStart } from "./themes/mosaic"
import { loadCampaigns } from "./campaigns/load"
import { readMarch } from "./campaigns/model"
import { March } from "./campaigns/march"
import { origins as themeOrigins } from "./themes/moments"
import { modeNames } from "./themes/names"
import { loadThemes, page as themePage } from "./themes/prose"
import { skyText } from "./sky/text"
import type { Moment, SkyClock } from "./sky/clock"
import { Globe } from "./globe/engine"
import { Pacer } from "./globe/pace"
import { raster } from "./globe/tiles"
import type { Pixels } from "./globe/tiles"
import type { Origins } from "./worlds/rules"
import { initialLayers } from "./globe/renderer"
import type { Layers } from "./globe/renderer"
import { IconButton, nextRegion, readStored, store, Stroke } from "./ui/common"
import { Footer, Legend, Settings } from "./ui/MapControls"
import { NavControls } from "./ui/CameraControls"
import { SearchBox } from "./ui/Search"
import { Catalog, tabs } from "./ui/Explore"
import type { CatalogStart, Tab } from "./ui/Explore"
import { Details, PlacePreview } from "./ui/Details"
import { Announcer } from "./ui/Announcer"
import { Steps } from "./steps"
import { later } from "./ui/later"
import { useOffline } from "./offline/store"
import { keepAwake, moveWithThumb, phoneLayout, watchPhone } from "./touch"
import { FirstVisit } from "./ui/FirstVisit"
import { Music } from "./ui/Music"
import { atRest } from "./score"

import { Timeline } from "./ui/Timeline"
import { AgeTools } from "./ui/AgeTools"
import { ageLink, agePattern, readAge } from "./time/links"
import type { Age } from "./time/links"
import { StoryLibrary, StoryReader } from "./ui/Stories"
import { Director, filmLink } from "./films/director"
import { chapterAbout, filmAbout, readFilm } from "./films/index"
import { compile } from "./films/timeline"
import type { Film } from "./films/model"
import { overview, readScene, stopFrame } from "./stories/index"
import { storyLink } from "./stories/model"
import type { Scene } from "./stories/model"
import type { PlateSpot } from "./ui/Plates"
import { plateLink } from "./plates/model"
import type { Mark, Plate } from "./plates/model"
import { LayerDock, LayerPanel, Finding, SymbolFor } from "./ui/Layers"
import { Language } from "./ui/Language"
import { useLayers } from "./ui/useLayers"
import { collection, groups, groupKeys, planetLink } from "./layers"
import { epochByYear, epochById, mapId, yearLabel } from "./epochs"
import type { Epoch } from "./epochs"
import type { Start as StudioStart } from "./studio/Studio"
import { readLink } from "./studio/format"
import type { Stage } from "./studio/stage"
import type { Discovery, Group } from "./layers"
import type { Point, Position } from "./geo"

const Help = later(() => import("./ui/Help").then((m) => m.Help))
const Flight = later(() => import("./ui/Flight").then((m) => m.Flight))
const FlightLibrary = later(() => import("./ui/Pilot").then((m) => m.FlightLibrary))
const Cockpit = later(() => import("./ui/Pilot").then((m) => m.Cockpit))
const TraceLibrary = later(() => import("./ui/Trace").then((m) => m.TraceLibrary))
const TraceBoard = later(() => import("./ui/Trace").then((m) => m.TraceBoard))
const TraceResult = later(() => import("./ui/Trace").then((m) => m.TraceResult))
const WorldPanel = later(() => import("./ui/Worlds").then((m) => m.WorldPanel))
const WorldBar = later(() => import("./ui/Worlds").then((m) => m.WorldBar))
const Foundation = later(() => import("./ui/Worlds").then((m) => m.Foundation))
const SkyPanel = later(() => import("./ui/Sky").then((m) => m.SkyPanel))
const VeilPanel = later(() => import("./ui/Invisible").then((m) => m.VeilPanel))
const VeilBar = later(() => import("./ui/Invisible").then((m) => m.VeilBar))
const ThemePanel = later(() => import("./ui/Themes").then((m) => m.ThemePanel))
const ThemeBar = later(() => import("./ui/Themes").then((m) => m.ThemeBar))
const CampaignLibrary = later(() => import("./ui/Campaigns").then((m) => m.CampaignLibrary))
const CampaignPanel = later(() => import("./ui/Campaigns").then((m) => m.CampaignPanel))
const CampaignBar = later(() => import("./ui/Campaigns").then((m) => m.CampaignBar))
const FilmLibrary = later(() => import("./ui/Films").then((m) => m.FilmLibrary))
const FilmPlayer = later(() => import("./ui/Films").then((m) => m.FilmPlayer))
const OfflinePanel = later(() => import("./ui/Offline").then((m) => m.OfflinePanel))
const QuestMode = lazy(() => import("./ui/Quest"))
const Studio = lazy(() => import("./studio/Studio"))
type WindowName =
  | "layers"
  | "settings"
  | "search"
  | "music"
  | "legend"
  | "catalog"
  | "help"
  | "method"
  | "stories"
  | "trace"
  | "offline"
  | "films"
  | "campaigns"
  | "pilot"
type Hover = Parameters<ConstructorParameters<typeof Globe>[3]["hover"]>[0]
const startPose = { ...HOME, bearing: 0, tilt: 0, range: 23500 }
const savedList = () => {
  const values = readStored<unknown>("saved", [])
  return Array.isArray(values) ? values.filter((value): value is string => typeof value === "string") : []
}
const savedAttempts = () => {
  const values = readStored<Attempts>("traces", {})
  const valid = Object.entries(Object(values) as Attempts).filter(
    ([, v]) => Number.isFinite(v?.best) && typeof v.line === "string",
  )
  return Object.fromEntries(valid)
}
async function loadMaterials(globe: Globe) {
  const [reply, { data: rivers }] = await Promise.all([
    fetch("./worlds/origins.json"),
    raster("./worlds/rivers.png", new AbortController().signal, true),
  ])
  if (!reply.ok) throw new Error("Faltan los puntos de partida")
  const origins: Origins = await reply.json()
  const relief = await globe.relief
  if (!relief || !rivers || relief.w !== rivers.w) throw new Error("Falta el relieve")
  const red = ({ w, h, rgba }: Pixels) => Uint8Array.from({ length: w * h }, (_, i) => rgba[i * 4])
  return { origins, materials: { w: relief.w, h: relief.h, height: red(relief), river: red(rivers) } }
}
const qualityOf = (level: unknown) => ({ lite: level === 0, ultra: level === 2 })
const PlateRoom = lazy(() => import("./ui/Plates").then((m) => ({ default: m.PlateRoom })))
const quiet = () => () => {}
// The time machine only downloads when somebody opens history.
const Ages = lazy(() => import("./ui/Ages"))
const nothing = () => false

export default function App() {
  const view = useRef<HTMLDivElement>(null)
  const room = useRef<HTMLElement>(null)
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
  const [catalog, setCatalog] = useState<CatalogStart>({ tab: "indice" })
  const [hover, setHover] = useState<Hover>()
  const [target, setTarget] = useState<Destination>()
  const [picked, setPicked] = useState<Selection | Discovery>()
  const phone = useSyncExternalStore(watchPhone, phoneLayout)
  const [tools, setTools] = useState(() => readStored<unknown>("phoneTools", false) === true)
  const compact = phone && !tools
  const [trail, setTrail] = useState<
    (Destination | { flight: string } | { world: string } | { film: string })[]
  >([])
  const [shown, setShown] = useState<Category[]>(types)
  const [enabled, setEnabled] = useState(true)
  const [byOrigin, setByOrigin] = useState(false)
  const [layers, setLayers] = useState<Layers>(() => {
    const saved = readStored<unknown>("prominence", initialLayers.prominence)
    return {
      ...initialLayers,
      prominence: reliefLevels.find(({ value }) => value === saved)?.value ?? initialLayers.prominence,
      motion: !matchMedia("(prefers-reduced-motion: reduce)").matches,
      ...qualityOf(readStored<unknown>("quality", 1)),
    }
  })
  const cycle = layers.cycle
  const setCycle = (v: boolean) => {
    if (v && target?.kind === "chapter" && location.hash.startsWith(linkOf(target) + "/")) changeHash(target)
    setLayers((prev) => ({ ...prev, cycle: v }))
  }
  const [spin, setSpin] = useState(false)
  // On phones the first minute is opt-in, through Explore, Help or #bienvenida.
  const [welcome, setWelcome] = useState<{ lines: boolean; pair?: string } | undefined>(() =>
    phone || location.hash || readStored("visited", false) ? undefined : { lines: true },
  )
  const welcomePick = useRef<((s?: Selection) => void) | undefined>(undefined)
  const [tour, setTour] = useState(false)
  const [display, setDisplay] = useState<"visible" | "hidden" | "panorama">("visible")
  const hidden = display !== "visible"
  const panoramic = display === "panorama"
  const [fullscreen, setFullscreen] = useState(false)
  const [saved, setSaved] = useState(savedList)
  const [toast, setToast] = useState("")
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const recent = useRef<string[]>([])
  const steps = useRef<Steps | undefined>(undefined)
  useEffect(() => {
    const own = (steps.current = new Steps())
    return () => own.destroy()
  }, [])
  useEffect(() => {
    if (steps.current) steps.current.quiet = tour
  }, [tour])
  const onPick = useRef<(s?: Selection) => void>(() => {})
  const toggleMusic = useRef<() => void>(() => {})
  const world = useLayers(notify)
  const { overlay, selected: discovery, epoch, scene } = world
  const [openAge, setAge] = useState<Age>()
  const travelling = !!epoch?.year && !epoch.regional && !scene
  const age = travelling ? openAge : undefined
  const grabbed = useRef(() => {})
  const rollFilm = useRef(() => {})
  const onStop = useRef<(index: number) => void>(() => {})
  const frameStory = useCallback((frame?: Viewport) => {
    if (map.current) map.current.rig.readingArea = frame
  }, [])
  const [reading, play] = useState(false)
  const [expedition, setExpedition] = useState<Expedition>()
  const [tracer, setTracer] = useState<Tracer>()
  const traced = useSyncExternalStore(
    tracer?.subscribe ?? quiet,
    tracer ? () => !!tracer.snapshot().result : nothing,
  )
  const [air, setAir] = useState<{ pilot: Pilot; id: string; title: string; notes: (Note | undefined)[] }>()
  const boarding = useRef<object>(undefined)
  const daylight = useRef<Layers | undefined>(undefined)
  const [attempts, setAttempts] = useState(savedAttempts)
  const [lab, setLab] = useState<Lab>()
  const [film, setFilm] = useState<Director>()
  const [sky, setSky] = useState<SkyClock>()
  const skyRequest = useRef(0)
  const [site, setSite] = useState<Position>()
  const [veil, setVeil] = useState<Veil>()
  const [mosaic, setMosaic] = useState<Mosaic>()
  const [march, setMarch] = useState<March>()
  const marchRequest = useRef(0)
  /** The visitor moved the globe, so the camera leaves it there. */
  const strayed = useRef(false)
  /** The address that opened the game, while it is being played. */
  const [quest, setQuest] = useState<string>()
  const questTouch = useRef<(place?: Position) => void>(() => {})
  const questEscape = useRef<() => void>(() => {})
  const [studio, setStudio] = useState<StudioStart>()
  const [stage, setStage] = useState<Stage>()
  const [handled, setHandled] = useState(0)
  const onSettle = useRef<(place?: Position) => void>(() => {})
  const ownLine = useRef<Point[] | undefined>(undefined)
  const [plate, setPlate] = useState<PlateSpot>()
  const [from, setFrom] = useState<{ link: string; mark: Mark }>()
  const sheet = (!!target || !!discovery) && !epoch && !expedition
  // Only a direct tap asks for a preview. Search results, shared links and
  // the back button still open the article, even for the very same place.
  const preview = phone && sheet && picked === (discovery ?? target) ? picked : undefined
  const onDiscover = useRef<(item: Discovery) => void>(() => {})
  const close = () => setPanel(undefined)
  const interrupt = () => {
    setSpin(false)
    setTour(false)
    play(false)
    setHandled((n) => n + 1)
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
      stop: (index) => onStop.current(index),
      territory: world.setSpot,
      settle: (place) => onSettle.current(place),
      error: setError,
      interrupt: () => {
        interrupt()
        grabbed.current()
      },
      slow: () => {
        setLayers((prev) => ({ ...prev, lite: true, ultra: false }))
        store("quality", 0)
        notify(skyText.slow)
      },
    }))
    globe.pacer = new Pacer(readStored("pace", 0), (level) => store("pace", level))
    let mounted = true
    const loadData = async () => {
      try {
        // The planet comes first. On a slow line the borders would
        // otherwise share the bandwidth and delay the first view.
        await planetArrived
        const data = await fetchAtlas()
        linesArrived()
        if (!mounted) return
        setAtlas(data)
        let areas: Areas = []
        globe.setAtlas(data, areas)
        areas = await fetchAreas()
        if (!mounted) return
        globe.setAtlas(data, areas)
        setLoaded(true)
      } catch {
        if (mounted)
          setError(t("No se pudieron leer los datos del atlas.", "The atlas data could not be loaded."))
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
        enabled: stage ? stage.borders : enabled && !panoramic && welcome?.lines !== false,
        shown: stage ? types : shown,
        byOrigin,
        selection: epoch
          ? undefined
          : expedition
            ? { kind: "border", id: expedition.course.border.pair }
            : welcome?.pair
              ? { kind: "border", id: welcome.pair }
              : forMap(target),
        relief: layers.relief || panoramic,
        overlay: stage
          ? stage.overlay
          : tracer || lab || veil || mosaic || march || film || quest || sky || expedition || panoramic
            ? undefined
            : from
              ? { ...overlay, pin: from.mark }
              : overlay,
      },
      panoramic
        ? { ...layers, relief: true, clouds: false, contours: false, cycle: false, hour: 15 }
        : stage
          ? { ...layers, clouds: false, hour: stage.hour }
          : mosaic || march
            ? { ...layers, clouds: false, cycle: false, hour: 12.6 }
            : tracer || lab || veil || film || quest || age
              ? { ...layers, clouds: false }
              : layers,
      ((sheet && !preview) ||
        !!scene ||
        !!tracer ||
        !!lab ||
        !!age ||
        !!veil ||
        !!mosaic ||
        !!march ||
        !!film ||
        !!quest ||
        !!sky ||
        !!stage ||
        !!welcome) &&
        !hidden,
      spin,
    )
  }, [
    enabled,
    shown,
    byOrigin,
    target,
    layers,
    spin,
    hidden,
    panoramic,
    sheet,
    preview,
    overlay,
    epoch,
    expedition,
    tracer,
    lab,
    age,
    veil,
    mosaic,
    march,
    film,
    quest,
    stage,
    sky,
    welcome,
    from,
  ])

  function notify(text: string) {
    clearTimeout(toastTimer.current)
    setToast(text)
    toastTimer.current = setTimeout(() => setToast(""), 2600)
  }

  // The expedition enters its atlas in an effect that depends on this
  // callback. A new identity on every frame can reset the camera and
  // overwrite the border link just as the visitor leaves the atlas.
  const setHash = useCallback((hash: string) => {
    steps.current?.replace(location.pathname + location.search + hash)
  }, [])

  function changeHash(destination?: Destination) {
    setHash(destination ? linkOf(destination) : "")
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

  // Fit the whole border in the map that the panels leave free. Panels
  // change size when the text or the window does.
  const traceArea = useCallback(
    (area?: Viewport) => {
      const globe = map.current
      if (!globe) return
      const before = globe.rig.readingArea
      globe.rig.readingArea = area
      if (!area || !tracer) return
      if (before && Math.abs(before.width - area.width) + Math.abs(before.height - area.height) < 90) return
      const { points, frame } = tracer.route
      const line = tracer.snapshot().result?.line ?? []
      const wide = [...points, ...line].map(([lon, lat]) => ({
        lon: frame.lon + wrap(lon - frame.lon) * 1.16,
        lat: clamp(frame.lat + (lat - frame.lat) * 1.16, -88, 88),
      }))
      globe.rig.frame(frame, wide)
    },
    [tracer],
  )
  function stopTrace() {
    if (!tracer) return
    ownLine.current = undefined
    map.current?.trace()
    setTracer(undefined)
  }
  function startTrace(pair: string, text?: string) {
    const globe = map.current
    const route = atlas && Object.hasOwn(atlas.borders, pair) ? routeOf(atlas.borders[pair]) : undefined
    if (!globe || !route) return false
    interrupt()
    stopExpedition()
    close()
    world.reset()
    setHover(undefined)
    setDisplay("visible")
    setTarget(undefined)
    setTrail([])
    const line = text ? readTrace(route, text) : undefined
    if (text && !line)
      notify(t("El dibujo del enlace no se puede leer", "The drawing in this link cannot be read"))
    // Opening your own link again shows the result, not a challenge.
    const own = line && Object.hasOwn(attempts, pair) && attempts[pair].line === text
    ownLine.current = own ? line : undefined
    const next = new Tracer(route, own ? undefined : line)
    globe.trace(next)
    setTracer(next)
    setHash("#traza/" + pair + (line ? "/" + text : ""))
    return true
  }
  // Country outlines arrive after the borders themselves.
  useEffect(() => {
    const globe = map.current
    if (!tracer || !loaded || !globe || !atlas) return
    tracer.spots = nameSpots(tracer.route, globe.reach)
    if (ownLine.current) tracer.restore(ownLine.current, atlas, globe.reach, globe.ground)
    globe.trace(tracer)
  }, [tracer, loaded, atlas])
  function compareTrace() {
    const globe = map.current
    if (!globe || !atlas || !tracer) return
    tracer.compare(atlas, globe.reach, globe.ground, !globe.rig.reducedMotion)
    const { result } = tracer.snapshot()
    if (!result) return
    const { pair } = tracer.route.border
    const best = Math.max(result.share, Object.hasOwn(attempts, pair) ? attempts[pair].best : 0)
    const list = { ...attempts, [pair]: { best, line: writeTrace(tracer.route, result.line) } }
    setAttempts(list)
    store("traces", list)
    setHash(tracer.link())
  }
  function leaveTrace() {
    stopTrace()
    changeHash()
  }
  function shareTrace() {
    if (!tracer) return
    const [, pair, line] = tracer.link().split("/")
    // The page in /traza/ only exists in a build. It adds a preview.
    const page = import.meta.env.DEV ? tracer.link() : localized("./traza/" + pair + ".html") + "#" + line
    void writeClipboard(
      new URL(page, location.href).href,
      t("Enlace del reto copiado", "Challenge link copied"),
    )
  }
  function download(picture: Blob, name: string) {
    const link = document.createElement("a")
    link.href = URL.createObjectURL(picture)
    link.download = name
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
    notify(t("Imagen guardada", "Image saved"))
  }
  async function savePicture() {
    const globe = map.current
    if (!globe || !tracer) return
    try {
      const credit =
        t(
          "Relieve NOAA ETOPO · NASA Blue Marble · Natural Earth",
          "NOAA ETOPO relief · NASA Blue Marble · Natural Earth",
        ) +
        (showingPhoto
          ? " · EOxCloudless, Copernicus Sentinel 2016" + (edition ? t(" y ", " and ") + edition : "")
          : "")
      const picture = await postcard(globe, tracer, credit)
      download(picture, "orbe-" + tracer.route.border.pair.toLowerCase() + ".jpg")
    } catch {
      notify(t("No se pudo crear la imagen", "The image could not be created"))
    }
  }
  const lookAt = (place: Position, km: number) => {
    map.current?.rig.fly({ ...place, span: clamp(km * 3.2, 40, 1500) }, 0)
  }

  function stopWorld() {
    if (!lab) return
    map.current?.simulate()
    lab.close()
    setLab(undefined)
    setSite(undefined)
  }
  function startWorld(plan: Plan) {
    const globe = map.current
    if (!globe || !atlas) return
    interrupt()
    stopExpedition()
    close()
    world.reset()
    setHover(undefined)
    setDisplay("visible")
    setTarget(undefined)
    setTrail([])
    const next = new Lab(atlas, plan, globe.rig.reducedMotion)
    globe.simulate(next)
    globe.rig.sheet = true
    setLab(next)
    setHash(next.link())
    void next.open(() => loadMaterials(globe))
    if (globe.rig.pose.range < 6000) globe.rig.move({ ...globe.rig.pose, range: 9000, tilt: 0, bearing: 0 })
  }
  // The address always describes the world on the screen.
  useEffect(() => {
    if (!lab) return
    let last = lab.link()
    return lab.subscribe(() => {
      const link = lab.link()
      if (link === last) return
      last = link
      setHash(link)
    })
  }, [lab])
  onSettle.current = (place) => {
    if (veil && !hidden && !panel) return place ? void veil.locate(place) : veil.forget()
    if (mosaic && !hidden && !panel) return mosaic.locate(place)
    if (march && !hidden && !panel) {
      const found = place && march.near(place, pose.range * 0.03)
      if (found && found !== march.snapshot().stage) {
        march.stop()
        march.go(found)
      }
      return
    }
    if (quest) {
      if (!hidden) questTouch.current(place)
      return
    }
    if (sky && !hidden && !panel) return sky.mark(place)
    if (!lab || hidden || panel) return
    const { founding, busy, nations } = lab.snapshot()
    if (busy) return
    const owner = place && lab.at(place)
    if (!founding) return lab.select(owner !== undefined && nations[owner] ? owner : undefined)
    if (owner === undefined) notify(t("Elige un lugar en tierra firme", "Choose a spot on dry land"))
    else if (lab.full)
      notify(t("Este mundo ya no admite más países nuevos", "This world has no room for more new countries"))
    else setSite(place)
  }
  function foundCountry(text: string) {
    if (!lab || !site) return
    const { founded } = lab.snapshot().plan
    const lon = Math.round(site.lon * 100) / 100,
      lat = Math.round(site.lat * 100) / 100
    lab.change({
      founded: [...founded, { name: cleanName(text) || t("País nuevo", "New country"), lon, lat }],
    })
    setSite(undefined)
  }
  function shareWorld() {
    if (!lab) return
    // The page only exists in a build. It adds a preview to the link.
    const page = import.meta.env.DEV
      ? lab.link()
      : lab.link().replace("#mundo/", localized("./mundo.html") + "#")
    void writeClipboard(
      new URL(page, location.href).href,
      t("Enlace a este mundo copiado", "Link to this world copied"),
    )
  }
  async function saveWorld() {
    const globe = map.current
    if (!globe || !lab) return
    try {
      download(await worldcard(globe, lab), "orbe-mundo-posible.jpg")
    } catch {
      notify(t("No se pudo crear la imagen", "The image could not be created"))
    }
  }
  const lookAtWorld = (place: Position & { span?: number }) => {
    const globe = map.current
    if (!globe) return
    lab?.select()
    globe.fly({ ...place, span: Math.max(900, (place.span ?? 1200) * 1.25) }, 0)
  }

  function stopVeil() {
    if (!veil) return
    map.current?.simulate()
    veil.close()
    setVeil(undefined)
  }
  function startVeil(start: Start) {
    const globe = map.current
    if (!globe || !atlas) return
    const { theme, story, over, place } = start
    // Already looking at these maps. Only turn the page.
    if (veil) return void veil.open(theme, story, over ?? null).then(() => place && veil.locate(place))
    interrupt()
    stopExpedition()
    close()
    world.reset()
    setHover(undefined)
    setDisplay("visible")
    setTarget(undefined)
    setTrail([])
    const next = new Veil(atlas, theme, globe.rig.reducedMotion, () => globe.rig.flying?.to ?? globe.rig.pose)
    globe.simulate(next)
    globe.rig.sheet = true
    setVeil(next)
    void next.open(theme, story, over ?? null).then(() => place && next.locate(place))
    const { pose } = globe.rig
    if (place) globe.rig.move({ ...pose, ...place, range: 6000, tilt: 0, bearing: 0 })
    else if (pose.range < 6000) globe.rig.move({ ...pose, range: 12000, tilt: 0, bearing: 0 })
  }
  // The address always describes the map on the screen, and each story
  // takes the globe to its place.
  useEffect(() => {
    const globe = map.current
    if (!veil || !globe) return
    let last = "",
      told = ""
    const follow = () => {
      const { story, theme } = veil.snapshot()
      const link = veil.link()
      if (link !== last) setHash(link)
      last = link
      const page = story === undefined ? "" : theme + story
      if (page && page !== told) globe.fly(veil.stories[story!], 0)
      told = page
    }
    follow()
    return veil.subscribe(follow)
  }, [veil])
  useEffect(() => {
    // Country outlines arrive later than the borders.
    if (veil && map.current) veil.areas = map.current.reach
  }, [veil, loaded])
  async function saveVeil() {
    const globe = map.current
    if (!globe || !veil) return
    const { theme, story } = veil.snapshot()
    try {
      const { maps, tales } = await loadProse()
      const page = story === undefined ? maps[theme] : tales[veil.stories[story].id]
      const text = "figure" in page ? page.figure + " " + page.label + "." : page.text
      const credit = origins[theme][0][0] + " · NASA Blue Marble · Natural Earth"
      const name = "orbe-invisible-" + themeNames[theme].toLowerCase()
      download(await mapcard(globe, page.title, text, credit), name + ".jpg")
    } catch {
      notify(t("No se pudo crear la imagen", "The picture could not be created"))
    }
  }

  function startQuest(link = "#expedicion") {
    if (!map.current || !atlas) return
    interrupt()
    stopExpedition()
    close()
    world.reset()
    setHover(undefined)
    setDisplay("visible")
    setTarget(undefined)
    setTrail([])
    setFrom(undefined)
    setHash(link)
    setQuest(link)
  }
  function leaveQuest() {
    setQuest(undefined)
    changeHash()
    map.current?.rig.reset()
  }
  function stopFilm() {
    if (!film) return
    film.close()
    if (map.current) map.current.film = undefined
    map.current?.rig.cancel()
    setFilm(undefined)
  }
  function startFilm(next: Film, time = 0, play = true) {
    const globe = map.current
    if (!globe || !atlas) return
    interrupt()
    stopExpedition()
    close()
    world.reset()
    setHover(undefined)
    setDisplay("visible")
    setTarget(undefined)
    setFrom(undefined)
    setTrail([])
    setEnabled(true)
    setShown(types)
    globe.rig.sheet = true
    const director = new Director(next, atlas, globe.rig, globe.hardware, readStored("voice", true), time)
    globe.film = director
    setFilm(director)
    setHash(filmLink(next, time))
    if (play) director.play()
  }
  // A copied address opens the film at the moment it was paused.
  useEffect(() => {
    if (!film) return
    let moment = ""
    return film.subscribe(() => {
      const link = film.link()
      if (film.playing || link === moment) return
      moment = link
      setHash(link)
    })
  }, [film])
  /** Open the film that visits a border at the chapter about it. */
  function filmOf(pair: string) {
    const about = filmAbout(pair)
    if (!about || !atlas) return
    const chapter = chapterAbout(about, pair)
    return () => {
      const course = (id: string) => new Course(atlas.borders[id])
      startFilm(about, compile(about, course, () => []).chapters[chapter].start)
    }
  }
  function stopMosaic() {
    if (!mosaic) return
    map.current?.simulate()
    mosaic.close()
    setMosaic(undefined)
  }
  function startMosaic(start: ThemeStart, view?: Position & { span: number }) {
    const globe = map.current
    if (!globe || !atlas) return
    const { mode, year, place } = start
    // Fly to the place of the address once its outline is known.
    const show = (themes: Mosaic) => {
      if (view) globe.fly(view, 0)
      else if (place && themes.selection) {
        const { frame } = themes.selection
        globe.fly({ ...frame, span: Math.max(1400, frame.span * 1.8) }, 0)
      }
    }
    // Already looking at these maps. Only turn the page.
    if (mosaic) {
      mosaic.stop()
      mosaic.select()
      return void mosaic.open(mode, year, place).then(() => show(mosaic))
    }
    interrupt()
    stopExpedition()
    close()
    world.reset()
    setHover(undefined)
    setDisplay("visible")
    setTarget(undefined)
    setTrail([])
    const next = new Mosaic(
      atlas,
      start,
      globe.rig.reducedMotion,
      () => globe.rig.flying?.to ?? globe.rig.pose,
    )
    globe.simulate(next)
    globe.rig.sheet = true
    setMosaic(next)
    void next.open(mode, year, place).then(() => show(next))
    const { pose } = globe.rig
    if (!view && !place && pose.range < 6000) globe.rig.move({ ...pose, range: 11000, tilt: 0, bearing: 0 })
  }
  // The address always describes the map on the screen.
  useEffect(() => {
    if (!mosaic) return
    let last = ""
    const follow = () => {
      const link = mosaic.link()
      if (link !== last && !mosaic.snapshot().loading) setHash((last = link))
    }
    follow()
    return mosaic.subscribe(follow)
  }, [mosaic])
  async function saveMosaic() {
    const globe = map.current
    if (!globe || !mosaic) return
    const { mode, year } = mosaic.snapshot()
    try {
      const { title, text } = (await loadThemes()).maps[themePage(mode, year)]
      const credit = themeOrigins[mode].map(([name]) => name).join(" · ")
      const heading = title + " · " + yearLabel(year)
      download(
        await mapcard(globe, heading, text, credit),
        `orbe-${modeNames[mode].toLowerCase()}-${year || "hoy"}.jpg`,
      )
    } catch {
      notify(t("No se pudo crear la imagen", "The picture could not be created"))
    }
  }

  function stopMarch() {
    marchRequest.current++
    if (!march) return
    map.current?.simulate()
    march.close()
    setMarch(undefined)
  }
  function frameMarch(next = march) {
    const globe = map.current
    if (!globe || !next) return
    const { centre, points } = next.view()
    globe.rig.frame(centre, points)
  }
  async function startMarch(hash: string) {
    const globe = map.current
    if (!globe || !atlas) return
    const { id, stage } = readMarch(hash)
    // Already on the way. Only turn the page.
    if (march?.campaign.id === id) {
      march.stop()
      return march.go(march.campaign.stages.findIndex((s) => s.id === stage) + 1)
    }
    interrupt()
    stopExpedition()
    close()
    world.reset()
    setHover(undefined)
    setDisplay("visible")
    setTarget(undefined)
    setTrail([])
    const request = ++marchRequest.current
    try {
      const { campaigns, words } = await loadCampaigns()
      if (request !== marchRequest.current) return
      const campaign = campaigns.find((c) => c.id === id)
      if (!campaign) {
        setHash("#campanas")
        return setPanel("campaigns")
      }
      const next = new March(
        atlas,
        campaign,
        words[id],
        globe.rig.reducedMotion,
        () => globe.rig.flying?.to ?? globe.rig.pose,
      )
      globe.simulate(next)
      globe.rig.sheet = true
      strayed.current = false
      frameMarch(next)
      next.go(campaign.stages.findIndex((s) => s.id === stage) + 1)
      setMarch(next)
    } catch {
      if (request === marchRequest.current)
        notify(t("No se pudo abrir la campaña", "The campaign could not be opened"))
    }
  }
  // The address and the camera follow the march.
  const followMarch = useEffectEvent(() => {
    if (!march) return
    strayed.current = false
    setHash(march.link())
    frameMarch()
  })
  useEffect(() => {
    if (!march) return
    let last = march.snapshot().stage
    followMarch()
    return march.subscribe(() => {
      const { stage } = march.snapshot()
      if (stage === last) return
      last = stage
      followMarch()
    })
  }, [march])
  // Whoever takes hold of the globe also stops the march.
  useEffect(() => {
    if (!march || !handled) return
    strayed.current = true
    march.stop()
  }, [handled])
  // The panel grows and shrinks with its text, and the map with it.
  function layoutMarch(area?: Viewport) {
    const old = map.current?.rig.readingArea
    frameStory(area)
    if (!area || strayed.current) return
    if (!old || Math.abs(old.width - area.width) + Math.abs(old.height - area.height) > 6) frameMarch()
  }
  async function saveMarch() {
    const globe = map.current
    if (!globe || !march) return
    const { tale, stage, campaign, ground } = march
    const maps = ground?.map.startsWith("eeuu")
      ? same("Atlas of Historical County Boundaries")
      : same("Historical Basemaps")
    try {
      const text = stage && tale.stages[stage.id]
      download(
        await mapcard(
          globe,
          text ? text.title + " · " + text.date : tale.title + " · " + tale.years,
          text ? text.text : tale.lead,
          maps + " · NASA Blue Marble · Natural Earth",
        ),
        "orbe-" + campaign.id + (stage ? "-" + stage.id : "") + ".jpg",
      )
    } catch {
      notify(t("No se pudo crear la imagen", "The picture could not be created"))
    }
  }

  function stopSky() {
    skyRequest.current++
    if (!sky) return
    map.current?.watchSky()
    setSky(undefined)
  }
  // The astronomy arrives the first time that somebody opens the sky.
  async function startSky(hash = "#cielo") {
    const globe = map.current
    if (!globe) return
    interrupt()
    stopExpedition()
    close()
    world.reset()
    setHover(undefined)
    setDisplay("visible")
    setTarget(undefined)
    setTrail([])
    setHash(hash)
    const request = ++skyRequest.current
    try {
      const { SkyClock, readSky } = await import("./sky/clock")
      if (request !== skyRequest.current) return
      const { time, view } = readSky(hash)
      const next = new SkyClock(time)
      globe.watchSky(next)
      globe.rig.sheet = true
      setSky(next)
      if (view) globe.rig.move({ ...view, tilt: 0, bearing: 0 })
      else if (globe.rig.pose.range < 12500)
        globe.rig.move({ ...globe.rig.pose, range: 23500, tilt: 0, bearing: 0 })
    } catch {
      if (request !== skyRequest.current) return
      notify(skyText.failed)
      changeHash()
    }
  }
  function visitMoment(moment?: Moment) {
    const globe = map.current
    if (!sky || !globe) return
    if (!moment) return sky.now()
    const eclipse = moment.kind === "total" || moment.kind === "annular"
    sky.mark(undefined)
    // Start before the peak so that the shadow can be seen crossing the map.
    sky.set(moment.time - (eclipse && !globe.rig.reducedMotion ? 50 * 60000 : 0))
    sky.play(!globe.rig.reducedMotion, moment.pace)
    globe.rig.move({ ...moment.view, tilt: 0, bearing: 0 })
  }
  function shareSky() {
    if (!sky || !map.current) return
    const link = sky.link(map.current.rig.pose)
    setHash(link)
    void writeClipboard(addressIn(lang, link), skyText.copied)
  }
  /** Open the studio on top of a clean globe. */
  function openStudio(start: StudioStart) {
    if (!map.current || !atlas) return notify(t("Cargando el atlas…", "Loading the atlas…"))
    interrupt()
    stopExpedition()
    close()
    world.reset()
    setHover(undefined)
    setDisplay("visible")
    setTarget(undefined)
    setTrail([])
    setByOrigin(false)
    setPlate(undefined)
    setFrom(undefined)
    setStudio(start)
  }
  function showPlate(spot: PlateSpot) {
    interrupt()
    close()
    setFrom(undefined)
    setHover(undefined)
    setPlate(spot)
    setHash(spot.id ? plateLink(spot.id, spot.mark) : "#laminas")
  }
  function leavePlate() {
    setPlate(undefined)
    // Whatever was open below keeps its own address.
    if (quest) setHash("#expedicion")
    else if (tracer) setHash(tracer.link())
    else if (lab) setHash(lab.link())
    else if (veil) setHash(veil.link())
    else if (mosaic) setHash(mosaic.link())
    else if (march) setHash(march.link())
    else if (film) setHash(film.link())
    else if (expedition) setHash(expedition.link())
    else if (epoch) setHash(timeHash(epoch))
    else if (discovery) setHash(planetLink(discovery))
    else changeHash(target)
  }
  function visitPlace({ id }: Plate, mark: Mark) {
    const globe = map.current
    if (!globe) return
    dismiss()
    setPlate(undefined)
    setDisplay("visible")
    if (globe.hardware) globe.fly(mark, 38)
    else globe.fly(mark, 0)
    setFrom({ link: plateLink(id, mark.id), mark })
  }
  function sharePlate(link: string) {
    const [, id, mark] = link.split("/")
    // The page only exists in a build. It adds a preview to the link.
    const page = import.meta.env.DEV ? link : localized("./lamina/" + id + ".html") + (mark ? "#" + mark : "")
    void writeClipboard(
      new URL(page, location.href).href,
      t("Enlace a la lámina copiado", "Link to the plate copied"),
    )
  }

  function stopExpedition() {
    setQuest(undefined)
    boarding.current = undefined
    stopPilot()
    setStudio(undefined)
    stopTrace()
    stopWorld()
    stopVeil()
    stopMosaic()
    stopMarch()
    stopFilm()
    stopSky()
    const globe = map.current
    if (globe?.expedition) {
      globe.expedition = undefined
      globe.rig.cancel()
      setExpedition(undefined)
    }
  }

  function stopPilot() {
    if (!air) return
    map.current?.takeOff()
    setAir(undefined)
    const before = daylight.current
    daylight.current = undefined
    if (before)
      setLayers((now) => ({ ...now, hour: before.hour, relief: before.relief, contours: before.contours }))
  }
  /** Sit someone at the controls: on one of the nine routes, along any
   * border by its two codes, or anywhere with "libre". */
  function startPilot(id: string, spot?: Spot) {
    const globe = map.current
    if (!globe || !atlas) return false
    const route = routeById.get(id)
    const border = Object.hasOwn(atlas.borders, id) ? atlas.borders[id] : undefined
    if (!route && !border && !(id === "libre" && spot)) return false
    if (!globe.hardware) {
      dismiss()
      setHash("#volar")
      setPanel("pilot")
      return true
    }
    interrupt()
    stopExpedition()
    close()
    world.reset()
    setHover(undefined)
    setDisplay("visible")
    setTarget(undefined)
    setTrail([])
    setShown(types)
    setEnabled(true)
    const track = route
      ? trackOf(route, atlas)
      : border && borderTrack(border, 0.38, 2.2, spot, undefined, 0.3).track
    const start = spot ?? { ...track!.at(0), bearing: track!.bearing(0) }
    const names = Object.values(atlas.landscapes)
      .filter((p) => p.span < 260 && !/^(?:Isla|Archipi|Mar|Golfo|Bah|Estrecho|Ciudad)/.test(p.landform))
      .map((p) => ({ lon: p.lon, lat: p.lat, name: p.name, reach: clamp(p.span * 0.55, 9, 42) }))
    const take = (stops: (Position & { name: string })[], notes: (Note | undefined)[]) => {
      if (map.current !== globe) return
      const pilot = new Pilot(
        start,
        { ground: globe.ground, country: globe.countryAt },
        track,
        stops,
        route ? SPEEDS.usual : 900,
      )
      daylight.current ??= layers
      setLayers((now) => ({
        ...now,
        relief: true,
        contours: false,
        cycle: false,
        hour: route?.hour ?? now.hour,
      }))
      globe.takeOff(pilot, names)
      setAir({ pilot, id, notes, title: route?.title ?? border?.title ?? t("Vuelo libre", "Free flight") })
      setHash("#volar/" + id)
    }
    const token = (boarding.current = {})
    const ready = () => boarding.current === token
    if (route)
      fetchProse()
        .then((prose) => {
          if (!ready()) return
          const list = route.milestones.map((m) => prose[route.id][m.id])
          take(
            route.milestones.map((m, i) => ({ lon: m.lon, lat: m.lat, name: list[i].place })),
            list,
          )
        })
        .catch(() => ready() && notify(t("No se pudo abrir el vuelo", "The flight could not be opened")))
    else if (border)
      fetchBook("chronicles")
        .then((book) => {
          const record = book[border.pair]
          return (record?.events ?? []).flatMap(([when, text]) => {
            const place = record.places?.[when]
            const [source, link] = record.documents?.[when] ?? ["", ""]
            return place ? [{ place, note: { when, place: place.name, text, source, link } }] : []
          })
        })
        .catch(() => [])
        .then((list) => {
          if (ready())
            take(
              list.map((e) => e.place),
              list.map((e) => e.note),
            )
        })
    else take([], [])
    return true
  }
  function finishPilot() {
    stopPilot()
    changeHash()
  }
  function shiftLight() {
    // Dawn, morning, noon, afternoon and dusk, in turn.
    const steps = [6.7, 9, 12.5, 16.5, 17.6]
    setLayers((now) => ({ ...now, cycle: false, hour: steps.find((h) => h > now.hour + 0.1) ?? steps[0] }))
  }

  function flyBorder(pair: string, section?: number, distance?: number, options?: string, stop?: Stop) {
    const globe = map.current,
      border = atlas?.borders[pair]
    if (!globe || !border) return
    interrupt()
    boarding.current = undefined
    stopPilot()
    stopTrace()
    stopWorld()
    stopVeil()
    stopMosaic()
    stopMarch()
    stopSky()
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
  /** Change from watching a flight to steering it, at the same place. */
  function pilotFlight() {
    if (!expedition) return
    const { course, distance } = expedition
    const { lon, lat } = course.at(distance)
    const next = course.at(Math.min(course.length, distance + 1))
    startPilot(course.border.pair, { lon, lat, bearing: heading({ lon, lat }, next) })
  }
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
    setPicked(undefined)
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
  function timeHash(date: Epoch, p = map.current?.rig.flying?.to ?? map.current?.rig.pose) {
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
      date.year && !age && (world.compare || point)
        ? "/" +
          (world.compare ? "comparar" : "ver") +
          (point ? "/" + [point.lat.toFixed(4), point.lon.toFixed(4)].join(",") : "")
        : ""
    return (
      (scene ? storyLink(scene) : age ? ageLink(age, date, point) : "#tiempo/" + mapId(date)) + tail + options
    )
  }
  const restoredView = useRef<Pose | undefined>(undefined)
  // Measure the reader and clock before framing a distant territory.
  // An explicitly shared camera takes precedence over that default.
  useLayoutEffect(() => {
    const globe = map.current
    if (!globe || !scene) return
    const step = scene.book.stops[scene.index]
    const remote = restoredView.current
    restoredView.current = undefined
    const wide = stopFrame(step)
    if (remote) globe.rig.move(remote)
    else if (wide) globe.rig.frame(wide.center, wide.points)
    else globe.fly(step, globe.hardware && step.span < 900 ? 14 : 0)
  }, [scene])
  function read(next: Scene, automatic = false, remote?: Pose) {
    const globe = map.current
    const step = next.book.stops[next.index]
    if (!globe || !step) return
    stopExpedition()
    close()
    interrupt()
    world.setSpot(undefined)
    restoredView.current = remote
    world.setScene({ ...next })
    world.setEpoch(step.map)
    play(automatic && next.index + 1 < next.book.stops.length)
    globe.rig.sheet = !hidden
    setHash(storyLink(next))
  }
  onStop.current = (index) => {
    if (!hidden && !panel && veil) veil.tell(index)
    else if (!hidden && !panel && scene) read({ book: scene.book, index })
  }
  const advanceStory = useEffectEvent(() => {
    if (scene && reading && !panel && !document.hidden)
      read({ book: scene.book, index: scene.index + 1 }, true)
  })
  useEffect(() => {
    if (!scene || !reading || panel || world.error || !overlay.snapshot) return
    let timer: ReturnType<typeof setTimeout>
    const schedule = () => {
      clearTimeout(timer)
      if (!document.hidden) timer = setTimeout(advanceStory, 30_000)
    }
    schedule()
    document.addEventListener("visibilitychange", schedule)
    return () => {
      clearTimeout(timer)
      document.removeEventListener("visibilitychange", schedule)
    }
  }, [scene, reading, panel, world.error, overlay.snapshot])
  function time(value: number | Epoch, remote?: Pose) {
    const globe = map.current
    const date = typeof value === "number" ? epochByYear.get(value) : value
    if (!globe || !date) return
    stopExpedition()
    close()
    interrupt()
    world.setScene(undefined)
    world.setEpoch(date)
    if (date.regional !== epoch?.regional && !remote) world.setSpot(undefined)
    if (!date.year) {
      setEnabled(true)
      setShown(types)
    }
    globe.rig.sheet = false
    const here = remote ?? globe.rig.pose
    const widen = !remote && !epoch && (target || discovery) && here.range < 1400
    if (!remote && date.regional && !epoch?.regional) {
      globe.fly({ lat: 38.3, lon: date.year < 1803 ? -81.3 : -98.1, span: date.year < 1803 ? 2300 : 3600 }, 0)
    } else if (remote || widen) {
      globe.rig.move(widen ? { ...here, range: 1400, tilt: 10 } : here)
    }
  }
  useEffect(() => {
    if (!epoch) setAge(undefined)
  }, [epoch])
  // Keep the focus and the comparison in links copied from the address bar
  // as well as in those copied with the share button.
  useEffect(() => {
    if (epoch && !welcome) setHash(timeHash(epoch))
  }, [epoch, scene, age, world.compare, world.spot])
  // Update address-bar links after manual camera changes as well. Limit
  // history writes while panning and leave a new deep link untouched.
  useEffect(() => {
    if (!epoch) return
    const expected = location.hash
    const timer = setTimeout(() => {
      if (
        location.hash !== expected ||
        !(scene
          ? expected.startsWith("#relato/")
          : age
            ? agePattern.test(expected)
            : expected.startsWith("#tiempo/"))
      )
        return
      const link = timeHash(epoch)
      if (link !== expected) setHash(link)
    }, 400)
    return () => clearTimeout(timer)
  }, [epoch, scene, age, world.compare, world.spot, pose.lat, pose.lon, pose.tilt, pose.bearing, pose.range])

  function leaveTime() {
    play(false)
    close()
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
    const maps = lab ?? veil ?? mosaic ?? march
    if (maps) setTrail([{ world: maps.link() }])
    if (film) setTrail([{ film: film.link() }])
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
    setPicked(undefined)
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

  useEffect(
    () =>
      moveWithThumb(room.current!, (snap) => {
        if (map.current) map.current.rig.peeking = snap === "peek"
      }),
    [],
  )
  const watching = tour || !!expedition || !!scene || !!air
  useEffect(() => (watching ? keepAwake() : undefined), [watching])
  // Dialogs fill a phone. Drawing behind them only spends battery.
  useEffect(() => {
    if (map.current) map.current.covered = !!(plate || panel) && matchMedia("(max-width: 729px)").matches
  }, [panel, plate])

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
    // Seeing the whole globe would give the place away.
    if (quest) return questEscape.current()
    interrupt()
    dismiss()
    if (panoramic) setDisplay("visible")
    setShown(types)
    map.current?.rig.reset()
    map.current?.relight()
  }

  function panorama(place: Panorama) {
    const globe = map.current
    if (!globe) return
    interrupt()
    dismiss()
    setHover(undefined)
    if (globe.hardware) {
      setDisplay("panorama")
      globe.rig.panorama(place)
    } else {
      globe.rig.move({ ...place, tilt: 0 })
      notify(t("Para ver el relieve 3D necesitas WebGL.", "You need WebGL to see the 3D relief."))
    }
    setHash("#relieve/" + place.id)
  }

  // Say it once when the connection goes, and once when a version arrives.
  const { online, update, supported } = useOffline()
  const wasOnline = useRef(online)
  useEffect(() => {
    if (online === wasOnline.current) return
    wasOnline.current = online
    if (online) notify(t("Vuelve a haber conexión", "Back online"))
    else if (supported)
      notify(
        t("Sin conexión. Orbe sigue con lo guardado", "Offline. Orbe carries on with what it has stored"),
      )
  }, [online])
  useEffect(() => {
    if (update)
      notify(t("Hay una versión nueva en «Llévate Orbe»", "New version ready in “Take Orbe with you”"))
  }, [update])

  function reopenFilm(link: string, play = false) {
    const found = readFilm(link)
    if (found) startFilm(found.film, found.time, play)
    return !!found
  }
  const known = (code: string) => !!atlas && Object.hasOwn(atlas.countries, code)
  function back() {
    const prev = trail[trail.length - 1]
    if (!prev) return
    setTrail(trail.slice(0, -1))
    if ("flight" in prev) reopenFlight(prev.flight)
    else if ("world" in prev && prev.world.startsWith("#invisible")) startVeil(readVeil(prev.world))
    else if ("world" in prev && prev.world.startsWith("#tema")) startMosaic(readTheme(prev.world))
    else if ("world" in prev && prev.world.startsWith("#campana/")) void startMarch(prev.world)
    else if ("film" in prev) reopenFilm(prev.film)
    else if ("world" in prev) startWorld(readPlan(prev.world, known))
    else visit(prev, true)
  }

  onDiscover.current = (item) => {
    if (hidden || panel) return
    find(item)
    if (compact) setPicked(item)
  }
  onPick.current = (s) => {
    if (welcome) return welcomePick.current?.(s)
    if (hidden || panel || tracer || studio || !atlas) return
    if (s) {
      visit(s)
      if (compact) setPicked(s)
    } else if (!epoch && !film) dismiss()
  }

  const launched = useRef(false)
  const followLink = useEffectEvent(() => {
    if (!atlas) return
    const hash = location.hash
    if (hash === "#laminas") return showPlate({})
    if (hash.startsWith("#lamina/")) {
      const [, id, mark] = hash.split("/")
      return showPlate({ id, mark })
    }
    setPlate(undefined)
    setFrom(undefined)
    const place = panoramas.find((item) => hash === "#relieve/" + item.id)
    if (place) return panorama(place)
    if (panoramic) setDisplay("visible")
    if (hash === "#bienvenida") {
      startWelcome()
      return setHash(hash)
    }
    setWelcome(undefined)
    if (hash === "#relatos") {
      interrupt()
      stopExpedition()
      world.reset()
      setDisplay("visible")
      setTarget(undefined)
      setTrail([])
      setPanel("stories")
      return
    }
    const [root, key, values] = hash.split("/")
    if (root === "#crear" || hash === "#historia")
      return openStudio({ id: root === "#crear" ? key : undefined })
    if (hash.startsWith("#historia/")) {
      void readLink(hash).then((tale) => {
        if (location.hash !== hash) return
        if (tale) return openStudio({ tale, link: hash })
        changeHash()
        notify(
          t(
            "El enlace de la historia está incompleto o dañado",
            "The link to the story is incomplete or damaged",
          ),
        )
      })
      return
    }
    if (root === "#explorar" || root === "#capas" || root === "#musica") {
      dismiss()
      setDisplay("visible")
      setHash(hash)
      if (root === "#capas") showLayers(groupKeys.find((group) => group === key))
      else if (root === "#musica") setPanel("music")
      else openCatalog({ tab: key && Object.hasOwn(tabs, key) ? (key as Tab) : "indice" })
      return
    }
    if (hash.startsWith("#vuelo/") && reopenFlight(hash)) return
    if (hash === "#documentales") {
      dismiss()
      setHash(hash)
      setPanel("films")
      return
    }
    // Someone who presses a title wants to watch. An address opened from
    // elsewhere waits, because browsers do not let it speak yet.
    const pressed = launched.current
    launched.current = false
    if (hash === "#campanas" || hash === "#campana") {
      dismiss()
      setHash(hash)
      setPanel("campaigns")
      return
    }
    if (hash.startsWith("#campana/")) return void startMarch(hash)
    if (hash.startsWith("#documental/") && reopenFilm(hash, pressed)) return
    if (hash === "#volar") {
      dismiss()
      setDisplay("visible")
      setHash(hash)
      setPanel("pilot")
      return
    }
    if (root === "#volar" && startPilot(key, readSpot(values))) return
    if (hash === "#traza") {
      dismiss()
      setHash(hash)
      setPanel("trace")
      return
    }
    if (hash === "#sin-conexion") {
      dismiss()
      setDisplay("visible")
      setHash(hash)
      setPanel("offline")
      return
    }
    if (hash.startsWith("#traza/") && startTrace(key, values)) return
    if (hash === "#invisible" || hash.startsWith("#invisible/")) return startVeil(readVeil(hash))
    if (hash === "#tema" || hash.startsWith("#tema/"))
      return startMosaic(readTheme(hash, epoch && !epoch.regional ? epoch.year : 0))
    if (hash === "#expedicion" || hash.startsWith("#expedicion/")) return startQuest(hash)
    if (hash === "#cielo" || hash.startsWith("#cielo/")) return void startSky(hash)
    if (hash === "#mundo" || hash.startsWith("#mundo/")) return startWorld(readPlan(hash, known))
    if (hash.startsWith("#capa/") && groupKeys.includes(key as Group) && values) {
      collection(key as Group)
        .then((items) => {
          if (location.hash !== hash) return
          const item = items.find((e) => e.id === values)
          if (item) find(item)
          else {
            changeHash()
            notify(t("Lugar desconocido", "Unknown place"))
          }
        })
        .catch(() => notify(t("No se pudo abrir la capa.", "The layer could not be opened.")))
      return
    }
    const tool = readAge(hash)
    const date = tool?.date ?? epochById.get(key)
    const story = hash.startsWith("#relato/") ? readScene(key, values) : undefined
    if (story || (date && (tool || hash.startsWith("#tiempo/")))) {
      const [camera, options, point] = tool ? [tool.camera] : hash.split("/").slice(story ? 3 : 2)
      const v = camera?.split(",").map(Number)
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
      if (story) read(story, false, pose)
      else if (date) time(date, pose)
      setAge(tool?.age)
      if (tool?.spot) {
        world.setSpot(tool.spot)
        if (!pose) map.current?.fly({ ...tool.spot, span: 2600 }, 0)
      }
      const coords = point?.split(",").map(Number)
      if (coords?.length === 2 && Math.abs(coords[0]) <= 90 && Math.abs(coords[1]) <= 180)
        world.setSpot({ lat: coords[0], lon: coords[1] })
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
    map.current?.linkOpened()
    window.addEventListener("hashchange", handle)
    return () => window.removeEventListener("hashchange", handle)
  }, [atlas])

  useEffect(() => {
    if (
      !panel ||
      panel === "catalog" ||
      panel === "help" ||
      panel === "method" ||
      panel === "stories" ||
      panel === "films" ||
      panel === "campaigns" ||
      panel === "trace" ||
      panel === "offline" ||
      panel === "pilot"
    )
      return
    const outside = (e: PointerEvent) => {
      if (!(e.target as Element).closest("[data-window]")) {
        if (view.current?.contains(e.target as Node)) e.stopPropagation()
        close()
      }
    }
    document.addEventListener("pointerdown", outside, true)
    return () => document.removeEventListener("pointerdown", outside, true)
  }, [panel])

  function openCatalog(start: CatalogStart = { tab: "indice" }) {
    if (!atlas) {
      notify(t("Cargando el atlas…", "Loading the atlas…"))
      return
    }
    setCatalog(start)
    setPanel("catalog")
  }

  /** The nearest named place, for the area the visitor is looking at. */
  function whereabouts() {
    const at = map.current?.rig.pose
    if (!atlas || !at) return
    let name = `${coordinate(at.lat, "lat")}, ${coordinate(at.lon, "lon")}`
    let nearest = (at.range * 0.5) / R
    for (const place of Object.values(atlas.landscapes)) {
      const distance = angular(at, place)
      if (distance < nearest && place.span < at.range * 4) {
        nearest = distance
        name = place.name
      }
    }
    return { lat: at.lat, lon: at.lon, range: at.range, name }
  }

  function startWelcome() {
    dismiss()
    setDisplay("visible")
    setShown(types)
    setByOrigin(false)
    setEnabled(true)
    setHover(undefined)
    setWelcome({ lines: true })
    map.current?.rig.reset()
  }
  function leaveWelcome(link?: string) {
    store("visited", true)
    setWelcome(undefined)
    world.reset()
    if (location.hash === "#bienvenida") changeHash()
    if (link) launch(link)
    else map.current?.rig.reset()
  }

  /** Open anything by its address, even the one already in the address bar. */
  function launch(link: string) {
    close()
    launched.current = true
    if (location.hash === link) window.dispatchEvent(new HashChangeEvent("hashchange"))
    else location.hash = link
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
          ? t("Eliminado de guardados", "Removed from saved places")
          : t("Guardado en tu colección", "Saved to your collection")
        : t("Colección disponible en esta sesión", "Saved for this session only"),
    )
  }

  async function copy() {
    if (epoch) setHash(timeHash(epoch))
    if (expedition) setHash(expedition.link())
    if (film) setHash(film.link())
    if (air) setHash("#volar/" + air.id + "/" + air.pilot.spot())
    await writeClipboard(addressIn(lang), t("Enlace copiado", "Link copied"))
  }

  async function writeClipboard(text: string, message: string) {
    try {
      await navigator.clipboard.writeText(text)
      notify(message)
    } catch {
      const input = document.createElement("textarea")
      input.value = text
      input.style.position = "fixed"
      input.style.left = "-200vw"
      document.body.append(input)
      input.select()
      const success = document.execCommand("copy")
      input.remove()
      notify(success ? message : t("Copia la dirección de esta página", "Copy the address of this page"))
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
    // A panorama clears the view only on arrival. After revealing the
    // controls, H must honour any changes to the light and visible layers.
    setDisplay(hidden ? "visible" : "hidden")
    setHover(undefined)
  }
  function toggleTools() {
    close()
    setTools(!tools)
    store("phoneTools", !tools)
  }
  useEffect(() => {
    if (!cycle || panoramic) return
    let last = performance.now()
    const lightStep = view.current?.classList.contains("software") ? 850 : 125
    const timer = setInterval(() => {
      const now = performance.now()
      const delta = Math.min(2 * lightStep, now - last)
      last = now
      if (!document.hidden) setLayers((prev) => ({ ...prev, hour: (prev.hour + delta / 5000) % 24 }))
    }, lightStep)
    return () => clearInterval(timer)
  }, [cycle, panoramic])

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
    if (key === "prominence") store("prominence", value)
    if (key === "hour") {
      if (sky) {
        stopSky()
        changeHash()
      }
      setCycle(false)
      if (target?.kind === "chapter" && location.hash.startsWith(linkOf(target) + "/")) changeHash(target)
    }
    setLayers((prev) => ({ ...prev, [key]: value }))
  }

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      // The studio and the plates have their own keys.
      if (studio || plate || (march && document.querySelector("dialog[open]"))) return
      const isDialog =
        panel === "catalog" ||
        panel === "method" ||
        panel === "help" ||
        panel === "stories" ||
        panel === "films" ||
        panel === "campaigns" ||
        panel === "trace" ||
        panel === "offline" ||
        panel === "pilot"
      if (tracer && !isDialog && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault()
        tracer.undo()
        return
      }
      if (
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === "k" &&
        !isDialog &&
        !welcome &&
        !quest &&
        !air
      ) {
        e.preventDefault()
        if (hidden) hide()
        setPanel("search")
        return
      }
      if (e.key === "F6" && !isDialog && !hidden && !welcome) {
        e.preventDefault()
        nextRegion(e.shiftKey)
        return
      }
      if (e.metaKey || e.ctrlKey || e.altKey || isDialog) return
      const k = e.key.toLowerCase()
      if (quest && ["b", "r", "/", "k"].includes(k)) return
      if (welcome) {
        if (k === "escape") leaveWelcome()
        else if (e.key.startsWith("Arrow") && e.target !== view.current) {
          e.preventDefault()
          view.current?.dispatchEvent(new KeyboardEvent("keydown", { key: e.key, shiftKey: e.shiftKey }))
        }
        return
      }
      if (k === "escape") {
        if (hidden) hide()
        else if (panel) close()
        else if (quest) {
          // Or the browser would also close the dialog that opens next.
          e.preventDefault()
          questEscape.current()
        } else if (air) finishPilot()
        else if (tracer) leaveTrace()
        else if (site) setSite(undefined)
        else if (lab?.snapshot().founding) lab.setFounding(false)
        else if (lab || film || sky) dismiss()
        else if (veil?.snapshot().address) veil.forget()
        else if (veil?.snapshot().story !== undefined) veil.tell()
        else if (veil) dismiss()
        else if (mosaic?.snapshot().selected !== undefined) mosaic.select()
        else if (mosaic?.snapshot().chosen) mosaic.choose()
        else if (mosaic) dismiss()
        else if (march?.snapshot().stage) march.step(-march.snapshot().stage)
        else if (march) dismiss()
        else if (expedition) finishFlight()
        else if (scene && epoch) time(epoch)
        else if (age) setAge(undefined)
        else if (epoch) leaveTime()
        else if (target || discovery) dismiss()
        return
      }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
      // The cockpit listens to every other key.
      if (air && !["h", "m", "f"].includes(k)) return
      if (lab && k === " " && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        lab.play()
        return
      }
      if (march && k === " " && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        march.toggle()
        return
      }
      if (film && k === " " && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        film.toggle()
        return
      }
      if (sky && k === " " && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        sky.play(!sky.snapshot().playing)
        return
      }
      if (expedition && k === " " && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        expedition.toggle()
        return
      }
      if (age?.mode === "film" && k === " " && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        rollFilm.current()
        return
      }
      if (e.shiftKey && e.key.startsWith("Arrow") && e.target !== view.current && !panel) {
        e.preventDefault()
        view.current?.dispatchEvent(new KeyboardEvent("keydown", { key: e.key, shiftKey: true }))
      } else if (k === "h") hide()
      else if (k === "m") toggleMusic.current()
      else if (k === "f") void toggleFullscreen()
      else if (k === "b") {
        if (panoramic) setDisplay("hidden")
        setEnabled(panoramic || !enabled)
      } else if (k === "r") home()
      else if (k === "e" && !hidden && !quest) openCatalog()
      else if (e.key === "?" && !hidden) setPanel("help")
      else if ((k === "/" || k === "k") && !hidden && !quest) {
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

  const traceable = useMemo(
    () => atlas && target?.kind === "border" && !!routeOf(atlas.borders[target.id]),
    [atlas, target],
  )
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

  // Something is open on the map, so the header offers the way back to the index.
  const elsewhere =
    sheet ||
    !!(epoch || expedition || tracer || lab || quest || film || air || veil || mosaic || march || openAge)

  return (
    <main
      ref={room}
      className={
        "app" +
        (phone ? " phone" : "") +
        (compact ? " compact" : "") +
        (sheet || traced ? " has-detail" : "") +
        (tracer ? " trace-mode" : "") +
        (lab || veil || mosaic || march ? " realm-mode" : "") +
        (quest ? " quest-mode" : "") +
        (film ? " film-mode" : "") +
        (studio ? " studio-mode" : "") +
        (stage ? " studio-open" : "") +
        (sky ? " sky-mode" : "") +
        (epoch ? " history-mode" : "") +
        (scene ? " story-mode" : "") +
        (age ? " age-mode" : "") +
        (expedition ? " on-flight" : "") +
        (air ? " on-pilot" : "") +
        (hidden ? " cinema" : "") +
        (welcome ? " welcoming" : "") +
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
        aria-label={t(
          "Globo interactivo. Usa las flechas para desplazarte, Mayús y flechas para girar o inclinar, más y menos para el zoom.",
          "Interactive globe. Use the arrow keys to move, Shift and arrow keys to rotate or tilt, plus and minus to zoom.",
        )}
        data-ready={status}
        data-loaded={loaded || undefined}
      >
        <canvas aria-hidden />
        <canvas aria-hidden />
      </div>
      {!ready && !error && (
        <div
          className="loader"
          role="status"
          aria-label={t("Preparando la navegación en 3D", "Preparing the 3D view")}
        />
      )}
      {error && (
        <div className="error glass" role="alert">
          {error}
          <button onClick={() => location.reload()}>{t("Volver a cargar", "Reload")}</button>
        </div>
      )}
      {showingPhoto && (
        <a
          className="earth-credit"
          href="https://cloudless.eox.at/"
          target="_blank"
          rel="noopener noreferrer"
          title={
            same(
              "EOxCloudless by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016) · CC BY 4.0",
            ) + (edition ? same(" · Contains modified Copernicus Sentinel data ") + edition : "")
          }
        >
          {same("EOxCloudless · Sentinel-2 2016")}
          {edition && " · Copernicus " + edition}
        </a>
      )}
      <div className="interface" inert={hidden || !!welcome}>
        <header>
          <button
            className="brand"
            aria-label={t("Orbe, vista inicial", "Orbe, opening view")}
            onClick={home}
          >
            <img src="./orbe.svg" alt="" />
            <span>
              <strong>{same("Orbe")}</strong>
              <small>{t("Atlas de fronteras", "An atlas of borders")}</small>
            </span>
          </button>
          <div className="top-controls" data-window>
            <SearchBox
              {...{ atlas, close, launch }}
              activate={() => setPanel("search")}
              relief={hardware}
              open={panel === "search"}
            />
            <Music
              open={panel === "music"}
              togglePanel={() => open("music")}
              close={close}
              action={toggleMusic}
              where={() => ({ ...(map.current?.soundscape() ?? atRest), year: epoch?.year })}
              notify={notify}
            />
            {(elsewhere || sky) && (
              <IconButton
                label={t("Volver al índice", "Back to the index")}
                className="round glass index-btn"
                onClick={() => openCatalog()}
              >
                <Compass size={19} />
              </IconButton>
            )}
            {!elsewhere && !sky && (
              <IconButton
                label={skyText.title}
                className="round glass sky-btn"
                aria-pressed={!!sky}
                onClick={() => (sky ? dismiss() : void startSky())}
              >
                <SunMoon size={19} />
              </IconButton>
            )}
            <Language />
            <IconButton
              label={t("Guardados", "Saved")}
              className="round glass saved-btn"
              onClick={() => openCatalog({ tab: "guardados" })}
            >
              <Bookmark size={18} />
              {saved.length > 0 && <i />}
            </IconButton>
            <IconButton
              label={t("Ajustes del mapa", "Map settings")}
              className="round glass settings-btn"
              aria-expanded={panel === "settings"}
              onClick={() => open("settings")}
            >
              <SlidersHorizontal size={19} />
            </IconButton>
            <IconButton
              label={
                fullscreen
                  ? t("Salir de pantalla completa", "Exit full screen")
                  : t("Pantalla completa", "Full screen")
              }
              className="round glass screen-btn"
              onClick={toggleFullscreen}
            >
              {fullscreen ? <Minimize /> : <Maximize />}
            </IconButton>
            <IconButton
              label={t("Ayuda", "Help")}
              className="round glass phone-help"
              onClick={() => open("help")}
            >
              <CircleHelp size={18} />
            </IconButton>
            {phone && (
              <>
                <IconButton
                  label={t("Solo mapa", "Map only")}
                  className="round map-only"
                  tip="none"
                  aria-keyshortcuts="H"
                  onClick={hide}
                >
                  <EyeOff />
                </IconButton>
                <IconButton
                  label={
                    tools ? t("Ocultar herramientas", "Hide tools") : t("Mostrar herramientas", "Show tools")
                  }
                  className="round phone-menu"
                  tip="none"
                  aria-expanded={tools}
                  onClick={toggleTools}
                >
                  {tools ? <X /> : <Menu />}
                </IconButton>
              </>
            )}
          </div>
        </header>
        {panel === "settings" && (
          <Settings
            {...{ layers, hardware, spin, enabled, setEnabled, hide, cycle, setCycle, sunset }}
            range={pose.range}
            offline={() => setPanel("offline")}
            sky={() => void startSky()}
            setQuality={(level) => {
              store("quality", level)
              setLayers((prev) => ({ ...prev, ...qualityOf(level) }))
            }}
            onClose={close}
            setLayer={changeLayer}
            setSpin={(v) => {
              if (v) home()
              setSpin(v)
              close()
            }}
          />
        )}
        {studio && atlas && globe && (
          <Suspense fallback={null}>
            <Studio
              start={studio}
              globe={globe}
              atlas={atlas}
              pose={pose}
              setStage={setStage}
              setHash={setHash}
              stopped={handled}
              notify={notify}
              copyText={writeClipboard}
              close={() => {
                setStudio(undefined)
                changeHash()
              }}
            />
          </Suspense>
        )}
        {!sheet &&
          !expedition &&
          !tracer &&
          !lab &&
          !veil &&
          !mosaic &&
          !march &&
          !film &&
          !quest &&
          !air &&
          !sky && (
            <LayerDock
              state={world}
              open={panel === "layers"}
              layers={() => (panel === "layers" ? close() : showLayers())}
              time={() => (epoch ? leaveTime() : time(1914))}
              stories={() => {
                if (!epoch) setHash("#relatos")
                open("stories")
              }}
              library={panel === "stories"}
            />
          )}
        {panel === "layers" && (
          <LayerPanel
            state={world}
            close={close}
            open={find}
            enabled={enabled}
            changeBorders={setEnabled}
            themes={launch}
          />
        )}
        {panel === "stories" && (
          <StoryLibrary
            scene={scene}
            close={() => {
              if (location.hash === "#relatos") changeHash()
              close()
            }}
            go={read}
          />
        )}
        {panel === "films" && (
          <FilmLibrary
            close={() => {
              if (location.hash === "#documentales") changeHash()
              close()
            }}
            go={(next) => startFilm(next)}
          />
        )}
        {panel === "campaigns" && (
          <CampaignLibrary
            close={() => {
              if (location.hash.startsWith("#campana")) changeHash()
              close()
            }}
            go={launch}
          />
        )}
        {atlas && panel === "trace" && (
          <TraceLibrary
            atlas={atlas}
            attempts={attempts}
            close={() => {
              if (location.hash === "#traza") changeHash()
              close()
            }}
            go={startTrace}
          />
        )}
        {atlas && panel === "pilot" && (
          <FlightLibrary
            atlas={atlas}
            hardware={hardware}
            close={() => {
              if (location.hash === "#volar") changeHash()
              close()
            }}
            go={(route) => startPilot(route.id)}
            here={
              !air && pose.range < 400 && map.current
                ? () => startPilot("libre", { lat: pose.lat, lon: pose.lon, bearing: pose.bearing })
                : undefined
            }
          />
        )}
        {quest && atlas && globe ? (
          loaded && (
            <Suspense fallback={null}>
              <QuestMode
                key={quest}
                {...{ atlas, globe, attempts, notify, setHash }}
                link={quest}
                settle={questTouch}
                escape={questEscape}
                exit={leaveQuest}
                openBorder={(id) => visit({ kind: "border", id })}
                trace={(pair) => {
                  if (pair) return void startTrace(pair)
                  leaveQuest()
                  setPanel("trace")
                }}
                copy={(text, message) => void writeClipboard(text, message)}
              />
            </Suspense>
          )
        ) : air && atlas ? (
          <Cockpit
            key={air.id}
            {...air}
            atlas={atlas}
            blocked={windows}
            close={finishPilot}
            copy={copy}
            library={() => setPanel("pilot")}
            light={shiftLight}
          />
        ) : tracer && traced ? (
          <TraceResult
            key={tracer.route.border.pair}
            tracer={tracer}
            layout={traceArea}
            close={leaveTrace}
            again={() => {
              tracer.clear()
              setHash("#traza/" + tracer.route.border.pair)
            }}
            library={() => setPanel("trace")}
            locate={lookAt}
            border={() => visit({ kind: "border", id: tracer.route.border.pair })}
            share={shareTrace}
            save={savePicture}
          />
        ) : tracer ? (
          <TraceBoard
            tracer={tracer}
            ready={loaded}
            compare={compareTrace}
            close={leaveTrace}
            layout={traceArea}
          />
        ) : film ? (
          <FilmPlayer
            key={film.film.id}
            director={film}
            layout={frameStory}
            close={dismiss}
            copy={copy}
            next={startFilm}
            covered={!!panel || !!plate}
          />
        ) : lab ? (
          <>
            <WorldPanel
              lab={lab}
              layout={frameStory}
              close={dismiss}
              share={shareWorld}
              save={saveWorld}
              look={lookAtWorld}
              border={(id) => visit({ kind: "border", id })}
              change={(plan) => {
                lab.change(plan)
                const [place] = plan.founded ?? []
                if (place) lookAtWorld({ ...place, span: 4200 })
                else if (plan.removed?.length === 1)
                  lookAtWorld({ ...atlas!.countries[plan.removed[0]], span: 2600 })
              }}
            />
            {site ? (
              <Foundation
                key={site.lon + "," + site.lat}
                place={site}
                close={() => setSite(undefined)}
                found={foundCountry}
              />
            ) : (
              <WorldBar lab={lab} home={() => lab.change(firstPlan)} />
            )}
          </>
        ) : veil ? (
          <>
            <VeilPanel
              veil={veil}
              layout={frameStory}
              close={dismiss}
              share={() =>
                void writeClipboard(
                  new URL(veil.link(), location.href).href,
                  t("Enlace a este mapa copiado", "Link to this map copied"),
                )
              }
              save={saveVeil}
              border={(id) => visit({ kind: "border", id })}
            />
            <VeilBar veil={veil} />
          </>
        ) : mosaic ? (
          <>
            <ThemePanel
              mosaic={mosaic}
              layout={frameStory}
              close={dismiss}
              share={() =>
                void writeClipboard(
                  new URL(mosaic.link(), location.href).href,
                  t("Enlace a este mapa copiado", "Link to this map copied"),
                )
              }
              save={saveMosaic}
              visit={(moment) => startMosaic(moment, moment)}
              launch={launch}
            />
            <ThemeBar mosaic={mosaic} />
          </>
        ) : march ? (
          <Fragment key={march.campaign.id}>
            <CampaignPanel
              march={march}
              layout={layoutMarch}
              close={dismiss}
              share={() =>
                void writeClipboard(
                  new URL(march.link(), location.href).href,
                  t("Enlace a esta etapa copiado", "Link to this stage copied"),
                )
              }
              save={saveMarch}
              launch={launch}
            />
            <CampaignBar march={march} />
          </Fragment>
        ) : sky ? (
          <SkyPanel
            sky={sky}
            areas={map.current?.reach ?? []}
            atlas={atlas}
            centre={pose}
            layers={layers}
            setLayer={changeLayer}
            layout={frameStory}
            go={visitMoment}
            share={shareSky}
            close={dismiss}
          />
        ) : expedition && atlas ? (
          <Flight
            key={expedition.course.border.pair}
            atlas={atlas}
            flight={expedition}
            read={(event) => visit({ kind: "border", id: expedition.course.border.pair, event })}
            close={finishFlight}
            pilot={hardware ? pilotFlight : undefined}
            copy={copy}
          />
        ) : epoch ? (
          <div className="time-stack">
            <Timeline
              state={world}
              change={time}
              close={leaveTime}
              copy={copy}
              story={read}
              locate={(place) => {
                interrupt()
                world.setSpot(place)
                map.current?.fly(place, 0)
              }}
              tools={travelling && <AgeTools age={age} epoch={epoch} open={setAge} />}
            />
            {travelling && globe && (
              <Suspense>
                <Ages
                  {...{ globe, age, grabbed }}
                  state={world}
                  open={setAge}
                  change={time}
                  layout={frameStory}
                  toggle={rollFilm}
                />
              </Suspense>
            )}
            {scene && (
              <StoryReader
                key={scene.book.id}
                scene={scene}
                layout={frameStory}
                overview={() => {
                  interrupt()
                  world.setSpot(undefined)
                  const { center, points } = overview(scene.book)
                  map.current?.rig.frame(center, points)
                }}
                library={() => setPanel("stories")}
                close={() => time(epoch)}
                go={read}
                playing={reading}
                play={play}
                copy={copy}
              />
            )}
          </div>
        ) : atlas && preview ? (
          <PlacePreview atlas={atlas} place={preview} expand={() => setPicked(undefined)} close={dismiss} />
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
              film: target.kind === "border" ? filmOf(target.id) : undefined,
              trace: traceable ? () => void startTrace(target.id) : undefined,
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
          panel !== "stories" && (
            <Legend
              {...{ enabled, shown, setEnabled, setShown, byOrigin, setByOrigin }}
              browse={(category) => openCatalog({ tab: "fronteras", category })}
              mobileOpen={panel === "legend"}
              setMobileOpen={(b) => setPanel(b ? "legend" : undefined)}
            />
          )
        )}
        <NavControls {...{ globe, home, pose, setPose, hardware }} />
        <Footer
          {...{ pose, hide, random }}
          selected={
            sheet ||
            !!epoch ||
            !!expedition ||
            !!tracer ||
            !!lab ||
            !!veil ||
            !!mosaic ||
            !!march ||
            !!film ||
            !!quest ||
            !!sky
          }
          onlineIssue={localOnly}
          explore={() => openCatalog()}
          help={() => open("help")}
        />
        {hover?.stop !== undefined && scene?.book.stops[hover.stop] && !windows && (
          <div
            className="hover-label glass"
            style={{
              left: clampLabel(hover.point.x, 260),
              top: hover.point.y < 104 ? hover.point.y + 24 : hover.point.y - 84,
            }}
          >
            <strong>{scene.book.stops[hover.stop].place}</strong>
            <span>{scene.book.stops[hover.stop].date}</span>
          </div>
        )}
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
          <Catalog
            {...{ atlas, saved, random }}
            key={catalog.tab}
            close={() => {
              if (location.hash.startsWith("#explorar")) changeHash()
              close()
            }}
            go={visit}
            open={launch}
            start={catalog}
            panorama={hardware ? panorama : undefined}
          />
        )}
        {panel === "offline" && (
          <OfflinePanel
            close={() => {
              if (location.hash === "#sin-conexion") changeHash()
              close()
            }}
            here={whereabouts()}
            natural={layers.natural}
            onlineDetail={layers.detail}
            go={(place) => {
              close()
              changeHash()
              map.current?.fly(place)
            }}
          />
        )}
        {(panel === "method" || panel === "help") && (
          <Help method={panel === "method"} close={close} learn={() => launch("#bienvenida")} />
        )}
      </div>
      {welcome && (
        <FirstVisit
          atlas={loaded ? atlas : undefined}
          {...{ globe, pose }}
          pick={welcomePick}
          lines={(lines, pair) => setWelcome({ lines, pair })}
          time={(year) => {
            world.setEpoch(year ? epochByYear.get(year) : undefined)
            setWelcome({ lines: !year })
          }}
          layout={frameStory}
          music={() => toggleMusic.current()}
          leave={leaveWelcome}
        />
      )}
      {hidden && (
        <IconButton
          className="reveal round glass"
          tip="left"
          label={t("Mostrar controles", "Show controls")}
          onClick={hide}
        >
          <Eye />
        </IconButton>
      )}
      <Announcer
        {...{ atlas, globe, pose }}
        view={view}
        quiet={!!quest || !!film || !!air}
        text={
          welcome
            ? ""
            : lab
              ? t("Mundos posibles", "Possible worlds")
              : tracer
                ? t("Traza la frontera: ", "Draw the border: ") + tracer.route.border.title
                : expedition
                  ? t("Vuelo por la frontera: ", "Flight along the border: ") + expedition.course.border.title
                  : scene
                    ? scene.book.stops[scene.index].place + ", " + scene.book.title
                    : epoch
                      ? t("Mapa: ", "Map: ") + (epoch.year ? yearLabel(epoch.year) : t("hoy", "today"))
                      : discovery
                        ? discovery.title
                        : target && atlas
                          ? describe(atlas, target).title
                          : ""
        }
      />
      {toast && (
        <div className="toast glass" role="status">
          <Check size={16} />
          {toast}
        </div>
      )}
      {from && !plate && !hidden && (
        <div className="plate-return glass">
          <button
            onClick={() => {
              const [, id, mark] = from.link.split("/")
              showPlate({ id, mark })
            }}
          >
            <ArrowLeft size={16} aria-hidden /> {t("Volver a la lámina", "Back to the plate")}
          </button>
          <IconButton
            label={t("Quitar la marca", "Remove the mark")}
            tip="none"
            onClick={() => setFrom(undefined)}
          >
            <X size={16} />
          </IconButton>
        </div>
      )}
      {plate && (
        <Suspense>
          <PlateRoom
            spot={plate}
            go={showPlate}
            close={leavePlate}
            visit={visitPlace}
            share={sharePlate}
            save={download}
            notify={notify}
            toast={toast}
          />
        </Suspense>
      )}
    </main>
  )
}

function clampLabel(x: number, w: number) {
  return Math.max(12, Math.min(innerWidth - w - 12, x + 20))
}
