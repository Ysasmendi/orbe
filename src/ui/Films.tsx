import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import {
  ExternalLink,
  Link2,
  Pause,
  Play,
  ScrollText,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react"
import { t } from "../i18n"
import { films } from "../films/index"
import type { Film } from "../films/model"
import type { Director } from "../films/director"
import { bibliography, spoken } from "../films/timeline"
import { references } from "../films/sources"
import type { Viewport } from "../globe/camera"
import { Close, Dialog, IconButton, store } from "./common"
import "./films.css"

const clock = (s: number) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0")
const cover = (film: Film) => ({ backgroundImage: `url("./films/${film.id}.jpg")` })
/** Close enough for a shelf. The player knows the exact length. */
function minutes(film: Film) {
  const lines = film.chapters.flatMap((c) => c.shots.flatMap((s) => s.lines))
  const shots = film.chapters.reduce((n, c) => n + c.shots.length, 0)
  return Math.round((lines.reduce((n, l) => n + spoken(l.say), 0) + shots * 4) / 60)
}

export function FilmLibrary({ go, close }: { go: (film: Film) => void; close: () => void }) {
  return (
    <Dialog title={t("Documentales", "Documentaries")} onClose={close} className="film-library">
      <div className="dialog-heading">
        <div>
          <h2>{t("Documentales", "Documentaries")}</h2>
          <p>
            {t(
              "Películas que se ruedan en directo sobre el globo. Páralas cuando quieras y explora.",
              "Films shot live on the globe. Stop them whenever you like and explore.",
            )}
          </p>
        </div>
        <Close label={t("Cerrar los documentales", "Close the documentaries")} onClick={close} />
      </div>
      <div className="film-shelf">
        {films.map((film) => (
          <button key={film.id} aria-label={film.title} onClick={() => go(film)}>
            <span className="film-cover" style={cover(film)} aria-hidden />
            <span className="film-card">
              <small>
                {minutes(film)} min · {film.chapters.length} {t("capítulos", "chapters")}
              </small>
              <strong>{film.title}</strong>
              <em>{film.subtitle}</em>
              <span>{film.intro}</span>
            </span>
            <i aria-hidden>
              <Play size={18} fill="currentColor" />
            </i>
          </button>
        ))}
      </div>
    </Dialog>
  )
}

function SourceLink({ id }: { id: keyof typeof references }) {
  const [name, url] = references[id]
  if (!url) return <span>{name}</span>
  return (
    <a href={url} target="_blank" rel="noopener noreferrer">
      {name}
      <ExternalLink size={12} aria-hidden />
    </a>
  )
}

function Script({ director, close }: { director: Director; close: () => void }) {
  const { timeline } = director
  const books = useMemo(() => bibliography(timeline.film).filter((b) => references[b.source][1]), [timeline])
  return (
    <Dialog title={t("Guion y fuentes", "Script and sources")} onClose={close} className="film-script">
      <div className="dialog-heading">
        <h2>{t("Guion y fuentes", "Script and sources")}</h2>
        <Close label={t("Cerrar el guion", "Close the script")} onClick={close} />
      </div>
      <div className="script-body">
        <p className="script-note">
          {t(
            "Cada frase enlaza con la página en la que se apoya, consultada el 24 de diciembre de 2026. Las que no llevan enlace describen lo que se ve en el mapa o son un comentario. Pulsa una hora para saltar a ese momento.",
            "Each sentence links to the page it rests on, checked on 24 December 2026. Those without a link describe what the map shows or are a comment. Press a time to jump to that moment.",
          )}
        </p>
        {timeline.chapters.map((chapter, i) => (
          <section key={chapter.id}>
            <h3>
              <small>
                {t("Capítulo", "Chapter")} {i + 1}
              </small>
              {chapter.title}
            </h3>
            {timeline.cues
              .filter((cue) => timeline.takes[cue.shot].chapter === i)
              .map((cue) => (
                <div className="script-line" key={cue.start}>
                  <button
                    aria-label={t("Ir al minuto ", "Go to minute ") + clock(cue.start)}
                    onClick={() => {
                      director.seek(cue.start)
                      close()
                    }}
                  >
                    {clock(cue.start)}
                  </button>
                  <p>
                    {cue.say}
                    {references[cue.source][1] && <SourceLink id={cue.source} />}
                  </p>
                </div>
              ))}
          </section>
        ))}
        <section>
          <h3>{t("Fuentes", "Sources")}</h3>
          <ul>
            {books.map(({ source, chapters }) => (
              <li key={source}>
                <SourceLink id={source} />
                <small>
                  {chapters.length > 1 ? t("Capítulos ", "Chapters ") : t("Capítulo ", "Chapter ")}
                  {chapters.map((c) => c + 1).join(", ")}
                </small>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Dialog>
  )
}

/** Keep the screen of a phone on while the film plays. */
function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !navigator.wakeLock) return
    let lock: WakeLockSentinel | undefined
    let over = false
    navigator.wakeLock
      .request("screen")
      .then((value) => {
        if (over) void value.release()
        else lock = value
      })
      .catch(() => {})
    return () => {
      over = true
      void lock?.release()
    }
  }, [on])
}

export function FilmPlayer({
  director,
  layout,
  close,
  copy,
  next,
  covered,
}: {
  director: Director
  layout: (area?: Viewport) => void
  close: () => void
  copy: () => void
  next: (film: Film) => void
  covered: boolean
}) {
  const reel = useSyncExternalStore(director.subscribe, director.snapshot)
  const { timeline, film } = director
  const { duration, chapters, cues, takes } = timeline
  const [script, setScript] = useState(false)
  const [idle, setIdle] = useState(false)
  const root = useRef<HTMLElement>(null)
  const { playing, time, ended } = reel
  const take = takes[reel.take]
  const chapter = chapters[reel.chapter]
  const cue = cues[reel.cue]
  const passed = time - chapter.start
  const cover = !ended && time < cues[0].start
  const titled = !ended && !cover && !reel.away && passed < 4
  // A sentence stays a moment after it is spoken, then leaves the picture.
  const text =
    cue && time < cue.end + 0.6 && time >= chapter.start && cue.shot === reel.take ? cue : undefined
  const facts = !ended && take.shot.fact && time > take.start + take.travel ? take.shot.fact : undefined
  useWakeLock(playing)

  // Something else covers the film, or nobody is looking at it.
  useEffect(() => {
    if (covered || script) director.pause()
  }, [covered, script, director])
  useEffect(() => {
    const hide = () => {
      if (document.hidden) director.pause()
    }
    document.addEventListener("visibilitychange", hide)
    return () => document.removeEventListener("visibilitychange", hide)
  }, [director])

  // Controls fade while nobody moves, except for keyboard users.
  useEffect(() => {
    if (!playing) {
      setIdle(false)
      return
    }
    let timer: ReturnType<typeof setTimeout>
    const wake = () => {
      setIdle(false)
      clearTimeout(timer)
      timer = setTimeout(() => {
        if (!root.current?.querySelector(":focus-visible")) setIdle(true)
      }, 3200)
    }
    wake()
    const events = ["pointermove", "pointerdown", "keydown"] as const
    for (const name of events) window.addEventListener(name, wake)
    return () => {
      clearTimeout(timer)
      for (const name of events) window.removeEventListener(name, wake)
    }
  }, [playing])

  // Centre the subject in the picture above the subtitles.
  useLayoutEffect(() => {
    const node = root.current!
    const resize = () => {
      const { width, height } = node.getBoundingClientRect()
      if (!width || !height) return
      const bottom = height * (width < 730 ? 0.66 : 0.8)
      layout({ x: width / 2, y: (bottom + 40) / 2, width, height: bottom - 40 })
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(node)
    return () => {
      observer.disconnect()
      layout()
    }
  }, [layout])

  const voice = () => {
    store("voice", !reel.voice)
    director.setVoice(!reel.voice)
  }
  const others = films.filter((f) => f !== film)
  return (
    <section
      ref={root}
      className={
        "film" + (playing ? " rolling" : "") + (idle && playing ? " idle" : "") + (ended ? " over" : "")
      }
      aria-label={t("Documental · ", "Documentary · ") + film.title}
    >
      <i className="film-bar top" aria-hidden />
      <i className="film-bar bottom" aria-hidden />
      <header className="film-head">
        <div>
          <strong>{film.title}</strong>
          <span>
            {reel.chapter + 1}. {chapter.title}
          </span>
        </div>
        <IconButton
          label={t("Guion y fuentes", "Script and sources")}
          tip="none"
          className="bare"
          onClick={() => setScript(true)}
        >
          <ScrollText size={18} />
        </IconButton>
        <IconButton
          label={t("Copiar enlace a este momento", "Copy a link to this moment")}
          tip="none"
          className="bare"
          onClick={copy}
        >
          <Link2 size={18} />
        </IconButton>
        <Close label={t("Salir del documental", "Leave the documentary")} onClick={close} />
      </header>

      {cover && (
        <div className="film-title">
          <small>{t("Un documental de Orbe", "An Orbe documentary")}</small>
          <h2>{film.title}</h2>
          <p>{film.subtitle}</p>
        </div>
      )}
      {titled && (
        <div className="film-chapter" key={chapter.id}>
          <small>
            {t("Capítulo", "Chapter")} {reel.chapter + 1}
          </small>
          <h3>{chapter.title}</h3>
          <p>{chapter.place}</p>
        </div>
      )}
      {facts && !titled && (
        <aside className="film-fact" key={reel.take}>
          <strong className={facts.figure.length > 9 ? "long" : undefined}>{facts.figure}</strong>
          <p>{facts.label}</p>
          <SourceLink id={facts.source} />
        </aside>
      )}

      {ended ? (
        <div className="film-end glass">
          <h3>{t("Fin", "The end")}</h3>
          <p>
            {t("Todas las frases y sus fuentes están en el", "Every sentence and its source is in the")}{" "}
            <button onClick={() => setScript(true)}>{t("guion con fuentes", "script with sources")}</button>.
          </p>
          <div>
            {others.map((other) => (
              <button key={other.id} onClick={() => next(other)}>
                <span style={{ backgroundImage: `url("./films/${other.id}.jpg")` }} aria-hidden />
                <small>{t("Ver ahora", "Watch now")}</small>
                <strong>{other.title}</strong>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="film-foot">
          {reel.away && !playing && (
            <button className="film-return" onClick={director.play}>
              <Play size={15} fill="currentColor" /> {t("Seguir el documental", "Resume the documentary")}
              <small>
                {t(
                  "El mapa es tuyo. Pulsa una frontera para leer su ficha.",
                  "The map is yours. Press a border to read about it.",
                )}
              </small>
            </button>
          )}
          <div className="film-text" aria-live={reel.voice && playing ? "off" : "polite"}>
            {text && !reel.away && <p key={text.start}>{text.say}</p>}
          </div>
          {text && !reel.away && references[text.source][1] && (
            <div className="film-source">
              {t("Fuente:", "Source:")} <SourceLink id={text.source} />
            </div>
          )}
        </div>
      )}

      <div className="film-controls">
        <IconButton
          label={t("Capítulo anterior", "Previous chapter")}
          tip="none"
          className="bare"
          onClick={() => director.skip(-1)}
        >
          <SkipBack size={18} />
        </IconButton>
        <IconButton
          label={
            playing
              ? t("Pausar documental", "Pause documentary")
              : ended
                ? t("Ver otra vez", "Watch again")
                : t("Reproducir documental", "Play documentary")
          }
          tip="none"
          className="film-play"
          onClick={director.toggle}
        >
          {playing ? <Pause size={19} fill="currentColor" /> : <Play size={19} fill="currentColor" />}
        </IconButton>
        <IconButton
          label={t("Capítulo siguiente", "Next chapter")}
          tip="none"
          className="bare"
          disabled={reel.chapter === chapters.length - 1}
          onClick={() => director.skip(1)}
        >
          <SkipForward size={18} />
        </IconButton>
        <time>{clock(time)}</time>
        <div className="film-rail">
          {chapters.map((c) => (
            <span key={c.id} style={{ flexGrow: c.end - c.start }}>
              <i
                style={{
                  width: Math.min(1, Math.max(0, (time - c.start) / (c.end - c.start))) * 100 + "%",
                }}
              />
            </span>
          ))}
          <input
            type="range"
            aria-label={t("Momento del documental", "Moment of the documentary")}
            aria-valuetext={clock(time) + t(" de ", " of ") + clock(duration) + ". " + chapter.title}
            min={0}
            max={Math.floor(duration)}
            value={Math.floor(time)}
            onChange={(e) => director.seek(Number(e.currentTarget.value))}
          />
        </div>
        <time>{clock(duration)}</time>
        <button
          className="film-voice"
          aria-pressed={reel.voice}
          aria-label={
            reel.mute
              ? t("Este dispositivo no tiene voz", "This device has no voice")
              : reel.voice
                ? t("Quitar la voz", "Turn the voice off")
                : t("Poner la voz", "Turn the voice on")
          }
          title={
            reel.mute
              ? t(
                  "No hay ninguna voz disponible. Los subtítulos cuentan toda la historia.",
                  "No voice is available. The subtitles tell the whole story.",
                )
              : undefined
          }
          onClick={voice}
        >
          {reel.voice ? <Volume2 size={17} /> : <VolumeX size={17} />}
          <span>{reel.mute ? t("Sin voz", "No voice") : t("Voz", "Voice")}</span>
        </button>
      </div>
      {script && <Script director={director} close={() => setScript(false)} />}
    </section>
  )
}
