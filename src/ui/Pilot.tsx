import { useEffect, useEffectEvent, useMemo, useState, useSyncExternalStore } from "react"
import {
  Bot,
  ExternalLink,
  Flag,
  Gauge,
  Link2,
  MapPin,
  Mountain,
  Pause,
  Plane,
  Play,
  RotateCcw,
  Sun,
  Video,
} from "lucide-react"
import type { Atlas, Segment } from "../atlas"
import { categories } from "../atlas"
import { R, RAD, angular, wrap } from "../geo"
import type { Position } from "../geo"
import { routes } from "../flights"
import type { Note, Route } from "../flights"
import type { Pilot } from "../globe/pilot"
import { SPEEDS } from "../globe/pilot"
import { number, same, t } from "../i18n"
import { Close, Dialog, IconButton } from "./common"

const km = (value: number) => number(value, { maximumFractionDigits: value < 10 ? 1 : 0 }) + " km"
const metres = (value: number) => number(Math.round(value * 100) * 10) + " m"
const points = t(["N", "NE", "E", "SE", "S", "SO", "O", "NO"], ["N", "NE", "E", "SE", "S", "SW", "W", "NW"])
const compass = (bearing: number) => points[Math.round(bearing / 45) % 8]

export function FlightLibrary({
  atlas,
  hardware,
  close,
  go,
  here,
}: {
  atlas: Atlas
  hardware: boolean
  close: () => void
  go: (route: Route) => void
  here?: () => void
}) {
  const title = t("Pilota tú", "Take the controls")
  return (
    <Dialog title={title} onClose={close} className="hangar">
      <div className="dialog-heading">
        <h2>{title}</h2>
        <Close label={t("Cerrar los vuelos", "Close flights")} onClick={close} />
      </div>
      <p className="hangar-intro">
        {hardware
          ? t(
              "Nueve fronteras a ras de suelo. El avión sabe el camino y nunca choca: toma los mandos cuando quieras y suéltalos cuando te canses.",
              "Nine borders at ground level. The aircraft knows the way and never crashes: take the controls whenever you like and let go when you are tired.",
            )
          : t(
              "Para pilotar hace falta el relieve en 3D (WebGL), y este navegador no lo tiene activado.",
              "Flying needs the 3D relief (WebGL), and this browser does not have it turned on.",
            )}
      </p>
      <div className="hangar-list">
        {routes.map((route) => (
          <button key={route.id} aria-label={route.title} disabled={!hardware} onClick={() => go(route)}>
            <img src={"./places/volar-" + route.id + ".webp"} alt="" loading="lazy" decoding="async" />
            <span>
              <small>{atlas.borders[route.pair].title}</small>
              <strong>{route.title}</strong>
              <em>{route.line}</em>
            </span>
          </button>
        ))}
      </div>
      {hardware && here && (
        <button className="hangar-free" onClick={here}>
          <Plane size={17} />
          {t("Volar libre desde donde estoy ahora", "Fly freely from where I am now")}
        </button>
      )}
    </Dialog>
  )
}

const RANGE = 11
/** A round map, north up, with the aircraft in the middle. */
function Radar({
  pilot,
  borders,
  at,
}: {
  pilot: Pilot
  borders: Segment[]
  at: Position & { bearing: number }
}) {
  // Paths are drawn once around an anchor and then slide under the aircraft.
  const cell = 0.25
  const lat = Math.round(at.lat / cell) * cell,
    lon = Math.round(at.lon / cell) * cell
  const { lines, way, stops } = useMemo(() => {
    const anchor = { lon, lat }
    const cos = Math.cos(lat * RAD)
    const flat = (p: Position) => [wrap(p.lon - lon) * RAD * R * cos, (lat - p.lat) * RAD * R]
    const path = (list: Position[]) => {
      let d = "",
        open = false
      for (const p of list) {
        const [x, y] = flat(p)
        if (Math.hypot(x, y) > 75) {
          open = false
          continue
        }
        d += (open ? "L" : "M") + x.toFixed(2) + " " + y.toFixed(2)
        open = true
      }
      return d
    }
    // A straight border can have its corners far away. Add points between.
    const dense = (line: Segment["points"]) =>
      line.flatMap(([x, y], i) => {
        if (!i) return [{ lon: x, lat: y }]
        const [u, v] = line[i - 1]
        const n = Math.min(400, Math.ceil(Math.max(Math.abs(wrap(x - u)), Math.abs(y - v)) / 0.05))
        return Array.from({ length: n || 1 }, (_, k) => {
          const f = (k + 1) / (n || 1)
          return { lon: u + wrap(x - u) * f, lat: v + (y - v) * f }
        })
      })
    return {
      lines: borders
        .filter((s) => angular(s.frame, anchor) * R < s.frame.span * 0.8 + 60)
        .map((s) => ({ d: path(dense(s.points)), color: categories[s.type].color }))
        .filter((line) => line.d),
      way: pilot.track ? path(pilot.track.samples) : "",
      stops: pilot.stops.map(flat),
    }
  }, [pilot, borders, lon, lat])
  const x = wrap(at.lon - lon) * RAD * R * Math.cos(lat * RAD),
    y = (lat - at.lat) * RAD * R
  return (
    <svg className="radar" viewBox={`${-RANGE} ${-RANGE} ${2 * RANGE} ${2 * RANGE}`} aria-hidden>
      <clipPath id="radar-edge">
        <circle r={RANGE - 0.3} />
      </clipPath>
      <circle r={RANGE - 0.3} className="radar-back" />
      <g clipPath="url(#radar-edge)">
        <circle r={5} className="radar-ring" />
        <g transform={`translate(${-x} ${-y})`} fill="none" strokeLinejoin="round">
          <path d={way} stroke="#ffe0a4" strokeWidth={0.2} strokeDasharray=".5 .4" opacity={0.8} />
          {lines.map(({ d, color }, i) => (
            <path key={i} d={d} stroke={color} strokeWidth={0.38} />
          ))}
          {stops.map(([u, v], i) => (
            <circle
              key={i}
              cx={u}
              cy={v}
              r={0.52}
              fill={pilot.visited.has(i) ? "#ffd890" : "#101a29"}
              stroke="#ffd890"
              strokeWidth={0.2}
            />
          ))}
        </g>
        <path d="M0 -1.25 L.85 1 L0 .5 L-.85 1 Z" fill="#fff" transform={`rotate(${at.bearing})`} />
      </g>
      <text y={-RANGE + 2.6}>N</text>
    </svg>
  )
}

function Skyline({ pilot }: { pilot: Pilot }) {
  const { profile, crossings } = pilot.ledger
  if (profile.length < 2) return null
  const end = profile.at(-1)![0] || 1
  const top = Math.max(...profile.map((p) => p[1])) * 1.05
  const low = Math.min(...profile.map((p) => p[2]))
  const at = (d: number, h: number) =>
    ((1000 * d) / end).toFixed(1) + " " + (112 - (104 * (h - low)) / (top - low || 1)).toFixed(1)
  const line = (k: 1 | 2) => profile.map((p, i) => (i ? "L" : "M") + at(p[0], p[k])).join("")
  return (
    <svg className="skyline" viewBox="0 0 1000 116" preserveAspectRatio="none" aria-hidden>
      {crossings.map((c, i) => (
        <path key={i} d={`M${(1000 * c.km) / end} 0V116`} className="skyline-crossing" />
      ))}
      <path d={line(2) + "V116H0Z"} className="skyline-ground" />
      <path d={line(1)} className="skyline-flight" />
    </svg>
  )
}

function Logbook({
  pilot,
  more,
  again,
  library,
  copy,
}: {
  pilot: Pilot
  more: () => void
  again: () => void
  library: () => void
  copy: () => void
}) {
  const { ledger, stops, visited } = pilot
  const minutes = Math.max(1, Math.round(ledger.seconds / 60))
  const figures = [
    [km(ledger.km), t("volados", "flown")],
    [number(minutes) + " min", t("en el aire", "in the air")],
    [metres(ledger.highest), t("altitud máxima", "highest altitude")],
    [metres(ledger.lowest), t("pasada más baja", "lowest pass")],
    [
      number(ledger.crossings.length),
      ledger.crossings.length === 1
        ? t("vez has cruzado la frontera", "border crossing")
        : t("veces has cruzado la frontera", "border crossings"),
    ],
  ]
  return (
    <section className="logbook glass" aria-label={t("Resumen del vuelo", "Flight summary")}>
      <div className="logbook-title">
        <h2>{t("Final del recorrido", "End of the line")}</h2>
        {stops.length > 0 && (
          <span>
            {visited.size} / {stops.length} {t("lugares", "places")}
          </span>
        )}
        <Close label={t("Cerrar el resumen", "Close summary")} onClick={more} />
      </div>
      <Skyline pilot={pilot} />
      <dl>
        {figures.map(([value, label]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <div className="logbook-actions">
        <button className="primary" onClick={library}>
          {t("Elegir otro vuelo", "Choose another flight")}
        </button>
        <button onClick={again}>
          <RotateCcw size={15} />
          {t("Repetir", "Fly again")}
        </button>
        <button onClick={more}>{t("Seguir volando", "Keep flying")}</button>
        <button onClick={copy}>
          <Link2 size={15} />
          {t("Copiar enlace", "Copy link")}
        </button>
      </div>
    </section>
  )
}

const arrows: Record<string, [number, number]> = {
  arrowleft: [-1, 0],
  a: [-1, 0],
  arrowright: [1, 0],
  d: [1, 0],
  arrowup: [0, 1],
  w: [0, 1],
  arrowdown: [0, -1],
  s: [0, -1],
}

export function Cockpit({
  pilot,
  title,
  atlas,
  notes,
  blocked,
  close,
  copy,
  library,
  light,
}: {
  pilot: Pilot
  title: string
  atlas: Atlas
  notes: (Note | undefined)[]
  /** A dialog is open and owns the keyboard. */
  blocked: boolean
  close: () => void
  copy: () => void
  library: () => void
  light: () => void
}) {
  const now = useSyncExternalStore(pilot.subscribe, pilot.snapshot)
  const [hint, setHint] = useState(true)
  const [closedNote, closeNote] = useState<number>()
  const [log, setLog] = useState(true)
  const note = now.stop === undefined ? undefined : notes[now.stop]
  const country = now.country && atlas.countries[now.country]?.name
  const showLog = now.arrived && log

  const down = useEffectEvent((e: KeyboardEvent, held: Set<string>) => {
    if (blocked || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.target instanceof HTMLInputElement) return
    const k = e.key.toLowerCase()
    if (arrows[k]) {
      e.preventDefault()
      held.add(k)
      setHint(false)
    } else if (k === "q" || k === "-") pilot.accelerate(1 / 1.18)
    else if (k === "e" || k === "+" || k === "=") pilot.accelerate(1.18)
    else if (k === " " && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault()
      pilot.pause()
    } else if (e.repeat) return
    else if (k === "p") pilot.handOver()
    else if (k === "c") pilot.swapView()
    else if (k === "l") light()
  })
  useEffect(() => {
    const held = new Set<string>()
    const push = () => {
      let x = 0,
        y = 0
      for (const k of held) {
        x += arrows[k][0]
        y += arrows[k][1]
      }
      pilot.steer("keys", x, y)
    }
    const press = (e: KeyboardEvent) => {
      const before = held.size
      down(e, held)
      if (held.size !== before) push()
    }
    const lift = (e: KeyboardEvent) => {
      if (held.delete(e.key.toLowerCase())) push()
    }
    const drop = () => {
      held.clear()
      push()
    }
    window.addEventListener("keydown", press)
    window.addEventListener("keyup", lift)
    window.addEventListener("blur", drop)
    return () => {
      drop()
      window.removeEventListener("keydown", press)
      window.removeEventListener("keyup", lift)
      window.removeEventListener("blur", drop)
    }
  }, [pilot])
  useEffect(() => {
    if (!now.auto) setHint(false)
  }, [now.auto])
  useEffect(() => {
    if (!now.arrived) setLog(true)
  }, [now.arrived])

  return (
    <>
      {note && closedNote !== now.stop && !showLog && (
        <aside className="air-note glass" aria-live="polite" key={now.stop}>
          <div>
            <strong>{note.when}</strong>
            <Close label={t("Ocultar el texto", "Hide text")} onClick={() => closeNote(now.stop)} />
          </div>
          <span>
            <MapPin size={13} />
            {note.place}
          </span>
          <p>{note.text}</p>
          {note.link && (
            <a href={note.link} target="_blank" rel="noopener noreferrer" className="layer-link">
              {note.source}
              <ExternalLink size={12} />
            </a>
          )}
        </aside>
      )}
      {hint && !showLog && (
        <div className="air-hint glass">
          <span className="for-keys">
            <kbd>←</kbd>
            <kbd>→</kbd> {t("girar", "turn")} <kbd>↑</kbd>
            <kbd>↓</kbd> {t("subir y bajar", "climb and dive")}
          </span>
          <span>
            {t(
              "Arrastra sobre el paisaje para tomar los mandos.",
              "Drag across the landscape to take the controls.",
            )}
          </span>
        </div>
      )}
      {showLog && (
        <Logbook
          pilot={pilot}
          copy={copy}
          library={library}
          more={() => setLog(false)}
          again={() => {
            closeNote(undefined)
            pilot.restart()
          }}
        />
      )}
      {now.assist && !now.auto && !showLog && (
        <div className="air-assist" role="status">
          <Mountain size={15} />
          {t("El avión sube solo para no chocar", "The aircraft is climbing by itself to stay clear")}
        </div>
      )}
      <Radar pilot={pilot} borders={atlas.sections} at={now} />
      <section
        className={"cockpit glass" + (showLog ? " resting" : "")}
        aria-label={t("Mandos del avión", "Aircraft controls")}
      >
        <div className="cockpit-title">
          <h2>{title}</h2>
          <span aria-live="polite">{country && t("Sobre ", "Over ") + country}</span>
          <IconButton label={t("Copiar enlace", "Copy link")} tip="top" className="bare" onClick={copy}>
            <Link2 size={17} />
          </IconButton>
          <Close label={t("Terminar el vuelo", "End flight")} onClick={close} />
        </div>
        <div className="dials">
          <div>
            <dt>{t("Sobre el suelo", "Above ground")}</dt>
            <dd data-dial="clearance">{metres(now.clearance)}</dd>
          </div>
          <div>
            <dt>{t("Altitud", "Altitude")}</dt>
            <dd data-dial="altitude">{metres(now.altitude)}</dd>
          </div>
          <div>
            <dt>{t("Rumbo", "Heading")}</dt>
            <dd data-dial="heading">
              {Math.round(now.bearing) % 360}° {compass(now.bearing)}
            </dd>
          </div>
          <label className="throttle">
            <span>
              <Gauge size={13} />
              {same(number(Math.round(now.speed / 10) * 10) + " km/h")}
            </span>
            <input
              type="range"
              aria-label={t("Velocidad", "Speed")}
              min={0}
              max={100}
              value={(100 * Math.log(pilot.target / SPEEDS.least)) / Math.log(SPEEDS.most / SPEEDS.least)}
              onChange={(e) =>
                pilot.setSpeed(
                  SPEEDS.least * (SPEEDS.most / SPEEDS.least) ** (Number(e.currentTarget.value) / 100),
                )
              }
            />
          </label>
        </div>
        <div className="levers">
          <IconButton
            className="play-route"
            tip="top"
            label={now.paused ? t("Seguir", "Resume") : t("Parar en el aire", "Stop in mid-air")}
            onClick={() => pilot.pause()}
          >
            {now.paused ? <Play size={15} fill="currentColor" /> : <Pause size={15} fill="currentColor" />}
          </IconButton>
          {pilot.track && (
            <button className="lever" aria-pressed={now.auto} onClick={() => pilot.handOver()}>
              <Bot size={16} />
              {t("Piloto automático", "Autopilot")}
            </button>
          )}
          <button className="lever" onClick={pilot.swapView}>
            <Video size={16} />
            {now.outside ? t("Desde fuera", "From outside") : t("Desde la cabina", "From the cockpit")}
          </button>
          <button className="lever" onClick={light}>
            <Sun size={16} />
            {t("Cambiar la luz", "Change the light")}
          </button>
          {now.crossings > 0 && (
            <span className="crossings" title={t("Veces que has cruzado una frontera", "Border crossings")}>
              <Flag size={14} />
              {now.crossings}
            </span>
          )}
        </div>
        {pilot.track && (
          <div className="air-progress" aria-hidden>
            <i style={{ width: 100 * now.progress + "%" }} />
          </div>
        )}
      </section>
    </>
  )
}
