import { useMemo, useState } from "react"
import {
  Activity,
  ArrowLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  CircleDotDashed,
  Clock3,
  Crosshair,
  ExternalLink,
  History,
  Layers2,
  Link2,
  LoaderCircle,
  Mountain,
  MountainSnow,
  Search,
  Swords,
  Waypoints,
} from "lucide-react"
import { closestEpoch, epochs, groupKeys, groups } from "../layers"
import type { Discovery, Epoch, Group } from "../layers"
import { normalize } from "../explore"
import { coordinate } from "../geo"
import type { LayerState } from "./useLayers"
import { Close, IconButton, Toggle } from "./common"

const icons = {
  battle: Swords,
  active: MountainSnow,
  extinct: Mountain,
  quake: Activity,
  impact: CircleDotDashed,
  fault: Waypoints,
}
export function SymbolFor({ group }: { group: Group }) {
  const Icon = icons[group]
  return <Icon size={18} color={groups[group].color} aria-hidden />
}

type Open = (item: Discovery) => void
type Change = (year: number) => void

export function LayerDock({
  state,
  layers,
  time,
  open,
}: {
  state: LayerState
  layers: () => void
  time: () => void
  open: boolean
}) {
  return (
    <div data-window className="layer-dock glass">
      <button aria-expanded={open} aria-label="Capas del atlas" onClick={layers}>
        {state.loading ? <LoaderCircle size={16} className="loading-icon" /> : <Layers2 size={17} />}
        Capas{state.visible.length > 0 && <b>{state.visible.length}</b>}
      </button>
      <i />
      <button aria-pressed={!!state.epoch} aria-label="Viajar en el tiempo" onClick={time}>
        <History size={17} />
        Historia
      </button>
    </div>
  )
}

function Listing({ items, open, group }: { items: Discovery[]; open: Open; group: Group }) {
  const [query, setQuery] = useState("")
  const [count, setCount] = useState(36)
  const list = useMemo(() => {
    const words = normalize(query).split(" ")
    const filtered = query
      ? items.filter((d) => {
          const key = normalize(d.title + " " + d.region + " " + d.badge)
          return words.every((w) => key.includes(w))
        })
      : items
    return group === "fault"
      ? [...filtered].sort(
          (a, b) =>
            Number(a.title === "Falla sin nombre") - Number(b.title === "Falla sin nombre") ||
            b.trace!.length - a.trace!.length,
        )
      : filtered
  }, [query, items, group])
  return (
    <>
      <p>{groups[group].about}</p>
      <label className="layer-search">
        <Search size={16} />
        <input
          aria-label="Buscar en la capa"
          value={query}
          type="search"
          placeholder="Buscar en esta capa…"
          onChange={(e) => {
            setQuery(e.currentTarget.value)
            setCount(36)
          }}
        />
      </label>
      <div className="layer-list" key={query}>
        <div className="eyebrow">
          {list.length.toLocaleString("es-ES")} {list.length === 1 ? "resultado" : "resultados"}
        </div>
        {list.slice(0, count).map((d) => (
          <button key={d.id} onClick={() => open(d)}>
            <span>
              <strong>{d.title}</strong>
              <small>
                {d.region} · {d.badge}
              </small>
            </span>
            <ChevronRight size={14} />
          </button>
        ))}
        {!list.length && <p>Prueba con otro nombre, región o fecha.</p>}
        {count < list.length && (
          <button className="more" onClick={() => setCount((n) => n + 48)}>
            Ver más resultados
          </button>
        )}
      </div>
    </>
  )
}

export function LayerPanel({
  state,
  close,
  open,
  enabled,
  changeBorders,
}: {
  state: LayerState
  close: () => void
  open: Open
  enabled: boolean
  changeBorders: (b: boolean) => void
}) {
  const { visible, browse, showGroup, catalogues } = state
  return (
    <aside aria-label="Capas del atlas" data-window className="world-panel glass">
      <div className="pop-title">
        {browse ? (
          <IconButton tip="none" label="Todas las capas" className="bare" onClick={() => showGroup()}>
            <ArrowLeft size={17} />
          </IconButton>
        ) : (
          <Layers2 size={17} />
        )}
        {browse ? groups[browse].label : "Capas del atlas"}
        <Close onClick={close} label="Cerrar capas" />
      </div>
      {browse ? (
        catalogues[browse] ? (
          <Listing items={catalogues[browse]!} open={open} group={browse} />
        ) : (
          <p role="status">Cargando la capa…</p>
        )
      ) : (
        <>
          {!state.epoch?.year && (
            <div className="layer-row plain">
              <span>Fronteras actuales</span>
              <Toggle label="Fronteras actuales" enabled={enabled} onChange={changeBorders} />
            </div>
          )}
          <div className="eyebrow">Historia y naturaleza</div>
          {groupKeys.map((key) => (
            <div className="layer-row" key={key}>
              <button
                onClick={() => showGroup(key)}
                aria-label={"Explorar " + groups[key].label.toLowerCase()}
              >
                <SymbolFor group={key} />
                {groups[key].label}
                <ChevronRight size={14} />
              </button>
              <Toggle
                label={groups[key].label}
                enabled={visible.includes(key)}
                onChange={(on) => state.switchLayer(key, on)}
              />
            </div>
          ))}
          <p>
            Combina las capas con los interruptores. Pulsa un nombre para buscar lugares y volar hasta ellos.
          </p>
          {visible.length > 0 && (
            <button className="clear-all" onClick={state.clear}>
              Quitar capas temáticas
            </button>
          )}
        </>
      )}
    </aside>
  )
}

export function Finding({
  item,
  close,
  copy,
  layers,
  center,
  time,
}: {
  item: Discovery
  close: () => void
  copy: () => void
  layers: () => void
  center: () => void
  time: Change
}) {
  const { group, title, region, badge, note, facts, url, lat, lon, year } = item
  const label = {
    battle: "Batalla",
    active: "Volcán",
    extinct: "Volcán",
    quake: "Sismo",
    fault: "Falla",
    impact: "Impacto",
  }
  const date = year ? closestEpoch(year) : undefined
  const value = {
    battle: "Fecha",
    active: "Elevación",
    extinct: "Cota de referencia",
    quake: "Magnitud",
    impact: "Diámetro",
    fault: "Movimiento",
  }
  return (
    <article className="details glass finding" data-window aria-label="Ficha de la capa">
      <div className="sheet-actions">
        <IconButton label="Volver a la capa" tip="none" className="bare back" onClick={layers}>
          <ArrowLeft size={16} />
        </IconButton>
        <span className="eyebrow">{label[group]}</span>
        <IconButton label="Centrar vista" className="bare" onClick={center}>
          <Crosshair size={16} />
        </IconButton>
        <IconButton label="Copiar enlace" className="bare" onClick={copy}>
          <Link2 size={16} />
        </IconButton>
        <Close onClick={close} label="Cerrar ficha" />
      </div>
      <div className="sheet-body">
        <h2>{title}</h2>
        <div className="subtitle">
          <SymbolFor group={group} />
          {region}
        </div>
        <div className="fact-grid">
          {[[value[group], badge], ...(facts ?? [])].map(([k, v]) => (
            <div key={k}>
              <span>{k}</span>
              <b>{v}</b>
            </div>
          ))}
        </div>
        {note && <p className="prose">{note}</p>}
        <div className="coordinates">
          <Crosshair size={14} />
          {coordinate(lat, "lat")} <span>·</span> {coordinate(lon, "lon")}
        </div>
        {date && (
          <button className="year-link" onClick={() => time(date.year)}>
            <Clock3 size={15} />
            Ver mapa de {date.year}
            <ChevronRight size={15} />
          </button>
        )}
        <div className="rule" />
        <h3 className="eyebrow">{groups[group].one}</h3>
        <p className="layer-note">{groups[group].about}</p>
        <a className="layer-link" target="_blank" rel="noopener noreferrer" href={url}>
          {groups[group].source}
          <ExternalLink size={13} />
        </a>
        <button className="layer-link" onClick={layers}>
          Explorar la capa
          <ArrowUpRight size={15} />
        </button>
      </div>
    </article>
  )
}

export function Timeline({
  state,
  change,
  close,
  copy,
}: {
  state: LayerState
  change: Change
  close: () => void
  copy: () => void
}) {
  const [reading, read] = useState(false)
  const epoch = state.epoch!
  const idx = epochs.indexOf(epoch)
  const early = epoch.year === 1815 || epoch.year === 1871
  const loading = !!epoch.year && !state.overlay.snapshot
  const title = (e: Epoch) => e.year || "Hoy"
  const source = early
    ? "https://github.com/aourednik/historical-basemaps"
    : "https://icr.ethz.ch/data/cshapes/"
  return (
    <section className="time-machine glass" data-window aria-label="Fronteras a través del tiempo">
      <div className="time-title">
        <strong>{title(epoch)}</strong>
        <button aria-expanded={reading} onClick={() => read(!reading)}>
          <span>{epoch.name}</span>
          <small>{reading ? "Ocultar contexto" : "Contexto y fuente"}</small>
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
        <div className="era-text">
          <p>{epoch.story}</p>
          {epoch.year !== 0 && (
            <p>
              {early
                ? "Reconstrucción con vacíos. Incluye pueblos y regiones culturales con límites aproximados."
                : "Estados y dependencias según el catálogo, con límites generalizados a fecha de " +
                  (epoch.year === 1914 ? "1 de junio." : "31 de diciembre.")}{" "}
              <a href={source} target="_blank" rel="noopener noreferrer">
                {early ? "A. Ourednik · Historical Basemaps" : "Schvitz et al. · CShapes 2.0"} ↗
              </a>
            </p>
          )}
        </div>
      )}
      <div className="time-scrub">
        <IconButton
          className="bare"
          label="Época anterior"
          tip="none"
          disabled={idx === 0}
          onClick={() => change(epochs[idx - 1].year)}
        >
          <ChevronLeft size={20} />
        </IconButton>
        <div className="ticks">
          <div aria-hidden className="tick-rule">
            {epochs.map((e) => (
              <i key={e.year} className={e.year === epoch.year ? "here" : ""} />
            ))}
          </div>
          <input
            aria-label="Año del mapa"
            type="range"
            min={0}
            max={epochs.length - 1}
            step={1}
            value={idx}
            aria-valuetext={String(title(epoch))}
            onChange={(e) => change(epochs[Number(e.currentTarget.value)].year)}
          />
          <div className="years">
            {epochs.map((e, i) => (
              <button
                onClick={() => change(e.year)}
                key={e.year}
                aria-label={"Mapa de " + String(title(e)).toLowerCase()}
                aria-pressed={idx === i}
                className={i % 2 ? "intermediate" : ""}
              >
                {title(e)}
              </button>
            ))}
          </div>
        </div>
        <IconButton
          className="bare"
          label="Época siguiente"
          tip="none"
          disabled={idx === epochs.length - 1}
          onClick={() => change(epochs[idx + 1].year)}
        >
          <ChevronRight size={20} />
        </IconButton>
      </div>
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
            <b>
              {state.spot ? (state.overlay.territory ?? "Sin territorio registrado") : "Pulsa un territorio"}
            </b>{" "}
            ·{" "}
            {early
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
