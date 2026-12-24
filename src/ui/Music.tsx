import { useEffect, useRef, useState } from "react"
import type { RefObject } from "react"
import {
  ChevronDown,
  Download,
  LoaderCircle,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX,
  Wind,
} from "lucide-react"
import { same, t } from "../i18n"
import { Orchestra } from "../audio"
import { Close, IconButton, readStored, store } from "./common"
import { themes, duration, landscapeSound, recording } from "../score"
import type { SoundLocation } from "../score"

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
  const breeze = useRef(0.42)
  const [playing, setPlaying] = useState(false)
  const [loading, setLoading] = useState(false)
  const [index, setIndex] = useState(0)
  const [volume, setVolume] = useState(() => {
    const saved = readStored<unknown>("volume", 0.56)
    return typeof saved === "number" && saved >= 0 && saved <= 1 ? saved : 0.56
  })
  const previous = useRef(0.56)
  const theme = themes[index]
  const end = duration(theme)

  useEffect(() => {
    if (!open) return
    const refresh = () => {
      setSeconds(Math.floor(score.current?.progress ?? 0))
      const here = source.current()
      const { name } = landscapeSound(here)
      setTerrain(here.moving ? t("En vuelo · ", "In flight · ") + name : name)
    }
    refresh()
    const timer = setInterval(refresh, 450)
    return () => clearInterval(timer)
  }, [open, index])
  const player = () => (score.current ??= new Orchestra(setIndex, () => source.current()))
  const sound = (v: number) => {
    if (v) breeze.current = v
    setAmbience(v)
    player()
      .environment(v)
      .catch(() => {
        setAmbience(0)
        notify(t("No se pudo iniciar el ambiente.", "The ambient sound could not start."))
      })
  }
  const toggle = async () => {
    if (loading) return
    if (playing) {
      score.current?.pause()
      setPlaying(false)
      return
    }
    try {
      setLoading(true)
      const v = volume || previous.current
      if (!volume) setVolume(v)
      await player().play(v)
      setPlaying(true)
    } catch {
      notify(
        t(
          "No se pudo iniciar la música. Inténtalo de nuevo.",
          "The music could not start. Please try again.",
        ),
      )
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
    if (playing) score.current?.volume(v)
    store("volume", v)
  }
  const step = (d: number) => {
    if (loading) return
    player().skip(d)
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
            <span className="eyebrow">{t("Música de Orbe", "Music from Orbe")}</span>
            <a
              className="piece-mp3"
              href={"./music/" + recording(theme)}
              download={theme.name + " · Orbe.mp3"}
              aria-label={
                t("Descargar la grabación de ", "Download the recording of ") +
                theme.name +
                t(" en MP3", " as an MP3")
              }
              title={t("Descargar una interpretación grabada", "Download a recorded performance")}
            >
              <Download size={14} aria-hidden /> {same("MP3")}
            </a>
            <Close onClick={close} />
          </div>
          <div className="piece-caption">
            <span>
              {String(index + 1).padStart(2, "0")} / {String(themes.length).padStart(2, "0")}
            </span>
            <span>{terrain}</span>
          </div>
          <div className="piece-picker">
            <h3>{theme.name}</h3>
            <ChevronDown size={16} aria-hidden />
            <select
              aria-label={t("Elegir pieza", "Choose a piece")}
              disabled={loading}
              value={index}
              onChange={(e) => step(Number(e.currentTarget.value) - index)}
            >
              {themes.map((piece, i) => (
                <option key={piece.name} value={i}>
                  {piece.name} · {clock(duration(piece))}
                </option>
              ))}
            </select>
          </div>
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
          <div className="play-controls">
            <IconButton
              label={t("Pieza anterior", "Previous piece")}
              tip="none"
              disabled={loading}
              onClick={() => step(-1)}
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
              onClick={() => step(1)}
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
            <IconButton label={t("Volumen máximo", "Full volume")} tip="none" onClick={() => volumeTo(1)}>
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
            <small>{t("Viento, oleaje y truenos lejanos", "Wind, waves and distant thunder")}</small>
          </div>
        </section>
      )}
    </div>
  )
}
