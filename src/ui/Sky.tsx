import { useMemo, useRef, useSyncExternalStore } from "react"
import { Eclipse, Link2, Pause, Play, Radio, Sparkles, Lamp, Sun, X } from "lucide-react"
import { countryAt } from "../atlas"
import type { Areas, Atlas } from "../atlas"
import { coordinate, geographic } from "../geo"
import type { Position } from "../geo"
import type { Viewport } from "../globe/camera"
import type { Layers } from "../globe/renderer"
import type { Moment, SkyClock } from "../sky/clock"
import { eclipsePlaces, eclipseText, paceNames, paces, seasonText, skyText as text } from "../sky/text"
import { locale, number } from "../i18n"
import { Close, IconButton, Toggle } from "./common"
import { useCentre } from "./Worlds"

const DAY = 86400000
const percent = (share: number) => number(share, { style: "percent" })
const clock = (ms: number, seconds = false) =>
  new Date(ms).toLocaleTimeString(locale, {
    hour: "2-digit",
    minute: "2-digit",
    second: seconds ? "2-digit" : undefined,
  })
const longDate = (ms: number) =>
  new Date(ms).toLocaleDateString(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  })
const shortDate = (ms: number) =>
  new Date(ms).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" })
const span = (ms: number) => {
  const minutes = Math.round(ms / 60000)
  return Math.floor(minutes / 60) + " h " + String(minutes % 60).padStart(2, "0") + " min"
}
const startOfDay = (ms: number) => new Date(ms).setHours(0, 0, 0, 0)
const dayOfYear = (ms: number) =>
  Math.round((startOfDay(ms) - new Date(new Date(ms).getFullYear(), 0, 1).getTime()) / DAY)

type Props = {
  sky: SkyClock
  areas: Areas
  atlas?: Atlas
  centre: Position
  layers: Layers
  setLayer: <K extends keyof Layers>(key: K, value: Layers[K]) => void
  layout: (area?: Viewport) => void
  go: (moment?: Moment) => void
  share: () => void
  close: () => void
}

export function SkyPanel({ sky, areas, atlas, centre, layers, setLayer, layout, go, share, close }: Props) {
  const { time, live, playing, pace, eclipse, spot } = useSyncExternalStore(sky.subscribe, sky.snapshot)
  const panel = useRef<HTMLElement>(null)
  useCentre(panel, layout)
  const moments = useMemo(() => sky.moments(), [sky])
  const eclipses = moments.filter((m) => m.kind === "total" || m.kind === "annular")
  const seasons = moments.filter((m) => m.kind === "season" || m.kind === "polar")

  const nameAt = (place: Position) => {
    const code = countryAt(areas, place)
    return code && atlas ? atlas.countries[code]?.name : undefined
  }
  const zenith = geographic(...sky.heavens().sun)
  const place = spot ?? centre
  // Sunrise only changes with the day and the place. Skip it on other frames.
  const local = Math.floor((time + place.lon * 240000) / DAY)
  const lat = Math.round(place.lat * 10) / 10,
    lon = Math.round(place.lon * 10) / 10
  const day = useMemo(() => sky.day({ lat, lon }), [sky, local, lat, lon])
  const cover = useMemo(() => (spot ? sky.cover(spot) : undefined), [sky, spot, eclipse])
  const { rise, set, high } = day
  const light =
    rise === undefined || set === undefined ? (high ? DAY : 0) : set > rise ? set - rise : set + DAY - rise
  const polar = rise === undefined || set === undefined
  const current = moments.find((m) => Math.abs(m.time - time) < 3 * 3600000)
  const heading = live
    ? text.now
    : eclipse !== undefined
      ? eclipseText[moments.find((m) => m.time === eclipse)?.kind === "annular" ? "annular" : "total"].title
      : current && seasonText[current.id]
        ? seasonText[current.id].title
        : text.free
  const story = live
    ? text.intro
    : eclipse !== undefined
      ? eclipseText[moments.find((m) => m.time === eclipse)?.kind === "annular" ? "annular" : "total"].text
      : current
        ? seasonText[current.id]?.text
        : undefined

  return (
    <article ref={panel} className="details sky-panel glass" data-window aria-label={text.panel}>
      <div className="sheet-actions">
        <span className="eyebrow">{text.title}</span>
        <IconButton label={text.share} className="bare" onClick={share}>
          <Link2 size={17} />
        </IconButton>
        <Close onClick={close} label={text.close} />
      </div>
      <div className="sheet-body">
        <h2>{heading}</h2>
        <p className="sky-date">{longDate(time)}</p>
        <div className="sky-clock">
          <time dateTime={new Date(time).toISOString()}>{clock(time, live)}</time>
          <button className={"sky-live" + (live ? " on" : "")} aria-pressed={live} onClick={() => go()}>
            <Radio size={13} /> {live ? text.live : text.goLive}
          </button>
        </div>
        <div className="sky-transport">
          <button
            className="sky-play"
            aria-label={playing ? text.pause : text.play}
            onClick={() => sky.play(!playing)}
          >
            {playing ? <Pause size={17} /> : <Play size={17} />}
          </button>
          <div className="relief-levels" role="group" aria-label={text.pace}>
            {paces.map((value) => (
              <button key={value} aria-pressed={pace === value} onClick={() => sky.play(playing, value)}>
                {paceNames[value]}
              </button>
            ))}
          </div>
        </div>
        <label className="sky-slider">
          <span>{text.hour}</span>
          <input
            type="range"
            aria-label={text.hour}
            aria-valuetext={clock(time)}
            min={0}
            max={1439}
            value={Math.floor((time - startOfDay(time)) / 60000)}
            onChange={(e) => sky.set(startOfDay(time) + Number(e.currentTarget.value) * 60000)}
          />
        </label>
        <label className="sky-slider">
          <span>{text.day}</span>
          <input
            type="range"
            aria-label={text.day}
            aria-valuetext={shortDate(time)}
            min={0}
            max={364}
            value={Math.min(364, dayOfYear(time))}
            onChange={(e) => {
              const date = new Date(time)
              date.setMonth(0, 1 + Number(e.currentTarget.value))
              sky.set(date.getTime())
            }}
          />
        </label>
        {story && <p className="prose">{story}</p>}

        <dl className="sky-figures">
          <div>
            <dt>{text.zenith}</dt>
            <dd>{nameAt(zenith) ?? text.sea}</dd>
            <small>
              {coordinate(zenith.lat, "lat")} · {coordinate(zenith.lon, "lon")}
            </small>
          </div>
          <div>
            <dt>{text.moon}</dt>
            <dd>{percent(sky.moon().share)}</dd>
          </div>
          <div>
            <dt>{text.daylight}</dt>
            <dd>{polar ? (high ? "24 h" : "0 h") : span(light)}</dd>
            <small>{spot ? text.chosen : text.here}</small>
          </div>
        </dl>

        {spot ? (
          <section className="sky-spot" aria-label={text.chosen}>
            <header>
              <strong>{nameAt(spot) ?? text.sea}</strong>
              <IconButton label={text.clear} tip="none" className="bare" onClick={() => sky.mark()}>
                <X size={15} />
              </IconButton>
            </header>
            {polar ? (
              <p>{high ? text.always : text.never}</p>
            ) : (
              <p>
                {text.rise} <b>{clock(rise)}</b> · {text.set} <b>{clock(set)}</b>
              </p>
            )}
            {eclipse !== undefined && (
              <p>
                {cover ? (
                  <>
                    {text.covered} <b>{percent(Math.floor(cover.share * 100) / 100)}</b> · {clock(cover.time)}
                  </>
                ) : (
                  text.noCover
                )}
              </p>
            )}
            <small>{text.zone}</small>
          </section>
        ) : (
          <p className="sky-tip">{text.touch}</p>
        )}

        <h3 className="eyebrow">{text.eclipses}</h3>
        <ul className="sky-moments">
          {eclipses.map((m) => {
            const key = m.id.slice(8)
            return (
              <li key={m.id}>
                <button aria-pressed={eclipse === m.time} onClick={() => go(m)}>
                  <Eclipse size={17} />
                  <span>
                    <strong>{shortDate(m.time)}</strong>
                    <small>
                      {eclipseText[m.kind as "total" | "annular"].title} ·{" "}
                      {eclipsePlaces[key] ?? nameAt(m.view) ?? text.sea}
                    </small>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
        <h3 className="eyebrow">{text.year}</h3>
        <ul className="sky-moments">
          {seasons.map((m) => (
            <li key={m.id}>
              <button aria-pressed={!live && current?.id === m.id} onClick={() => go(m)}>
                <Sun size={17} />
                <span>
                  <strong>{seasonText[m.id].title}</strong>
                  <small>{shortDate(m.time)}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className="sky-switches">
          <div className="option">
            <Lamp size={16} />
            <span>{text.lamps}</span>
            <Toggle label={text.lamps} enabled={layers.lamps} onChange={(v) => setLayer("lamps", v)} />
          </div>
          <div className="option">
            <Sparkles size={16} />
            <span>{text.aurora}</span>
            <Toggle
              label={text.aurora}
              enabled={layers.aurora && !layers.lite}
              disabled={layers.lite}
              onChange={(v) => setLayer("aurora", v)}
            />
          </div>
        </div>
        <p className="sky-method">{text.method}</p>
      </div>
    </article>
  )
}
