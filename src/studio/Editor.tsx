import { t } from "../i18n"
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Circle,
  Copy,
  Hand,
  Lock,
  LockOpen,
  MapPin,
  Moon,
  PanelLeft,
  Pencil,
  Pentagon,
  Play,
  Plus,
  Redo2,
  Route,
  Search,
  Share2,
  Sun,
  Sunrise,
  Sunset,
  Trash2,
  TriangleAlert,
  Type,
  Undo2,
  X,
} from "lucide-react"
import { epochById, epochs, mapId, usEpochs, yearLabel } from "../epochs"
import { angular, R } from "../geo"
import type { Point } from "../geo"
import type { Globe } from "../globe/engine"
import type { Pose } from "../globe/camera"
import { IconButton, Toggle } from "../ui/common"
import { Board } from "./board"
import type { Tool } from "./board"
import { colors, emptyScene, kindNames, limits, mapFor, newId, newMark, noMap, visibleMarks } from "./format"
import type { Kind, Mark, Scene, Tale } from "./format"
import type { Finder, Found } from "./places"
import { Share } from "./Share"
import { samePose, showScene, useFreeArea, useStage } from "./stage"
import type { Stage } from "./stage"
import { viewAround, viewOf } from "./shape"

export type Town = { name: string; lon: number; lat: number }
const icons = { move: Hand, place: MapPin, route: Route, pen: Pencil, area: Pentagon, text: Type }
const tools: { tool: Tool; name: string; key: string; hint: string }[] = [
  {
    tool: "move",
    name: t("Mover", "Move"),
    key: "V",
    hint: t(
      "Arrastra el globo. Toca un elemento para cambiarlo.",
      "Drag the globe. Select an item to change it.",
    ),
  },
  {
    tool: "place",
    name: t("Parada", "Stop"),
    key: "P",
    hint: t("Toca el mapa donde quieras la parada.", "Select the point on the map where you want the stop."),
  },
  {
    tool: "route",
    name: t("Ruta", "Route"),
    key: "U",
    hint: t("Toca el punto de salida.", "Select the starting point."),
  },
  {
    tool: "pen",
    name: t("Dibujar", "Draw"),
    key: "D",
    hint: t(
      "Arrastra para dibujar. Con dos dedos mueves el mapa.",
      "Drag to draw. Two fingers move the map.",
    ),
  },
  {
    tool: "area",
    name: t("Zona", "Area"),
    key: "Z",
    hint: t("Toca el borde de la zona, punto a punto.", "Select the edge of the area, point by point."),
  },
  {
    tool: "text",
    name: t("Rótulo", "Label"),
    key: "T",
    hint: t("Toca donde quieras escribir sobre el mapa.", "Select where you want to write on the map."),
  },
]
const lights = [
  { name: t("Amanecer", "Sunrise"), hour: 6.6, Icon: Sunrise },
  { name: t("Día", "Day"), hour: 12, Icon: Sun },
  { name: t("Atardecer", "Sunset"), hour: 17.4, Icon: Sunset },
  { name: t("Noche", "Night"), hour: 0, Icon: Moon },
]
const sizes = [t("Pequeño", "Small"), t("Mediano", "Medium"), t("Grande", "Large")]

/** The story being edited and the steps to undo. Typing a sentence counts as
 * one step, and moving the camera as none. */
function useTale(first: Tale) {
  const [tale, setTale] = useState(first)
  const live = useRef(first)
  const steps = useRef<{ past: Tale[]; future: Tale[]; key?: string; time: number }>({
    past: [],
    future: [],
    time: 0,
  })
  const put = (next: Tale) => {
    live.current = next
    setTale(next)
  }
  const change = useCallback((next: Tale, key?: string) => {
    if (next === live.current) return
    const s = steps.current
    const now = performance.now()
    if (key !== "view") {
      if (!key || key !== s.key || now - s.time > 1800) s.past = [...s.past.slice(-79), live.current]
      s.future = []
      s.key = key
      s.time = now
    }
    put(next)
  }, [])
  const travel = (from: "past" | "future", to: "past" | "future") => {
    const s = steps.current
    const target = s[from].at(-1)
    if (!target) return
    s[from] = s[from].slice(0, -1)
    s[to] = [...s[to], live.current]
    s.key = undefined
    // The camera is not part of what is undone.
    const views = new Map(live.current.scenes.map((scene) => [scene.id, scene.view]))
    put({
      ...target,
      scenes: target.scenes.map((scene) => ({ ...scene, view: views.get(scene.id) ?? scene.view })),
    })
  }
  return {
    tale,
    live,
    change,
    undo: () => travel("past", "future"),
    redo: () => travel("future", "past"),
    canUndo: steps.current.past.length > 0,
    canRedo: steps.current.future.length > 0,
  }
}

function PlaceSearch({
  find,
  add,
  full,
}: {
  find?: Finder
  add: (found: Found, fresh: boolean) => void
  full: boolean
}) {
  const [query, setQuery] = useState("")
  const [active, setActive] = useState(0)
  const [open, setOpen] = useState(false)
  const results = useMemo(() => (find && open ? find(query, 6) : []), [find, open, query])
  const choose = (found: Found, fresh: boolean) => {
    setQuery("")
    setOpen(false)
    add(found, fresh)
  }
  return (
    <div
      className="place-search"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false)
      }}
    >
      <Search size={15} aria-hidden />
      <input
        type="search"
        role="combobox"
        aria-expanded={open && results.length > 0}
        aria-controls="studio-places"
        aria-label={t("Añadir un lugar por su nombre", "Add a place by name")}
        placeholder={t("Añadir un lugar…", "Add a place…")}
        value={query}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.currentTarget.value)
          setActive(0)
          setOpen(true)
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation()
            setOpen(false)
            e.currentTarget.blur()
          } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault()
            const n = results.length || 1
            setActive((active + (e.key === "ArrowDown" ? 1 : n - 1)) % n)
          } else if (e.key === "Enter" && results[active]) choose(results[active], e.shiftKey && !full)
        }}
      />
      {open && query.trim().length > 1 && (
        <div className="place-results glass" id="studio-places">
          {results.map((found, i) => (
            <div key={found.name + found.lon} className={i === active ? "active" : undefined}>
              <button onClick={() => choose(found, false)}>
                <strong>{found.name}</strong>
                <small>{found.detail}</small>
              </button>
              <button className="place-fresh" disabled={full} onClick={() => choose(found, true)}>
                <Plus size={13} /> {t("En otra escena", "In a new scene")}
              </button>
            </div>
          ))}
          {!results.length && (
            <p>
              {find
                ? t(
                    "No está en la lista. Usa «Parada» y toca el mapa.",
                    "It is not on the list. Use “Stop” and select a point on the map.",
                  )
                : t("Cargando los lugares…", "Loading the places…")}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

function MarkEditor({
  mark,
  towns,
  kmPerPixel,
  last,
  change,
  remove,
  done,
}: {
  mark: Mark
  towns: Town[]
  kmPerPixel: number
  last: boolean
  change: (change: Partial<Mark>, key?: string) => void
  remove: () => void
  done: () => void
}) {
  const single = mark.points.length === 1
  const nearby = useMemo(() => {
    if (mark.kind !== "place" || mark.text) return []
    const [lon, lat] = mark.points[0]
    return towns
      .map((town) => ({ town, km: angular(town, { lon, lat }) * R }))
      .filter(({ km }) => km < Math.min(400, kmPerPixel * 45))
      .sort((a, b) => a.km - b.km)
      .slice(0, 3)
      .map(({ town }) => town.name)
  }, [mark, towns, kmPerPixel])
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    // A new stop or label is waiting for its name.
    if (!mark.text && single && matchMedia("(hover: hover)").matches)
      input.current?.focus({ preventScroll: true })
  }, [mark.id])
  return (
    <div className="mark-editor">
      <div className="panel-head">
        <IconButton
          label={t("Volver a la escena", "Back to the scene")}
          tip="none"
          className="bare"
          onClick={done}
        >
          <ChevronLeft size={18} />
        </IconButton>
        <strong>{kindNames[mark.kind]}</strong>
        <IconButton
          label={t("Quitar del mapa", "Remove from the map")}
          tip="none"
          className="bare"
          onClick={remove}
        >
          <Trash2 size={16} />
        </IconButton>
      </div>
      <label className="field">
        {mark.kind === "text"
          ? t("Texto sobre el mapa", "Words on the map")
          : t("Nombre en el mapa", "Name on the map")}
        <input
          ref={input}
          value={mark.text}
          maxLength={limits.label}
          placeholder={
            mark.kind === "text"
              ? t("Océano Atlántico", "Atlantic Ocean")
              : mark.kind === "place"
                ? t("Sevilla", "Seville")
                : t("Sin nombre", "No name")
          }
          onChange={(e) => change({ text: e.currentTarget.value }, "text" + mark.id)}
          onKeyDown={(e) => {
            if (e.key === "Enter") done()
          }}
        />
      </label>
      {nearby.length > 0 && (
        <div className="chips" aria-label={t("Ciudades cercanas", "Nearby cities")}>
          {nearby.map((name) => (
            <button key={name} onClick={() => change({ text: name })}>
              {name}
            </button>
          ))}
        </div>
      )}
      <div className="field">
        {t("Color", "Colour")}
        <div className="swatches" role="group" aria-label={t("Color", "Colour")}>
          {colors.map(({ name, value }, i) => (
            <button
              key={name}
              aria-label={name}
              aria-pressed={mark.color === i}
              style={{ background: value }}
              onClick={() => change({ color: i })}
            >
              {mark.color === i && <Check size={14} />}
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        {single ? t("Tamaño", "Size") : t("Grosor", "Thickness")}
        <div
          className="mode-selector"
          role="group"
          aria-label={single ? t("Tamaño", "Size") : t("Grosor", "Thickness")}
        >
          {(single ? sizes : [t("Fino", "Thin"), t("Medio", "Medium"), t("Grueso", "Thick")]).map(
            (name, i) => (
              <button key={name} aria-pressed={mark.size === i} onClick={() => change({ size: i })}>
                {name}
              </button>
            ),
          )}
        </div>
      </div>
      <div className="field-row">
        <span>
          {t("Seguir viéndose después", "Stay in later scenes")}
          <small>
            {t(
              "Aparece más tenue en las escenas siguientes.",
              "It appears fainter in the scenes that follow.",
            )}
          </small>
        </span>
        <Toggle
          label={t("Seguir viéndose después", "Stay in later scenes")}
          enabled={mark.stay}
          onChange={(stay) => change({ stay })}
        />
      </div>
      <p className="panel-note">
        {mark.kind === "pen"
          ? t(
              "Un dibujo no se puede deformar. Bórralo y vuelve a trazarlo.",
              "A drawing cannot be reshaped. Remove it and draw it again.",
            )
          : single
            ? t("Arrástrala en el mapa para moverla.", "Drag it on the map to move it.")
            : t(
                "Arrastra los puntos blancos para cambiar la forma.",
                "Drag the white dots to change the shape.",
              )}
        {last && mark.stay && t(" Esta es la última escena.", " This is the last scene.")}
      </p>
    </div>
  )
}

function MapSelect({ scene, change }: { scene: Scene; change: (map: string) => void }) {
  const wanted = scene.date ? mapFor(scene.date) : scene.map
  const suggestion = wanted !== scene.map ? wanted : undefined
  const name = (id: string) => {
    const epoch = epochById.get(id)
    return id === noMap
      ? t("sin fronteras", "without borders")
      : epoch?.year
        ? "de " + yearLabel(epoch.year)
        : "de hoy"
  }
  return (
    <div className="field">
      <label>
        {t("Fronteras", "Borders")}
        <select value={scene.map} onChange={(e) => change(e.currentTarget.value)}>
          <option value="hoy">{t("Las de hoy", "Today’s")}</option>
          <option value={noMap}>{t("Sin fronteras", "No borders")}</option>
          <optgroup label={t("Mapa mundial", "World map")}>
            {epochs
              .filter((e) => e.year)
              .map((e) => (
                <option key={e.year} value={mapId(e)}>
                  {yearLabel(e.year)} · {e.name}
                </option>
              ))}
          </optgroup>
          <optgroup label={t("Estados Unidos", "United States")}>
            {usEpochs.map((e) => (
              <option key={e.year} value={mapId(e)}>
                {yearLabel(e.year)} · {e.name}
              </option>
            ))}
          </optgroup>
        </select>
      </label>
      {suggestion && (
        <button className="chip" onClick={() => change(suggestion)}>
          {t("Usar el mapa", "Use the map")} {name(suggestion)}
        </button>
      )}
    </div>
  )
}

export function Editor({
  first,
  save,
  board,
  setEvents,
  globe,
  pose,
  setStage,
  find,
  towns,
  notify,
  copyText,
  present,
  leave,
  begin,
}: {
  first: Tale
  save: (tale: Tale) => boolean
  board: Board
  setEvents: (events: { add: (mark: Mark) => void; change: (mark: Mark) => void }) => void
  globe: Globe
  pose: Pose
  setStage: (stage: Stage) => void
  find?: Finder
  towns: Town[]
  notify: (text: string) => void
  copyText: (text: string, message: string) => Promise<void>
  present: (tale: Tale) => void
  leave: () => void
  /** Scene to open, after coming back from the presentation. */
  begin: { index: number }
}) {
  const { tale, live, change, undo, redo, canUndo, canRedo } = useTale(first)
  // -1 is the cover, with the title and the sources.
  const [index, setIndex] = useState(() => Math.min(begin.index, first.scenes.length - 1))
  const at = Math.max(0, Math.min(index, tale.scenes.length - 1))
  const scene = tale.scenes[at]
  const cover = index < 0
  const { tool, draft, selected } = useSyncExternalStore(board.subscribe, board.snapshot)
  const mark = cover ? undefined : scene.marks.find((m) => m.id === selected)
  const [locked, lock] = useState(false)
  const [sharing, share] = useState(false)
  const [panel, setPanel] = useState(false)
  const [stored, setStored] = useState(true)
  const failed = useStage(scene, setStage)
  const area = useFreeArea(globe, panel)
  const applied = useRef<Pose | undefined>(undefined)
  begin.index = index

  const setScene = useCallback(
    (update: (scene: Scene) => Scene, key?: string) => {
      const { scenes } = live.current
      change({ ...live.current, scenes: scenes.map((s, i) => (i === at ? update(s) : s)) }, key)
    },
    [at, change, live],
  )
  const setMark = (next: Mark, key?: string) =>
    setScene((s) => ({ ...s, marks: s.marks.map((m) => (m.id === next.id ? next : m)) }), key)

  // — Saving —
  const pending = useRef(false)
  const saving = useRef(save)
  saving.current = save
  const flush = useCallback(() => {
    if (!pending.current) return
    pending.current = false
    setStored(saving.current(live.current))
  }, [live])
  useEffect(() => {
    if (tale === first) return
    pending.current = true
    const timer = setTimeout(flush, 350)
    return () => clearTimeout(timer)
  }, [tale, first, flush])
  useEffect(() => {
    window.addEventListener("pagehide", flush)
    document.addEventListener("visibilitychange", flush)
    return () => {
      window.removeEventListener("pagehide", flush)
      document.removeEventListener("visibilitychange", flush)
      flush()
    }
  }, [flush])

  // — Map —
  const ids = tale.scenes[at].id
  useEffect(() => {
    if (area) applied.current = showScene(globe, live.current, at, area)
  }, [globe, ids, at, area, live])
  useEffect(() => {
    board.show(visibleMarks(tale, at))
  }, [board, tale, at])
  // Changing scene puts the tools down, unless one was taken from the cover.
  const taken = useRef<Tool>("move")
  useEffect(() => {
    board.choose(taken.current)
    taken.current = "move"
  }, [board, ids, cover])
  useEffect(() => {
    if (locked || cover || !area) return
    const timer = setTimeout(() => {
      const { rig } = globe
      if (rig.flying || (applied.current && samePose(rig.pose, applied.current))) return
      applied.current = { ...rig.pose }
      setScene((s) => ({ ...s, view: viewOf(rig.pose, rig.height, area) }), "view")
    }, 350)
    return () => clearTimeout(timer)
  }, [pose, locked, cover, area, globe, setScene])
  const addMark = useEffectEvent((next: Mark) => {
    if (cover) return
    if (scene.marks.length >= limits.marks)
      return notify(t("Esta escena ya no admite más elementos", "This scene cannot hold any more items"))
    setScene((s) => ({ ...s, marks: [...s.marks, next] }))
    if (next.kind !== "pen" && innerWidth < 730) setPanel(true)
  })
  const moveMark = useEffectEvent((next: Mark) => setMark(next))
  useEffect(() => {
    setEvents({ add: (m) => addMark(m), change: (m) => moveMark(m) })
  }, [setEvents])

  // — Scenes —
  const full = tale.scenes.length >= limits.scenes
  function insert(fresh: Scene, after = at) {
    if (full)
      return notify(
        t(`Una historia admite ${limits.scenes} escenas`, `A story can hold ${limits.scenes} scenes`),
      )
    const scenes = [...live.current.scenes]
    scenes.splice(after + 1, 0, fresh)
    change({ ...live.current, scenes })
    setIndex(after + 1)
  }
  const addScene = () => {
    const after = cover ? tale.scenes.length - 1 : at
    const { map, hour, view } = tale.scenes[after]
    insert(emptyScene({ map, hour, view }), after)
  }
  const copyScene = () =>
    insert({ ...scene, id: newId(), marks: scene.marks.map((m) => ({ ...m, id: newId() })) })
  const dropScene = () => {
    if (tale.scenes.length < 2) return
    change({ ...live.current, scenes: live.current.scenes.filter((_, i) => i !== at) })
    setIndex(Math.min(at, tale.scenes.length - 2))
    notify(t("Escena quitada. Puedes deshacerlo", "Scene removed. You can undo it"))
  }
  const shift = (by: number) => {
    const scenes = [...live.current.scenes]
    const [moved] = scenes.splice(at, 1)
    scenes.splice(at + by, 0, moved)
    change({ ...live.current, scenes })
    setIndex(at + by)
  }

  const stopOf = (s?: Scene) => s?.marks.filter((m) => m.kind === "place").at(-1)
  const here = stopOf(scene),
    before = tale.scenes.slice(0, at).map(stopOf).filter(Boolean).at(-1)
  const joinable =
    !!here &&
    !!before &&
    !cover &&
    !scene.marks.some((m) => m.kind === "route") &&
    scene.marks.length < limits.marks
  const shape = area ? area.width / area.height : 1.3
  function join() {
    if (!here || !before) return
    const line = newMark("route", [before.points[0], here.points[0]], { color: here.color })
    const view = viewAround(line.points, shape)
    setScene((s) => ({ ...s, view, marks: [line, ...s.marks] }))
    if (area) applied.current = showScene(globe, live.current, at, area)
  }
  function addPlace(found: Found, fresh: boolean) {
    const point: Point = [found.lon, found.lat]
    const stop = newMark("place", [point], { text: found.name })
    const target = cover ? tale.scenes[tale.scenes.length - 1] : scene
    const least = Math.min(1500, found.span * 3)
    if (fresh) {
      const previous = stopOf(target) ?? before
      const line = previous && newMark("route", [previous.points[0], point])
      insert(
        emptyScene({
          title: found.name,
          map: target.map,
          hour: target.hour,
          view: viewAround(line ? line.points : [point], shape, line ? 320 : least),
          marks: line ? [line, stop] : [stop],
        }),
        cover ? tale.scenes.length - 1 : at,
      )
      return
    }
    if (cover) setIndex(0)
    const to = cover ? 0 : at
    const own = tale.scenes[to]
    if (own.marks.length >= limits.marks)
      return notify(t("Esta escena ya no admite más elementos", "This scene cannot hold any more items"))
    const stops = [...own.marks.filter((m) => m.kind === "place").map((m) => m.points[0]), point]
    const view = viewAround(stops, shape, least)
    change({
      ...live.current,
      scenes: live.current.scenes.map((s, i) =>
        i === to ? { ...s, title: s.title || found.name, view, marks: [...s.marks, stop] } : s,
      ),
    })
    if (area) applied.current = showScene(globe, live.current, to, area)
  }
  const removeMark = () => {
    if (!mark) return
    setScene((s) => ({ ...s, marks: s.marks.filter((m) => m !== mark) }))
    board.select()
  }
  const hold = (next: Tool) => {
    if (cover) {
      taken.current = next
      setIndex(0)
    } else board.choose(tool === next ? "move" : next)
    if (innerWidth < 730) setPanel(false)
  }

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (sharing) return
    const typing =
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement ||
      e.target instanceof HTMLSelectElement
    const key = e.key.toLowerCase()
    if ((e.metaKey || e.ctrlKey) && key === "z" && !typing) {
      e.preventDefault()
      if (e.shiftKey) redo()
      else if (!board.back()) undo()
      return
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return
    if (key === "escape") {
      if (typing) (e.target as HTMLElement).blur()
      else if (draft.length || tool !== "move") board.choose("move")
      else if (mark) board.select()
      else if (panel) setPanel(false)
      return
    }
    if (typing) return
    if (key === "enter" && board.ready && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault()
      e.stopPropagation()
      board.finish()
    } else if ((key === "delete" || key === "backspace") && mark) removeMark()
    else if (key === "backspace") board.back()
    else if (key === "+" || key === "=") globe.zoom(1 / 1.5)
    else if (key === "-") globe.zoom(1.5)
    else if (!e.shiftKey && tools.some((item) => item.key.toLowerCase() === key))
      hold(tools.find((item) => item.key.toLowerCase() === key)!.tool)
  })
  useEffect(() => {
    const key = (e: KeyboardEvent) => onKey(e)
    window.addEventListener("keydown", key, true)
    return () => window.removeEventListener("keydown", key, true)
  }, [])

  const active = tools.find((item) => item.tool === tool)!
  const making = tool === "route" || tool === "area"
  const hint =
    making && draft.length
      ? board.ready
        ? t("Sigue tocando el mapa o termina.", "Keep adding points or finish.")
        : tool === "route"
          ? t("Toca el siguiente punto.", "Select the next point.")
          : t("Toca otro punto del borde.", "Select another point on the edge.")
      : active.hint
  const strip = useRef<HTMLDivElement>(null)
  useEffect(() => {
    strip.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest", inline: "nearest" })
  }, [index])
  const typeDate = (date: string) => {
    // The map follows the date until the visitor chooses another one.
    const follows = scene.map === mapFor(scene.date) || (!scene.date && scene.map === "hoy")
    setScene((s) => ({ ...s, date, map: follows && date ? mapFor(date) : s.map }), "date" + scene.id)
  }

  return (
    <div className={"studio make" + (panel || mark ? " panel-open" : "")}>
      <header className="make-top glass" data-edge="top">
        <button
          className="make-back"
          onClick={() => {
            // Write the last words before the list of stories reads them.
            flush()
            leave()
          }}
          aria-label={t("Volver a tus historias", "Back to your stories")}
        >
          <ChevronLeft size={17} /> <span>{t("Historias", "Stories")}</span>
        </button>
        <input
          className="make-title"
          aria-label={t("Título de la historia", "Title of the story")}
          placeholder={t("Título de tu historia", "Title of your story")}
          value={tale.title}
          maxLength={limits.title}
          onChange={(e) => change({ ...tale, title: e.currentTarget.value }, "title")}
        />
        <span className={"make-status" + (stored ? "" : " unsaved")} role="status">
          {!stored ? (
            <>
              <TriangleAlert size={14} />{" "}
              {t("Sin guardar. Descarga el archivo", "Not saved. Download the file")}
            </>
          ) : tale !== first || canUndo ? (
            <>
              <Check size={14} /> {t("Guardada aquí", "Saved here")}
            </>
          ) : null}
        </span>
        <IconButton
          label={t("Deshacer", "Undo")}
          tip="bottom"
          className="bare"
          disabled={!canUndo}
          onClick={undo}
        >
          <Undo2 size={17} />
        </IconButton>
        <IconButton
          label={t("Rehacer", "Redo")}
          tip="bottom"
          className="bare"
          disabled={!canRedo}
          onClick={redo}
        >
          <Redo2 size={17} />
        </IconButton>
        <button className="studio-second" onClick={() => share(true)} aria-label={t("Compartir", "Share")}>
          <Share2 size={15} /> <span>{t("Compartir", "Share")}</span>
        </button>
        <button
          className="studio-main"
          onClick={() => {
            flush()
            present(live.current)
          }}
          aria-label={t("Presentar", "Present")}
        >
          <Play size={14} fill="currentColor" /> <span>{t("Presentar", "Present")}</span>
        </button>
      </header>

      <aside
        className="make-panel glass"
        data-edge="left"
        aria-label={cover ? t("Portada", "Cover") : t("Escena", "Scene")}
      >
        <IconButton
          label={t("Cerrar el panel", "Close the panel")}
          tip="none"
          className="bare panel-close"
          onClick={() => {
            board.select()
            setPanel(false)
          }}
        >
          <X size={17} />
        </IconButton>
        {mark ? (
          <MarkEditor
            key={mark.id}
            mark={mark}
            towns={towns}
            kmPerPixel={board.kmPerPixel}
            last={at === tale.scenes.length - 1}
            change={(next, key) => setMark({ ...mark, ...next }, key)}
            remove={removeMark}
            done={() => board.select()}
          />
        ) : cover ? (
          <>
            <div className="panel-head">
              <strong>{t("Portada", "Cover")}</strong>
            </div>
            <label className="field">
              {t("Título", "Title")}
              <input
                value={tale.title}
                maxLength={limits.title}
                placeholder={t("El viaje de…", "The journey of…")}
                onChange={(e) => change({ ...tale, title: e.currentTarget.value }, "title")}
              />
            </label>
            <label className="field">
              {t("Quién la firma", "Signed by")}
              <input
                value={tale.author}
                maxLength={limits.author}
                placeholder={t(
                  "Tu nombre o el de tu clase, si quieres",
                  "Your name or your class, if you like",
                )}
                onChange={(e) => change({ ...tale, author: e.currentTarget.value }, "author")}
              />
            </label>
            <label className="field">
              {t("Presentación", "Introduction")}
              <textarea
                rows={4}
                value={tale.intro}
                maxLength={limits.intro}
                placeholder={t(
                  "De qué trata, en dos o tres frases.",
                  "What it is about, in two or three sentences.",
                )}
                onChange={(e) => change({ ...tale, intro: e.currentTarget.value }, "intro")}
              />
            </label>
            <label className="field">
              {t("Fuentes", "Sources")}
              <textarea
                rows={4}
                value={tale.sources}
                maxLength={limits.sources}
                placeholder={t(
                  "Libros, páginas o personas que te han dado los datos.",
                  "Books, pages or people that gave you the facts.",
                )}
                onChange={(e) => change({ ...tale, sources: e.currentTarget.value }, "sources")}
              />
            </label>
            <p className="panel-note">
              {t(
                "Quien reciba la historia verá todo lo que escribas, también la firma.",
                "Whoever receives the story will see everything you write, including the signature.",
              )}
            </p>
          </>
        ) : (
          <>
            <div className="panel-head">
              <strong>
                {t("Escena", "Scene")} {at + 1}{" "}
                <small>
                  {t("de", "of")} {tale.scenes.length}
                </small>
              </strong>
              <IconButton
                label={t("Adelantar la escena", "Move the scene earlier")}
                tip="none"
                className="bare"
                disabled={!at}
                onClick={() => shift(-1)}
              >
                <ChevronLeft size={16} />
              </IconButton>
              <IconButton
                label={t("Retrasar la escena", "Move the scene later")}
                tip="none"
                className="bare"
                disabled={at === tale.scenes.length - 1}
                onClick={() => shift(1)}
              >
                <ChevronRight size={16} />
              </IconButton>
              <IconButton
                label={t("Duplicar la escena", "Duplicate the scene")}
                tip="none"
                className="bare"
                disabled={full}
                onClick={copyScene}
              >
                <Copy size={15} />
              </IconButton>
              <IconButton
                label={t("Quitar la escena", "Remove the scene")}
                tip="none"
                className="bare"
                disabled={tale.scenes.length < 2}
                onClick={dropScene}
              >
                <Trash2 size={15} />
              </IconButton>
            </div>
            <label className="field">
              {t("Título", "Title")}
              <input
                value={scene.title}
                maxLength={limits.sceneTitle}
                placeholder={t("Qué pasa aquí", "What happens here")}
                onChange={(e) => {
                  const title = e.currentTarget.value
                  setScene((s) => ({ ...s, title }), "title" + scene.id)
                }}
              />
            </label>
            <label className="field">
              {t("Fecha", "Date")}
              <input
                value={scene.date}
                maxLength={limits.date}
                placeholder={t("1519, marzo de 1912, 44 a. C.…", "1519, March 1912, 44 BC…")}
                onChange={(e) => typeDate(e.currentTarget.value)}
              />
            </label>
            <label className="field">
              {t("Texto", "Text")}
              <textarea
                rows={5}
                value={scene.text}
                maxLength={limits.text}
                placeholder={t("Cuéntalo con tus palabras.", "Tell it in your own words.")}
                onChange={(e) => {
                  const text = e.currentTarget.value
                  setScene((s) => ({ ...s, text }), "text" + scene.id)
                }}
              />
            </label>
            <MapSelect scene={scene} change={(map) => setScene((s) => ({ ...s, map }))} />
            {failed && (
              <p className="panel-note">
                {t(
                  "Ese mapa no se ha podido cargar. Comprueba la conexión.",
                  "That map could not be loaded. Check your connection.",
                )}
              </p>
            )}
            {globe.hardware && (
              <div className="field">
                {t("Luz", "Light")}
                <div className="light-picker" role="group" aria-label={t("Luz", "Light")}>
                  {lights.map(({ name, hour, Icon }) => (
                    <button
                      key={name}
                      aria-pressed={Math.abs(scene.hour - hour) < 0.1}
                      aria-label={name}
                      title={name}
                      onClick={() => setScene((s) => ({ ...s, hour }))}
                    >
                      <Icon size={16} />
                    </button>
                  ))}
                </div>
              </div>
            )}
            {joinable && (
              <button className="chip" onClick={join}>
                <Route size={14} /> {t("Unir con", "Join to")}{" "}
                {before!.text || t("la parada anterior", "the previous stop")}
              </button>
            )}
            {scene.marks.length > 0 && (
              <div className="field">
                {t("En el mapa", "On the map")}
                <ul className="mark-list">
                  {scene.marks.map((m) => {
                    const Icon = icons[m.kind as Kind] ?? Circle
                    return (
                      <li key={m.id}>
                        <button onClick={() => board.pick(m.id)}>
                          <Icon size={15} color={colors[m.color].value} />
                          <span>{m.text || kindNames[m.kind]}</span>
                          <ChevronRight size={14} />
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
            <button className="view-lock" aria-pressed={locked} onClick={() => lock(!locked)}>
              {locked ? <Lock size={15} /> : <LockOpen size={15} />}
              <span>
                {locked
                  ? t("Vista fija", "View locked")
                  : t("La vista se guarda sola", "The view saves itself")}
                <small>
                  {locked
                    ? t(
                        "Puedes mover el mapa sin cambiar la escena.",
                        "You can move the map without changing the scene.",
                      )
                    : t(
                        "La escena se verá como dejes el mapa. Pulsa para fijarla.",
                        "The scene will look the way you leave the map. Select to lock it.",
                      )}
                </small>
              </span>
            </button>
          </>
        )}
      </aside>

      <div className="make-bottom" data-edge="bottom">
        <div className="make-hint glass" role="status">
          <span>{hint}</span>
          {making && draft.length > 0 && (
            <button onClick={() => board.back()}>
              <Undo2 size={14} /> {t("Último punto", "Last point")}
            </button>
          )}
          {making && board.ready && (
            <button className="hint-done" onClick={board.finish}>
              <Check size={14} /> {t("Terminar", "Finish")}
            </button>
          )}
        </div>
        <div className="make-tools glass">
          <div role="toolbar" aria-label={t("Herramientas", "Tools")}>
            {tools.map(({ tool: each, name, key }) => {
              const Icon = icons[each]
              return (
                <button
                  key={each}
                  aria-pressed={tool === each}
                  aria-label={name}
                  title={`${name} (${key})`}
                  onClick={() => hold(each)}
                >
                  <Icon size={17} />
                  <span>{name}</span>
                </button>
              )
            })}
          </div>
          <PlaceSearch find={find} add={addPlace} full={full} />
        </div>
        <div className="make-strip glass" role="group" aria-label={t("Escenas", "Scenes")} ref={strip}>
          <button className="strip-panel" aria-expanded={panel} onClick={() => setPanel(!panel)}>
            <PanelLeft size={16} /> {t("Textos", "Text")}
          </button>
          <button className="strip-cover" aria-current={cover || undefined} onClick={() => setIndex(-1)}>
            {t("Portada", "Cover")}
          </button>
          {tale.scenes.map((s, i) => (
            <button
              key={s.id}
              aria-label={`${t("Escena", "Scene")} ${i + 1}${s.title ? ": " + s.title : ""}`}
              aria-current={(!cover && i === at) || undefined}
              onClick={() => setIndex(i)}
            >
              <b>{i + 1}</b>
              <span>
                <strong>{s.title || t("Sin título", "Untitled")}</strong>
                <small>
                  {s.date ||
                    (s.marks.length ? s.marks.length + t(" en el mapa", " on the map") : t("Vacía", "Empty"))}
                </small>
              </span>
            </button>
          ))}
          <button className="strip-add" disabled={full} onClick={addScene}>
            <Plus size={16} /> {t("Escena", "Scene")}
          </button>
        </div>
      </div>
      {sharing && <Share tale={tale} close={() => share(false)} copyText={copyText} notify={notify} />}
    </div>
  )
}
