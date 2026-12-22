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
      setTerrain(here.moving ? "En vuelo · " + name : name)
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
        notify("No se pudo iniciar el ambiente.")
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
      notify("No se pudo iniciar la música. Inténtalo de nuevo.")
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
        aria-label="Música"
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
        <span className="music-label">Música</span>
      </button>
      {open && (
        <section className="popover music-pop glass" aria-label="Reproductor">
          <div className="pop-title">
            <span className="eyebrow">Música de Orbe</span>
            <a
              className="piece-mp3"
              href={"./music/" + recording(theme)}
              download={theme.name + " · Orbe.mp3"}
              aria-label={"Descargar la grabación de " + theme.name + " en MP3"}
              title="Descargar una interpretación grabada"
            >
              <Download size={14} aria-hidden /> MP3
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
              aria-label="Elegir pieza"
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
              aria-label="Posición de la pieza"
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
            <IconButton label="Pieza anterior" tip="none" disabled={loading} onClick={() => step(-1)}>
              <SkipBack size={16} />
            </IconButton>
            <IconButton
              label={playing ? "Pausar música" : "Reproducir música"}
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
            <IconButton label="Pieza siguiente" tip="none" disabled={loading} onClick={() => step(1)}>
              <SkipForward size={16} />
            </IconButton>
          </div>
          <div className="volume">
            <IconButton
              label={volume ? "Silenciar" : "Activar sonido"}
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
              aria-label="Volumen"
              value={volume}
              onChange={(e) => volumeTo(Number(e.currentTarget.value))}
            />
            <IconButton label="Volumen máximo" tip="none" onClick={() => volumeTo(1)}>
              <Volume2 size={17} />
            </IconButton>
          </div>
          <div className="ambience">
            <div className="ambience-label">
              <button
                type="button"
                aria-label="Sonido ambiente"
                aria-pressed={ambience > 0}
                onClick={() => sound(ambience ? 0 : breeze.current)}
              >
                <Wind size={16} /> Ambiente
              </button>
              <span>{ambience ? Math.round(ambience * 100) + " %" : "Apagado"}</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step=".01"
              aria-label="Volumen del ambiente"
              value={ambience}
              onChange={(e) => sound(Number(e.currentTarget.value))}
            />
            <small>Viento, oleaje y truenos lejanos</small>
          </div>
        </section>
      )}
    </div>
  )
}
