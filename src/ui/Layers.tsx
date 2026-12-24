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
import { locale, t } from "../i18n"
import { groupKeys, groups, unnamed } from "../layers"
import { closestEpoch, yearLabel } from "../epochs"
import { modes } from "../themes/model"
import { modeNames } from "../themes/names"
import { modeIcons } from "./modes"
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

/** Only what changes the map in view. New features go in src/features/. */
export function LayerDock({
  state,
  layers,
  time,
  stories,
  library,
  open,
}: {
  state: LayerState
  layers: () => void
  time: () => void
  stories: () => void
  library: boolean
  open: boolean
}) {
  return (
    <div data-window className="layer-dock glass">
      <button aria-expanded={open} aria-label={t("Capas del atlas", "Atlas layers")} onClick={layers}>
        {state.loading ? <LoaderCircle size={16} className="loading-icon" /> : <Layers2 size={17} />}
        {t("Capas", "Layers")}
        {state.visible.length > 0 && <b>{state.visible.length}</b>}
      </button>
      <i />
      <button
        aria-pressed={!!state.epoch}
        aria-label={t("Viajar en el tiempo", "Travel through time")}
        onClick={time}
      >
        <History size={17} />
        {t("Historia", "History")}
      </button>
      <i />
      <button
        aria-expanded={library}
        aria-label={t("Relatos históricos", "Stories from history")}
        onClick={stories}
      >
        <BookOpen size={17} /> {t("Relatos", "Stories")}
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
            Number(a.title === unnamed) - Number(b.title === unnamed) || b.trace!.length - a.trace!.length,
        )
      : filtered
  }, [query, items, group])
  return (
    <>
      <p>{groups[group].about}</p>
      <label className="layer-search">
        <Search size={16} />
        <input
          aria-label={t("Buscar en la capa", "Search this layer")}
          value={query}
          type="search"
          placeholder={t("Buscar en esta capa…", "Search this layer…")}
          onChange={(e) => {
            setQuery(e.currentTarget.value)
            setCount(36)
          }}
        />
      </label>
      <div className="layer-list" key={query}>
        <div className="eyebrow">
          {list.length.toLocaleString(locale)}{" "}
          {list.length === 1 ? t("resultado", "result") : t("resultados", "results")}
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
        {!list.length && (
          <p>{t("Prueba con otro nombre, región o fecha.", "Try another name, region or date.")}</p>
        )}
        {count < list.length && (
          <button className="more" onClick={() => setCount((n) => n + 48)}>
            {t("Ver más resultados", "See more results")}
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
  themes,
}: {
  state: LayerState
  close: () => void
  open: Open
  enabled: boolean
  changeBorders: (b: boolean) => void
  /** Open a thematic map by its address. */
  themes: (link: string) => void
}) {
  const { visible, browse, showGroup, catalogues } = state
  return (
    <aside aria-label={t("Capas del atlas", "Atlas layers")} data-window className="world-panel glass">
      <div className="pop-title">
        {browse ? (
          <IconButton
            tip="none"
            label={t("Todas las capas", "All layers")}
            className="bare"
            onClick={() => showGroup()}
          >
            <ArrowLeft size={17} />
          </IconButton>
        ) : (
          <Layers2 size={17} />
        )}
        {browse ? groups[browse].label : t("Capas del atlas", "Atlas layers")}
        <Close onClick={close} label={t("Cerrar capas", "Close layers")} />
      </div>
      {browse ? (
        catalogues[browse] ? (
          <Listing items={catalogues[browse]!} open={open} group={browse} />
        ) : (
          <p role="status">{t("Cargando la capa…", "Loading the layer…")}</p>
        )
      ) : (
        <>
          {!state.epoch?.year && (
            <div className="layer-row plain">
              <span>{t("Fronteras actuales", "Today’s borders")}</span>
              <Toggle
                label={t("Fronteras actuales", "Today’s borders")}
                enabled={enabled}
                onChange={changeBorders}
              />
            </div>
          )}
          <div className="eyebrow">{t("Mapas temáticos", "Map modes")}</div>
          <div className="mode-grid">
            {modes.map((mode) => {
              const Icon = modeIcons[mode]
              return (
                <button key={mode} onClick={() => themes("#tema/" + mode)}>
                  <Icon size={16} /> {modeNames[mode]}
                </button>
              )
            })}
          </div>
          <div className="eyebrow">{t("Historia y naturaleza", "History and nature")}</div>
          {groupKeys.map((key) => (
            <div className="layer-row" key={key}>
              <button
                onClick={() => showGroup(key)}
                aria-label={t("Explorar ", "Explore ") + groups[key].label.toLowerCase()}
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
            {t(
              "Combina las capas con los interruptores. Pulsa un nombre para buscar lugares y volar hasta ellos.",
              "Combine layers with the switches. Select a name to search for places and fly to them.",
            )}
          </p>
          {visible.length > 0 && (
            <button className="clear-all" onClick={state.clear}>
              {t("Quitar estas capas", "Clear these layers")}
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
    battle: t("Batalla", "Battle"),
    active: t("Volcán", "Volcano"),
    extinct: t("Volcán", "Volcano"),
    quake: t("Sismo", "Earthquake"),
    fault: t("Falla", "Fault"),
    impact: t("Impacto", "Impact"),
  }
  const date = year ? closestEpoch(year) : undefined
  const value = {
    battle: t("Fecha", "Date"),
    active: t("Elevación", "Elevation"),
    extinct: t("Cota de referencia", "Reference height"),
    quake: t("Magnitud", "Magnitude"),
    impact: t("Diámetro", "Diameter"),
    fault: t("Movimiento", "Movement"),
  }
  return (
    <article className="details glass finding" data-window aria-label={t("Ficha de la capa", "Layer panel")}>
      <div className="sheet-actions">
        <IconButton
          label={t("Volver a la capa", "Back to the layer")}
          tip="none"
          className="bare back"
          onClick={layers}
        >
          <ArrowLeft size={16} />
        </IconButton>
        <span className="eyebrow">{label[group]}</span>
        <IconButton label={t("Centrar vista", "Centre the view")} className="bare" onClick={center}>
          <Crosshair size={16} />
        </IconButton>
        <IconButton label={t("Copiar enlace", "Copy link")} className="bare" onClick={copy}>
          <Link2 size={16} />
        </IconButton>
        <Close onClick={close} label={t("Cerrar ficha", "Close panel")} />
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
            {t("Ver mapa de", "See the map of")} {yearLabel(date.year)}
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
          {t("Explorar la capa", "Explore the layer")}
          <ArrowUpRight size={15} />
        </button>
      </div>
    </article>
  )
}
