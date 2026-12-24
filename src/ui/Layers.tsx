import { useMemo, useState } from "react"
import {
  Activity,
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  ChevronRight,
  CircleDotDashed,
  Clock3,
  Crosshair,
  Clapperboard,
  Earth,
  ExternalLink,
  History,
  Layers2,
  Link2,
  LoaderCircle,
  Mountain,
  MountainSnow,
  PencilLine,
  Search,
  Swords,
  Waypoints,
} from "lucide-react"
import { t } from "../i18n"
import { groupKeys, groups } from "../layers"
import { closestEpoch, yearLabel } from "../epochs"
import type { Discovery, Group } from "../layers"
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
  stories,
  library,
  trace,
  tracing,
  worlds,
  films,
  watching,
  open,
}: {
  state: LayerState
  layers: () => void
  time: () => void
  stories: () => void
  library: boolean
  trace: () => void
  tracing: boolean
  worlds: () => void
  films: () => void
  watching: boolean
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
      <i />
      <button aria-expanded={library} aria-label="Relatos históricos" onClick={stories}>
        <BookOpen size={17} /> Relatos
      </button>
      <i />
      <button aria-expanded={watching} aria-label={t("Documentales", "Documentaries")} onClick={films}>
        <Clapperboard size={17} /> {t("Documentales", "Documentaries")}
      </button>
      <i />
      <button aria-expanded={tracing} aria-label="Traza tu frontera" onClick={trace}>
        <PencilLine size={17} /> Trazar
      </button>
      <i />
      <button aria-label="Mundos posibles" onClick={worlds}>
        <Earth size={17} /> Mundos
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
            Ver mapa de {yearLabel(date.year)}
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
