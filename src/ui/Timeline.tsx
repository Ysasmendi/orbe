import { useState } from "react"
import type { ReactNode } from "react"
import { BookOpen, ChevronDown, ChevronLeft, ChevronRight, ExternalLink, Link2 } from "lucide-react"
import { epochs, epochById, usEpochs, yearLabel, mapId } from "../epochs"
import type { Epoch } from "../epochs"
import type { LayerState } from "./useLayers"
import { Close, IconButton } from "./common"
import { thirteen } from "../stories/america"
import { stories } from "../stories/index"
import type { Scene } from "../stories/model"
import type { Place } from "../geo"
import { nameOf } from "../time/names"

const series = [
  { title: "Antigüedad", maps: epochs.filter((e) => e.year && e.year < 500) },
  { title: "Edad Media", maps: epochs.filter((e) => e.year >= 500 && e.year < 1492) },
  { title: "Edad Moderna", maps: epochs.filter((e) => e.year >= 1492 && e.year < 1800) },
  { title: "Edad Contemporánea", maps: epochs.filter((e) => e.year >= 1800 || !e.year) },
  { title: "EE. UU. · Estados y territorios", maps: usEpochs },
]
const marks = {
  world: [
    [-500, 800, 1492, 1815, 0],
    [100, 1945],
    [-100, 400, 1200, 1650, 1919, 1989],
  ],
  us: [
    [1783, 1803, 1838, 1848, 1869],
    [1820, 1854],
    [1787, 1845],
  ],
}
function milestone(epoch: Epoch) {
  const scale = epoch.regional ? marks.us : marks.world
  return scale.findIndex((group) => group.includes(epoch.year))
}

function Context({ epoch, go }: { epoch: Epoch; go?: (scene: Scene) => void }) {
  const regional = epoch.regional,
    early = epoch.year < 1886
  const source = regional
    ? "https://digital.newberry.org/ahcb/downloads/united_states.html"
    : early
      ? "https://github.com/aourednik/historical-basemaps"
      : "https://icr.ethz.ch/data/cshapes/"
  return (
    <div className="era-text">
      <p>{epoch.story}</p>
      {epoch.year !== 0 && (
        <p>
          {regional
            ? "Divisiones administrativas de EE. UU. a 31 de diciembre. Algunas reclamaciones se solapan. Esta serie no recoge los territorios de las naciones indígenas."
            : early
              ? "Reconstrucción con vacíos. Incluye pueblos y regiones culturales con límites aproximados. Las áreas pueden solaparse o agrupar varias comunidades."
              : "Estados y dependencias según el catálogo, con límites generalizados a fecha de " +
                (epoch.year === 1914 ? "1 de junio." : "31 de diciembre.")}{" "}
          <a href={source} target="_blank" rel="noopener noreferrer">
            {regional
              ? "Newberry Library · Atlas of Historical County Boundaries"
              : early
                ? "A. Ourednik · Historical Basemaps"
                : "Schvitz et al. · CShapes 2.0"}{" "}
            <ExternalLink size={12} />
          </a>
        </p>
      )}
      {go && (
        <div className="era-links">
          {stories.map((book) => {
            const index = book.stops.reduce(
              (best, s, i) =>
                s.map === epoch &&
                (best === -1 || Math.abs(s.year - epoch.year) < Math.abs(book.stops[best].year - epoch.year))
                  ? i
                  : best,
              -1,
            )
            if (index < 0) return null
            return (
              <button key={book.id} onClick={() => go({ book, index })}>
                <BookOpen size={14} />
                {book.title} · {book.stops[index].place}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

export function Timeline({
  state,
  change,
  close,
  copy,
  locate,
  story,
  tools,
}: {
  state: LayerState
  change: (e: Epoch) => void
  close: () => void
  copy: () => void
  locate: (place: Place) => void
  story: (scene: Scene) => void
  tools?: ReactNode
}) {
  const [reading, read] = useState(false)
  const epoch = state.epoch!
  const dates = epoch.regional ? usEpochs : epochs
  const idx = dates.indexOf(epoch)
  const loading = !!epoch.year && !state.overlay.snapshot
  const label = yearLabel(epoch.year)
  const { territory } = state.overlay
  const name = territory && nameOf(territory)
  return (
    <section
      className="time-machine glass"
      data-window
      aria-label="Fronteras a través del tiempo"
      data-territory={!!state.spot || (loading && state.error) || undefined}
    >
      <div className="time-title">
        <label className="map-select">
          <strong className={epoch.year && epoch.year < 1000 ? "long-year" : ""}>{label}</strong>
          <ChevronDown size={16} aria-hidden />
          <select
            aria-label="Elegir mapa y fecha"
            value={mapId(epoch)}
            onChange={(e) => change(epochById.get(e.currentTarget.value)!)}
          >
            {series.map(({ title, maps }) => (
              <optgroup label={title} key={title}>
                {maps.map((d) => (
                  <option key={mapId(d)} value={mapId(d)}>
                    {yearLabel(d.year)} · {d.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <button className="era-title" aria-expanded={reading} onClick={() => read(!reading)}>
          <span>{epoch.name}</span>
          <small>
            {epoch.regional && "EE. UU. · "}
            {reading ? "Ocultar contexto" : "Contexto y fuente"}
          </small>
        </button>
        {epoch.year !== 0 && (
          <button
            className="compare"
            aria-pressed={state.compare}
            onClick={() => state.setCompare(!state.compare)}
            aria-label="Comparar con las fronteras actuales"
          >
            <i />
            Comparar <span>con hoy</span>
          </button>
        )}
        <IconButton label="Copiar enlace histórico" tip="top" className="bare share-time" onClick={copy}>
          <Link2 size={16} />
        </IconButton>
        <Close label="Salir del mapa histórico" onClick={close} />
      </div>
      {reading && (
        <Context
          epoch={epoch}
          go={
            state.scene
              ? undefined
              : (s) => {
                  read(false)
                  story(s)
                }
          }
        />
      )}
      {epoch.regional && epoch.year === 1783 && (
        <label className="thirteen-select">
          <span>
            {thirteen.find(([name]) => name === state.overlay.territory)?.[0] ?? "Explorar los trece estados"}
          </span>
          <ChevronDown size={14} aria-hidden />
          <select
            aria-label="Explorar los trece estados"
            value=""
            onChange={(e) => {
              if (!e.currentTarget.value) return
              const [, lat, lon, span] = thirteen[Number(e.currentTarget.value)]
              locate({ lat, lon, span })
            }}
          >
            <option disabled value="">
              Selecciona un estado
            </option>
            {thirteen.map(([name], i) => (
              <option key={name} value={i}>
                {name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="time-scrub">
        <IconButton
          className="bare"
          label="Época anterior"
          tip="none"
          disabled={idx === 0}
          onClick={() => change(dates[idx - 1])}
        >
          <ChevronLeft size={20} />
        </IconButton>
        <div className="ticks">
          <div aria-hidden className="tick-rule">
            {dates.map((e, i) => (
              <i key={e.year} className={i === idx ? "here" : "tick-" + milestone(e)} />
            ))}
          </div>
          <input
            aria-label="Año del mapa"
            type="range"
            min={0}
            max={dates.length - 1}
            step={1}
            value={idx}
            aria-valuetext={label}
            onChange={(e) => change(dates[Number(e.currentTarget.value)])}
          />
          <div className={"years" + (epoch.regional ? " us-years" : "")}>
            {dates.map((e, i) => {
              const level = milestone(e)
              return level < 0 ? null : (
                <button
                  onClick={() => change(e)}
                  key={e.year}
                  aria-label={"Mapa de " + yearLabel(e.year)}
                  aria-pressed={idx === i}
                  style={{ left: (i / (dates.length - 1)) * 100 + "%" }}
                  className={"level-" + level}
                >
                  {e.year <= 0 ? yearLabel(e.year) : e.year}
                </button>
              )
            })}
          </div>
        </div>
        <IconButton
          className="bare"
          label="Época siguiente"
          tip="none"
          disabled={idx === dates.length - 1}
          onClick={() => change(dates[idx + 1])}
        >
          <ChevronRight size={20} />
        </IconButton>
      </div>
      {tools}
      <div role="status" className="time-hint">
        {loading ? (
          state.error ? (
            <button onClick={state.retry}>No se pudo leer el mapa. Reintentar</button>
          ) : (
            "Cargando el mapa…"
          )
        ) : !epoch.year ? (
          "Atlas actual · Pulsa una frontera para ver su historia"
        ) : (
          <>
            <b>{state.spot ? (name ?? "Sin territorio registrado") : "Pulsa un territorio"}</b> ·{" "}
            {epoch.regional
              ? "EE. UU. · 31 de diciembre"
              : epoch.year < 1886
                ? "Límites aproximados y regiones culturales"
                : epoch.year === 1914
                  ? "1 de junio"
                  : "31 de diciembre"}
            {state.compare && <span> · Hoy en azul</span>}
          </>
        )}
      </div>
    </section>
  )
}
