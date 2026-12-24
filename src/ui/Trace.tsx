import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import type { CSSProperties, PointerEvent } from "react"
import {
  CalendarDays,
  Check,
  ChevronRight,
  Eraser,
  Hand,
  ImageDown,
  Lightbulb,
  LoaderCircle,
  MapPin,
  Mountain,
  PencilLine,
  RotateCcw,
  Shuffle,
  Spline,
  Undo2,
  Users,
  Waypoints,
} from "lucide-react"
import { locale, t } from "../i18n"
import { categories, percent } from "../atlas"
import type { Atlas, Border, Category } from "../atlas"
import { angular, R } from "../geo"
import type { Position } from "../geo"
import type { Viewport } from "../globe/camera"
import { drawnLine, gainColors, rivalLine } from "../palette"
import type { Tracer } from "../globe/tracer"
import { challengeOf, challenges, criterion, daily, lengths, toleranceOf } from "../trace"
import type { Comparison, Criterion, Route } from "../trace"
import { Close, Dialog, IconButton, Stroke } from "./common"
import { useRecord } from "./Records"

export type Attempts = Record<string, { best: number; line: string }>

const rounded = new Intl.NumberFormat(locale, { maximumSignificantDigits: 2 })
const metres = new Intl.NumberFormat(locale)
const about = (value: number, unit: string) => "≈ " + rounded.format(value) + " " + unit

const criteria: Record<Criterion, string> = {
  straight: t("Una línea casi recta", "An almost straight line"),
  crest: t("Buscas las alturas", "You look for high ground"),
  valley: t("Sigues los valles", "You follow the valleys"),
  mixed: t("Combinas alturas, valles y rectas", "You mix high ground, valleys and straight lines"),
}
const reasons: Record<Category, string> = {
  water: t(
    "Ahí la frontera real se apoya en un río o un lago.",
    "There, the real border rests on a river or a lake.",
  ),
  ridge: t("Ahí la frontera real sigue el relieve.", "There, the real border follows the terrain."),
  straight: t(
    "Ahí la frontera real es una línea trazada con regla.",
    "There, the real border is a line drawn with a ruler.",
  ),
  colonial: t(
    "Ahí la frontera real conserva un límite de la época colonial.",
    "There, the real border keeps a boundary from colonial times.",
  ),
  history: t(
    "Ahí la frontera real conserva un límite antiguo.",
    "There, the real border keeps a much older boundary.",
  ),
  pact: t(
    "Ahí la frontera real depende de un acuerdo político.",
    "There, the real border comes from a political agreement.",
  ),
  conflict: t(
    "Ahí la frontera real quedó marcada por un conflicto.",
    "There, the real border was shaped by a conflict.",
  ),
}
function verdict(share: number) {
  if (share >= 0.9) return t("Casi la misma línea", "Almost the same line")
  if (share >= 0.6) return t("Os separáis en pocos sitios", "You part ways in only a few places")
  if (share >= 0.3) return t("Coincidís solo a ratos", "You agree only now and then")
  return t("Has dibujado otra frontera", "You have drawn a different border")
}

function composition(route: Route) {
  const kinds = new Map<Category, number>()
  for (const { type, points } of route.parts)
    kinds.set(type, (kinds.get(type) ?? 0) + lengths(points).at(-1)!)
  const total = [...kinds.values()].reduce((a, b) => a + b, 0)
  return [...kinds].map(([type, km]) => ({ type, share: km / total })).sort((a, b) => b.share - a.share)
}

export function TraceLibrary({
  atlas,
  attempts,
  close,
  go,
}: {
  atlas: Atlas
  attempts: Attempts
  close: () => void
  go: (pair: string) => void
}) {
  const today = useMemo(() => daily(atlas), [atlas])
  const score = (pair: string) =>
    Object.hasOwn(attempts, pair) ? (
      <small className="trace-score">
        <Check size={13} /> {percent(attempts[pair].best)}
      </small>
    ) : null
  return (
    <Dialog title={t("Traza tu frontera", "Draw your border")} onClose={close} className="trace-library">
      <div className="dialog-heading">
        <h2>{t("Traza tu frontera", "Draw your border")}</h2>
        <Close label={t("Cerrar los retos", "Close challenges")} onClick={close} />
      </div>
      <div className="trace-shelf">
        <p>
          {t(
            "Orbe borra la línea y te deja el relieve. Une los dos extremos por donde tú la pondrías. Después verás la frontera real, la tierra que cambiaría de país y por qué va por otro sitio.",
            "Orbe rubs out the line and leaves you the terrain. Join the two ends wherever you would put the border. Then you will see the real one, the land that would change hands and why it runs somewhere else.",
          )}
        </p>
        <button className="trace-today" onClick={() => go(today.pair)}>
          <CalendarDays size={20} />
          <span>
            <small>{t("El trazado de hoy", "Today’s border")}</small>
            <strong>{today.title}</strong>
          </span>
          {score(today.pair)}
          <ChevronRight size={18} />
        </button>
        <div className="trace-grid">
          {challenges.map(({ pair, image }) => (
            <button key={pair} aria-label={atlas.borders[pair].title} onClick={() => go(pair)}>
              <img src={"./places/" + image + ".webp"} alt="" decoding="async" />
              <span>
                <strong>{atlas.borders[pair].title}</strong>
                {score(pair)}
              </span>
            </button>
          ))}
        </div>
        <div className="trace-more">
          <p>
            {t(
              "También puedes abrir la ficha de otra frontera y pulsar «Trázala tú».",
              "You can also open any other border’s panel and select “Draw it yourself”.",
            )}
          </p>
          <button
            onClick={() => {
              const fresh = challenges.filter((c) => !Object.hasOwn(attempts, c.pair))
              const list = fresh.length ? fresh : challenges
              go(list[Math.floor(Math.random() * list.length)].pair)
            }}
          >
            <Shuffle size={16} /> {t("Elegir por mí", "Choose for me")}
          </button>
        </div>
      </div>
    </Dialog>
  )
}

type Layout = (area?: Viewport) => void
/** Report the part of the map that no panel covers. */
export function useFreeArea(layout: Layout, key: unknown) {
  const panel = useRef<HTMLElement>(null)
  const bar = useRef<HTMLElement>(null)
  const report = useRef(layout)
  useLayoutEffect(() => {
    report.current = layout
  })
  useLayoutEffect(() => {
    const sheet = panel.current!
    const root = sheet.closest(".interface")!
    const measure = () => {
      const whole = root.getBoundingClientRect()
      const box = sheet.getBoundingClientRect()
      const below = bar.current?.getBoundingClientRect()
      const tools = root.querySelector(".nav-tools")!.getBoundingClientRect()
      let top = root.querySelector("header")!.getBoundingClientRect().bottom + 8,
        left = 10,
        right = tools.width ? tools.left - 10 : whole.width - 10,
        bottom = (below?.top ?? whole.height) - 10
      if (box.width > whole.width * 0.6) {
        if (box.top < whole.height * 0.4) top = box.bottom + 8
        else {
          bottom = box.top - 8
          right = whole.width - 10
        }
      } else left = box.right + 14
      const width = Math.max(120, right - left),
        height = Math.max(120, bottom - top)
      report.current({ x: left + width / 2, y: top + height / 2, width, height })
    }
    const observer = new ResizeObserver(measure)
    observer.observe(root)
    observer.observe(sheet)
    if (bar.current) observer.observe(bar.current)
    return () => {
      observer.disconnect()
      report.current()
    }
  }, [key])
  return { panel, bar }
}

export function TraceBoard({
  tracer,
  ready,
  compare,
  close,
  layout,
}: {
  tracer: Tracer
  ready: boolean
  compare: () => void
  close: () => void
  layout: Layout
}) {
  const { route, rival } = tracer
  const { border } = route
  const { strokes, km, closed, pen, height } = useSyncExternalStore(tracer.subscribe, tracer.snapshot)
  const [hint, setHint] = useState(false)
  const { panel, bar } = useFreeArea(layout, tracer)
  const brief =
    challengeOf(border.pair)?.brief ??
    t(
      "Aquí termina un territorio y empieza el otro, pero falta la línea. Mira el relieve y decide qué la sostendría.",
      "One territory ends here and another begins, but the line is missing. Look at the terrain and decide what could hold it.",
    )
  return (
    <>
      <aside ref={panel} className="trace-brief glass" data-window aria-label={t("Encargo", "Your brief")}>
        <div className="eyebrow">{t("Traza tu frontera", "Draw your border")}</div>
        <h2>{border.title}</h2>
        <p>{brief}</p>
        {rival && (
          <p className="trace-rival">
            <Users size={14} />{" "}
            {t(
              "Alguien ya la ha dibujado. Verás su línea al terminar la tuya.",
              "Someone has already drawn this one. You will see their line when you finish yours.",
            )}
          </p>
        )}
        {hint ? (
          <ul className="trace-hint" aria-label={t("Pista", "Hint")}>
            {composition(route).map(({ type, share }) => (
              <li key={type}>
                <Stroke type={type} small /> {categories[type].label} <b>{percent(share)}</b>
              </li>
            ))}
          </ul>
        ) : (
          <button className="stop-jump" onClick={() => setHint(true)}>
            <Lightbulb size={13} /> {t("¿En qué se apoya la real?", "What does the real one follow?")}
          </button>
        )}
      </aside>
      <section
        ref={bar}
        className="trace-bar glass"
        aria-label={t("Dibujo de la frontera", "Border drawing")}
      >
        <div className="trace-status">
          <PencilLine size={17} />
          <span role="status">
            {closed
              ? t("Línea completa", "Line complete")
              : strokes
                ? t("Sigue hasta el otro punto dorado", "Carry on to the other gold dot")
                : t("Empieza en un punto dorado y arrastra", "Start at a gold dot and drag")}
          </span>
          {km > 0 && <b>{about(km, "km")}</b>}
          {height !== undefined && !closed && (
            <span
              className="trace-height"
              title={t("Altitud aproximada bajo el puntero", "Approximate height under the pointer")}
            >
              <Mountain size={14} />≈ {metres.format(Math.round(height * 100) * 10)} m
            </span>
          )}
          <Close label={t("Dejar de trazar", "Stop drawing")} onClick={close} />
        </div>
        <div className="trace-tools">
          <div
            className="mode-selector"
            role="group"
            aria-label={t("Qué hace el arrastre", "What dragging does")}
          >
            <button aria-pressed={pen} onClick={() => tracer.setPen(true)}>
              <PencilLine size={14} /> {t("Dibujar", "Draw")}
            </button>
            <button aria-pressed={!pen} onClick={() => tracer.setPen(false)}>
              <Hand size={14} /> {t("Mover", "Move")}
            </button>
          </div>
          <IconButton
            label={t("Deshacer", "Undo")}
            tip="top"
            className="bare"
            disabled={!strokes}
            onClick={tracer.undo}
          >
            <Undo2 size={18} />
          </IconButton>
          <IconButton
            label={t("Borrar todo", "Clear all")}
            tip="top"
            className="bare"
            disabled={!strokes}
            onClick={tracer.clear}
          >
            <Eraser size={18} />
          </IconButton>
          {closed ? (
            <button className="trace-go" disabled={!ready} onClick={compare}>
              {ready
                ? t("Comparar con la real", "Compare with the real one")
                : t("Cargando países…", "Loading countries…")}
              <ChevronRight size={16} />
            </button>
          ) : (
            <button className="trace-finish" onClick={tracer.finish}>
              <Spline size={15} /> {t("Terminar en recta", "Finish with a straight line")}
            </button>
          )}
        </div>
      </section>
    </>
  )
}

const W = 240,
  H = 74
function Heights({ mine, real, color }: { mine: number[]; real: number[]; color: string }) {
  const [at, setAt] = useState<number>()
  const top = Math.max(100, ...mine, ...real)
  const low = Math.min(0, ...mine, ...real)
  const x = (i: number) => (i / (mine.length - 1)) * W
  const y = (v: number) => 3 + ((top - v) / (top - low)) * (H - 6)
  const path = (values: number[]) =>
    values.map((v, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1)).join("")
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const t = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width))
    setAt(Math.round(t * (mine.length - 1)))
  }
  const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length
  const row = (values: number[]) =>
    at === undefined ? [mean(values), Math.max(...values)] : [values[at], undefined]
  return (
    <div className="trace-heights">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        onPointerMove={move}
        onPointerDown={move}
        onPointerLeave={() => setAt(undefined)}
        aria-hidden
      >
        <line x1="0" x2={W} y1={y(0)} y2={y(0)} stroke="#c9d5ea38" vectorEffect="non-scaling-stroke" />
        <path d={path(real)} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" />
        <path
          d={path(mine)}
          fill="none"
          stroke="#fff8e8"
          strokeWidth="2"
          strokeDasharray="5 3"
          vectorEffect="non-scaling-stroke"
        />
        {at !== undefined && (
          <line x1={x(at)} x2={x(at)} y1="0" y2={H} stroke="#ffffff90" vectorEffect="non-scaling-stroke" />
        )}
      </svg>
      <table>
        <thead>
          <tr>
            <th scope="col">
              {at === undefined ? t("Altitud", "Height") : t("En ese punto", "At this point")}
            </th>
            <th scope="col">{at === undefined ? t("media", "average") : ""}</th>
            <th scope="col">{at === undefined ? t("máxima", "highest") : ""}</th>
          </tr>
        </thead>
        <tbody>
          {[
            {
              name: t("Tu línea", "Your line"),
              values: mine,
              style: { color: drawnLine } as CSSProperties,
              mine: true,
            },
            { name: t("La real", "The real one"), values: real, style: { color }, mine: false },
          ].map((line) => (
            <tr key={line.name}>
              <th scope="row">
                <span className={"sample short" + (line.mine ? " dashed" : "")} style={line.style} />
                {line.name}
              </th>
              {row(line.values).map((v, i) => (
                <td key={i}>{v === undefined ? "" : metres.format(Math.round(v / 10) * 10) + " m"}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function useStory(border: Border, route: Route, { far }: Comparison) {
  const { record } = useRecord(border.pair)
  return useMemo(() => {
    const reach = Math.max(30, route.gap * 0.07)
    let best: { when: string; name: string; text: string } | undefined,
      closest = reach
    for (const [when, text] of record?.events ?? []) {
      const place = record?.places?.[when]
      if (!place) continue
      const km = angular(place, far.place) * R
      if (km < closest) {
        closest = km
        best = { when, text, name: place.name }
      }
    }
    return best
  }, [record, far, route])
}

export function TraceResult({
  tracer,
  close,
  again,
  library,
  locate,
  border: openBorder,
  share,
  save,
  layout,
}: {
  tracer: Tracer
  close: () => void
  again: () => void
  library: () => void
  locate: (place: Position, km: number) => void
  border: () => void
  share: () => void
  save: () => Promise<void>
  layout: Layout
}) {
  const { route } = tracer
  const { border } = route
  const state = useSyncExternalStore(tracer.subscribe, tracer.snapshot)
  const result = state.result!
  const { panel } = useFreeArea(layout, tracer)
  const [saving, setSaving] = useState(false)
  const story = useStory(border, route, result)
  const kinds = useMemo(() => composition(route), [route])
  const { share: match, far, gains, moved, mine, real } = result
  const country = (code: string) => (border.a.code === code ? border.a : border.b)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  return (
    <article
      ref={panel}
      className="details trace-result glass"
      data-window
      aria-label={t("Resultado del trazado", "Result of your drawing")}
    >
      <div className="sheet-actions">
        <span className="eyebrow">{t("Tu frontera", "Your border")}</span>
        <IconButton label={t("Volver a dibujar", "Draw again")} className="bare" onClick={again}>
          <RotateCcw size={16} />
        </IconButton>
        <IconButton
          label={t("Guardar imagen", "Save image")}
          className="bare"
          disabled={saving}
          onClick={async () => {
            setSaving(true)
            await save()
            if (mounted.current) setSaving(false)
          }}
        >
          {saving ? <LoaderCircle size={16} className="loading-icon" /> : <ImageDown size={17} />}
        </IconButton>
        <Close onClick={close} label={t("Cerrar resultado", "Close result")} />
      </div>
      <div className="sheet-body">
        <h2 className="pair">{border.title}</h2>
        <p className="trace-verdict">{verdict(match)}</p>
        <div className="trace-match">
          <strong>{percent(match)}</strong>
          <span>
            {t("de la frontera real pasa a menos de", "of the real border runs within")}{" "}
            {rounded.format(toleranceOf(route))} {t("km de tu línea.", "km of your line.")}
          </span>
        </div>
        {state.rivalShare !== undefined && (
          <p className="trace-versus">
            <span className="sample short dashed" style={{ color: rivalLine }} />
            {t(
              `La línea de quien te envió el reto coincide en un ${percent(state.rivalShare)}.`,
              `The line drawn by your challenger matches ${percent(state.rivalShare)} of it.`,
            )}
          </p>
        )}
        <button className="takeoff" onClick={share}>
          <Users size={16} />
          {t("Retar a alguien", "Challenge someone")}
          <ChevronRight size={17} />
        </button>

        <h3 className="eyebrow">{t("Tierra que cambiaría de país", "Land that would change hands")}</h3>
        <ul className="trace-gains">
          {gains.map(({ code, km2 }, i) => {
            const places = moved.filter((m) => m.to === code).slice(0, 3)
            return (
              <li key={code}>
                <i style={{ background: gainColors[i] }} />
                <div>
                  <span>
                    {country(code).name} {t("ganaría", "would gain")}
                  </span>
                  <strong>{km2 < 1 ? t("menos de 1 km²", "less than 1 km²") : about(km2, "km²")}</strong>
                  {places.length > 0 && (
                    <small>
                      {t("Con", "Including")} {places.map((m) => m.place.name).join(", ")}.
                    </small>
                  )}
                </div>
              </li>
            )
          })}
        </ul>

        <h3 className="eyebrow">{t("Por qué va por ahí", "Why it runs there")}</h3>
        <p className="prose">{border.note}</p>
        {match < 0.995 && (
          <div className="trace-far">
            <p>
              {t(
                `Donde más os separáis hay ${about(far.km, "km")} entre las dos líneas.`,
                `Where you differ most, the two lines are ${about(far.km, "km")} apart.`,
              )}{" "}
              {reasons[far.type]}
            </p>
            {story && (
              <p className="trace-story">
                <b>{story.when}</b> {story.text}
              </p>
            )}
            <button className="stop-jump" onClick={() => locate(far.place, far.km)}>
              <MapPin size={13} />
              {story ? t("Ver ", "See ") + story.name : t("Ver ese lugar", "See that place")}
              <ChevronRight size={12} />
            </button>
          </div>
        )}

        <h3 className="eyebrow">{t("Tu criterio y el real", "Your reasoning and the real one")}</h3>
        <dl className="trace-criteria">
          <dt>{t("Tú", "You")}</dt>
          <dd>{criteria[criterion(mine)]}.</dd>
          <dt>{t("Real", "Real")}</dt>
          <dd>
            {kinds
              .slice(0, 2)
              .map(({ type, share }) => categories[type].label + " " + percent(share))
              .join(" · ")}
          </dd>
        </dl>
        <Heights mine={mine.heights} real={real.heights} color={categories[kinds[0].type].color} />
        <p className="trace-note">
          {t(
            "Cálculos aproximados sobre los contornos actuales del atlas. El mar y los demás países no cuentan. Tu criterio se deduce de la altura del suelo a ambos lados de la línea.",
            "Approximate calculations based on the atlas’s current outlines. The sea and other countries do not count. Your reasoning is inferred from the height of the ground on either side of the line.",
          )}
          {route.partial &&
            t(
              " Los enclaves y los sectores separados de esta frontera no se comparan.",
              " Enclaves and separate sectors of this border are not compared.",
            )}
        </p>
        <div className="trace-next">
          <button onClick={openBorder}>
            <Waypoints size={16} /> {t("Abrir la ficha de la frontera", "Open the border’s panel")}{" "}
            <ChevronRight size={15} />
          </button>
          <button onClick={library}>
            <PencilLine size={16} /> {t("Elegir otro reto", "Choose another challenge")}{" "}
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
    </article>
  )
}
