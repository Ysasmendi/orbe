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
  { tool: "move", name: "Mover", key: "V", hint: "Arrastra el globo. Toca un elemento para cambiarlo." },
  { tool: "place", name: "Parada", key: "P", hint: "Toca el mapa donde quieras la parada." },
  { tool: "route", name: "Ruta", key: "U", hint: "Toca el punto de salida." },
  { tool: "pen", name: "Dibujar", key: "D", hint: "Arrastra para dibujar. Con dos dedos mueves el mapa." },
  { tool: "area", name: "Zona", key: "Z", hint: "Toca el borde de la zona, punto a punto." },
  { tool: "text", name: "Rótulo", key: "T", hint: "Toca donde quieras escribir sobre el mapa." },
]
const lights = [
  { name: "Amanecer", hour: 6.6, Icon: Sunrise },
  { name: "Día", hour: 12, Icon: Sun },
  { name: "Atardecer", hour: 17.4, Icon: Sunset },
  { name: "Noche", hour: 0, Icon: Moon },
]
const sizes = ["Pequeño", "Mediano", "Grande"]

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
        aria-label="Añadir un lugar por su nombre"
        placeholder="Añadir un lugar…"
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
                <Plus size={13} /> En otra escena
              </button>
            </div>
          ))}
          {!results.length && (
            <p>{find ? "No está en la lista. Usa «Parada» y toca el mapa." : "Cargando los lugares…"}</p>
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
        <IconButton label="Volver a la escena" tip="none" className="bare" onClick={done}>
          <ChevronLeft size={18} />
        </IconButton>
        <strong>{kindNames[mark.kind]}</strong>
        <IconButton label="Quitar del mapa" tip="none" className="bare" onClick={remove}>
          <Trash2 size={16} />
        </IconButton>
      </div>
      <label className="field">
        {mark.kind === "text" ? "Texto sobre el mapa" : "Nombre en el mapa"}
        <input
          ref={input}
          value={mark.text}
          maxLength={limits.label}
          placeholder={
            mark.kind === "text" ? "Océano Atlántico" : mark.kind === "place" ? "Sevilla" : "Sin nombre"
          }
          onChange={(e) => change({ text: e.currentTarget.value }, "text" + mark.id)}
          onKeyDown={(e) => {
            if (e.key === "Enter") done()
          }}
        />
      </label>
      {nearby.length > 0 && (
        <div className="chips" aria-label="Ciudades cercanas">
          {nearby.map((name) => (
            <button key={name} onClick={() => change({ text: name })}>
              {name}
            </button>
          ))}
        </div>
      )}
      <div className="field">
        Color
        <div className="swatches" role="group" aria-label="Color">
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
        {single ? "Tamaño" : "Grosor"}
        <div className="mode-selector" role="group" aria-label={single ? "Tamaño" : "Grosor"}>
          {(single ? sizes : ["Fino", "Medio", "Grueso"]).map((name, i) => (
            <button key={name} aria-pressed={mark.size === i} onClick={() => change({ size: i })}>
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="field-row">
        <span>
          Seguir viéndose después
          <small>Aparece más tenue en las escenas siguientes.</small>
        </span>
        <Toggle label="Seguir viéndose después" enabled={mark.stay} onChange={(stay) => change({ stay })} />
      </div>
      <p className="panel-note">
        {mark.kind === "pen"
          ? "Un dibujo no se puede deformar. Bórralo y vuelve a trazarlo."
          : single
            ? "Arrástrala en el mapa para moverla."
            : "Arrastra los puntos blancos para cambiar la forma."}
        {last && mark.stay && " Esta es la última escena."}
      </p>
    </div>
  )
}

function MapSelect({ scene, change }: { scene: Scene; change: (map: string) => void }) {
  const wanted = scene.date ? mapFor(scene.date) : scene.map
  const suggestion = wanted !== scene.map ? wanted : undefined
  const name = (id: string) => {
    const epoch = epochById.get(id)
    return id === noMap ? "sin fronteras" : epoch?.year ? "de " + yearLabel(epoch.year) : "de hoy"
  }
  return (
    <div className="field">
      <label>
        Fronteras
        <select value={scene.map} onChange={(e) => change(e.currentTarget.value)}>
          <option value="hoy">Las de hoy</option>
          <option value={noMap}>Sin fronteras</option>
          <optgroup label="Mapa mundial">
            {epochs
              .filter((e) => e.year)
              .map((e) => (
                <option key={e.year} value={mapId(e)}>
                  {yearLabel(e.year)} · {e.name}
                </option>
              ))}
          </optgroup>
          <optgroup label="Estados Unidos">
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
          Usar el mapa {name(suggestion)}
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
    if (scene.marks.length >= limits.marks) return notify("Esta escena ya no admite más elementos")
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
    if (full) return notify(`Una historia admite ${limits.scenes} escenas`)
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
    notify("Escena quitada. Puedes deshacerlo")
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
    if (own.marks.length >= limits.marks) return notify("Esta escena ya no admite más elementos")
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
    else if (!e.shiftKey && tools.some((t) => t.key.toLowerCase() === key))
      hold(tools.find((t) => t.key.toLowerCase() === key)!.tool)
  })
  useEffect(() => {
    const key = (e: KeyboardEvent) => onKey(e)
    window.addEventListener("keydown", key, true)
    return () => window.removeEventListener("keydown", key, true)
  }, [])

  const active = tools.find((t) => t.tool === tool)!
  const making = tool === "route" || tool === "area"
  const hint =
    making && draft.length
      ? board.ready
        ? "Sigue tocando el mapa o termina."
        : tool === "route"
          ? "Toca el siguiente punto."
          : "Toca otro punto del borde."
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
          aria-label="Volver a tus historias"
        >
          <ChevronLeft size={17} /> <span>Historias</span>
        </button>
        <input
          className="make-title"
          aria-label="Título de la historia"
          placeholder="Título de tu historia"
          value={tale.title}
          maxLength={limits.title}
          onChange={(e) => change({ ...tale, title: e.currentTarget.value }, "title")}
        />
        <span className={"make-status" + (stored ? "" : " unsaved")} role="status">
          {!stored ? (
            <>
              <TriangleAlert size={14} /> Sin guardar. Descarga el archivo
            </>
          ) : tale !== first || canUndo ? (
            <>
              <Check size={14} /> Guardada aquí
            </>
          ) : null}
        </span>
        <IconButton label="Deshacer" tip="bottom" className="bare" disabled={!canUndo} onClick={undo}>
          <Undo2 size={17} />
        </IconButton>
        <IconButton label="Rehacer" tip="bottom" className="bare" disabled={!canRedo} onClick={redo}>
          <Redo2 size={17} />
        </IconButton>
        <button className="studio-second" onClick={() => share(true)} aria-label="Compartir">
          <Share2 size={15} /> <span>Compartir</span>
        </button>
        <button
          className="studio-main"
          onClick={() => {
            flush()
            present(live.current)
          }}
          aria-label="Presentar"
        >
          <Play size={14} fill="currentColor" /> <span>Presentar</span>
        </button>
      </header>

      <aside className="make-panel glass" data-edge="left" aria-label={cover ? "Portada" : "Escena"}>
        <IconButton
          label="Cerrar el panel"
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
              <strong>Portada</strong>
            </div>
            <label className="field">
              Título
              <input
                value={tale.title}
                maxLength={limits.title}
                placeholder="El viaje de…"
                onChange={(e) => change({ ...tale, title: e.currentTarget.value }, "title")}
              />
            </label>
            <label className="field">
              Quién la firma
              <input
                value={tale.author}
                maxLength={limits.author}
                placeholder="Tu nombre o el de tu clase, si quieres"
                onChange={(e) => change({ ...tale, author: e.currentTarget.value }, "author")}
              />
            </label>
            <label className="field">
              Presentación
              <textarea
                rows={4}
                value={tale.intro}
                maxLength={limits.intro}
                placeholder="De qué trata, en dos o tres frases."
                onChange={(e) => change({ ...tale, intro: e.currentTarget.value }, "intro")}
              />
            </label>
            <label className="field">
              Fuentes
              <textarea
                rows={4}
                value={tale.sources}
                maxLength={limits.sources}
                placeholder="Libros, páginas o personas que te han dado los datos."
                onChange={(e) => change({ ...tale, sources: e.currentTarget.value }, "sources")}
              />
            </label>
            <p className="panel-note">
              Quien reciba la historia verá todo lo que escribas, también la firma.
            </p>
          </>
        ) : (
          <>
            <div className="panel-head">
              <strong>
                Escena {at + 1} <small>de {tale.scenes.length}</small>
              </strong>
              <IconButton
                label="Adelantar la escena"
                tip="none"
                className="bare"
                disabled={!at}
                onClick={() => shift(-1)}
              >
                <ChevronLeft size={16} />
              </IconButton>
              <IconButton
                label="Retrasar la escena"
                tip="none"
                className="bare"
                disabled={at === tale.scenes.length - 1}
                onClick={() => shift(1)}
              >
                <ChevronRight size={16} />
              </IconButton>
              <IconButton
                label="Duplicar la escena"
                tip="none"
                className="bare"
                disabled={full}
                onClick={copyScene}
              >
                <Copy size={15} />
              </IconButton>
              <IconButton
                label="Quitar la escena"
                tip="none"
                className="bare"
                disabled={tale.scenes.length < 2}
                onClick={dropScene}
              >
                <Trash2 size={15} />
              </IconButton>
            </div>
            <label className="field">
              Título
              <input
                value={scene.title}
                maxLength={limits.sceneTitle}
                placeholder="Qué pasa aquí"
                onChange={(e) => {
                  const title = e.currentTarget.value
                  setScene((s) => ({ ...s, title }), "title" + scene.id)
                }}
              />
            </label>
            <label className="field">
              Fecha
              <input
                value={scene.date}
                maxLength={limits.date}
                placeholder="1519, marzo de 1912, 44 a. C.…"
                onChange={(e) => typeDate(e.currentTarget.value)}
              />
            </label>
            <label className="field">
              Texto
              <textarea
                rows={5}
                value={scene.text}
                maxLength={limits.text}
                placeholder="Cuéntalo con tus palabras."
                onChange={(e) => {
                  const text = e.currentTarget.value
                  setScene((s) => ({ ...s, text }), "text" + scene.id)
                }}
              />
            </label>
            <MapSelect scene={scene} change={(map) => setScene((s) => ({ ...s, map }))} />
            {failed && <p className="panel-note">Ese mapa no se ha podido cargar. Comprueba la conexión.</p>}
            {globe.hardware && (
              <div className="field">
                Luz
                <div className="light-picker" role="group" aria-label="Luz">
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
                <Route size={14} /> Unir con {before!.text || "la parada anterior"}
              </button>
            )}
            {scene.marks.length > 0 && (
              <div className="field">
                En el mapa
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
                {locked ? "Vista fija" : "La vista se guarda sola"}
                <small>
                  {locked
                    ? "Puedes mover el mapa sin cambiar la escena."
                    : "La escena se verá como dejes el mapa. Pulsa para fijarla."}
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
              <Undo2 size={14} /> Último punto
            </button>
          )}
          {making && board.ready && (
            <button className="hint-done" onClick={board.finish}>
              <Check size={14} /> Terminar
            </button>
          )}
        </div>
        <div className="make-tools glass">
          <div role="toolbar" aria-label="Herramientas">
            {tools.map(({ tool: t, name, key }) => {
              const Icon = icons[t]
              return (
                <button
                  key={t}
                  aria-pressed={tool === t}
                  aria-label={name}
                  title={`${name} (${key})`}
                  onClick={() => hold(t)}
                >
                  <Icon size={17} />
                  <span>{name}</span>
                </button>
              )
            })}
          </div>
          <PlaceSearch find={find} add={addPlace} full={full} />
        </div>
        <div className="make-strip glass" role="group" aria-label="Escenas" ref={strip}>
          <button className="strip-panel" aria-expanded={panel} onClick={() => setPanel(!panel)}>
            <PanelLeft size={16} /> Textos
          </button>
          <button className="strip-cover" aria-current={cover || undefined} onClick={() => setIndex(-1)}>
            Portada
          </button>
          {tale.scenes.map((s, i) => (
            <button
              key={s.id}
              aria-label={`Escena ${i + 1}${s.title ? ": " + s.title : ""}`}
              aria-current={(!cover && i === at) || undefined}
              onClick={() => setIndex(i)}
            >
              <b>{i + 1}</b>
              <span>
                <strong>{s.title || "Sin título"}</strong>
                <small>{s.date || (s.marks.length ? s.marks.length + " en el mapa" : "Vacía")}</small>
              </span>
            </button>
          ))}
          <button className="strip-add" disabled={full} onClick={addScene}>
            <Plus size={16} /> Escena
          </button>
        </div>
      </div>
      {sharing && <Share tale={tale} close={() => share(false)} copyText={copyText} notify={notify} />}
    </div>
  )
}
