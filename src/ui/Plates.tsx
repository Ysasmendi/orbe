import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import type { CSSProperties, PointerEvent as Press } from "react"
import {
  ArrowLeft,
  ArrowRight,
  Download,
  ExternalLink,
  Globe,
  LayoutGrid,
  Link2,
  LoaderCircle,
  Minus,
  Plus,
} from "lucide-react"
import { clamp } from "../geo"
import { localized, same, t } from "../i18n"
import { drawMap, radius, tones } from "../plates/draw"
import type { Drawn, View } from "../plates/draw"
import type { Box } from "../plates/map"
import type { Layers, LegendItem, Mark, Plate } from "../plates/model"
import { plateLink } from "../plates/model"
import { plateById, plates } from "../plates/plates"
import { poster } from "../plates/poster"
import { layersOf, scenery } from "../plates/scenery"
import type { Scenery } from "../plates/scenery"
import { Close, IconButton } from "./common"
import "./plates.css"

export type PlateSpot = { id?: string; mark?: string }
type Props = {
  spot: PlateSpot
  go: (spot: PlateSpot) => void
  close: () => void
  visit: (plate: Plate, mark: Mark) => void
  share: (link: string) => void
  save: (picture: Blob, name: string) => void
  notify: (text: string) => void
  toast?: string
}

export function PlateRoom(props: Props) {
  const { spot, go, close } = props
  const room = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = room.current!
    dialog.showModal()
    // The first button should not open with a ring around it.
    dialog.focus()
    return () => dialog.close()
  }, [])
  const plate = spot.id ? plateById.get(spot.id) : undefined
  return (
    <dialog
      ref={room}
      className="plate-room"
      tabIndex={-1}
      aria-label={plate ? plate.title.join(" ") : t("Láminas", "Plates")}
      onCancel={(e) => {
        e.preventDefault()
        if (spot.mark) go({ id: spot.id })
        else if (plate) go({})
        else close()
      }}
    >
      {plate ? <Sheet key={plate.id} {...props} plate={plate} /> : <Gallery go={go} close={close} />}
      {/* A dialog covers the notices of the page below it. */}
      {props.toast && (
        <div className="toast glass" role="status">
          {props.toast}
        </div>
      )}
    </dialog>
  )
}

function Gallery({ go, close }: Pick<Props, "go" | "close">) {
  return (
    <div className="plate-gallery">
      <header>
        <div>
          <p className="plate-topic">{t("Láminas", "Plates")}</p>
          <h2>
            {t("Mapas que cuentan", "Maps that tell")} <em>{t("una historia", "a story")}</em>
          </h2>
          <p>
            {t(
              "Cada una responde a una pregunta con datos y fuentes. Toca un lugar para leer qué pasó, vuela hasta él en el globo o llévate la lámina como póster.",
              "Each one answers a question with data and sources. Select a place to read what happened, fly to it on the globe or take the plate away as a poster.",
            )}
          </p>
        </div>
        <Close onClick={close} label={t("Volver al globo", "Back to the globe")} />
      </header>
      <ul>
        {plates.map((p) => (
          <li key={p.id}>
            <button onClick={() => go({ id: p.id })}>
              <img
                src={localized("./plates/" + p.id + ".jpg")}
                alt=""
                loading="lazy"
                width={1200}
                height={622}
              />
              <span className="plate-topic">{p.topic}</span>
              <strong>
                {p.title[0]} <em>{p.title[1]}</em>
              </strong>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches
const whole: View = { zoom: 1, x: 0, y: 0 }

function Sheet({ plate, spot, go, close, visit, share, save, notify }: Props & { plate: Plate }) {
  const [materials, setMaterials] = useState<{ scenery: Scenery; layers: Layers }>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    let current = true
    setFailed(false)
    Promise.all([scenery(), document.fonts.ready])
      .then(async ([scene]) => ({ scenery: scene, layers: await layersOf(plate, scene) }))
      .then((m) => current && setMaterials(m))
      .catch(() => current && setFailed(true))
    return () => {
      current = false
    }
  }, [plate, attempt])
  const index = plate.marks.findIndex((m) => m.id === spot.mark)
  const mark = plate.marks[index]
  const pick = useCallback((id?: string) => go({ id: plate.id, mark: id }), [plate, go])
  const next = plates[(plates.indexOf(plate) + 1) % plates.length]

  async function download() {
    if (!materials || saving) return
    setSaving(true)
    try {
      const canvas = await poster(plate, materials.layers, materials.scenery, location.host || same("Orbe"))
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"))
      if (!blob) throw new Error("Imagen vacía")
      save(blob, t("orbe-lamina-", "orbe-plate-") + plate.id + ".png")
    } catch {
      notify(t("No se pudo crear la lámina", "The plate could not be created"))
    } finally {
      setSaving(false)
    }
  }

  return (
    <article className={"plate" + (mark ? " reading" : "")}>
      <header className="plate-head">
        <div className="plate-title">
          <p className="plate-topic">
            <button onClick={() => go({})}>
              <LayoutGrid size={14} aria-hidden /> {t("Láminas", "Plates")}
            </button>
            <span>{plate.topic}</span>
          </p>
          <h2>
            {plate.title[0]} <em>{plate.title[1]}</em>
          </h2>
          <p className="plate-lead">{plate.lead}</p>
        </div>
        <dl>
          {plate.stats.map(([value, label]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </header>
      <div className="plate-tools">
        <IconButton
          label={t("Copiar enlace", "Copy link")}
          className="round"
          onClick={() => share(plateLink(plate.id, mark?.id))}
        >
          <Link2 size={17} />
        </IconButton>
        <IconButton
          label={t("Descargar póster", "Download poster")}
          className="round"
          disabled={!materials || saving}
          onClick={download}
        >
          {saving ? <LoaderCircle size={17} className="loading-icon" /> : <Download size={17} />}
        </IconButton>
        <Close onClick={close} label={t("Volver al globo", "Back to the globe")} />
      </div>
      {materials ? (
        <Chart plate={plate} {...materials} active={mark?.id} pick={pick} />
      ) : (
        <div className="plate-map" role="status">
          {failed ? (
            <p>
              {t("No se pudo cargar la lámina.", "The plate could not be loaded.")}{" "}
              <button onClick={() => setAttempt(attempt + 1)}>{t("Reintentar", "Try again")}</button>
            </p>
          ) : (
            <LoaderCircle
              className="loading-icon"
              aria-label={t("Preparando la lámina", "Preparing the plate")}
            />
          )}
        </div>
      )}
      {mark && (
        <section className="plate-card" aria-label={mark.name}>
          <header>
            <span className="plate-topic">{mark.date}</span>
            <Close onClick={() => pick()} label={t("Cerrar la ficha", "Close the panel")} />
          </header>
          <h3>{mark.name}</h3>
          <p className="plate-figure">
            <strong>{mark.figure[0]}</strong> {mark.figure[1]}
          </p>
          <p>{mark.text}</p>
          {mark.sources.length > 0 && <Sources list={mark.sources} />}
          {mark.link && (
            <a className="plate-more" href={mark.link}>
              {more[mark.link.split("/")[0]]} <ArrowRight size={13} aria-hidden />
            </a>
          )}
          <button className="plate-fly" onClick={() => visit(plate, mark)}>
            <Globe size={16} aria-hidden /> {t("Ver en el globo", "See it on the globe")}
          </button>
          <footer>
            <IconButton
              label={t("Lugar anterior", "Previous place")}
              tip="none"
              onClick={() => pick(plate.marks[(index + plate.marks.length - 1) % plate.marks.length].id)}
            >
              <ArrowLeft size={17} />
            </IconButton>
            <span>
              {index + 1} {t("de", "of")} {plate.marks.length}
            </span>
            <IconButton
              label={t("Lugar siguiente", "Next place")}
              tip="none"
              onClick={() => pick(plate.marks[(index + 1) % plate.marks.length].id)}
            >
              <ArrowRight size={17} />
            </IconButton>
          </footer>
        </section>
      )}
      <nav className="plate-places" aria-label={t("Lugares de la lámina", "Places on the plate")}>
        {plate.marks.map((m) => (
          <button key={m.id} aria-pressed={m === mark} onClick={() => pick(m === mark ? undefined : m.id)}>
            <b>{m.date}</b> {m.name}
            <small>{m.note}</small>
          </button>
        ))}
      </nav>
      <footer className="plate-foot">
        <div>
          <p>{plate.method}</p>
          <p>
            {plate.credit} <Sources list={plate.sources} />
          </p>
        </div>
        <button onClick={() => go({ id: next.id })}>
          <span className="plate-topic">{t("Siguiente lámina", "Next plate")}</span>
          <strong>{next.title.join(" ")}</strong>
          <ArrowRight size={18} aria-hidden />
        </button>
      </footer>
    </article>
  )
}

/** The sheet of the atlas behind each kind of link. */
const more: Record<string, string> = {
  "#pais": t("Ficha del país actual", "Panel of today’s country"),
  "#frontera": t("Historia de esta frontera", "History of this border"),
  "#relato": t("Leer esta parada del relato", "Read this stop of the story"),
  "#capa": t("Ficha en la capa de terremotos", "Panel in the earthquake layer"),
}
const Sources = ({ list }: { list: Plate["sources"] }) => (
  <span className="plate-sources">
    {list.map(([label, url]) => (
      <a key={url} href={url} target="_blank" rel="noopener noreferrer">
        {label} <ExternalLink size={11} aria-hidden />
      </a>
    ))}
  </span>
)

function Key({ item, plate, width }: { item: LegendItem; plate: Plate; width: number }) {
  if (item.kind === "circles") {
    const radii = item.values.map(([size]) => Math.max(2, radius(plate, size, width)))
    return (
      <div className="plate-circles">
        <h3>{item.title}</h3>
        <ul>
          {item.values.map(([, label], i) => (
            <li key={label}>
              <i style={{ width: 2 * radii[i], height: 2 * radii[i] }} />
              {label}
            </li>
          ))}
        </ul>
      </div>
    )
  }
  return (
    <p className={"plate-key " + item.kind} style={{ "--tone": tones[item.tone] } as CSSProperties}>
      <i /> {item.label}
    </p>
  )
}

type ChartProps = {
  plate: Plate
  scenery: Scenery
  layers: Layers
  active?: string
  pick: (id?: string) => void
}
function Chart({ plate, scenery, layers, active, pick }: ChartProps) {
  const frame = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const legend = useRef<HTMLDivElement>(null)
  const zoom = useRef<HTMLDivElement>(null)
  const [area, setArea] = useState({ w: 0, h: 0 })
  // A whole world on a phone is too small to read. Open closer, to drag.
  const start = useMemo(
    () => (plate.view.shape === "world" && innerWidth < 700 ? { ...whole, zoom: 1.8 } : whole),
    [plate],
  )
  const [view, setView] = useState(start)
  const [progress, setProgress] = useState(() => (still() ? 1 : 0))
  const [drawn, setDrawn] = useState<Drawn>()
  const [hover, setHover] = useState<string>()

  useLayoutEffect(() => {
    const node = frame.current!
    const measure = () => setArea({ w: node.clientWidth, h: node.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (progress >= 1) return
    let request = 0
    const from = performance.now()
    const step = (now: number) => {
      const value = clamp((now - from) / 1500, 0, 1)
      setProgress(value)
      if (value < 1) request = requestAnimationFrame(step)
    }
    request = requestAnimationFrame(step)
    return () => cancelAnimationFrame(request)
  }, [])

  const phone = area.w < 700
  const limit = useCallback(
    (v: View): View => {
      const zoom = clamp(v.zoom, 1, 12)
      const x = (area.w / 2) * (zoom - 1) + (zoom > 1 ? area.w * 0.2 : 0),
        y = (area.h / 2) * (zoom - 1) + (zoom > 1 ? area.h * 0.2 : 0)
      return { zoom, x: clamp(v.x, -x, x), y: clamp(v.y, -y, y) }
    },
    [area],
  )
  /** Keep the point under the fingers where it is. */
  const zoomAt = useCallback(
    (factor: number, px = area.w / 2, py = area.h / 2) =>
      setView((v) => {
        const zoom = clamp(v.zoom * factor, 1, 12),
          k = zoom / v.zoom
        const cx = px - area.w / 2,
          cy = py - area.h / 2
        return limit({ zoom, x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k })
      }),
    [area, limit],
  )

  useLayoutEffect(() => {
    const node = canvas.current
    if (!node || !area.w || !area.h) return
    const ratio = Math.min(devicePixelRatio || 1, 2.5)
    if (node.width !== Math.round(area.w * ratio)) node.width = Math.round(area.w * ratio)
    if (node.height !== Math.round(area.h * ratio)) node.height = Math.round(area.h * ratio)
    const ctx = node.getContext("2d")!
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    const box = { x: 0, y: 0, w: area.w, h: area.h }
    const key = legend.current
    const buttons = zoom.current
    // On a phone there is no room to spare, and the map can be dragged.
    const blocked: Box[] = (phone ? [] : [key, buttons])
      .filter((e) => !!e?.offsetWidth)
      .map((e) => ({ x: e!.offsetLeft, y: e!.offsetTop, w: e!.offsetWidth, h: e!.offsetHeight }))
    const result = drawMap(ctx, {
      plate,
      scenery,
      layers,
      box,
      view,
      progress,
      blocked,
      active: active ?? hover,
      size: phone ? 12.5 : clamp(area.w / 95, 13, 17),
      focus: { x: 14, y: 14, w: area.w - 28, h: area.h - 28 },
    })
    if (progress === 1) setDrawn(result)
  }, [area, view, progress, active, hover, plate, scenery, layers, phone])

  // Move the map when the card covers the place it describes.
  const settled = progress === 1 && !!drawn
  useEffect(() => {
    const node = frame.current
    if (!active || !node || !settled) return
    const spot = drawn.spots.find((s) => s.mark.id === active)
    if (!spot) return
    const card = phone ? 0 : 350
    const dx = Math.min(0, area.w - card - 60 - spot.x) || Math.max(0, 50 - spot.x)
    // The card of a phone takes the lower half of the screen.
    const room = phone ? Math.min(area.h, innerHeight * 0.46) : area.h
    if (phone) node.scrollIntoView({ block: "start", behavior: still() ? "auto" : "smooth" })
    const dy = Math.min(0, room - 50 - spot.y) || Math.max(0, 50 - spot.y)
    if (Math.abs(dx) + Math.abs(dy) < 1) return
    let request = 0
    const from = performance.now(),
      span = still() ? 1 : 420
    let done = 0
    const step = (now: number) => {
      const t = clamp((now - from) / span, 0, 1),
        eased = 1 - (1 - t) ** 3
      const part = eased - done
      done = eased
      // At its first scale the map can only move to make room.
      setView((v) => ({ ...v, x: v.x + dx * part, y: v.y + dy * part }))
      if (t < 1) request = requestAnimationFrame(step)
    }
    request = requestAnimationFrame(step)
    return () => cancelAnimationFrame(request)
  }, [active, settled])
  useEffect(() => {
    if (!active) setView((v) => (v.zoom === 1 ? whole : v))
  }, [active])

  useEffect(() => {
    const node = frame.current!
    const wheel = (e: WheelEvent) => {
      // On a phone or a short window the page itself scrolls.
      if (phone && !e.ctrlKey) return
      e.preventDefault()
      const r = node.getBoundingClientRect()
      zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.0022)), e.clientX - r.left, e.clientY - r.top)
    }
    node.addEventListener("wheel", wheel, { passive: false })
    return () => node.removeEventListener("wheel", wheel)
  }, [zoomAt, phone])

  const fingers = useRef(new Map<number, { x: number; y: number }>())
  const moved = useRef(false)
  const local = (e: Press) => {
    const r = frame.current!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const under = ({ x, y }: { x: number; y: number }) => {
    const label = drawn?.labels.find(
      ({ box: b }) => x > b.x - 4 && y > b.y - 4 && x < b.x + b.w + 4 && y < b.y + b.h + 4,
    )
    if (label) return label.mark.id
    let best: string | undefined,
      distance = 14
    for (const s of drawn?.spots ?? []) {
      const d = Math.hypot(s.x - x, s.y - y)
      // The smaller of two overlapping circles is the harder one to hit.
      const cost = d < s.r ? s.r / 100 : d - s.r
      if (cost < distance) {
        distance = cost
        best = s.mark.id
      }
    }
    return best
  }
  function move(e: Press) {
    const point = local(e)
    const old = fingers.current.get(e.pointerId)
    if (!old) {
      if (e.pointerType === "mouse") setHover(under(point))
      return
    }
    const others = [...fingers.current].filter(([id]) => id !== e.pointerId).map(([, p]) => p)
    if (!moved.current && !others.length && Math.hypot(point.x - old.x, point.y - old.y) < 5) return
    if (!moved.current) {
      moved.current = true
      frame.current!.setPointerCapture(e.pointerId)
    }
    fingers.current.set(e.pointerId, point)
    if (others.length) {
      const [o] = others
      const factor = Math.hypot(point.x - o.x, point.y - o.y) / (Math.hypot(old.x - o.x, old.y - o.y) || 1)
      zoomAt(factor, (point.x + o.x) / 2, (point.y + o.y) / 2)
    }
    const share = others.length ? 0.5 : 1
    setView((v) => limit({ ...v, x: v.x + (point.x - old.x) * share, y: v.y + (point.y - old.y) * share }))
  }
  function release(e: Press) {
    const known = fingers.current.delete(e.pointerId)
    if (known && !moved.current && e.type === "pointerup" && !(e.target as Element).closest("button")) {
      const id = under(local(e))
      pick(id === active ? undefined : id)
    }
  }

  return (
    <div
      ref={frame}
      className={"plate-map" + (view.zoom > 1 ? " zoomed" : "") + (hover ? " pointing" : "")}
      onPointerDown={(e) => {
        if ((e.target as Element).closest(".plate-zoom") || e.button) return
        if (!fingers.current.size) moved.current = false
        fingers.current.set(e.pointerId, local(e))
      }}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
      onPointerLeave={() => setHover(undefined)}
    >
      <canvas ref={canvas} aria-hidden data-ready={progress === 1 || undefined} />
      <div className="plate-legend" ref={legend}>
        {plate.legend.map((item, i) => (
          <Key key={i} item={item} plate={plate} width={(area.w - 28) * Math.sqrt(view.zoom)} />
        ))}
      </div>
      <div className="plate-zoom" ref={zoom}>
        <IconButton label={t("Acercar", "Zoom in")} tip="left" onClick={() => zoomAt(1.6)}>
          <Plus size={17} />
        </IconButton>
        <IconButton
          label={t("Alejar", "Zoom out")}
          tip="left"
          disabled={view.zoom === 1}
          onClick={() => zoomAt(1 / 1.6)}
        >
          <Minus size={17} />
        </IconButton>
      </div>
    </div>
  )
}
