import {
  Aperture,
  ArrowUpRight,
  Check,
  CircleHelp,
  Compass,
  Crosshair,
  Eye,
  EyeOff,
  Globe2,
  Layers,
  ListFilter,
  Mountain,
  Orbit,
  Shuffle,
  SlidersHorizontal,
  X,
} from "lucide-react"
import { useState } from "react"
import type { Category } from "../atlas"
import { categories, types, originTypes } from "../atlas"
import type { BorderFilter, Origin } from "../explore"
import { matchesTrace } from "../explore"
import { coordinate } from "../geo"
import type { Pose } from "../globe/camera"
import type { Layers as LayerState } from "../globe/renderer"
import { Close, Coloring, IconButton, Stroke, Toggle } from "./common"

export function Legend({
  enabled,
  shown,
  setEnabled,
  setShown,
  byOrigin,
  setByOrigin,
  browse,
  mobileOpen,
  setMobileOpen,
}: {
  enabled: boolean
  shown: Category[]
  setEnabled: (b: boolean) => void
  setShown: (s: Category[]) => void
  byOrigin: boolean
  setByOrigin: (v: boolean) => void
  browse: (type: BorderFilter) => void
  mobileOpen: boolean
  setMobileOpen: (b: boolean) => void
}) {
  const [collapsed, setCollapsed] = useState(false)
  const [groups, setGroups] = useState(false)
  const solo = shown.length === 1
  const group =
    solo || shown.length === types.length ? undefined : shown.includes("water") ? "natural" : "political"
  const switchMode = (value: boolean) => {
    setByOrigin(value)
    setShown(types)
    setGroups(false)
  }
  const catalog = (key: Category) => browse(byOrigin ? `origin-${key as Origin}` : key)
  const filter = (t: Category) => {
    setEnabled(true)
    setShown(solo && shown.includes(t) ? types : [t])
  }
  const choose = (key: "all" | "natural" | "political") => {
    setByOrigin(false)
    setShown(types.filter((t) => matchesTrace(t, key)))
    setGroups(false)
  }
  return (
    <>
      <IconButton
        label="Leyenda de fronteras"
        tip="none"
        className={"mobile-layers round glass " + (enabled ? "active" : "")}
        aria-expanded={mobileOpen}
        onClick={() => setMobileOpen(!mobileOpen)}
      >
        <Layers />
      </IconButton>
      <aside
        aria-label="Leyenda"
        data-window
        className={
          "legend glass " +
          (enabled ? "" : "off ") +
          (mobileOpen ? "mobile-open " : "") +
          (collapsed ? "collapsed " : "")
        }
      >
        <div className="legend-head">
          <button
            className="legend-title"
            title={collapsed ? "Desplegar leyenda" : "Plegar leyenda"}
            onClick={() => {
              if (!enabled) setEnabled(true)
              setCollapsed(enabled ? !collapsed : false)
            }}
            aria-expanded={enabled && !collapsed}
          >
            <Layers size={19} />
            <span>Fronteras</span>
          </button>
          {enabled && (!collapsed || mobileOpen) && (
            <IconButton
              label="Filtrar fronteras"
              className={"layer-filter" + (group ? " active" : "")}
              aria-expanded={groups}
              onClick={() => setGroups((g) => !g)}
            >
              <ListFilter />
            </IconButton>
          )}
          <Toggle
            label="Mostrar fronteras"
            enabled={enabled}
            onChange={(b) => {
              setEnabled(b)
              setGroups(false)
              if (b) setCollapsed(false)
            }}
          />
          <button
            className="mobile-only close-mobile"
            aria-label="Cerrar leyenda"
            onClick={() => setMobileOpen(false)}
          >
            <X size={19} />
          </button>
        </div>
        {enabled && (!collapsed || mobileOpen) && (
          <div className="legend-content">
            {groups && (
              <div className="filter-menu" role="group" aria-label="Grupo de fronteras">
                {(["all", "natural", "political"] as const).map((key, i) => {
                  const active = !byOrigin && !solo && (group ?? "all") === key
                  return (
                    <button key={key} aria-pressed={active} onClick={() => choose(key)}>
                      {["Todas las fronteras", "Naturales", "Políticas y trazadas"][i]}
                      {active && <Check size={14} />}
                    </button>
                  )
                })}
              </div>
            )}
            <Coloring byOrigin={byOrigin} change={switchMode} />
            <ul>
              {(byOrigin ? originTypes : types).map((k) => (
                <li key={k} className={shown.includes(k) ? "" : "muted"}>
                  <button
                    className="legend-key"
                    onClick={() => filter(k)}
                    aria-pressed={shown.includes(k)}
                    aria-label={"Filtrar por " + categories[k].label}
                  >
                    <Stroke type={k} />
                    <span>{categories[k].label}</span>
                  </button>
                  <IconButton
                    label={"Explorar " + categories[k].label.toLowerCase()}
                    className="jump-type"
                    tip="none"
                    onClick={() => catalog(k)}
                  >
                    <ArrowUpRight size={15} />
                  </IconButton>
                </li>
              ))}
            </ul>
            {(solo || group) && (
              <div className="legend-filter">
                <p>
                  {group === "natural"
                    ? "Ríos, lagos y montañas."
                    : group === "political"
                      ? "Rectas, acuerdos y límites históricos."
                      : categories[shown[0]].explanation}
                </p>
                <button onClick={() => (group ? browse(group) : catalog(shown[0]))}>
                  Ver fronteras <ArrowUpRight size={14} />
                </button>
                <button className="clear-filter" onClick={() => setShown(types)}>
                  Mostrar todas
                </button>
              </div>
            )}
          </div>
        )}
      </aside>
    </>
  )
}

export function Footer({
  pose,
  explore,
  random,
  help,
  hide,
  selected,
  onlineIssue,
}: {
  pose: Pose
  explore: () => void
  random: () => void
  help: () => void
  hide: () => void
  selected: boolean
  onlineIssue: boolean
}) {
  return (
    <footer>
      <div className="location" aria-label="Coordenadas del centro">
        <Crosshair size={15} />
        <span>{coordinate(pose.lat, "lat")}</span>
        <b>·</b>
        <span>{coordinate(pose.lon, "lon")}</span>
        {onlineIssue && pose.range < 2000 && <span className="offline">Relieve local</span>}
      </div>
      {!selected && (
        <div className="explore-control glass">
          <button className="explore" onClick={explore}>
            <Compass size={21} />
            <span>Explorar</span>
          </button>
          <span className="split" />
          <IconButton label="Vuelo aleatorio" tip="top" className="shuffle" onClick={random}>
            <Shuffle size={18} />
          </IconButton>
        </div>
      )}
      <div className="footer-links">
        <IconButton label="Ocultar controles" tip="top" onClick={hide}>
          <EyeOff size={17} />
        </IconButton>
        <button className="help" onClick={help}>
          <CircleHelp size={17} />
          <span>Ayuda</span>
        </button>
      </div>
    </footer>
  )
}

export function Settings({
  layers,
  setLayer,
  spin,
  setSpin,
  hardware,
  enabled,
  setEnabled,
  hide,
  onClose,
}: {
  layers: LayerState
  setLayer: (key: keyof LayerState, value: boolean) => void
  spin: boolean
  setSpin: (v: boolean) => void
  hardware: boolean
  enabled: boolean
  setEnabled: (v: boolean) => void
  hide: () => void
  onClose: () => void
}) {
  const controls = [
    { key: "relief", name: "Relieve 3D", icon: Mountain, disabled: !hardware },
    { key: "contours", name: "Curvas de nivel", icon: Layers, disabled: !hardware },
    { key: "clouds", name: "Nubes", icon: Aperture, disabled: false },
    { key: "motion", name: "Animación del cielo", icon: Orbit, disabled: false },
    { key: "detail", name: "Detalle en línea", icon: Crosshair, disabled: !hardware || !layers.relief },
  ] as const
  return (
    <section className="popover settings glass" data-window aria-label="Ajustes del mapa">
      <div className="pop-title">
        <SlidersHorizontal size={17} />
        Vista del mapa
        <Close onClick={onClose} />
      </div>
      <div className="options">
        <div className="option">
          <Layers size={16} />
          <span>Fronteras</span>
          <Toggle label="Fronteras" enabled={enabled} onChange={setEnabled} />
        </div>
        {controls.map(({ key, name, disabled, icon: Icon }) => (
          <div key={key} className={"option" + (disabled ? " disabled" : "")}>
            <Icon size={16} />
            <span>{name}</span>
            <Toggle
              label={name}
              enabled={!disabled && layers[key]}
              onChange={(v) => setLayer(key, v)}
              disabled={disabled}
            />
          </div>
        ))}
        <div className="option">
          <Globe2 size={16} />
          <span>Rotación automática</span>
          <Toggle label="Rotación automática" enabled={spin} onChange={setSpin} />
        </div>
      </div>
      <p>
        {hardware
          ? "El detalle en línea descarga elevación y cobertura del suelo de la zona visible al acercarte."
          : "Este navegador está usando la vista sin WebGL. El relieve 3D requiere aceleración gráfica."}
      </p>
      <button className="settings-hide" aria-label="Ocultar controles" aria-keyshortcuts="H" onClick={hide}>
        <Eye size={16} />
        Ocultar controles <kbd>H</kbd>
      </button>
    </section>
  )
}
