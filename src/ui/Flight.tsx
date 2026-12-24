import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import {
  ArrowLeftRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Link2,
  MapPin,
  Mountain,
  Pause,
  Plane,
  Play,
  RotateCcw,
} from "lucide-react"
import { locale, same, t } from "../i18n"
import type { Atlas } from "../atlas"
import { categories, statusLabels } from "../atlas"
import { angular, clamp, R } from "../geo"
import type { Course, Expedition } from "../globe/flight"
import { rates } from "../globe/flight"
import { fetchBook } from "../records"
import { Close, IconButton, Stroke } from "./common"
import { useRecord } from "./Records"

function km(number: number) {
  return number.toLocaleString(locale, { maximumFractionDigits: number < 10 ? 2 : 1 }) + " km"
}
function shape(course: Course, profile: number[][]) {
  const values = course.stretches.map((stretch) => {
    const count = Math.max(2, Math.ceil(((stretch.to - stretch.from) / course.length) * 1000))
    return Array.from({ length: count + 1 }, (_, i) => {
      const distance = stretch.from + ((stretch.to - stretch.from) * i) / count
      return {
        x: (distance / course.length) * 1000,
        y: course.elevation(i === count ? Math.max(stretch.from, distance - 0.00001) : distance, profile),
      }
    })
  })
  const min = Math.min(0, ...values.flat().map((p) => p.y))
  const max = Math.max(12, ...values.flat().map((p) => p.y))
  return values.map((points) => {
    const path = points
      .map(
        ({ x, y }, i) =>
          (i ? "L" : "M") + x.toFixed(2) + " " + (39 - (36 * (y - min)) / (max - min)).toFixed(2),
      )
      .join("")
    return { path, fill: path + "V42H" + points[0].x + "Z" }
  })
}
type Marker = { at: number; sector: number; name: string; story: number }
function Profile({
  course,
  profile,
  at,
  seek,
  stops,
  jump,
}: {
  course: Course
  profile?: number[][]
  at: number
  seek: (d: number) => void
  stops: Marker[]
  jump: (d: number) => void
}) {
  const curves = useMemo(() => (profile ? shape(course, profile) : []), [course, profile])
  return (
    <div className="profile">
      <svg viewBox="0 0 1000 42" preserveAspectRatio="none" aria-hidden>
        <defs>
          <linearGradient id="elevation" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#f4cb83" stopOpacity=".6" />
            <stop offset="1" stopColor="#f4cb83" stopOpacity=".07" />
          </linearGradient>
        </defs>
        {curves.map(({ path, fill }, i) => (
          <g key={i}>
            <path d={fill} fill="url(#elevation)" />
            <path
              d={path}
              fill="none"
              stroke="#f9d99d"
              strokeWidth="1.25"
              vectorEffect="non-scaling-stroke"
            />
          </g>
        ))}
      </svg>
      <div className="profile-progress" style={{ width: (100 * at) / course.length + "%" }} />
      <input
        type="range"
        min={0}
        max={1000}
        step={1}
        value={Math.round((at * 1000) / course.length)}
        aria-label={t("Posición en la frontera", "Position along the border")}
        aria-valuetext={km(at) + t(" de ", " of ") + km(course.length)}
        onChange={(e) => seek((Number(e.currentTarget.value) * course.length) / 1000)}
      />
      {stops.map((stop, i) => (
        <button
          key={stop.story}
          type="button"
          className="flight-marker"
          style={{
            left: (100 * stop.at) / course.length + "%",
            top: i && stop.at - stops[i - 1].at < course.length * 0.064 ? "70%" : "23%",
          }}
          aria-label={t("Volar a ", "Fly to ") + stop.name}
          title={stop.name}
          onClick={() => jump(stop.at)}
        />
      ))}
    </div>
  )
}

export function Flight({
  atlas,
  flight,
  read,
  close,
  copy,
  pilot,
}: {
  atlas: Atlas
  flight: Expedition
  read: (year: number) => void
  close: () => void
  copy: () => void
  pilot?: () => void
}) {
  const { distance, playing, rate, direction, height, transit } = useSyncExternalStore(
    flight.subscribe,
    flight.snapshot,
  )
  const { course } = flight
  const { border } = course
  const { record } = useRecord(border.pair)
  const notes = useRef<HTMLElement>(null)
  const [profiles, setProfiles] = useState<number[][]>()
  const [story, setStory] = useState(true)
  const [page, show] = useState<number>()
  const [failed, setFailed] = useState(false)
  const [retry, request] = useState(0)
  useEffect(() => {
    let mounted = true
    fetchBook("profiles")
      .then((data) => {
        if (mounted) setProfiles(data[border.pair])
      })
      .catch(() => {
        if (mounted) setFailed(true)
      })
    return () => {
      mounted = false
    }
  }, [border, retry])
  const position = course.at(distance)
  const {
    leg: { segment, index },
  } = position
  const part = course.stretches[index]
  const end = direction === 1 ? distance === course.length : distance === 0
  const current = profiles ? course.elevation(distance, profiles) : undefined
  const stories = useMemo(
    (): [string, string][] => [[t("El trazado", "The line"), border.note], ...(record?.events ?? [])],
    [border, record],
  )
  const stops = useMemo(
    () =>
      stories
        .flatMap(([label], story) => {
          const place = record?.places?.[label]
          if (!place) return []
          const at = course.nearest(place)
          return [{ at, story, name: place.name, sector: course.at(at).leg.index }]
        })
        .sort((a, b) => a.at - b.at),
    [stories, course, record],
  )
  const here = stops
    .filter(
      (stop) =>
        stop.sector === index && Math.abs(stop.at - distance) < clamp((part.to - part.from) * 0.053, 0.1, 45),
    )
    .sort((a, b) => Math.abs(a.at - distance) - Math.abs(b.at - distance))[0]
  const general = stories.map((_, i) => i).filter((i) => !stops.some((stop) => stop.story === i))
  const selected =
    page ??
    here?.story ??
    general[Math.min(general.length - 1, Math.floor((distance / course.length) * general.length))]
  useEffect(() => {
    if (notes.current) notes.current.scrollTop = 0
  }, [selected, border.pair])
  const landmark = stops.find((stop) => stop.story === selected)
  const jump = (km: number) => {
    flight.pause()
    flight.seek(km)
    setStory(true)
    show(undefined)
  }
  const [date, note] = stories[selected] ?? stories[0]
  const places = useMemo(
    () =>
      Object.values(atlas.landscapes).filter(
        (p) =>
          p.span < 350 &&
          (p.centerCode === border.a.code ||
            p.centerCode === border.b.code ||
            angular(p, border.frame) * R < border.frame.span),
      ),
    [atlas, border],
  )
  let nearby = "",
    closest = clamp((part.to - part.from) * 0.11, 4, 35)
  for (const p of places) {
    const d = angular(p, position) * R
    if (d < closest) {
      nearby = p.name
      closest = d
    }
  }
  return (
    <>
      {story && (
        <aside
          ref={notes}
          className="flight-notes glass"
          aria-label={t("Historia durante el vuelo", "History along the flight")}
        >
          <div className="eyebrow">
            {selected ? (
              <button
                className="story-date"
                title={t("Abrir la cronología de la frontera", "Open the border’s timeline")}
                aria-label={t("Abrir la cronología de ", "Open the timeline at ") + date}
                onClick={() => read(parseInt(date, 10))}
              >
                {date}
                <ChevronRight size={12} />
              </button>
            ) : (
              date
            )}
            <span>
              {selected + 1} / {stories.length}
            </span>
            <IconButton
              label={t("Historia anterior", "Previous story")}
              tip="none"
              className="bare"
              onClick={() => show((selected + stories.length - 1) % stories.length)}
            >
              <ChevronLeft size={15} />
            </IconButton>
            <IconButton
              label={t("Historia siguiente", "Next story")}
              tip="none"
              className="bare"
              onClick={() => show((selected + 1) % stories.length)}
            >
              <ChevronRight size={15} />
            </IconButton>
            <Close label={t("Ocultar historia", "Hide story")} onClick={() => setStory(false)} />
          </div>
          {landmark &&
            (here === landmark ? (
              <div className="flight-place">
                <MapPin size={13} />
                {landmark.name}
              </div>
            ) : (
              <button className="stop-jump" onClick={() => jump(landmark.at)}>
                <MapPin size={13} />
                {landmark.name}
                <ChevronRight size={12} />
              </button>
            ))}
          <p key={selected}>{note}</p>
          {page !== undefined && (
            <button className="layer-link" onClick={() => show(undefined)}>
              {t("Seguir el vuelo", "Follow the flight")}
            </button>
          )}
        </aside>
      )}
      <section className="flight-bar glass" aria-label={t("Vuelo de frontera", "Border flight")}>
        <div className="flight-title">
          <Plane size={18} />
          <h2>{border.title}</h2>
          {pilot && (
            <button className="take-over" onClick={pilot}>
              {t("Pilotar", "Take the controls")}
            </button>
          )}
          <IconButton
            label={t("Historias del vuelo", "Stories along the way")}
            tip="top"
            className="bare"
            aria-pressed={story}
            onClick={() => setStory(!story)}
          >
            <BookOpen size={17} />
          </IconButton>
          <IconButton
            label={t("Copiar enlace de vuelo", "Copy link to this flight")}
            tip="top"
            className="bare"
            onClick={copy}
          >
            <Link2 size={17} />
          </IconButton>
          <Close label={t("Terminar vuelo", "End flight")} onClick={close} />
        </div>
        <div className="flight-stats">
          <span>
            <Stroke type={segment.type} small />
            {categories[segment.type].label}
          </span>
          <span>
            {transit
              ? t("Cambio de sector", "Changing sector")
              : statusLabels[segment.status] ||
                nearby ||
                (course.stretches.length > 1
                  ? same("Sector ") + (index + 1) + " / " + course.stretches.length
                  : "")}
          </span>
          {current !== undefined ? (
            <span
              title={t("Cota aproximada del terreno · NOAA ETOPO", "Approximate ground height · NOAA ETOPO")}
            >
              <Mountain size={14} />≈ {current.toLocaleString(locale)} m
            </span>
          ) : failed ? (
            <button
              onClick={() => {
                setFailed(false)
                request((r) => r + 1)
              }}
            >
              {t("Recargar perfil", "Reload profile")}
            </button>
          ) : null}
        </div>
        <Profile
          course={course}
          profile={profiles}
          at={distance}
          seek={flight.seek}
          stops={stops}
          jump={jump}
        />
        <div className="transport">
          <IconButton
            label={
              playing
                ? t("Pausar vuelo", "Pause flight")
                : end
                  ? t("Repetir vuelo", "Fly again")
                  : t("Continuar vuelo", "Resume flight")
            }
            className="play-route"
            onClick={flight.toggle}
            tip="top"
          >
            {playing ? (
              <Pause size={15} fill="currentColor" />
            ) : end ? (
              <RotateCcw size={17} />
            ) : (
              <Play size={15} fill="currentColor" />
            )}
          </IconButton>
          <span className="distance">
            <b>{km(distance)}</b> / {km(course.length)}
          </span>
          <IconButton
            label={t("Invertir sentido", "Reverse direction")}
            tip="top"
            className="bare"
            onClick={flight.reverse}
            aria-pressed={direction < 0}
          >
            <ArrowLeftRight size={17} />
          </IconButton>
          <button
            className="flight-height"
            title={t("Cambiar la altura de vuelo", "Change flight height")}
            aria-label={t("Altura de vuelo", "Flight height")}
            onClick={flight.altitude}
          >
            <Mountain size={15} />
            {[t("Baja", "Low"), t("Media", "Medium"), t("Alta", "High")][height]}
          </button>
          <select
            aria-label={t("Velocidad del vuelo", "Flight speed")}
            value={rate}
            onChange={(e) => flight.speed(Number(e.currentTarget.value))}
          >
            {rates.map((v) => (
              <option key={v} value={v}>
                {v.toLocaleString(locale)}×
              </option>
            ))}
          </select>
        </div>
      </section>
    </>
  )
}
