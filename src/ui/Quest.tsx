import { t } from "../i18n"
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import type { RefObject } from "react"
import { ArrowRight, LoaderCircle, RotateCcw, Users } from "lucide-react"
import type { Atlas } from "../atlas"
import { FOV } from "../globe/camera"
import type { Viewport } from "../globe/camera"
import type { Globe } from "../globe/engine"
import { HOME, R, RAD, angular, distanceToPath } from "../geo"
import type { Position } from "../geo"
import { snapshot } from "../layers"
import { epochById as epochs } from "../epochs"
import { fetchBook } from "../records"
import { readChallenge } from "../quest/codec"
import { Game } from "../quest/game"
import type { Crew } from "../quest/game"
import { award, mergeLogs, note, pending, readLog, readRun, shelfOf } from "../quest/log"
import type { Log, Mode, Run } from "../quest/log"
import {
  campaigns,
  dailyRounds,
  endlessRound,
  freeRounds,
  hasLines,
  hash,
  kinds,
  playable,
  today,
} from "../quest/rounds"
import type { Round } from "../quest/rounds"
import { blank, tierColors } from "../quest/sketch"
import type { Attempts } from "./Trace"
import { Close, Dialog, readStored, store } from "./common"
import { QuestAtlas, QuestLobby } from "./QuestLobby"
import { Choices, Dating, Notebook, Reveal, Summary, Why } from "./QuestStage"
import "./quest.css"

export type QuestProps = {
  atlas: Atlas
  globe: Globe
  /** The address that opened the game. */
  link: string
  attempts: Attempts
  settle: RefObject<(place?: Position) => void>
  escape: RefObject<() => void>
  exit: () => void
  openBorder: (pair: string) => void
  trace: (pair?: string) => void
  copy: (text: string, message: string) => void
  notify: (text: string) => void
  setHash: (hash: string) => void
}
type View =
  { kind: "lobby" } | { kind: "atlas" } | { kind: "game"; game: Game } | { kind: "duel"; code: string }

/** A small picture of the ground, for the notebook. */
function photograph(globe: Globe) {
  try {
    const { image, ratio, view } = globe.picture()
    const width = Math.min(view.width * 0.7, view.height * 0.9)
    const height = width * 0.62
    const canvas = document.createElement("canvas")
    canvas.width = 480
    canvas.height = 298
    canvas
      .getContext("2d")!
      .drawImage(
        image,
        Math.max(0, view.cx - width / 2) * ratio,
        Math.max(0, view.cy - height / 2) * ratio,
        width * ratio,
        height * ratio,
        0,
        0,
        480,
        298,
      )
    return canvas.toDataURL("image/jpeg", 0.8)
  } catch {
    return undefined
  }
}

function nearestPair(atlas: Atlas, place: Position, reach: number) {
  let best = reach,
    pair: string | undefined
  for (const border of playable(atlas)) {
    const { frame } = border
    if (angular(frame, place) * R > frame.span + reach) continue
    for (const { points } of border.sections) {
      const km = distanceToPath(place, points)
      if (km < best) {
        best = km
        pair = border.pair
      }
    }
  }
  return pair
}

export default function QuestMode(props: QuestProps) {
  const { atlas, globe, link, attempts, settle, escape, exit, notify, copy, setHash } = props
  const [log, setLog] = useState<Log>(() => {
    const raw = readStored<unknown>("quest", undefined)
    const clean = readLog(raw)
    return { ...clean, run: readRun((raw as Partial<Log> | undefined)?.run, atlas, today()) }
  })
  const current = useRef(log)
  const save = useCallback((next: Log) => {
    current.current = next
    setLog(next)
    return store("quest", next)
  }, [])
  const traces = useRef(attempts)
  const shelf = useMemo(() => shelfOf(atlas, log, attempts), [atlas, log, attempts])
  const [fresh, setFresh] = useState<string[]>([])
  const area = useRef<Viewport | undefined>(undefined)
  const active = useRef<Game | undefined>(undefined)

  const orbit = useCallback(() => {
    const { rig } = globe
    const { width, height } = area.current ?? rig
    const size = Math.min(width, height) * 0.93
    const focal = rig.height / 2 / Math.tan((FOV * RAD) / 2)
    const range = R * (Math.hypot(1, (2 * focal) / size) - 1)
    // Without a flight: it would show which way you came from.
    rig.move({ ...HOME, range, tilt: 0, bearing: 0 }, 0)
  }, [globe])
  const crew = useMemo<Crew>(
    () => ({
      areas: () => globe.reach,
      drop: (pose, leash) => {
        globe.rig.move({ ...pose, tilt: globe.hardware ? pose.tilt : 0 }, 0)
        globe.rig.leash = leash
      },
      loosen: (leash) => {
        globe.rig.leash = leash
        if (leash) globe.zoom(1.9)
      },
      frame: (center, points) => globe.rig.frame(center, points),
      orbit,
      photo: () => photograph(globe),
      records: () => fetchBook("chronicles"),
      profiles: () => fetchBook("profiles"),
      map: (year) => snapshot(epochs.get(String(year))!),
      tell: notify,
    }),
    [globe, orbit, notify],
  )

  const launch = useCallback(
    (run: Run) => {
      const game = new Game(atlas, run, crew)
      const shelfNow = (l: Log) => shelfOf(atlas, l, traces.current)
      game.onStage = (round, points, spent, km) => {
        const day = today()
        let next = note(current.current, round, points, day)
        const done = game.last
        const total = game.total
        if (done) next = close(next, game, day)
        next = { ...next, run: done ? undefined : { ...run, marks: [...run.marks], rounds: [...run.rounds] } }
        const prize = award({
          log: next,
          shelf: shelfNow(next),
          day,
          last: { round, points, spent, km },
          ...(done ? { run, points: total } : {}),
        })
        setFresh(prize.fresh)
        if (!save(prize.log))
          notify(
            t(
              "Este navegador no deja guardar el progreso",
              "This browser does not allow progress to be saved",
            ),
          )
      }
      active.current = game
      save({ ...current.current, run: { ...run, marks: [...run.marks], rounds: [...run.rounds] } })
      setFresh([])
      setHash(run.mode.kind === "daily" ? "#expedicion/hoy" : "#expedicion")
      void game.open()
      return { kind: "game", game } as const
    },
    [atlas, crew, notify, save, setHash],
  )
  /** What a finished expedition changes for good. */
  function close(log: Log, game: Game, day: number): Log {
    const { mode, rounds } = game.run
    const { total } = game
    const next = { ...log }
    const marks = game.run.marks.map((m) => m.points)
    // A duel over today's stages is also today's expedition.
    const daily = JSON.stringify(rounds) === JSON.stringify(dailyRounds(atlas, day))
    if ((mode.kind === "daily" && mode.day === day) || daily)
      if (!Object.hasOwn(next.daily, String(day)))
        next.daily = { ...next.daily, [day]: { points: total, marks } }
    if (mode.kind === "campaign")
      next.campaigns = { ...next.campaigns, [mode.id]: Math.max(total, next.campaigns[mode.id] ?? 0) }
    if (mode.kind === "endless")
      next.endless = {
        stages: Math.max(next.endless.stages, marks.length),
        points: Math.max(next.endless.points, total),
      }
    if (game.rivalTotal !== undefined && game.rivalTotal !== total)
      next.duels =
        total > game.rivalTotal
          ? { ...next.duels, won: next.duels.won + 1 }
          : { ...next.duels, lost: next.duels.lost + 1 }
    return next
  }

  const start = useCallback(
    (mode: Mode): View => {
      const day = today()
      const log = current.current
      const known = new Set(shelfOf(atlas, log, traces.current).tiers.keys())
      let rounds: Round[] = []
      if (mode.kind === "daily") rounds = dailyRounds(atlas, day)
      else if (mode.kind === "campaign") rounds = campaigns.find((c) => c.id === mode.id)!.rounds
      else if (mode.kind === "free")
        rounds = freeRounds(atlas, Math.floor(Math.random() * 2 ** 32), { ...mode, known })
      else if (mode.kind === "endless") rounds = [endlessRound(atlas, mode.seed, 0)]
      else if (mode.kind === "duel") rounds = readChallenge(mode.code, atlas)?.rounds ?? []
      else
        rounds = pending(log, day)
          .filter((pair) => Object.hasOwn(atlas.borders, pair))
          .slice(0, 5)
          .map((pair, i): Round => {
            const kind = i % 2 && hasLines(atlas.borders[pair]) ? "lines" : "place"
            return { kind, pair, variant: (log.borders[pair].tries + hash(pair)) % 3 }
          })
      if (!rounds.length) return { kind: "lobby" }
      return launch({
        mode,
        rounds: [...rounds],
        marks: [],
        ...(mode.kind === "endless" ? { lives: 3 } : {}),
      })
    },
    [atlas, launch],
  )

  const [view, setView] = useState<View>({ kind: "lobby" })
  const opened = useRef(false)
  useEffect(() => {
    if (opened.current) return
    opened.current = true
    const [, section, code] = link.split("/")
    const run = current.current.run
    if (section === "atlas") setView({ kind: "atlas" })
    else if (section === "hoy" && !Object.hasOwn(current.current.daily, String(today())))
      setView(run?.mode.kind === "daily" ? launch(run) : start({ kind: "daily", day: today() }))
    else if (section === "reto" && code) {
      if (readChallenge(code, atlas)) setView({ kind: "duel", code })
      else notify(t("El enlace del reto está incompleto", "The challenge link is incomplete"))
    }
  }, [link, atlas, launch, start, notify])
  useEffect(
    () => () => {
      active.current?.close()
      globe.play()
      globe.rig.leash = undefined
    },
    [globe],
  )

  const game = view.kind === "game" ? view.game : undefined
  // The collection is a map too: what you have recovered is lit.
  const collected = useMemo(
    () => ({
      ...blank,
      paths: Object.values(atlas.borders).flatMap(({ pair, sections }) => {
        const tier = shelf.tiers.get(pair) ?? 0
        return sections.map(({ points }) => ({
          points,
          color: tierColors[tier],
          width: tier ? 2.7 : 1,
          alpha: tier ? 1 : 0.45,
          dash: tier ? undefined : [1.5, 5],
        }))
      }),
    }),
    [atlas, shelf],
  )
  useEffect(() => {
    if (!game) {
      globe.play(collected)
      return
    }
    const show = () => globe.play(game.snapshotState().sketch)
    show()
    return game.subscribe(show)
  }, [game, globe, collected])
  useEffect(() => {
    if (view.kind !== "atlas") return
    setHash("#expedicion/atlas")
    orbit()
  }, [view, orbit, setHash])

  function leave() {
    game?.close()
    active.current = undefined
    setFresh([])
    setHash("#expedicion")
    setView({ kind: "lobby" })
  }
  useEffect(() => {
    settle.current = (place) => {
      if (game) game.touch(place)
      else if (view.kind === "atlas" && place) {
        const near = nearestPair(atlas, place, globe.rig.pose.range * 0.012)
        if (near && shelf.tiers.has(near)) props.openBorder(near)
        else if (near)
          notify(t("Esa frontera aún no la has recuperado", "You have not recovered that border yet"))
      }
    }
    escape.current = () => (view.kind === "lobby" ? exit() : leave())
  })

  const layout = useCallback(
    (free?: Viewport) => {
      const before = area.current
      area.current = free
      globe.rig.readingArea = free
      if (!free || !active.current) return
      const changed =
        !before || Math.abs(before.width - free.width) + Math.abs(before.height - free.height) > 90
      if (changed && active.current.snapshotState().stage === "lines") active.current.frameLines()
      else if (changed && active.current.snapshotState().stage === "year" && !before) orbit()
    },
    [globe, orbit],
  )

  if (game)
    return (
      <Playing
        {...{ game, log, shelf, fresh, layout, leave, copy, notify }}
        openBorder={props.openBorder}
        trace={props.trace}
        again={() =>
          setView(
            start(
              game.run.mode.kind === "endless"
                ? { kind: "endless", seed: Math.floor(Math.random() * 2 ** 31) }
                : game.run.mode,
            ),
          )
        }
        collection={() => {
          leave()
          setView({ kind: "atlas" })
        }}
      />
    )
  if (view.kind === "atlas")
    return (
      <QuestAtlas
        {...{ atlas, log, shelf, layout, notify }}
        close={leave}
        openBorder={props.openBorder}
        restore={(text) => {
          try {
            const raw = JSON.parse(text)
            if (raw?.version !== 1) throw new Error("Otro formato")
            save(mergeLogs(current.current, readLog(raw)))
            notify(t("Copia recuperada", "Copy restored"))
          } catch {
            notify(t("Ese archivo no es una copia de tu atlas", "That file is not a copy of your atlas"))
          }
        }}
      />
    )
  if (view.kind === "duel") {
    const duel = readChallenge(view.code, atlas)!
    const total = duel.marks.reduce((sum, m) => sum + m.points, 0)
    return (
      <Dialog title={t("Te han retado", "You have been challenged")} onClose={leave} className="quest-duel">
        <div className="dialog-heading">
          <h2>{t("Te han retado", "You have been challenged")}</h2>
          <Close label={t("Cerrar el reto", "Close the challenge")} onClick={leave} />
        </div>
        <div className="quest-duel-body">
          <p>
            {t(
              `Alguien ha terminado «${duel.title}» y te deja ${duel.rounds.length === 1 ? "la misma etapa" : `las mismas ${duel.rounds.length} etapas`}. Verás su bandera después de clavar la tuya.`,
              `Somebody has finished “${duel.title}” and leaves you the same ${duel.rounds.length === 1 ? "stage" : `${duel.rounds.length} stages`}. You will see their flag after planting yours.`,
            )}
          </p>
          <div className="quest-total">
            <Users size={20} />
            <strong>{total}</strong>
            <span>
              {t(
                `de ${duel.rounds.length * 1000} puntos. ¿Lo superas?`,
                `out of ${duel.rounds.length * 1000} points. Can you beat it?`,
              )}
            </span>
          </div>
          <button
            className="quest-go"
            autoFocus
            onClick={() => setView(start({ kind: "duel", code: view.code }))}
          >
            {t("Aceptar el reto", "Accept the challenge")} <ArrowRight size={17} />
          </button>
        </div>
      </Dialog>
    )
  }
  return (
    <QuestLobby
      {...{ atlas, log, shelf }}
      close={exit}
      play={(mode) => setView(start(mode))}
      resume={() => log.run && setView(launch(log.run))}
      drop={() => save({ ...current.current, run: undefined })}
      collection={() => setView({ kind: "atlas" })}
      trace={() => props.trace()}
    />
  )
}

type PlayingProps = {
  game: Game
  log: Log
  shelf: ReturnType<typeof shelfOf>
  fresh: string[]
  layout: (area?: Viewport) => void
  leave: () => void
  again: () => void
  collection: () => void
  openBorder: (pair: string) => void
  trace: (pair?: string) => void
  copy: (text: string, message: string) => void
  notify: (text: string) => void
}
function Playing(props: PlayingProps) {
  const { game, leave, layout } = props
  const state = useSyncExternalStore(game.subscribe, game.snapshotState)
  const { stage, index } = state
  const key = index + stage
  if (stage === "intro") return <Curtain game={game} leave={leave} />
  if (stage === "summary") return <Summary {...props} />
  if (stage === "reveal") return <Reveal key={key} {...{ game, state, layout, leave }} fresh={props.fresh} />
  if (stage === "why") return <Why key={key} {...{ game, state, layout, leave }} />
  if (stage === "lines") return <Choices key={key} {...{ game, state, layout, leave }} />
  if (stage === "year") return <Dating key={key} {...{ game, state, layout, leave }} />
  return <Notebook key={index + "campo"} {...{ game, state, layout, leave }} />
}

/** Hides the globe while the camera travels to the next stage. */
function Curtain({ game, leave }: { game: Game; leave: () => void }) {
  const { index, loading, failed, lives } = useSyncExternalStore(game.subscribe, game.snapshotState)
  const { round, border, run } = game
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!loading) button.current?.focus()
  }, [loading])
  const { name, rule } = kinds[round.kind]
  const image =
    run.mode.kind === "campaign"
      ? campaigns.find((c) => c.id === (run.mode as { id: string }).id)!.image
      : { place: "relieve-europa", lines: "andes", year: "bosforo" }[round.kind]
  return (
    <section className="quest-curtain" aria-label={t("Etapa ", "Stage ") + (index + 1)}>
      <img src={"./places/" + image + ".webp"} alt="" />
      <Close label={t("Dejar la expedición", "Leave the expedition")} onClick={leave} />
      <div>
        <p className="eyebrow">
          {game.title} · {t("Etapa", "Stage")} {index + 1}
          {!game.endless && t(" de ", " of ") + run.rounds.length}
          {lives !== undefined &&
            (lives === 1
              ? t(" · Te queda 1 tienda", " · 1 tent left")
              : t(` · Te quedan ${lives} tiendas`, ` · ${lives} tents left`))}
        </p>
        <h2>{name}</h2>
        {round.kind === "lines" && border && <p className="quest-pair">{border.title}</p>}
        <p>{rule}</p>
        {failed ? (
          <button ref={button} className="quest-go" onClick={() => void game.open()}>
            <RotateCcw size={16} />{" "}
            {t("No se pudo cargar. Probar otra vez", "It could not be loaded. Try again")}
          </button>
        ) : (
          <button ref={button} className="quest-go" disabled={loading} onClick={game.begin}>
            {loading ? (
              <>
                <LoaderCircle size={17} className="loading-icon" />{" "}
                {t("Preparando el viaje…", "Preparing the journey…")}
              </>
            ) : (
              <>
                {round.kind === "place"
                  ? t("Quitarme la venda", "Take off the blindfold")
                  : t("Empezar", "Start")}{" "}
                <ArrowRight size={17} />
              </>
            )}
          </button>
        )}
      </div>
    </section>
  )
}
