import {
  Aperture,
  Download,
  Eclipse,
  Focus,
  Moon,
  Pause,
  Play,
  Scan,
  Sun,
  Sunrise,
  Sunset,
  SunMoon,
  Trees,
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
import { addressIn, lang, locale, remember, same, t } from "../i18n"
import type { Category } from "../atlas"
import { categories, types, originTypes } from "../atlas"
import type { BorderFilter, Origin } from "../explore"
import { matchesTrace } from "../explore"
import { coordinate } from "../geo"
import { reliefLevels, reliefScale } from "../globe/camera"
import type { Pose } from "../globe/camera"
import type { Layers as LayerState } from "../globe/renderer"
import { skyText } from "../sky/text"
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
        label={t("Leyenda de fronteras", "Border legend")}
        tip="none"
        className={"mobile-layers round glass " + (enabled ? "active" : "")}
        aria-expanded={mobileOpen}
        onClick={() => setMobileOpen(!mobileOpen)}
      >
        <Layers />
      </IconButton>
      <aside
        aria-label={t("Leyenda", "Legend")}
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
            title={
              collapsed ? t("Desplegar leyenda", "Expand legend") : t("Plegar leyenda", "Collapse legend")
            }
            onClick={() => {
              if (!enabled) setEnabled(true)
              setCollapsed(enabled ? !collapsed : false)
            }}
            aria-expanded={enabled && !collapsed}
          >
            <Layers size={19} />
            <span>{t("Fronteras", "Borders")}</span>
          </button>
          {enabled && (!collapsed || mobileOpen) && (
            <IconButton
              label={t("Filtrar fronteras", "Filter borders")}
              className={"layer-filter" + (group ? " active" : "")}
              aria-expanded={groups}
              onClick={() => setGroups((g) => !g)}
            >
              <ListFilter />
            </IconButton>
          )}
          <Toggle
            label={t("Mostrar fronteras", "Show borders")}
            enabled={enabled}
            onChange={(b) => {
              setEnabled(b)
              setGroups(false)
              if (b) setCollapsed(false)
            }}
          />
          <button
            className="mobile-only close-mobile"
            aria-label={t("Cerrar leyenda", "Close legend")}
            onClick={() => setMobileOpen(false)}
          >
            <X size={19} />
          </button>
        </div>
        {enabled && (!collapsed || mobileOpen) && (
          <div className="legend-content">
            {groups && (
              <div
                className="filter-menu"
                role="group"
                aria-label={t("Grupo de fronteras", "Group of borders")}
              >
                {(["all", "natural", "political"] as const).map((key, i) => {
                  const active = !byOrigin && !solo && (group ?? "all") === key
                  return (
                    <button key={key} aria-pressed={active} onClick={() => choose(key)}>
                      {
                        [
                          t("Todas las fronteras", "All borders"),
                          t("Naturales", "Natural"),
                          t("Políticas y trazadas", "Political and drawn"),
                        ][i]
                      }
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
                    aria-label={t("Filtrar por ", "Filter by ") + categories[k].label}
                  >
                    <Stroke type={k} />
                    <span>{categories[k].label}</span>
                  </button>
                  <IconButton
                    label={t("Explorar ", "Explore ") + categories[k].label.toLowerCase()}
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
                    ? t("Ríos, lagos y montañas.", "Rivers, lakes and mountains.")
                    : group === "political"
                      ? t(
                          "Rectas, acuerdos y límites históricos.",
                          "Straight lines, agreements and historical boundaries.",
                        )
                      : categories[shown[0]].explanation}
                </p>
                <button onClick={() => (group ? browse(group) : catalog(shown[0]))}>
                  {t("Ver fronteras", "See borders")} <ArrowUpRight size={14} />
                </button>
                <button className="clear-filter" onClick={() => setShown(types)}>
                  {t("Mostrar todas", "Show all")}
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
      <div className="location" aria-label={t("Coordenadas del centro", "Coordinates of the centre")}>
        <Crosshair size={15} />
        <span>{coordinate(pose.lat, "lat")}</span>
        <b>·</b>
        <span>{coordinate(pose.lon, "lon")}</span>
        {onlineIssue && pose.range < 2000 && (
          <span className="offline">{t("Relieve local", "Offline relief")}</span>
        )}
      </div>
      {!selected && (
        <div className="explore-control glass">
          <button className="explore" onClick={explore}>
            <Compass size={21} />
            <span>{t("Explorar", "Explore")}</span>
          </button>
          <span className="split" />
          <IconButton
            label={t("Vuelo aleatorio", "Random flight")}
            tip="top"
            className="shuffle"
            onClick={random}
          >
            <Shuffle size={18} />
          </IconButton>
        </div>
      )}
      <div className="footer-links">
        <IconButton label={t("Ocultar controles", "Hide controls")} tip="top" onClick={hide}>
          <EyeOff size={17} />
        </IconButton>
        <button className="help" onClick={help}>
          <CircleHelp size={17} />
          <span>{t("Ayuda", "Help")}</span>
        </button>
      </div>
    </footer>
  )
}

const hours = [
  { name: t("Amanecer", "Sunrise"), hour: 6.25, Icon: Sunrise },
  { name: t("Mediodía", "Midday"), hour: 12, Icon: Sun },
  { name: t("Atardecer", "Sunset"), hour: 17.75, Icon: Sunset },
  { name: t("Noche", "Night"), hour: 0, Icon: Moon },
]

export function Settings({
  layers,
  range,
  setLayer,
  cycle,
  setCycle,
  sunset,
  spin,
  setSpin,
  hardware,
  enabled,
  setEnabled,
  hide,
  offline,
  onClose,
  sky,
  setQuality,
}: {
  layers: LayerState
  range: number
  setLayer: <K extends keyof LayerState>(key: K, value: LayerState[K]) => void
  cycle: boolean
  setCycle: (v: boolean) => void
  sunset: () => void
  spin: boolean
  setSpin: (v: boolean) => void
  hardware: boolean
  enabled: boolean
  setEnabled: (v: boolean) => void
  hide: () => void
  offline: () => void
  onClose: () => void
  sky: () => void
  setQuality: (level: number) => void
}) {
  const quality = layers.ultra ? 2 : layers.lite ? 0 : 1
  const controls = [
    {
      key: "natural",
      name: t("Textura satelital", "Satellite texture"),
      icon: Trees,
      disabled: !hardware || !layers.relief,
    },
    { key: "contours", name: t("Curvas de nivel", "Contour lines"), icon: Layers, disabled: !hardware },
    { key: "clouds", name: t("Nubes", "Clouds"), icon: Aperture, disabled: false },
    { key: "motion", name: t("Animación del cielo", "Animated sky"), icon: Orbit, disabled: false },
    {
      key: "detail",
      name: t("Detalle en línea", "Online detail"),
      icon: Crosshair,
      disabled: !hardware || !layers.relief,
    },
  ] as const
  const minutes = Math.floor(layers.hour * 60)
  const scale = reliefScale(range, layers.prominence).toLocaleString(locale, { maximumFractionDigits: 1 })
  const clock = [Math.floor(minutes / 60), minutes % 60].map((n) => String(n).padStart(2, "0")).join(":")
  return (
    <section
      className="popover settings glass"
      data-window
      aria-label={t("Ajustes del mapa", "Map settings")}
    >
      <div className="pop-title">
        <SlidersHorizontal size={17} />
        {t("Vista del mapa", "Map view")}
        <Close onClick={onClose} />
      </div>
      {hardware && (
        <section aria-label={t("Luz solar", "Sunlight")} className="solar-light">
          <div className="solar-head">
            <Eclipse size={15} />
            {t("Hora solar", "Solar time")} <time>{clock}</time>
            <IconButton
              label={cycle ? t("Pausar el día", "Pause the day") : t("Reproducir el día", "Play the day")}
              tip="left"
              className="bare"
              onClick={() => setCycle(!cycle)}
            >
              {cycle ? <Pause /> : <Play />}
            </IconButton>
          </div>
          <input
            aria-label={t("Hora solar", "Solar time")}
            aria-valuetext={clock}
            type="range"
            min="0"
            max="24"
            step=".05"
            value={layers.hour}
            onChange={(e) => setLayer("hour", Number(e.currentTarget.value))}
          />
          <div className="sun-times">
            {hours.map(({ name, hour, Icon }) => (
              <button
                key={hour}
                aria-pressed={!cycle && Math.abs(hour - layers.hour) < 0.03}
                onClick={() => setLayer("hour", hour)}
              >
                <Icon size={16} /> {name}
              </button>
            ))}
          </div>
          <button className="solar-align" onClick={sunset}>
            <Focus size={14} />
            {layers.hour >= 3 && layers.hour < 12
              ? t("Volar al amanecer", "Fly to sunrise")
              : t("Volar al atardecer", "Fly to sunset")}
          </button>
          <button className="solar-align" onClick={sky}>
            <SunMoon size={14} />
            {skyText.open}
          </button>
        </section>
      )}
      <div className="options">
        <div className="option">
          <Layers size={16} />
          <span>{t("Fronteras", "Borders")}</span>
          <Toggle label={t("Fronteras", "Borders")} enabled={enabled} onChange={setEnabled} />
        </div>
        <div className={"option" + (hardware ? "" : " disabled")}>
          <Mountain size={16} />
          <span>{t("Relieve 3D", "3D relief")}</span>
          {hardware && layers.relief && (
            <span className="height-factor" title={t("Factor de escala vertical", "Vertical scale factor")}>
              ×{scale}
            </span>
          )}
          <Toggle
            label={t("Relieve 3D", "3D relief")}
            enabled={hardware && layers.relief}
            onChange={(v) => setLayer("relief", v)}
            disabled={!hardware}
          />
        </div>
        {hardware && layers.relief && (
          <div
            className="relief-levels"
            role="group"
            aria-label={t("Escala vertical del relieve", "Vertical scale of the relief")}
          >
            {reliefLevels.map(({ name, value }) => (
              <button
                key={name}
                aria-pressed={layers.prominence === value}
                onClick={() => setLayer("prominence", value)}
              >
                {name}
              </button>
            ))}
          </div>
        )}
        {hardware && (
          <>
            <div className="option">
              <Scan size={16} />
              <span>{skyText.quality}</span>
            </div>
            <div className="relief-levels" role="group" aria-label={skyText.quality}>
              {skyText.qualities.map((name, level) => (
                <button key={name} aria-pressed={quality === level} onClick={() => setQuality(level)}>
                  {name}
                </button>
              ))}
            </div>
          </>
        )}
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
          <span>{t("Rotación automática", "Automatic rotation")}</span>
          <Toggle label={t("Rotación automática", "Automatic rotation")} enabled={spin} onChange={setSpin} />
        </div>
      </div>
      <p>
        {hardware
          ? t(
              "Atlas e Intenso amplían la escala vertical. Si el giro va a saltos, prueba la calidad Ligera.",
              "Atlas and Dramatic stretch the vertical scale. If the globe turns in jerks, try Light quality.",
            )
          : t(
              "Este navegador está usando la vista sin WebGL. El relieve 3D requiere aceleración gráfica.",
              "This browser is using the view without WebGL. The 3D relief needs graphics acceleration.",
            )}
      </p>
      <div className="languages" role="group" aria-label={t("Idioma", "Language")}>
        {(["es", "en"] as const).map((code) => (
          <a
            key={code}
            href={addressIn(code)}
            lang={code}
            hrefLang={code}
            aria-current={code === lang ? "true" : undefined}
            onClick={(e) => {
              // The address may have changed since this was drawn.
              e.currentTarget.href = addressIn(code)
              remember(code)
            }}
          >
            {code === "es" ? same("Español") : same("English")}
          </a>
        ))}
      </div>
      <button className="settings-hide" onClick={offline}>
        <Download size={16} />
        {t("Instalar y usar sin conexión", "Install and use offline")}
      </button>
      <button
        className="settings-hide"
        aria-label={t("Ocultar controles", "Hide controls")}
        aria-keyshortcuts="H"
        onClick={hide}
      >
        <Eye size={16} />
        {t("Ocultar controles", "Hide controls")} <kbd>H</kbd>
      </button>
    </section>
  )
}
