import { useEffect, useRef, useState } from "react"
import type { RefObject } from "react"
import {
  ChevronDown,
  Circle,
  Download,
  LoaderCircle,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Square,
  Volume1,
  Volume2,
  VolumeX,
  Wind,
} from "lucide-react"
import { LIVING, Orchestra } from "../audio"
import { audible } from "../ambience"
import type { Sound } from "../ambience"
import type { Plan } from "../journey"
import { same, t } from "../i18n"
import { Close, IconButton, readStored, store } from "./common"
import { themes, duration, landscapeSound, recording } from "../score"
import type { SoundLocation } from "../score"
import { airLine, keyName, orchestraLine, placeName, text, tuneLine } from "./musicText"
import { Skyline } from "./Skyline"
import { capture } from "./capture"

const clock = (s: number) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0")

export function Music({
  open,
  togglePanel,
  close,
  action,
  where,
  notify,
}: {
  open: boolean
  togglePanel: () => void
  close: () => void
  action: RefObject<() => void>
  where: () => SoundLocation
  notify: (s: string) => void
}) {
  const score = useRef<Orchestra | undefined>(undefined)
  const [seconds, setSeconds] = useState(0)
  const [ambience, setAmbience] = useState(0)
  const [terrain, setTerrain] = useState("")
  const source = useRef(where)
  source.current = where
  const level = (key: string, fallback: number) => {
    const saved = readStored<unknown>(key, fallback)
    return typeof saved === "number" && saved >= 0 && saved <= 1 ? saved : fallback
  }
  // The place sounds along with the music unless it was switched off.
  const breeze = useRef(level("ambience", 0.35) || 0.35)
  const windy = useRef(level("ambience", 0.35) > 0)
  const [plan, setPlan] = useState<Plan>()
  const [air, setAir] = useState<Sound[]>([])
  const [year, setYear] = useState<number>()
  const [keeping, setKeeping] = useState<Awaited<ReturnType<typeof capture>>>()
  const [playing, setPlaying] = useState(false)
  const [loading, setLoading] = useState(false)
  const [index, setIndex] = useState(LIVING)
  const [volume, setVolume] = useState(() => level("volume", 0.56))
  const previous = useRef(0.56)
  const living = index === LIVING
  const theme = living ? undefined : themes[index]
  const end = theme ? duration(theme) : 0

  useEffect(() => {
    if (!open) return
    const refresh = () => {
      setSeconds(Math.floor(score.current?.progress ?? 0))
      const here = source.current()
      const { name } = landscapeSound(here)
      setTerrain(placeName(here, name))
      setAir((old) => {
        const now = audible(here)
        return now.join() === old.join() ? old : now
      })
      setYear(here.year)
      setPlan(score.current?.reading?.plan)
    }
    refresh()
    const timer = setInterval(refresh, 450)
    return () => clearInterval(timer)
  }, [open, index])
  const player = () => (score.current ??= new Orchestra(setIndex, () => source.current()))
  const sound = (v: number, chosen = true) => {
    if (v) breeze.current = v
    if (chosen) {
      windy.current = v > 0
      store("ambience", v)
    }
    const loud = volume || previous.current
    if (v && !volume) setVolume(loud)
    setAmbience(v)
    player()
      .environment(v, v ? loud : undefined)
      .catch(() => {
        setAmbience(0)
        notify(t("No se pudo iniciar el ambiente.", "The ambience could not start."))
      })
  }
  const toggle = async () => {
    if (loading) return
    if (playing) {
      score.current?.pause()
      if (ambience) sound(0, false)
      setPlaying(false)
      setPlan(undefined)
      return
    }
    try {
      setLoading(true)
      const v = volume || previous.current
      if (!volume) setVolume(v)
      await player().play(v)
      setPlaying(true)
      if (windy.current && !ambience) sound(breeze.current, false)
    } catch {
      notify(t("No se pudo iniciar la música. Inténtalo de nuevo.", "The music could not start. Try again."))
    } finally {
      setLoading(false)
    }
  }
  action.current = toggle
  useEffect(
    () => () => {
      score.current?.destroy()
    },
    [],
  )
  const volumeTo = (v: number) => {
    if (v !== 0) previous.current = v
    setVolume(v)
    if (playing || ambience) score.current?.volume(v)
    store("volume", v)
  }
  const keep = async () => {
    if (keeping) {
      setKeeping(undefined)
      await keeping.finish(text.file)
      return
    }
    try {
      if (!playing) await toggle()
      setKeeping(capture(player().tap()))
    } catch {
      notify(text.unable)
    }
  }
  const choose = (go: () => void) => {
    if (loading) return
    go()
    setSeconds(0)
    if (!playing) void toggle()
  }

  return (
    <div className="music-control">
      <button
        className={"music-button glass " + (playing || ambience ? "playing" : "")}
        aria-label={t("Música", "Music")}
        aria-expanded={open}
        onClick={() => {
          if (!open && !score.current) void toggle()
          togglePanel()
        }}
      >
        {loading ? (
          <LoaderCircle className="loading-icon" size={18} />
        ) : (
          <span className="bars" aria-hidden>
            {[8, 14, 20, 11, 16, 7].map((h, i) => (
              <i key={i} style={{ height: h, animationDelay: -i * 0.24 + "s" }} />
            ))}
          </span>
        )}
        <span className="music-label">{t("Música", "Music")}</span>
      </button>
      {open && (
        <section className="popover music-pop glass" aria-label={t("Reproductor", "Player")}>
          <div className="pop-title">
            <span className="eyebrow">{t("Música de Orbe", "Music of Orbe")}</span>
            {theme && (
              <a
                className="piece-mp3"
                href={"./music/" + recording(theme)}
                download={theme.name + same(" · Orbe.mp3")}
                aria-label={t(
                  `Descargar la grabación de ${theme.name} en MP3`,
                  `Download the recording of ${theme.name} as an MP3`,
                )}
                title={t("Descargar una interpretación grabada", "Download a recorded performance")}
              >
                <Download size={14} aria-hidden /> {same("MP3")}
              </a>
            )}
            <Close onClick={close} />
          </div>
          <div className="piece-caption">
            <span>
              {theme && String(index + 1).padStart(2, "0") + " / " + String(themes.length).padStart(2, "0")}
            </span>
            <span>{terrain}</span>
          </div>
          <div className="piece-picker">
            <h3>{theme?.name ?? text.living}</h3>
            <ChevronDown size={16} aria-hidden />
            <select
              aria-label={t("Elegir pieza", "Choose a piece")}
              disabled={loading}
              value={index}
              onChange={(e) => {
                const i = Number(e.currentTarget.value)
                choose(() => player().choose(i))
              }}
            >
              <option value={LIVING}>{text.living}</option>
              {themes.map((piece, i) => (
                <option key={piece.name} value={i}>
                  {piece.name} · {clock(duration(piece))}
                </option>
              ))}
            </select>
          </div>
          {living && (
            <>
              <Skyline player={score.current} plan={plan} />
              {plan && (
                <dl className="score-facts">
                  <dt>{text.tune}</dt>
                  <dd>{tuneLine(plan)}</dd>
                  <dt>{text.key}</dt>
                  <dd>{keyName(plan)}</dd>
                  <dt>{text.orchestra}</dt>
                  <dd>{orchestraLine(year)}</dd>
                </dl>
              )}
            </>
          )}
          {theme && (
            <div className="piece-position">
              <time>{clock(seconds)}</time>
              <input
                aria-label={t("Posición de la pieza", "Position in the piece")}
                aria-valuetext={clock(seconds)}
                type="range"
                min="0"
                max={Math.floor(end)}
                value={Math.min(seconds, Math.floor(end))}
                disabled={loading}
                onChange={(e) => {
                  const next = Number(e.currentTarget.value)
                  setSeconds(next)
                  player().seek(next)
                }}
              />
              <time>{clock(end)}</time>
            </div>
          )}
          <div className="play-controls">
            <IconButton
              label={t("Pieza anterior", "Previous piece")}
              tip="none"
              disabled={loading}
              onClick={() => choose(() => player().skip(-1))}
            >
              <SkipBack size={16} />
            </IconButton>
            <IconButton
              label={playing ? t("Pausar música", "Pause music") : t("Reproducir música", "Play music")}
              tip="none"
              className="play"
              disabled={loading}
              onClick={toggle}
            >
              {loading ? (
                <LoaderCircle className="loading-icon" />
              ) : playing ? (
                <Pause fill="currentColor" />
              ) : (
                <Play fill="currentColor" />
              )}
            </IconButton>
            <IconButton
              label={t("Pieza siguiente", "Next piece")}
              tip="none"
              disabled={loading}
              onClick={() => choose(() => player().skip(1))}
            >
              <SkipForward size={16} />
            </IconButton>
          </div>
          <div className="volume">
            <IconButton
              label={volume ? t("Silenciar", "Mute") : t("Activar sonido", "Unmute")}
              tip="none"
              onClick={() => volumeTo(volume ? 0 : previous.current)}
            >
              {volume > 0 ? <Volume1 size={17} /> : <VolumeX size={17} />}
            </IconButton>
            <input
              type="range"
              min="0"
              max="1"
              step=".01"
              aria-label={t("Volumen", "Volume")}
              value={volume}
              onChange={(e) => volumeTo(Number(e.currentTarget.value))}
            />
            <IconButton label={t("Volumen máximo", "Maximum volume")} tip="none" onClick={() => volumeTo(1)}>
              <Volume2 size={17} />
            </IconButton>
          </div>
          <div className="ambience">
            <div className="ambience-label">
              <button
                type="button"
                aria-label={t("Sonido ambiente", "Ambient sound")}
                aria-pressed={ambience > 0}
                onClick={() => sound(ambience ? 0 : breeze.current)}
              >
                <Wind size={16} /> {t("Ambiente", "Ambience")}
              </button>
              <span>{ambience ? Math.round(ambience * 100) + t(" %", "%") : t("Apagado", "Off")}</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step=".01"
              aria-label={t("Volumen del ambiente", "Ambience volume")}
              value={ambience}
              onChange={(e) => sound(Number(e.currentTarget.value))}
            />
            <small>{airLine(air)}</small>
          </div>
          <div className="keep">
            <button
              type="button"
              aria-pressed={!!keeping}
              title={text.keepHint}
              disabled={loading}
              onClick={keep}
            >
              {keeping ? <Square size={13} fill="currentColor" /> : <Circle size={13} fill="currentColor" />}
              {keeping ? text.stop : text.keep}
            </button>
          </div>
        </section>
      )}
    </div>
  )
}
