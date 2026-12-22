import { useEffect, useRef, useState } from "react"
import type { RefObject } from "react"
import { LoaderCircle, Pause, Play, SkipBack, SkipForward, Volume1, Volume2, VolumeX } from "lucide-react"
import { Orchestra, themes } from "../audio"
import { Close, IconButton, readStored, store } from "./common"

export function Music({
  open,
  togglePanel,
  close,
  action,
  notify,
}: {
  open: boolean
  togglePanel: () => void
  close: () => void
  action: RefObject<() => void>
  notify: (s: string) => void
}) {
  const score = useRef<Orchestra | undefined>(undefined)
  const [playing, setPlaying] = useState(false)
  const [loading, setLoading] = useState(false)
  const [index, setIndex] = useState(0)
  const [volume, setVolume] = useState(() => {
    const saved = readStored<unknown>("volume", 0.56)
    return typeof saved === "number" && saved >= 0 && saved <= 1 ? saved : 0.56
  })
  const previous = useRef(0.56)
  const toggle = async () => {
    if (loading) return
    if (playing) {
      score.current?.pause()
      setPlaying(false)
      return
    }
    try {
      setLoading(true)
      score.current ??= new Orchestra(setIndex)
      const v = volume || previous.current
      if (!volume) setVolume(v)
      await score.current.play(v)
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
    score.current?.volume(v)
    store("volume", v)
  }
  const step = (d: number) => {
    if (!score.current || loading) return
    score.current.skip(d)
    if (!playing) void toggle()
  }

  return (
    <div className="music-control">
      <button
        className={"music-button glass " + (playing ? "playing" : "")}
        aria-label="Música"
        aria-expanded={open}
        onClick={() => {
          if (!open && !playing) void toggle()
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
            <Close onClick={close} />
          </div>
          <h3>{themes[index].name}</h3>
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
        </section>
      )}
    </div>
  )
}
