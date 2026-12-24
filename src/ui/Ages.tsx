import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react"
import type { ReactNode, RefObject } from "react"
import {
  ChevronRight,
  Clapperboard,
  Crosshair,
  ExternalLink,
  LoaderCircle,
  Pause,
  Play,
  RotateCcw,
  Search,
  SkipForward,
} from "lucide-react"
import { epochByYear, yearLabel } from "../epochs"
import type { Epoch } from "../epochs"
import type { Position } from "../geo"
import type { Viewport } from "../globe/camera"
import type { Globe } from "../globe/engine"
import { number, same, t } from "../i18n"
import type { Snapshot } from "../layers"
import { biography, fetchArchive } from "../time/biography"
import type { Archive, Reign } from "../time/biography"
import { certainty, gap } from "../time/certainty"
import { kinds, happenings } from "../time/events"
import type { Happening } from "../time/events"
import { rasterize, transfers } from "../time/grid"
import { SEAM, fetchLedger, sameSource, years } from "../time/ledger"
import type { Ledger, Subject } from "../time/ledger"
import { lineages } from "../time/lineages"
import type { Age } from "../time/links"
import { Machine, paces } from "../time/machine"
import type { MachineState } from "../time/machine"
import { nameOf } from "../time/names"
import { Close, IconButton } from "./common"
import { maps } from "../time/beats"
import type { LayerState } from "./useLayers"
import { useCentre } from "./Worlds"
import "./ages.css"

/** Two significant figures, because the maps do not give any more. */
function area(thousands: number) {
  const figures = (value: number) => number(value, { maximumSignificantDigits: 2 })
  if (thousands >= 950)
    return t(
      figures(thousands / 1000) + (thousands < 1050 ? " millón de km²" : " millones de km²"),
      figures(thousands / 1000) + " million km²",
    )
  return figures(thousands * 1000) + " km²"
}
const inside = (viewport: { width: number; height: number }, p: { x: number; y: number }) =>
  p.x > viewport.width * 0.3 &&
  p.x < viewport.width * 0.88 &&
  p.y > viewport.height * 0.14 &&
  p.y < viewport.height * 0.7

export type AgesProps = {
  globe: Globe
  state: LayerState
  age?: Age
  open: (age: Age | undefined) => void
  /** Move the clock by hand. */
  change: (date: Epoch) => void
  layout: (area?: Viewport) => void
  /** Called when a person moves the globe. */
  grabbed: RefObject<() => void>
  /** The space bar. */
  toggle: RefObject<() => void>
}

/** The time machine: it dresses the globe and shows the open tool. */
export default function Ages({ globe, state, age, open, change, layout, grabbed, toggle }: AgesProps) {
  const still = globe.rig.reducedMotion
  const [machine] = useState(() => new Machine({ still, width: innerWidth < 800 ? 2048 : 4096 }))
  const film = useSyncExternalStore(machine.subscribe, machine.snapshot)
  const { epoch, overlay, spot, setEpoch, setSpot } = state
  const { ledger } = film
  const mode = age?.mode
  const life = age && "life" in age ? age.life : undefined
  const other = age?.mode === "dates" ? age.other : undefined

  const load = () =>
    fetchLedger()
      .then((ready) => machine.setLedger(ready))
      .catch(() => machine.setLedger())
  useEffect(() => {
    globe.travel(machine)
    void load()
    return () => globe.travel()
  }, [globe, machine])

  useEffect(() => {
    machine.arrive = setEpoch
    machine.pass = ({ lat, lon }) => {
      if (!machine.snapshot().follow) return
      const { rig } = globe
      const p = rig.projection.project(lon, lat, 0)
      // Travel only when the place is out of sight. Constant flights tire.
      if (p.visible && p.facing > 0.55 && inside(rig.projection, p) && rig.pose.range < 13000) return
      globe.fly({ lat, lon, span: 4600 }, 0)
    }
    grabbed.current = () => machine.setFollow(false)
    toggle.current = machine.play
    return () => {
      grabbed.current = toggle.current = () => {}
    }
  })

  useEffect(() => machine.show(epoch, overlay.snapshot, true), [machine, epoch, overlay.snapshot])
  const filmed = mode === "film" ? life : undefined
  const ready = !filmed || !!ledger
  useEffect(() => {
    if (!ready) return
    machine.open(mode, { subject: filmed ? machine.snapshot().ledger?.subject(filmed) : undefined })
    if (mode === "film" && !still) machine.play()
  }, [machine, mode, filmed, ready, still])
  useEffect(() => {
    if (mode === "life") machine.focus(life ? ledger?.subject(life) : undefined)
  }, [machine, mode, life, ledger])
  useEffect(() => {
    if (other) machine.setOther(other)
  }, [machine, other])
  useEffect(
    () => machine.choose(mode === "dates" || mode === "place" ? spot : undefined),
    [machine, mode, spot],
  )

  // In the lives tool, a tap on the map opens the life of that state.
  const tapped = mode === "life" ? overlay.territory : undefined
  useEffect(() => {
    if (!tapped || !ledger || !epoch) return
    const subject = ledger.subjectOf(tapped, epoch.year)
    if (subject) open({ mode: "life", life: subject.id })
    setSpot(undefined)
  }, [tapped, ledger])

  if (!age || !epoch) return null
  const shared = { machine, film, epoch, change, globe }
  return (
    <>
      {age.mode === "dates" && <Curtain machine={machine} left={epoch} right={age.other} />}
      <Panel
        key={age.mode}
        title={titles[age.mode]}
        layout={layout}
        close={() => {
          setSpot(undefined)
          open(undefined)
        }}
      >
        {film.failed && (
          <button className="takeoff" onClick={() => void load()}>
            <RotateCcw size={16} />{" "}
            {t("Falta una parte. Intentarlo otra vez", "Something is missing. Try again")}
          </button>
        )}
        {age.mode === "film" ? (
          <Film
            {...shared}
            all={() => open({ mode: "film" })}
            back={(id) => open({ mode: "life", life: id })}
          />
        ) : age.mode === "place" ? (
          <Spot {...shared} spot={spot} choose={setSpot} life={(id) => open({ mode: "life", life: id })} />
        ) : age.mode === "life" ? (
          <Life
            {...shared}
            id={age.life}
            choose={(id) => open({ mode: "life", life: id })}
            play={(id) => open({ mode: "film", life: id })}
          />
        ) : (
          <Dates
            {...shared}
            left={epoch}
            right={age.other}
            map={overlay.snapshot}
            before={spot ? overlay.territory : undefined}
            spot={spot}
            set={(a, b) => {
              if (a !== epoch) change(a)
              open({ mode: "dates", other: b })
            }}
          />
        )}
      </Panel>
    </>
  )
}

const titles = {
  film: t("La película de los siglos", "The film of the centuries"),
  place: t("Quién mandó aquí", "Who ruled here"),
  life: t("Vidas de los estados", "The lives of states"),
  dates: t("Dos fechas, un mapa", "Two dates, one map"),
}

function Panel({
  title,
  close,
  layout,
  children,
}: {
  title: string
  close: () => void
  layout: (area?: Viewport) => void
  children: ReactNode
}) {
  const panel = useRef<HTMLElement>(null)
  useCentre(panel, layout)
  return (
    <article ref={panel} className="details realm-panel age-panel glass" data-window aria-label={title}>
      <div className="sheet-actions">
        <span className="eyebrow">{title}</span>
        <Close label={t("Cerrar esta herramienta", "Close this tool")} onClick={close} />
      </div>
      <div className="sheet-body">{children}</div>
    </article>
  )
}

type Shared = {
  machine: Machine
  film: MachineState
  epoch: Epoch
  change: (date: Epoch) => void
  globe: Globe
}

/** Which map is on the globe, and how far to believe it. */
function Trust({ year, children }: { year: number; children?: ReactNode }) {
  const { level, label, text } = certainty(year)
  return (
    <details className="age-trust">
      <summary>
        <span className="age-level" aria-hidden>
          {[1, 2, 3].map((step) => (
            <i key={step} className={step <= level ? "on" : ""} />
          ))}
        </span>
        <span>
          {t("Mapa de ", "Map of ")}
          {yearLabel(year)} · <b>{label}</b>
        </span>
        <ChevronRight size={14} aria-hidden />
      </summary>
      <p>{text}</p>
      {children}
    </details>
  )
}

function Credits() {
  return (
    <p className="trace-note">
      {t("Mapas hasta 1871 de ", "Maps up to 1871 by ")}
      <a href="https://github.com/aourednik/historical-basemaps" target="_blank" rel="noopener noreferrer">
        {same("A. Ourednik")}
      </a>
      {t(
        " (GPL 3.0). Mapas desde 1900 de Schvitz y otros, ",
        " (GPL 3.0). Maps from 1900 by Schvitz et al., ",
      )}
      <a href="https://icr.ethz.ch/data/cshapes/" target="_blank" rel="noopener noreferrer">
        {same("CShapes 2.0")}
      </a>
      {t(
        " (CC BY-NC-SA 4.0, sin uso comercial). Las superficies están medidas por Orbe sobre esos mapas y son aproximadas.",
        " (CC BY-NC-SA 4.0, non-commercial). Orbe measured the areas on those maps, and they are approximate.",
      )}
    </p>
  )
}

function Event({ event, look, brief }: { event: Happening; look: (e: Happening) => void; brief?: boolean }) {
  const { label, color } = kinds[event.kind]
  return (
    <div className="age-event" style={{ borderColor: color }}>
      <span className="age-date">
        {event.date} · {label}
      </span>
      <strong>{event.title}</strong>
      {!brief && <p>{event.text}</p>}
      <div>
        <button onClick={() => look(event)}>
          <Crosshair size={13} /> {t("Ver dónde", "See where")}
        </button>
        <a
          href={event.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t("Fuente de «", "Source for “") + event.title + t("», en inglés", "”")}
        >
          {t("Fuente", "Source")} <ExternalLink size={12} />
        </a>
      </div>
    </div>
  )
}
const lookAt = (globe: Globe) => (place: Position) => globe.fly({ ...place, span: 2600 }, 0)

/** The clock changes many times a second, so it writes to the page itself. */
function Clock({ machine }: { machine: Machine }) {
  const year = useRef<HTMLElement>(null),
    bar = useRef<HTMLElement>(null),
    since = useRef<HTMLParagraphElement>(null)
  useLayoutEffect(() => {
    const draw = () => {
      const now = machine.year()
      const map = machine.mapYear()
      if (year.current) year.current.textContent = yearLabel(now)
      if (since.current) since.current.textContent = gap(map, now)
      bar.current?.style.setProperty("width", machine.progress() * 100 + "%")
    }
    draw()
    const stops = [machine.watch(draw), machine.subscribe(draw)]
    return () => stops.forEach((stop) => stop())
  }, [machine])
  return (
    <div className="age-clock">
      <strong ref={year} />
      <div className="age-progress" aria-hidden>
        <i ref={bar} />
      </div>
      <p ref={since} />
    </div>
  )
}

function Film({
  machine,
  film,
  epoch,
  globe,
  all,
  back,
}: Shared & { all: () => void; back: (life: string) => void }) {
  const { playing, waiting, ended, pace, follow, recent, subject } = film
  const [current, ...older] = recent
  return (
    <>
      {subject && (
        <p className="age-subject">
          <i style={{ background: subject.colour }} />
          <button onClick={() => back(subject.id)}>{subject.title}</button>
          <button onClick={all}>{t("Ver todo el mundo", "See the whole world")}</button>
        </p>
      )}
      <div className="age-top">
        <Clock machine={machine} />
        <div className="age-play">
          <button className="takeoff" onClick={machine.play} aria-pressed={playing}>
            {playing ? <Pause size={17} /> : ended ? <RotateCcw size={16} /> : <Play size={17} />}
            {playing
              ? t("Pausar", "Pause")
              : ended
                ? t("Empezar de nuevo", "Start again")
                : t("Reproducir", "Play")}
          </button>
          <IconButton
            label={t("Pasar a lo siguiente", "Go to the next moment")}
            tip="top"
            className="bare"
            disabled={ended}
            onClick={machine.skip}
          >
            <SkipForward size={18} />
          </IconButton>
        </div>
      </div>
      <div aria-live="polite">
        {current ? (
          <Event event={current} look={lookAt(globe)} />
        ) : (
          <p className="prose age-story">{epoch.story}</p>
        )}
      </div>
      <div className="mode-selector" role="group" aria-label={t("Velocidad", "Speed")}>
        {paces.map(({ label }, i) => (
          <button key={label} aria-pressed={pace === i} onClick={() => machine.setPace(i)}>
            {label}
          </button>
        ))}
      </div>
      <label className="age-follow">
        <input
          type="checkbox"
          checked={follow}
          onChange={(e) => machine.setFollow(e.currentTarget.checked)}
        />
        {t("Mover el globo hasta cada suceso", "Move the globe to each event")}
      </label>
      {waiting && (
        <p className="age-wait" role="status">
          <LoaderCircle size={14} className="loading-icon" />{" "}
          {t("El reloj espera al mapa siguiente.", "The clock is waiting for the next map.")}
        </p>
      )}
      {older.length > 0 && (
        <>
          <h3 className="eyebrow">{t("Acaba de pasar", "Just before")}</h3>
          <ul className="age-list">
            {older.slice(0, 3).map((event) => (
              <li key={event.id}>
                <button onClick={() => lookAt(globe)(event)}>
                  <i style={{ background: kinds[event.kind].color }} />
                  <span>
                    <strong>{event.title}</strong>
                    {event.date}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <Trust year={epoch.year}>
        <p>
          {t(
            "La película tiene 45 mapas. El reloj corre entre ellos, pero las fronteras solo cambian cuando llega un mapa nuevo. Orbe no dibuja formas intermedias porque nadie las ha documentado aquí.",
            "The film has 45 maps. The clock runs between them, but borders change only when a new map arrives. Orbe draws no shapes in between, because no source here records them.",
          )}
        </p>
      </Trust>
      <Credits />
    </>
  )
}

const places: [name: string, lat: number, lon: number][] = [
  [t("Jerusalén", "Jerusalem"), 31.78, 35.23],
  [t("Estambul", "Istanbul"), 41.03, 28.94],
  [t("Granada", "Granada"), 37.18, -3.6],
  [t("Estrasburgo", "Strasbourg"), 48.57, 7.7],
  [t("Leópolis", "Lviv"), 49.84, 24.03],
  [t("Crimea", "Crimea"), 45.2, 34.3],
  [t("Sarajevo", "Sarajevo"), 43.86, 18.41],
  [t("Samarcanda", "Samarkand"), 39.65, 66.97],
  [t("Delhi", "Delhi"), 28.61, 77.21],
  [t("Cuzco", "Cusco"), -13.53, -71.97],
]
const near = (a: Position, [, lat, lon]: (typeof places)[number]) =>
  Math.abs(a.lat - lat) < 0.01 && Math.abs(a.lon - lon) < 0.01

function Spot({
  film: { ledger },
  epoch,
  change,
  globe,
  spot,
  choose,
  life,
}: Shared & { spot?: Position; choose: (place: Position) => void; life: (id: string) => void }) {
  const [archive, setArchive] = useState<Archive>()
  const [share, setShare] = useState(0)
  const [failed, setFailed] = useState(false)
  const [reigns, setReigns] = useState<Reign[]>()
  const wanted = !!spot
  useEffect(() => {
    if (!wanted || archive || failed) return
    let mounted = true
    fetchArchive((n) => mounted && setShare(n))
      .then((all) => mounted && setArchive(all))
      .catch(() => mounted && setFailed(true))
    return () => {
      mounted = false
    }
  }, [wanted, archive, failed])
  useEffect(() => {
    if (!spot || !archive) return
    // Leave the page time to show the new place before the search.
    const timer = setTimeout(() => setReigns(biography(archive, spot)), 30)
    return () => clearTimeout(timer)
  }, [spot, archive])
  const known = spot && places.find((p) => near(spot, p))
  const named = reigns?.filter((r) => r.name)
  const now = reigns?.find((r) => epoch.year >= r.from && epoch.year <= r.to)
  const suggestions = (
    <div className="age-places">
      {places.map((place) => (
        <button
          key={place[0]}
          aria-pressed={!!spot && near(spot, place)}
          onClick={() => {
            choose({ lat: place[1], lon: place[2] })
            globe.fly({ lat: place[1], lon: place[2], span: 2600 }, 0)
          }}
        >
          {place[0]}
        </button>
      ))}
    </div>
  )
  if (!spot)
    return (
      <>
        <h2>{t("Toca cualquier punto de tierra", "Select any point on land")}</h2>
        <p className="prose">
          {t(
            "Verás todos los estados y pueblos que aparecen en ese lugar en 45 mapas, desde el año 500 a. C. hasta 2019.",
            "You will see every state and people shown at that spot on 45 maps, from 500 BC to 2019.",
          )}
        </p>
        <h3 className="eyebrow">{t("Lugares con muchas vidas", "Places with many lives")}</h3>
        {suggestions}
        <p className="trace-note">
          {t(
            "La primera búsqueda descarga unos 7 MB de mapas.",
            "The first search downloads about 7 MB of maps.",
          )}
        </p>
      </>
    )
  const coordinates = [spot.lat, spot.lon].map((v) => number(v, { maximumFractionDigits: 2 })).join(" · ")
  return (
    <>
      <h2>{known?.[0] ?? t("Este punto", "This spot")}</h2>
      <p className="age-under">{coordinates}</p>
      {failed ? (
        <button className="takeoff" onClick={() => setFailed(false)}>
          <RotateCcw size={16} /> {t("Cargar los mapas otra vez", "Load the maps again")}
        </button>
      ) : !archive || !reigns ? (
        <div className="age-wait" role="status">
          {t("Reuniendo 45 mapas…", "Gathering 45 maps…")}
          <div className="age-progress">
            <i style={{ width: share * 100 + "%" }} />
          </div>
        </div>
      ) : (
        <>
          <p className="prose">
            {named!.length === 0
              ? t("Ningún mapa asigna este punto a nadie.", "No map assigns this spot to anyone.")
              : t(
                  `${new Set(named!.map((r) => r.name)).size} nombres distintos en 45 mapas.`,
                  `${new Set(named!.map((r) => r.name)).size} different names on 45 maps.`,
                )}
          </p>
          <ol className="age-reigns">
            {reigns.map((reign, i) => {
              const colour = reign.name && ledger ? ledger.tint(reign.name, reign.from) : "#6d7787"
              const id = reign.name && ledger?.subjectOf(reign.name, reign.from)?.id
              const last = reigns[i - 1]
              return (
                <li key={reign.from} aria-current={reign === now || undefined}>
                  {last && (
                    <details className="age-between">
                      <summary>
                        {t("Cambia entre ", "Changes between ")}
                        {yearLabel(last.to)}
                        {t(" y ", " and ")}
                        {yearLabel(reign.from)}
                        {reign.before.length > 0 &&
                          t(` · ${reign.before.length} `, ` · ${reign.before.length} `) +
                            (reign.before.length === 1 ? t("suceso", "event") : t("sucesos", "events"))}
                      </summary>
                      {reign.before.length ? (
                        reign.before.map((event) => (
                          <Event key={event.id} event={event} look={lookAt(globe)} brief />
                        ))
                      ) : (
                        <p>
                          {t(
                            "Los mapas no dicen el año exacto y Orbe no tiene ningún suceso que lo explique.",
                            "The maps do not give the exact year, and Orbe has no event that explains it.",
                          )}
                        </p>
                      )}
                    </details>
                  )}
                  <div className="age-reign">
                    <i style={{ background: colour }} />
                    <button onClick={() => change(epochByYear.get(reign.from)!)}>
                      <strong>
                        {reign.name
                          ? nameOf(reign.name)
                          : t("Sin territorio registrado", "No territory recorded")}
                      </strong>
                      <span>
                        {reign.maps === 1
                          ? t("Solo en el mapa de ", "Only on the map of ") + yearLabel(reign.from)
                          : t(
                              `Mapas de ${yearLabel(reign.from)} a ${yearLabel(reign.to)}`,
                              `Maps from ${yearLabel(reign.from)} to ${yearLabel(reign.to)}`,
                            )}
                      </span>
                    </button>
                    {id && (
                      <IconButton
                        label={t("Seguir la vida de ", "Follow the life of ") + nameOf(reign.name!)}
                        tip="none"
                        className="bare"
                        onClick={() => life(id)}
                      >
                        <ChevronRight size={16} />
                      </IconButton>
                    )}
                  </div>
                </li>
              )
            })}
          </ol>
          <p className="trace-note">
            {t(
              "Un nombre significa que el mapa lo dibuja aquí, no que lo gobernara todo el tiempo. Cerca de una frontera antigua, el punto puede caer en el lado equivocado. Los sucesos nombran a alguno de los dos estados y ayudan a entender la época, pero no demuestran por sí solos el cambio en este punto.",
              "A name means that the map draws it here, not that it ruled all the time. Close to an old border, the spot may fall on the wrong side. The events name one of the two states and help to understand the period, but on their own they do not prove the change at this spot.",
            )}
          </p>
        </>
      )}
      <h3 className="eyebrow">{t("Otros lugares", "Other places")}</h3>
      {suggestions}
      <Credits />
    </>
  )
}

function Life({
  film: { ledger, subject },
  epoch,
  change,
  globe,
  id,
  choose,
  play,
}: Shared & { id?: string; choose: (id?: string) => void; play: (id: string) => void }) {
  const [text, setText] = useState("")
  if (id && ledger && !ledger.subject(id))
    return (
      <>
        <p className="prose">{t("Ese estado no aparece en los mapas.", "That state is not on the maps.")}</p>
        <button className="takeoff" onClick={() => choose()}>
          {t("Ver todas las vidas", "See every life")}
        </button>
      </>
    )
  if (id && subject && ledger)
    return <Portrait key={id} {...{ ledger, subject, epoch, change, globe, choose, play }} />
  const found = text.trim() && ledger ? ledger.search(text) : undefined
  return (
    <>
      <h2>{t("Los estados también nacen y mueren", "States are born and die too")}</h2>
      <p className="prose">
        {t(
          "Toca uno en el mapa, búscalo o elige una de estas vidas.",
          "Select one on the map, search for it or choose one of these lives.",
        )}
      </p>
      <label className="age-search">
        <Search size={15} aria-hidden />
        <input
          type="search"
          value={text}
          placeholder={t("Venecia, Songhai, Persia…", "Venice, Songhai, Persia…")}
          aria-label={t("Buscar un estado", "Search for a state")}
          onChange={(e) => setText(e.currentTarget.value)}
        />
      </label>
      <ul className="age-list">
        {(found ?? lineages).map(({ id: key, title, colour }) => (
          <li key={key}>
            <button onClick={() => choose(key)}>
              <i style={{ background: colour }} />
              <span>
                <strong>{title}</strong>
                {ledger && lifespan(ledger, key)}
              </span>
              <ChevronRight size={15} aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      {found?.length === 0 && (
        <p className="prose">{t("Ningún mapa usa ese nombre.", "No map uses that name.")}</p>
      )}
      <Credits />
    </>
  )
}
function lifespan(ledger: Ledger, id: string) {
  const subject = ledger.subject(id)
  const moments = subject ? ledger.moments(subject) : []
  if (!moments.length) return null
  const [first, last] = [moments[0], moments.at(-1)!].map((m) => yearLabel(m.year))
  return first === last
    ? t("Solo en el mapa de ", "Only on the map of ") + first
    : t(`Mapas de ${first} a ${last}`, `Maps from ${first} to ${last}`)
}

function Portrait({
  ledger,
  subject,
  epoch,
  change,
  globe,
  choose,
  play,
}: {
  ledger: Ledger
  subject: Subject
  epoch: Epoch
  change: (date: Epoch) => void
  globe: Globe
  choose: (id?: string) => void
  play: (id: string) => void
}) {
  const moments = ledger.moments(subject)
  const total = (m: (typeof moments)[number]) => m.own + m.colonies
  const peak = moments.reduce((a, b) => (total(b) > total(a) ? b : a))
  const colonies = moments.some((m) => m.colonies)
  const [hover, setHover] = useState<number>()
  const from = years.indexOf(moments[0].year),
    to = years.indexOf(moments.at(-1)!.year)
  const columns = years.slice(from, to + 1)
  const byYear = new Map(moments.map((m) => [m.year, m]))
  const shown = hover ?? epoch.year
  const now = byYear.get(shown)
  const changes = ledger.exchanges(subject).reverse()
  const names = new Set(subject.lineage?.names.map((s) => s.name) ?? [subject.id])
  const events = happenings.filter((e) => e.states.some((s) => names.has(s)))
  const largest = () =>
    ledger
      .on(epoch.year)
      .filter((m) => ledger.belongs(subject, m.name, epoch.year) && m.lon !== undefined)
      .sort((a, b) => b.area - a.area)[0]
  const locate = () => {
    const mark = largest()
    if (mark) globe.fly({ lon: mark.lon!, lat: mark.lat!, span: Math.max(1500, mark.room * 6) }, 0)
  }
  const placed = useRef(false)
  useEffect(() => {
    if (placed.current) return
    // A life that is not on the open map starts at its largest one.
    if (!byYear.has(epoch.year)) return change(epochByYear.get(peak.year)!)
    placed.current = true
    const mark = largest()
    const p = mark && globe.rig.projection.project(mark.lon!, mark.lat!, 0)
    const { focal, range } = globe.rig.projection
    const small = !!mark && (mark.room * focal) / range < 22
    if (p && (small || !p.visible || p.facing < 0.5)) locate()
  }, [epoch])
  return (
    <>
      <h2>{subject.title}</h2>
      {subject.lineage ? (
        <p className="prose">{subject.lineage.intro}</p>
      ) : (
        <p className="prose">{lifespan(ledger, subject.id)}.</p>
      )}
      <div className="age-play">
        <button className="takeoff" onClick={() => play(subject.id)}>
          <Clapperboard size={16} /> {t("Ver su vida en película", "Watch its life as a film")}
        </button>
        <IconButton
          label={t("Buscarlo en el globo", "Find it on the globe")}
          tip="top"
          className="bare"
          disabled={!byYear.has(epoch.year)}
          onClick={locate}
        >
          <Crosshair size={18} />
        </IconButton>
      </div>
      <h3 className="eyebrow">{t("Cuánta tierra tuvo", "How much land it had")}</h3>
      <p className="age-value" role="status">
        <b>{yearLabel(shown)}</b>{" "}
        {now
          ? "≈ " +
            area(total(now)) +
            (now.colonies
              ? t(
                  `, de ellos ${area(now.colonies)} en colonias`,
                  `, of which ${area(now.colonies)} in colonies`,
                )
              : "")
          : t("No está en este mapa.", "It is not on this map.")}
      </p>
      <div className="age-chart" onPointerLeave={() => setHover(undefined)}>
        {columns.map((year, i) => {
          const m = byYear.get(year)
          return (
            <button
              key={year}
              className={i && !sameSource(columns[i - 1], year) ? "seam" : undefined}
              aria-pressed={year === epoch.year}
              aria-label={
                yearLabel(year) + ": " + (m ? area(total(m)) : t("no aparece", "it does not appear"))
              }
              onPointerEnter={() => setHover(year)}
              onFocus={() => setHover(year)}
              onBlur={() => setHover(undefined)}
              onClick={() => change(epochByYear.get(year)!)}
            >
              {m && (
                <span style={{ height: Math.max(2, (total(m) / total(peak)) * 100) + "%" }}>
                  {m.colonies > 0 && (
                    <i style={{ background: subject.colour, opacity: 0.45, flexGrow: m.colonies }} />
                  )}
                  {m.own > 0 && <i style={{ background: subject.colour, flexGrow: m.own }} />}
                </span>
              )}
            </button>
          )
        })}
      </div>
      <div className="age-axis">
        <span>{yearLabel(columns[0])}</span>
        <span>
          {t("Máximo ", "Peak ")}
          {yearLabel(peak.year)}
        </span>
        <span>{yearLabel(columns.at(-1)!)}</span>
      </div>
      {colonies && (
        <p className="age-key">
          <span>
            <i style={{ background: subject.colour }} /> {t("Territorio propio", "Own territory")}
          </span>
          <span>
            <i style={{ background: subject.colour, opacity: 0.45 }} />{" "}
            {t("Colonias, protectorados y mandatos", "Colonies, protectorates and mandates")}
          </span>
        </p>
      )}
      <p className="trace-note">
        {t(
          "Cada barra es un mapa. No hay la misma distancia en años entre una y otra.",
          "Each bar is one map. The number of years between bars varies.",
        )}
        {columns[0] < SEAM &&
          columns.at(-1)! >= SEAM &&
          t(
            " El hueco entre 1871 y 1900 separa dos colecciones de mapas que no se pueden comparar con exactitud.",
            " The gap between 1871 and 1900 separates two collections of maps that cannot be compared exactly.",
          )}
      </p>
      {changes.length > 0 && (
        <>
          <h3 className="eyebrow">{t("Qué ganó y qué perdió", "What it won and lost")}</h3>
          {changes.map(({ from: a, to: b, gained, lost }) => (
            <details key={b} className="age-change">
              <summary>
                <span>
                  {yearLabel(a)} → {yearLabel(b)}
                </span>
                <span>
                  {gained.length > 0 && "+" + area(sum(gained))}
                  {gained.length > 0 && lost.length > 0 && " · "}
                  {lost.length > 0 && "−" + area(sum(lost))}
                </span>
              </summary>
              <Flows label={t("Tierra que gana", "Land gained")} list={gained} from />
              <Flows label={t("Tierra que pierde", "Land lost")} list={lost} />
              <button onClick={() => change(epochByYear.get(b)!)}>
                {t("Ver el mapa de ", "See the map of ") + yearLabel(b)}
              </button>
            </details>
          ))}
        </>
      )}
      {events.length > 0 && (
        <>
          <h3 className="eyebrow">{t("Lo que le pasó", "What happened to it")}</h3>
          {events.map((event) => (
            <Event key={event.id} event={event} look={lookAt(globe)} />
          ))}
        </>
      )}
      <p className="trace-note">
        {subject.lineage
          ? t(
              "Unir varios nombres en una sola vida es una lectura de Orbe, no un hecho. Otros historiadores cortarían en sitios distintos.",
              "Joining several names into one life is Orbe’s reading, not a fact. Other historians would cut it in different places.",
            )
          : t(
              "Esta vida sigue un solo nombre tal como lo escriben los mapas.",
              "This life follows a single name as the maps write it.",
            )}{" "}
        {t(
          "Entre dos mapas, un cambio puede ser una conquista o solo una corrección del dibujo.",
          "Between two maps, a change may be a conquest or just a correction of the drawing.",
        )}
      </p>
      <Trust year={epoch.year} />
      <button className="age-more" onClick={() => choose()}>
        {t("Ver todas las vidas", "See every life")}
      </button>
      <Credits />
    </>
  )
}
const sum = (list: [string, number][]) => list.reduce((n, [, value]) => n + value, 0)

function Flows({ label, list, from }: { label: string; list: [string, number][]; from?: boolean }) {
  if (!list.length) return null
  const top = [...list].sort((a, b) => b[1] - a[1]).slice(0, 6)
  return (
    <>
      <h4>{label}</h4>
      <ul>
        {top.map(([name, value]) => (
          <li key={name}>
            <span>
              {name
                ? nameOf(name)
                : from
                  ? t("Tierra sin dueño en el mapa anterior", "Land with no owner on the earlier map")
                  : t("Tierra sin dueño en el mapa nuevo", "Land with no owner on the new map")}
            </span>
            <span>{area(value)}</span>
          </li>
        ))}
      </ul>
    </>
  )
}

const pairs: [number, number, string][] = [
  [1914, 1919, t("Caen cuatro imperios", "Four empires fall")],
  [1938, 1945, t("La Segunda Guerra Mundial", "The Second World War")],
  [1989, 1991, t("Acaba la Unión Soviética", "The Soviet Union ends")],
  [1945, 1960, t("África empieza a independizarse", "Africa begins to become independent")],
  [1492, 1600, t("Europa llega a América", "Europe reaches the Americas")],
  [200, 500, t("Roma se rompe", "Rome breaks up")],
]

function Dates({
  film: { otherMap, ruler, ledger },
  left,
  right,
  map,
  before,
  spot,
  set,
}: Shared & {
  left: Epoch
  right: Epoch
  map?: Snapshot
  before?: string
  spot?: Position
  set: (left: Epoch, right: Epoch) => void
}) {
  const [flows, setFlows] = useState<[string, string, number][]>()
  useEffect(() => {
    setFlows(undefined)
    if (!ledger || !map || !otherMap || map.year !== left.year || otherMap.year !== right.year) return
    // Measuring takes a moment, so let the maps appear first.
    const timer = setTimeout(() => {
      const [a, b] = [map, otherMap].map((m) => rasterize(m.areas))
      // A new name for the same state is not a change of hands.
      const moved = transfers(a, b).filter(
        ([x, y]) => x && y && ledger.subjectOf(x, left.year)?.id !== ledger.subjectOf(y, right.year)?.id,
      )
      setFlows(moved.slice(0, 10))
    }, 250)
    return () => clearTimeout(timer)
  }, [ledger, map, otherMap, left, right])
  const select = (value: Epoch, label: string, go: (epoch: Epoch) => void) => (
    <label className="age-pick">
      <span>{label}</span>
      <select
        aria-label={label}
        value={value.year}
        onChange={(e) => go(epochByYear.get(Number(e.currentTarget.value))!)}
      >
        {maps.map((m) => (
          <option key={m.year} value={m.year}>
            {yearLabel(m.year)}
          </option>
        ))}
      </select>
    </label>
  )
  const none = t("Sin territorio registrado", "No territory recorded")
  return (
    <>
      <div className="age-picks">
        {select(left, t("A la izquierda", "On the left"), (e) => set(e, right))}
        {select(right, t("A la derecha", "On the right"), (e) => set(left, e))}
      </div>
      <p className="prose">
        {t(
          "Arrastra la línea del mapa para pasar de una fecha a la otra.",
          "Drag the line on the map to move from one date to the other.",
        )}
      </p>
      {!sameSource(left.year, right.year) && (
        <p className="age-warn">
          {t(
            "Cada fecha viene de una colección distinta. Una línea puede moverse porque cambió la frontera o porque la dibujó otra persona.",
            "Each date comes from a different collection. A line may move because the border changed or because someone else drew it.",
          )}
        </p>
      )}
      {spot && (
        <div className="age-spot" role="status">
          <h3 className="eyebrow">{t("En el punto elegido", "At the chosen spot")}</h3>
          <p>
            <b>{yearLabel(left.year)}</b> {before ? nameOf(before) : none}
          </p>
          <p>
            <b>{yearLabel(right.year)}</b> {ruler ? nameOf(ruler) : none}
          </p>
        </div>
      )}
      <h3 className="eyebrow">{t("Los mayores cambios", "The biggest changes")}</h3>
      {left === right ? (
        <p className="prose">{t("Elige dos fechas distintas.", "Choose two different dates.")}</p>
      ) : !flows ? (
        <p className="age-wait" role="status">
          <LoaderCircle size={14} className="loading-icon" />{" "}
          {t("Midiendo los mapas…", "Measuring the maps…")}
        </p>
      ) : (
        <ol className="age-flows">
          {flows.map(([a, b, value]) => (
            <li key={a + "|" + b}>
              <span>
                {nameOf(a)} → <b>{nameOf(b)}</b>
              </span>
              <span>{area(value / 1000)}</span>
            </li>
          ))}
        </ol>
      )}
      <h3 className="eyebrow">{t("Para empezar", "To begin with")}</h3>
      <ul className="age-list">
        {pairs.map(([a, b, title]) => (
          <li key={a}>
            <button onClick={() => set(epochByYear.get(a)!, epochByYear.get(b)!)}>
              <span>
                <strong>{title}</strong>
                {yearLabel(a)} · {yearLabel(b)}
              </span>
              <ChevronRight size={15} aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      <Trust year={left.year} />
      <Trust year={right.year} />
      <Credits />
    </>
  )
}

/** The line between the two dates. It works with a finger and with keys. */
function Curtain({ machine, left, right }: { machine: Machine; left: Epoch; right: Epoch }) {
  const line = useRef<HTMLDivElement>(null)
  const [share, setShare] = useState(() => Math.round(machine.split() * 100))
  const move = (value: number) => {
    machine.setSplit(value)
    setShare(Math.round(machine.split() * 100))
  }
  return (
    <div
      ref={line}
      className="age-curtain"
      style={{ left: share + "%" }}
      role="slider"
      tabIndex={0}
      aria-label={t("Línea entre las dos fechas", "Line between the two dates")}
      aria-orientation="horizontal"
      aria-valuemin={2}
      aria-valuemax={98}
      aria-valuenow={share}
      aria-valuetext={t(`${share} % para ${yearLabel(left.year)}`, `${share}% for ${yearLabel(left.year)}`)}
      onKeyDown={(e) => {
        const step = { ArrowLeft: -0.03, ArrowRight: 0.03 }[e.key]
        if (!step) return
        e.preventDefault()
        e.stopPropagation()
        move(machine.split() + step)
      }}
      onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e.clientX / innerWidth)
      }}
    >
      <span>{yearLabel(left.year)}</span>
      <i aria-hidden />
      <span>{yearLabel(right.year)}</span>
    </div>
  )
}
