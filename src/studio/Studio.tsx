import { t } from "../i18n"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { Atlas } from "../atlas"
import type { Pose } from "../globe/camera"
import type { Globe } from "../globe/engine"
import { Board } from "./board"
import { Editor } from "./Editor"
import type { Town } from "./Editor"
import { examples } from "./examples"
import { copyTale, emptyTale } from "./format"
import type { Mark, Tale } from "./format"
import { Library } from "./Library"
import { fetchTowns, placeFinder, townName } from "./places"
import type { Finder } from "./places"
import { Present } from "./Present"
import type { Origin } from "./Present"
import { freshId, keep, open } from "./shelf"
import type { Stage } from "./stage"
import "./studio.css"

/** What to open. A story from a link has already been read and cleaned. */
export type Start = { id?: string; tale?: Tale; link?: string }
type Mode =
  | { kind: "library" }
  | { kind: "edit"; id: string; tale: Tale }
  | { kind: "present"; tale: Tale; origin: Origin; id?: string; editing?: boolean }

export default function Studio({
  start,
  globe,
  atlas,
  pose,
  setStage,
  setHash,
  stopped,
  notify,
  copyText,
  close,
}: {
  start: Start
  globe: Globe
  atlas: Atlas
  pose: Pose
  setStage: (stage?: Stage) => void
  setHash: (hash: string) => void
  stopped: number
  notify: (text: string) => void
  copyText: (text: string, message: string) => Promise<void>
  close: () => void
}) {
  const [mode, setMode] = useState<Mode>({ kind: "library" })
  const [find, setFinder] = useState<{ run: Finder }>()
  const [towns, setTowns] = useState<Town[]>([])
  const begin = useRef({ index: 0 })
  const events = useRef<{ add: (mark: Mark) => void; change: (mark: Mark) => void }>(undefined)
  const setEvents = useCallback((next: NonNullable<typeof events.current>) => {
    events.current = next
  }, [])

  // Only the editor can change what is on the globe.
  const editing = mode.kind === "edit"
  const board = useMemo(
    () =>
      new Board(
        editing
          ? { add: (mark) => events.current?.add(mark), change: (mark) => events.current?.change(mark) }
          : undefined,
      ),
    [editing],
  )
  const library = mode.kind === "library"
  useEffect(() => {
    globe.compose(library ? undefined : board)
    if (library) setStage()
    return () => globe.compose()
  }, [globe, board, library, setStage])
  useEffect(() => () => setStage(), [setStage])

  useEffect(() => {
    let current = true
    fetchTowns()
      .then((rows) => {
        if (!current) return
        const run = placeFinder(atlas, rows)
        setFinder({ run })
        setTowns(rows.map(([name, other, , lon, lat]) => ({ name: townName(name, other), lon, lat })))
      })
      .catch(() => {
        if (!current) return
        const run = placeFinder(atlas, [])
        setFinder({ run })
      })
    return () => {
      current = false
    }
  }, [atlas])

  const shelf = () => {
    setMode({ kind: "library" })
    setHash("#crear")
  }
  function edit(id: string, tale = open(id)?.tale) {
    if (!tale) {
      notify(t("Esa historia no está en este navegador", "That story is not in this browser"))
      return shelf()
    }
    begin.current = { index: 0 }
    setMode({ kind: "edit", id, tale })
    setHash("#crear/" + id)
  }
  /** Keep a copy among the visitor's stories and open it. */
  function adopt(tale: Tale) {
    const id = freshId()
    const copy = copyTale(tale)
    if (!keep(id, copy))
      notify(
        t(
          "Este navegador no deja guardar. Descarga el archivo al terminar",
          "This browser does not allow saving. Download the file when you finish",
        ),
      )
    edit(id, copy)
  }
  function example(id: string) {
    const found = examples.find((e) => e.id === id)
    if (!found) return shelf()
    setMode({ kind: "present", tale: found.tale(), origin: "orbe" })
    setHash("#crear/ejemplo-" + id)
  }
  function look(tale: Tale, link?: string) {
    setMode({ kind: "present", tale, origin: "shared" })
    setHash(link ?? "#crear")
  }
  useEffect(() => {
    if (start.tale) look(start.tale, start.link)
    else if (start.id?.startsWith("ejemplo-")) example(start.id.slice(8))
    else if (start.id) edit(start.id)
    else shelf()
  }, [start])

  if (mode.kind === "library")
    return (
      <Library
        find={find?.run}
        close={close}
        blank={() => edit(freshId(), emptyTale())}
        start={adopt}
        edit={edit}
        present={(id) => {
          const tale = open(id)?.tale
          if (tale) setMode({ kind: "present", tale, origin: "own", id })
        }}
        example={example}
        shared={look}
        notify={notify}
      />
    )
  if (mode.kind === "present") {
    const { tale, origin, id, editing } = mode
    return (
      <Present
        tale={tale}
        origin={origin}
        board={board}
        globe={globe}
        setStage={setStage}
        stopped={stopped}
        exitLabel={
          editing
            ? t("Volver a editar", "Back to editing")
            : origin === "shared"
              ? "Ir a Orbe"
              : t("Volver a las historias", "Back to the stories")
        }
        exit={() => {
          if (editing && id) setMode({ kind: "edit", id, tale })
          else if (origin === "shared") close()
          else shelf()
        }}
        copy={origin === "own" ? undefined : () => adopt(origin === "orbe" ? { ...tale, author: "" } : tale)}
      />
    )
  }
  const { id, tale } = mode
  return (
    <Editor
      key={id}
      first={tale}
      save={(next) => keep(id, next)}
      board={board}
      setEvents={setEvents}
      globe={globe}
      pose={pose}
      setStage={setStage}
      find={find?.run}
      towns={towns}
      notify={notify}
      copyText={copyText}
      begin={begin.current}
      leave={shelf}
      present={(next) => {
        if (document.fullscreenEnabled && matchMedia("(hover: hover)").matches)
          void document.documentElement.requestFullscreen().catch(() => {})
        setMode({ kind: "present", tale: next, origin: "own", id, editing: true })
      }}
    />
  )
}
