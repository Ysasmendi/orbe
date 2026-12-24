import { t } from "../i18n"
import { useEffect, useEffectEvent, useRef, useState } from "react"
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Crosshair,
  Maximize,
  Minimize,
  Pause,
  PenTool,
  Play,
  RotateCcw,
  ShieldQuestion,
  X,
} from "lucide-react"
import type { Globe } from "../globe/engine"
import { epochById, yearLabel } from "../epochs"
import { IconButton } from "../ui/common"
import type { Board } from "./board"
import { visibleMarks } from "./format"
import type { Tale } from "./format"
import { showScene, useFreeArea, useStage } from "./stage"
import type { Stage } from "./stage"

/** Whose story it is decides what the notice says. */
export type Origin = "orbe" | "own" | "shared"

/** Time to look at the map and read the text without hurrying. */
const patience = (text: string) => Math.min(48, Math.max(8, 6 + text.split(/\s+/).length / 2.5)) * 1000

function Notice({ origin }: { origin: Origin }) {
  if (origin === "orbe") return <>{t("Ejemplo de Orbe", "An example by Orbe")}</>
  return (
    <>
      <ShieldQuestion size={14} aria-hidden />{" "}
      {t("Historia de un visitante, sin comprobar por Orbe", "A visitor’s story, not checked by Orbe")}
    </>
  )
}

export function Present({
  tale,
  origin,
  board,
  globe,
  setStage,
  stopped,
  copy,
  exit,
  exitLabel,
}: {
  tale: Tale
  origin: Origin
  board: Board
  globe: Globe
  setStage: (stage: Stage) => void
  /** Changes whenever the visitor moves the globe by hand. */
  stopped: number
  copy?: () => void
  exit: () => void
  exitLabel: string
}) {
  const last = tale.scenes.length
  // -1 is the cover. The page after the last scene closes the story.
  const [step, setStep] = useState(-1)
  const [playing, play] = useState(false)
  const [full, setFull] = useState(!!document.fullscreenElement)
  const [away, setAway] = useState(false)
  const index = Math.min(Math.max(step, 0), last - 1)
  const scene = tale.scenes[index]
  const inside = step >= 0 && step < last
  const area = useFreeArea(globe, step)
  const failed = useStage(scene, setStage)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!area) return
    setAway(false)
    showScene(globe, tale, index, area)
  }, [globe, tale, index, area])
  useEffect(() => {
    board.show(inside || step === last ? visibleMarks(tale, index) : [], inside && !globe.rig.reducedMotion)
  }, [board, tale, index, inside, step, last, globe])
  // Whoever touches the map wants to look around, not to be taken away.
  const first = useRef(stopped)
  useEffect(() => {
    if (stopped === first.current) return
    play(false)
    setAway(true)
  }, [stopped])
  useEffect(() => {
    if (!playing) return
    if (step >= last) return play(false)
    let timer: ReturnType<typeof setTimeout>
    const schedule = () => {
      clearTimeout(timer)
      if (!document.hidden) timer = setTimeout(() => setStep(step + 1), step < 0 ? 500 : patience(scene.text))
    }
    schedule()
    document.addEventListener("visibilitychange", schedule)
    return () => {
      clearTimeout(timer)
      document.removeEventListener("visibilitychange", schedule)
    }
  }, [playing, step, last, scene])

  const go = (to: number) => setStep(Math.min(last, Math.max(-1, to)))
  const fullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      // Some phones only offer full screen for videos.
    }
  }
  const leave = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    exit()
  }
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const onButton = e.target instanceof HTMLButtonElement
    const key = e.key
    if (key === "Escape") leave()
    else if (e.shiftKey) return
    else if (key === "ArrowRight" || key === "PageDown" || (key === " " && !onButton)) go(step + 1)
    else if (key === "ArrowLeft" || key === "PageUp") go(step - 1)
    else if (key === "Home") go(-1)
    else if (key === "End") go(last)
    else if (key.toLowerCase() === "f") void fullscreen()
    else if (key.toLowerCase() === "p") play(!playing)
    else if (key === "+" || key === "=") globe.zoom(1 / 1.5)
    else if (key === "-") globe.zoom(1.5)
    else return
    e.preventDefault()
    // Otherwise the focus ring would stay on the step where the visitor began.
    if (onButton && (e.target as HTMLElement).closest(".show-steps")) (e.target as HTMLElement).blur()
    // The focused globe would also move with the arrows.
    e.stopPropagation()
  })
  useEffect(() => {
    const key = (e: KeyboardEvent) => onKey(e)
    const change = () => setFull(!!document.fullscreenElement)
    window.addEventListener("keydown", key, true)
    document.addEventListener("fullscreenchange", change)
    root.current?.focus({ preventScroll: true })
    return () => {
      window.removeEventListener("keydown", key, true)
      document.removeEventListener("fullscreenchange", change)
    }
  }, [])

  const epoch = epochById.get(scene.map)
  return (
    <div className={"studio show" + (inside ? "" : " show-page")} ref={root} tabIndex={-1}>
      <div className="show-top" data-edge="top">
        <p className="show-notice">
          <Notice origin={origin} />
        </p>
        <IconButton
          label={
            full
              ? t("Salir de pantalla completa", "Leave full screen")
              : t("Pantalla completa", "Full screen")
          }
          tip="none"
          className="round glass"
          onClick={fullscreen}
        >
          {full ? <Minimize size={17} /> : <Maximize size={17} />}
        </IconButton>
        <IconButton label={exitLabel} tip="none" className="round glass" onClick={leave}>
          <X size={18} />
        </IconButton>
      </div>
      {step < 0 && (
        <section className="show-cover" aria-label={t("Portada", "Cover")}>
          <h1>{tale.title || t("Historia sin título", "Untitled story")}</h1>
          {tale.author && (
            <p className="show-author">
              {origin === "orbe" ? tale.author : t("Firmada como ", "Signed as ") + tale.author}
            </p>
          )}
          {tale.intro && <p className="show-intro">{tale.intro}</p>}
          <div className="show-actions">
            <button className="studio-main" onClick={() => go(0)}>
              {t("Empezar", "Begin")} <ChevronRight size={17} />
            </button>
            {copy && (
              <button className="studio-second" onClick={copy}>
                <Copy size={15} />{" "}
                {origin === "shared"
                  ? t("Guardar una copia y editarla", "Save a copy and edit it")
                  : t("Usarla como base", "Use it as a base")}
              </button>
            )}
          </div>
          {origin === "shared" && (
            <p className="show-warning">
              {t(
                "Te la ha enviado otra persona. Orbe no la ha escrito ni ha comprobado lo que cuenta.",
                "Somebody else sent you this. Orbe did not write it and has not checked what it says.",
              )}
            </p>
          )}
        </section>
      )}
      {inside && (
        <article
          className="show-card glass"
          data-edge="left"
          aria-label={t("Escena", "Scene")}
          aria-live="polite"
        >
          <div key={step} className="show-text">
            {scene.date && <p className="show-date">{scene.date}</p>}
            {scene.title && <h2>{scene.title}</h2>}
            {scene.text && <p className="show-body">{scene.text}</p>}
            {epoch && epoch.year !== 0 && (
              <p className="show-map">
                {t("Fronteras aproximadas de", "Approximate borders of")} {yearLabel(epoch.year)}
                {epoch.regional && t(" en Estados Unidos", " in the United States")}
                {failed && t(". El mapa no se ha podido cargar", ". The map could not be loaded")}
              </p>
            )}
          </div>
        </article>
      )}
      {step >= last && (
        <section className="show-cover show-end" aria-label={t("Final", "End")}>
          <h1>{tale.title || t("Historia sin título", "Untitled story")}</h1>
          {tale.sources && (
            <>
              <h2 className="eyebrow">{t("Fuentes que cita", "Sources cited")}</h2>
              <p className="show-sources">{tale.sources}</p>
            </>
          )}
          <div className="show-actions">
            <button className="studio-main" onClick={() => go(-1)}>
              <RotateCcw size={15} /> {t("Volver a verla", "Watch again")}
            </button>
            {copy && (
              <button className="studio-second" onClick={copy}>
                <PenTool size={15} /> {t("Hacer mi versión", "Make my own version")}
              </button>
            )}
            <button className="studio-second" onClick={leave}>
              {exitLabel}
            </button>
          </div>
        </section>
      )}
      <nav className="show-nav glass" data-edge="bottom" aria-label={t("Escenas", "Scenes")}>
        <IconButton
          label={t("Escena anterior", "Previous scene")}
          tip="none"
          className="bare"
          disabled={step < 0}
          onClick={() => go(step - 1)}
        >
          <ChevronLeft size={20} />
        </IconButton>
        <button
          className="show-play"
          aria-label={playing ? t("Pausar", "Pause") : t("Reproducir", "Play")}
          aria-pressed={playing}
          onClick={() => {
            if (!playing && step >= last) go(-1)
            play(!playing)
          }}
        >
          {playing ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
        </button>
        <div className="show-steps">
          {tale.scenes.map((s, i) => (
            <button
              key={s.id}
              aria-label={`${t("Escena", "Scene")} ${i + 1}${s.title ? ": " + s.title : ""}`}
              aria-current={i === step || undefined}
              className={i <= step ? "seen" : undefined}
              onClick={() => go(i)}
            />
          ))}
        </div>
        <span className="show-count">
          {inside ? step + 1 : step < 0 ? 0 : last} / {last}
        </span>
        {away && inside && area && (
          <IconButton
            label={t("Volver a la vista de la escena", "Return to the view of the scene")}
            tip="top"
            className="bare"
            onClick={() => {
              setAway(false)
              showScene(globe, tale, index, area)
            }}
          >
            <Crosshair size={17} />
          </IconButton>
        )}
        <IconButton
          label={t("Escena siguiente", "Next scene")}
          tip="none"
          className="bare"
          disabled={step >= last}
          onClick={() => go(step + 1)}
        >
          <ChevronRight size={20} />
        </IconButton>
      </nav>
    </div>
  )
}
