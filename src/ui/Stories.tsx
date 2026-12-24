import { useLayoutEffect, useRef, useState } from "react"
import {
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Crosshair,
  ExternalLink,
  Image as ImageIcon,
  Link2,
  Pause,
  Play,
  Route,
} from "lucide-react"
import { t } from "../i18n"
import { relatedStory, stories, visibleTracks } from "../stories"
import { prose } from "../prose"
import { references } from "../stories/sources"
import { period } from "../stories/model"
import type { Scene, Story } from "../stories/model"
import art from "../stories/art.json"
import { Close, Dialog, IconButton } from "./common"
import type { Viewport } from "../globe/camera"

const picture = (book: Story) => {
  const work = art[book.id as keyof typeof art]
  const [title = work.title, author = work.author] = prose?.art[book.id] ?? []
  return { ...work, title, author }
}
function Cover({ book }: { book: Story }) {
  return (
    <img
      alt=""
      src={"./stories/" + book.id + ".jpg"}
      decoding="async"
      style={{ objectPosition: picture(book).position }}
    />
  )
}

type Browse = { go: (value: Scene) => void; close: () => void }

export function StoryLibrary({ scene, go, close }: Browse & { scene?: Scene }) {
  return (
    <Dialog title={t("Relatos históricos", "Stories from history")} onClose={close} className="story-library">
      <div className="dialog-heading">
        <h2>{t("Relatos históricos", "Stories from history")}</h2>
        <Close label={t("Cerrar los relatos", "Close stories")} onClick={close} />
      </div>
      <div className="book-shelf">
        {stories.map((book) => {
          const current = scene?.book === book
          return (
            <button
              key={book.id}
              aria-label={book.title}
              aria-current={current || undefined}
              title={book.intro}
              onClick={() => go(current ? scene : { book, index: 0 })}
            >
              <Cover book={book} />
              <div>
                <span>{period(book)}</span>
                <strong>{book.title}</strong>
                <small>
                  {current
                    ? t("Continuar · ", "Continue · ") +
                      (scene.index + 1) +
                      t(" de ", " of ") +
                      book.stops.length
                    : book.stops.length + t(" paradas", " stops")}
                </small>
              </div>
            </button>
          )
        })}
      </div>
    </Dialog>
  )
}

export function StoryReader({
  scene,
  library,
  close,
  go,
  play,
  playing,
  copy,
  layout,
  overview,
}: Browse & {
  scene: Scene
  library: () => void
  playing: boolean
  play: (value: boolean) => void
  copy: () => void
  layout: (size?: Viewport) => void
  overview: () => void
}) {
  const { book, index } = scene,
    { stops } = book,
    stop = stops[index]
  const [folded, fold] = useState(false)
  const [preview, showPreview] = useState<Scene>()
  const short = folded || preview === scene
  const [overflow, more] = useState(false)
  const body = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const node = body.current!
    const update = () => more(node.scrollHeight > node.clientHeight + 6)
    const observer = new ResizeObserver(update)
    observer.observe(node)
    update()
    return () => observer.disconnect()
  }, [scene, short])
  const cover = picture(book)
  const active = index + 1
  const last = active === stops.length
  const proceed = (i: number) => go({ book, index: i })
  const next = stories[stories.indexOf(book) + 1]
  const related = relatedStory(scene)
  const reader = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const sheet = reader.current!
    const clock = sheet.parentElement!.querySelector(".time-machine")!
    const root = sheet.closest(".interface")!
    const controls = root.querySelector(".nav-tools")!
    const header = root.querySelector("header")!
    const resize = () => {
      const { width: w } = root.getBoundingClientRect()
      const panel = sheet.getBoundingClientRect()
      const bottomBar = clock.getBoundingClientRect()
      const side = controls.getBoundingClientRect()
      let top = header.getBoundingClientRect().bottom + 6
      const stacked = getComputedStyle(sheet.parentElement!).display === "flex"
      const narrow = stacked && w < 410
      let left = stacked ? 8 : panel.right + 10
      let right = stacked ? w - (narrow ? 33 : 8) : Math.max(left + 95, side.left - 6)
      const bottom = Math.max(top + 64, (stacked && panel.height ? panel.top : bottomBar.top) - 6)
      if (stacked && (stop.include || stop.journey)) {
        // The pin of a treaty may be far from the centre of its map.
        // Use the area below the dial, or between controls on small phones.
        if (bottom - side.bottom > 135) top = side.bottom + 3
        else {
          left = controls.querySelector(".zoom-tools")!.getBoundingClientRect().right + 3
          right = controls.querySelector(".camera-pad")!.getBoundingClientRect().left - 3
        }
      }
      layout({ x: (left + right) / 2, y: (top + bottom) / 2, width: right - left, height: bottom - top })
    }
    resize()
    const observer = new ResizeObserver(resize)
    for (const el of [root, clock, sheet, controls, header]) observer.observe(el)
    return () => {
      observer.disconnect()
      layout()
    }
  }, [layout, scene])
  const routeLabel =
    book.id === "ruta-de-la-plata"
      ? t("Ver la travesía del Pacífico", "See the Pacific crossing")
      : t("Ver el recorrido en el mapa", "See the route on the map")
  const route = () => {
    if (getComputedStyle(reader.current!.parentElement!).display === "flex") showPreview(scene)
    overview()
  }
  return (
    <section
      ref={reader}
      className={"story-reader glass" + (short ? " folded" : "")}
      aria-label={t("Relato histórico", "Story")}
      data-window
    >
      <header className="reader-cover">
        <Cover book={book} />
        <div className="reader-actions">
          <button onClick={library} aria-label={t("Ver todos los relatos", "See all stories")}>
            <BookOpen size={15} /> {t("Relatos", "Stories")}
          </button>
          <a
            title={cover.title + " · " + cover.author}
            aria-label={t("Ver ilustración · ", "See illustration · ") + cover.title + " · " + cover.author}
            href={cover.url}
            rel="noreferrer"
            target="_blank"
          >
            <ImageIcon size={15} />
          </a>
          <IconButton
            label={t("Copiar enlace de la parada", "Copy link to this stop")}
            className="bare"
            tip="none"
            onClick={copy}
          >
            <Link2 size={16} />
          </IconButton>
          <IconButton
            className="bare"
            tip="none"
            aria-expanded={!short}
            label={short ? t("Ampliar relato", "Expand story") : t("Reducir relato", "Collapse story")}
            onClick={() => {
              showPreview(undefined)
              fold(!short)
            }}
          >
            {short ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
          </IconButton>
          <Close label={t("Cerrar relato", "Close story")} onClick={close} />
        </div>
        <h2>{book.title}</h2>
      </header>
      <div
        className="reader-body"
        key={book.id + index}
        ref={body}
        tabIndex={overflow ? 0 : undefined}
        onScroll={(e) => {
          if (playing && e.currentTarget.scrollTop > 0) play(false)
        }}
      >
        <div aria-live="polite" aria-atomic="true">
          <div className="reader-date">
            <span>{stop.date}</span>
            {overflow && (
              <button
                aria-label={t("Ver fuentes y enlaces", "See sources and links")}
                onClick={() => {
                  if (body.current) body.current.scrollTop = body.current.scrollHeight
                }}
              >
                {t("Enlaces", "Links")} <ChevronDown size={13} />
              </button>
            )}
          </div>
          <h3>{stop.title}</h3>
          <p>{stop.text}</p>
        </div>
        <div className="reader-sources">
          {stop.focus && (
            <div>
              <i className="area-key" />
              {stop.focus.caption}
            </div>
          )}
          {!!visibleTracks(scene).length && (
            <div>
              <i className="track-key" />
              {t("Recorrido aproximado", "Approximate route")}
            </div>
          )}
          {[stop.reference, stop.document].map((key) => {
            if (!key) return null
            const [label, page] = references[key]
            const [source, url = page] = prose?.references[key] ?? [label]
            return (
              <a key={key} href={url} target="_blank" rel="noopener noreferrer">
                {source}
                <ExternalLink size={13} />
              </a>
            )
          })}
        </div>
        {related && (
          <button className="connected-story" onClick={() => go(related)}>
            <Cover book={related.book} />
            <span>
              <small>{related.book.title}</small>
              {related.book.stops[related.index].place} · {related.book.stops[related.index].date}
            </span>
            <ChevronRight size={16} />
          </button>
        )}
        {last &&
          (next ? (
            <button className="continue-reading" onClick={() => go({ book: next, index: 0 })}>
              <small>{t("Siguiente relato", "Next story")}</small>
              <span>{next.title}</span>
            </button>
          ) : (
            <button className="continue-reading" onClick={library}>
              {t("Ver todos los relatos", "See all stories")}
            </button>
          ))}
      </div>
      <div className="reader-nav">
        <div className="reader-progress" aria-hidden>
          <i style={{ width: (active / stops.length) * 100 + "%" }} />
        </div>
        <div className="reader-location">
          <label>
            <b>
              {active} / {stops.length}
            </b>{" "}
            <span>{stop.place}</span>
            <ChevronDown size={15} aria-hidden />
            <select
              aria-label={t("Elegir parada", "Choose a stop")}
              value={index}
              onChange={(e) => proceed(Number(e.currentTarget.value))}
            >
              {stops.map((s, i) => (
                <option key={s.id} value={i}>
                  {i + 1} · {s.place} · {s.date}
                </option>
              ))}
            </select>
          </label>
          <button className="reader-map" aria-label={routeLabel} title={routeLabel} onClick={route}>
            <Route size={16} /> <span>{t("Ruta", "Route")}</span>
          </button>
          <button
            className="reader-map"
            aria-label={t("Centrar la parada", "Centre this stop")}
            title={t("Centrar la parada", "Centre this stop")}
            onClick={() => proceed(index)}
          >
            <Crosshair size={16} />
          </button>
        </div>
        <div className="reader-buttons">
          <IconButton
            label={t("Parada anterior", "Previous stop")}
            tip="none"
            disabled={!index}
            onClick={() => proceed(index - 1)}
            className="bare"
          >
            <ChevronLeft size={20} />
          </IconButton>
          <button
            className="read-auto"
            aria-pressed={playing}
            onClick={() => (last ? proceed(0) : play(!playing))}
            aria-label={
              last
                ? t("Volver a la primera parada", "Back to the first stop")
                : playing
                  ? t("Pausar recorrido", "Pause tour")
                  : t("Reproducir recorrido", "Play tour")
            }
            title={
              last
                ? t("Volver a la primera parada", "Back to the first stop")
                : t("Cambio de parada cada 30 segundos", "Moves to the next stop every 30 seconds")
            }
          >
            {playing ? <Pause size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" />}
            {last
              ? t("Volver al inicio", "Back to the start")
              : playing
                ? t("Pausar", "Pause")
                : t("Reproducir", "Play")}
          </button>
          <IconButton
            label={t("Parada siguiente", "Next stop")}
            tip="none"
            disabled={last}
            onClick={() => proceed(index + 1)}
            className="bare"
          >
            <ChevronRight size={20} />
          </IconButton>
        </div>
      </div>
    </section>
  )
}
