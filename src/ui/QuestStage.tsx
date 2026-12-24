import { useMemo } from "react"
import type { ReactNode } from "react"
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  ExternalLink,
  FileText,
  Flag,
  Globe2,
  Lightbulb,
  LoaderCircle,
  Map as MapIcon,
  MessageCircleQuestion,
  Mountain,
  PencilLine,
  RotateCcw,
  Share2,
  Sparkles,
  Star,
  Tent,
  Users,
  Waypoints,
  Wind,
  X,
} from "lucide-react"
import { categories, percent } from "../atlas"
import { yearLabel } from "../epochs"
import type { Viewport } from "../globe/camera"
import { composition, clues, greenwichNoon, heading, latitudeBand, sourcesOf } from "../quest/clues"
import type { ClueId, Source } from "../quest/clues"
import { epochOf } from "../quest/game"
import type { Game, State } from "../quest/game"
import { medals, rankOf } from "../quest/log"
import type { Log, Shelf } from "../quest/log"
import type { Piece } from "../quest/redact"
import { campaigns, dateOf, dropPoint, goals, starsOf, today, years } from "../quest/rounds"
import { square, tierOf, tiers } from "../quest/score"
import { letters, lineColors, rival, tierColors } from "../quest/sketch"
import { Close, Dialog, IconButton, Stroke } from "./common"
import { useFreeArea } from "./Trace"

const metres = new Intl.NumberFormat("es-ES")
export const distance = (km: number) =>
  km < 10
    ? "menos de 10 km"
    : metres.format(km < 1000 ? Math.round(km / 10) * 10 : Math.round(km / 100) * 100) + " km"

type Props = { game: Game; state: State; layout: (area?: Viewport) => void; leave: () => void }

function Header({ game, state, leave }: Pick<Props, "game" | "state" | "leave">) {
  const { rounds, marks } = game.run
  return (
    <header className="quest-head">
      <div>
        <span className="eyebrow">{game.title}</span>
        <Close label="Dejar la expedición" onClick={leave} />
      </div>
      <div className="quest-progress">
        {game.endless ? (
          <span>
            Etapa {state.index + 1}
            <span className="quest-lives" role="img" aria-label={"Tiendas: " + state.lives}>
              {[0, 1, 2].map((i) => (
                <Tent key={i} size={15} data-lost={i >= (state.lives ?? 0) || undefined} />
              ))}
            </span>
          </span>
        ) : (
          <ol aria-label={"Etapa " + (state.index + 1) + " de " + rounds.length}>
            {rounds.map((_, i) => (
              <li
                key={i}
                aria-current={i === state.index ? "step" : undefined}
                style={marks[i] && { background: tierColors[tierOf(marks[i].points)] }}
              />
            ))}
          </ol>
        )}
        <b>{game.total} puntos</b>
      </div>
    </header>
  )
}

function Supplies({ left, whole, name = "Víveres" }: { left: number; whole: number; name?: string }) {
  return (
    <div className="quest-supplies" role="img" aria-label={`${name}: ${left} de ${whole}`}>
      <span>{name}</span>
      {Array.from({ length: whole }, (_, i) => (
        <i key={i} data-spent={i >= left || undefined} />
      ))}
      <b>{left}</b>
    </div>
  )
}

const Redacted = ({ pieces }: { pieces: Piece[] }) =>
  pieces.map(({ text, blot }, i) =>
    blot ? (
      <span key={i} className="quest-blot" role="img" aria-label="tachado">
        {"█".repeat(Math.min(9, Math.max(3, Math.round(text.length * 0.7))))}
      </span>
    ) : (
      text
    ),
  )

const icons: Record<ClueId, typeof Star> = {
  ground: Waypoints,
  height: Mountain,
  balloon: Wind,
  archive: FileText,
  star: Star,
  old: MapIcon,
  sun: Clock,
  name: MessageCircleQuestion,
}

function Profile({ line, low, high }: { line: number[]; low: number; high: number }) {
  const top = Math.max(high, low + 100)
  const y = (v: number) => (36 - ((v - low) / (top - low)) * 32).toFixed(1)
  const path = line
    .map((v, i) => (i ? "L" : "M") + ((i / (line.length - 1)) * 200).toFixed(1) + " " + y(v))
    .join("")
  return (
    <svg className="quest-profile" viewBox="0 0 200 38" preserveAspectRatio="none" aria-hidden>
      <path d={path + "L200 38L0 38Z"} />
    </svg>
  )
}

function Answer({ id, game, state }: { id: ClueId; game: Game; state: State }): ReactNode {
  const { found } = state
  const { round, border } = game
  if (round.kind === "year" || !border) return null
  const here = dropPoint(border, round.variant)
  if (id === "ground")
    return (
      <ul className="trace-hint" aria-label="En qué se apoya">
        {composition(border).map(({ type, share }) => (
          <li key={type}>
            <Stroke type={type} small /> {categories[type].label} <b>{percent(share)}</b>
          </li>
        ))}
      </ul>
    )
  if (id === "height")
    return found.profile ? (
      <>
        <Profile {...found.profile} />
        <p>
          La línea va de {metres.format(found.profile.low)} m a {metres.format(found.profile.high)} m de
          altitud.
        </p>
      </>
    ) : (
      <p>Esta línea no tiene perfil.</p>
    )
  if (id === "archive")
    return found.page ? (
      <p className="quest-paper">
        <b>{found.page.when}</b> <Redacted pieces={found.page.pieces} />
      </p>
    ) : (
      <p>No queda ningún papel.</p>
    )
  if (id === "star") {
    const { low, high, south } = latitudeBand(here.lat)
    return (
      <p>
        Estás entre los {low}° y los {high}° de latitud {south ? "sur" : "norte"}.
      </p>
    )
  }
  if (id === "sun")
    return (
      <p>
        Cuando aquí es mediodía, en Greenwich son más o menos las {greenwichNoon(here.lon)}. La Tierra gira
        15° cada hora.
      </p>
    )
  if (id === "old") {
    const { names, same } = found.rulers ?? { names: [], same: 0 }
    const list = new Intl.ListFormat("es", { type: "conjunction" }).format(names)
    return (
      <p>
        {names.length ? "En 1914 el mapa pone aquí: " + list + "." : ""}
        {same > 0 &&
          (names.length ? " También hay " : "En 1914 aquí hay ") +
            (same > 1 ? "dos países que siguen" : "un país que sigue") +
            " llamándose igual."}
        {!names.length && !same && "En 1914 el mapa no dice quién gobierna aquí."}
      </p>
    )
  }
  if (id === "name") {
    const { name } = found
    return name ? (
      <p>
        {name.km < 15 ? "Aquí mismo" : "A unos " + distance(name.km) + " al " + heading(here, name.place)}{" "}
        está: <b>{name.name}</b> ({name.landform.toLowerCase()}).
      </p>
    ) : (
      <p>Nadie conoce un nombre por aquí.</p>
    )
  }
  return <p>Ahora puedes alejarte más.</p>
}

/** The notebook of somebody who does not know where they are. */
export function Notebook({ game, state, layout, leave }: Props) {
  const { stage, supplies, whole, used, busy, flag, photo } = state
  const { panel, bar } = useFreeArea(layout, stage)
  const field = stage === "field"
  const balloons = used.filter((u) => u === "balloon").length
  const known = [...new Set(used)].filter((id) => id !== "balloon")
  return (
    <div className="quest-hud">
      <aside ref={panel} className="quest-book glass" data-window aria-label="Cuaderno de campo">
        <Header {...{ game, state, leave }} />
        <div className="quest-pages">
          {!field && photo && (
            <figure>
              <img src={photo} alt="El terreno que has visto" />
              <figcaption>Lo que has visto</figcaption>
            </figure>
          )}
          <Supplies left={supplies} whole={whole} />
          {known.length > 0 && (
            <div className="quest-notes" aria-live="polite">
              {[...known].reverse().map((id) => (
                <section key={id} aria-label={clues.find((c) => c.id === id)!.name}>
                  <Answer {...{ id, game, state }} />
                </section>
              ))}
            </div>
          )}
          {field && (
            <ul className="quest-clues">
              {clues
                .filter(({ id }) => (id === "balloon" ? balloons < 2 : !used.includes(id)))
                .map(({ id, name, cost, about }) => {
                  const Icon = icons[id]
                  return (
                    <li key={id}>
                      <button disabled={supplies < cost || !!busy} onClick={() => void game.buy(id)}>
                        {busy === id ? (
                          <LoaderCircle size={17} className="loading-icon" />
                        ) : (
                          <Icon size={17} />
                        )}
                        <span>
                          <strong>{name}</strong>
                          <small>{about}</small>
                        </span>
                        <b aria-label={cost === 1 ? "Cuesta 1 víver" : "Cuesta " + cost + " víveres"}>
                          −{cost}
                        </b>
                      </button>
                    </li>
                  )
                })}
            </ul>
          )}
        </div>
      </aside>
      <section
        ref={bar}
        className="quest-bar glass"
        aria-label={field ? "Sobre el terreno" : "Clavar la bandera"}
      >
        {field ? (
          <>
            <Compass size={18} />
            <span role="status">Arrastra, inclina y acércate. ¿Qué mar, qué río, qué montañas son?</span>
            <button className="quest-go" onClick={game.guess}>
              Sé dónde estoy <ArrowRight size={16} />
            </button>
          </>
        ) : (
          <>
            <IconButton label="Volver al terreno" tip="top" className="bare" onClick={game.back}>
              <ChevronLeft size={19} />
            </IconButton>
            <span role="status">
              {flag
                ? "Puedes mover la bandera cuanto quieras"
                : "Acércate y toca el globo donde creas que estabas"}
            </span>
            <button className="quest-go" disabled={!flag} onClick={game.plant}>
              <Flag size={16} /> Clavar aquí
            </button>
          </>
        )}
      </section>
    </div>
  )
}

export function Why({ game, state, layout, leave }: Props) {
  const { panel } = useFreeArea(layout, "why")
  return (
    <div className="quest-hud">
      <aside
        ref={panel}
        className="quest-book quest-why glass"
        data-window
        aria-label="Por qué está ahí la línea"
      >
        <Header {...{ game, state, leave }} />
        <div className="quest-pages">
          <h2>¿Por qué va la línea por ahí?</h2>
          <p>Solo una de estas historias es la de tu frontera. Recuerda lo que has visto.</p>
          {state.reasons.map(({ pieces, border }, i) => (
            <button key={border.pair} className="quest-reason" onClick={() => game.answer(i)}>
              <span>
                <Redacted pieces={pieces} />
              </span>
              <ChevronRight size={16} />
            </button>
          ))}
        </div>
      </aside>
    </div>
  )
}

export function Choices({ game, state, layout, leave }: Props) {
  const { candidates, tried, supplies } = state
  const { panel } = useFreeArea(layout, "lines")
  const border = game.border!
  return (
    <div className="quest-hud">
      <aside ref={panel} className="quest-book glass" data-window aria-label="Tres líneas">
        <Header {...{ game, state, leave }} />
        <div className="quest-pages">
          <h2>{border.title}</h2>
          <p role="status">
            {tried.length
              ? "La " + letters[tried[0]] + " es inventada. Te queda un intento."
              : "¿Cuál de las tres es la frontera real? Acércate y mira qué sigue cada una."}
          </p>
          <div className="quest-letters">
            {candidates.map((_, i) => (
              <button
                key={i}
                aria-label={"La línea " + letters[i]}
                disabled={tried.includes(i)}
                onClick={() => game.choose(i)}
              >
                <strong>{letters[i]}</strong>
                <svg viewBox="0 0 60 8" aria-hidden>
                  <line
                    x1="3"
                    x2="57"
                    y1="4"
                    y2="4"
                    stroke={lineColors[i]}
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeDasharray={["", "11 7", "1 8"][i]}
                  />
                </svg>
              </button>
            ))}
          </div>
          {supplies ? (
            <button className="stop-jump" onClick={game.hint}>
              <Lightbulb size={13} /> ¿En qué se apoya la real? (−250 puntos)
            </button>
          ) : (
            <ul className="trace-hint" aria-label="Pista">
              {composition(border).map(({ type, share }) => (
                <li key={type}>
                  <Stroke type={type} small /> {categories[type].label} <b>{percent(share)}</b>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </div>
  )
}

export function Dating({ game, state, layout, leave }: Props) {
  const { year, asked, supplies, whole } = state
  const { panel, bar } = useFreeArea(layout, "year")
  return (
    <div className="quest-hud">
      <aside ref={panel} className="quest-book glass" data-window aria-label="Mapa sin fecha">
        <Header {...{ game, state, leave }} />
        <div className="quest-pages">
          <h2>¿De qué año es este mapa?</h2>
          <p>
            Toca un territorio para saber quién lo gobierna. Cada pregunta cuesta 50 puntos. La costa es la de
            hoy en todos los mapas.
          </p>
          <Supplies left={supplies} whole={whole} name="Preguntas" />
          {asked.length > 0 && (
            <ul className="quest-asked" aria-live="polite">
              {asked.map(({ name }) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
          )}
        </div>
      </aside>
      <section ref={bar} className="quest-bar quest-clock glass" aria-label="Reloj">
        <IconButton
          label="Mapa anterior"
          tip="top"
          className="bare"
          disabled={!year}
          onClick={() => game.turnTo(year - 1)}
        >
          <ChevronLeft size={19} />
        </IconButton>
        <label>
          <strong>{yearLabel(years[year])}</strong>
          <input
            type="range"
            min="0"
            max={years.length - 1}
            value={year}
            aria-label="Año del mapa"
            aria-valuetext={yearLabel(years[year])}
            onChange={(e) => game.turnTo(Number(e.target.value))}
          />
        </label>
        <IconButton
          label="Mapa siguiente"
          tip="top"
          className="bare"
          disabled={year === years.length - 1}
          onClick={() => game.turnTo(year + 1)}
        >
          <ChevronRight size={19} />
        </IconButton>
        <button className="quest-go" onClick={game.date}>
          <Check size={16} /> Poner fecha
        </button>
      </section>
    </div>
  )
}

function Sources({ list }: { list: Source[] }) {
  return (
    <p className="quest-sources">
      Para comprobarlo:{" "}
      {list.map(({ label, url }) => (
        <a key={url} href={url} target="_blank" rel="noopener noreferrer">
          {label} <ExternalLink size={11} />
        </a>
      ))}
    </p>
  )
}
const medal = (id: string) => medals.find((m) => m.id === id)!
function Medals({ ids }: { ids: string[] }) {
  return ids.map((id) => (
    <p key={id} className="quest-medal" role="status">
      <Sparkles size={16} />
      <span>
        <strong>{medal(id).name}</strong> {medal(id).how}
      </span>
    </p>
  ))
}

/** What was really there, and where it can be checked. */
export function Reveal({ game, state, layout, leave, fresh }: Props & { fresh: string[] }) {
  const { points, score, reason, reasons, candidates, tried, found, year } = state
  const { panel } = useFreeArea(layout, "reveal")
  const { round, border, record, rivalMark } = game
  const epoch = epochOf(round)
  const tier = tierOf(points)
  const event = useMemo(() => {
    if (!record) return
    if (found.page) return [found.page.when, found.page.text] as const
    // Prefer an episode that comes with a document of its own.
    return record.events.find(([when]) => record.documents?.[when]) ?? record.events[0]
  }, [record, found.page])
  const real = candidates.findIndex((c) => c.real)
  const missed = reasons.find((_, i) => i === reason && !reasons[i].right)
  return (
    <article
      ref={panel}
      className="quest-book quest-reveal glass"
      data-window
      aria-label="Resultado de la etapa"
    >
      <Header {...{ game, state, leave }} />
      <div className="quest-pages">
        <h2>{border ? border.title : yearLabel((round as { year: number }).year)}</h2>
        {epoch && <p className="quest-pair">{epoch.name}</p>}
        <div className="quest-total">
          <strong>{points}</strong>
          <span>
            {round.kind === "place"
              ? "de 1000 puntos"
              : round.kind === "lines"
                ? tried[0] === real
                  ? "La has visto a la primera"
                  : tried[1] === real
                    ? "A la segunda. La real era la " + letters[real]
                    : "Se te ha escapado. La real era la " + letters[real]
                : years[year] === (round as { year: number }).year
                  ? "Fecha exacta"
                  : "Has dicho " + yearLabel(years[year])}
          </span>
        </div>
        {score && (
          <table className="quest-score">
            <tbody>
              <tr>
                <th scope="row">Bandera a {distance(score.km)}</th>
                <td>{score.flag}</td>
              </tr>
              <tr>
                <th scope="row">{score.country ? "En el país correcto" : "En otro país"}</th>
                <td>{score.country}</td>
              </tr>
              <tr>
                <th scope="row">
                  {score.reason ? "Sabías por qué" : "Esa historia era de " + missed?.border.title}
                </th>
                <td>{score.reason}</td>
              </tr>
              <tr>
                <th scope="row">Víveres sin gastar</th>
                <td>{score.saved}</td>
              </tr>
            </tbody>
          </table>
        )}
        {rivalMark && (
          <p className="quest-rival" style={{ color: rival }}>
            <Users size={15} /> Quien te retó sacó {rivalMark.points} en esta etapa.
          </p>
        )}
        {border && (
          <p className="quest-stamp" style={{ color: tierColors[tier] }}>
            {tier ? <Check size={16} /> : <RotateCcw size={16} />}
            {tier
              ? "Frontera recuperada · " + tiers[tier]
              : "Se te ha escapado. Volverá mañana en «Cuentas pendientes»."}
          </p>
        )}
        <Medals ids={fresh} />
        <h3 className="eyebrow">{border ? "Por qué va por ahí" : "Qué estaba pasando"}</h3>
        <p className="prose">{border ? border.note : epoch?.story}</p>
        {event && (
          <p className="quest-event">
            <b>{event[0]}</b> {event[1]}
          </p>
        )}
        {border ? (
          <Sources list={sourcesOf(border, record, event?.[0])} />
        ) : (
          <Sources
            list={
              (round as { year: number }).year < 1886
                ? [
                    {
                      label: "historical-basemaps, reconstrucción aproximada",
                      url: "https://github.com/aourednik/historical-basemaps",
                    },
                  ]
                : [{ label: "CShapes 2.0", url: "https://icr.ethz.ch/data/cshapes/" }]
            }
          />
        )}
      </div>
      <button className="quest-go" autoFocus onClick={game.next}>
        {game.last ? "Ver el resultado" : "Siguiente etapa"} <ArrowRight size={17} />
      </button>
    </article>
  )
}

export function Stars({ count, size = 15 }: { count: number; size?: number }) {
  return (
    <span className="quest-stars" role="img" aria-label={count === 1 ? "1 estrella" : count + " estrellas"}>
      {[0, 1, 2].map((i) => (
        <Star key={i} size={size} data-on={i < count || undefined} />
      ))}
    </span>
  )
}

export function Summary({
  game,
  log,
  shelf,
  fresh,
  leave,
  again,
  collection,
  openBorder,
  trace,
  copy,
}: {
  game: Game
  log: Log
  shelf: Shelf
  fresh: string[]
  leave: () => void
  again: () => void
  collection: () => void
  openBorder: (pair: string) => void
  trace: (pair?: string) => void
  copy: (text: string, message: string) => void
}) {
  const { run, total, rivalTotal } = game
  const { mode, marks } = run
  const full = marks.length * 1000
  const rank = rankOf(shelf.tiers.size)
  const first = mode.kind === "daily" ? log.daily[mode.day] : undefined
  const challenge = () => {
    const link = game.link()
    // The page only exists in a build. It adds a preview to the link.
    const page = import.meta.env.DEV ? link : link.replace("#expedicion/reto/", "./expedicion.html#")
    return new URL(page, location.href).href
  }
  const date =
    mode.kind === "daily"
      ? " · " +
        new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", timeZone: "UTC" }).format(
          dateOf(mode.day),
        )
      : ""
  const text = () =>
    `Orbe · ${game.title}${date}\n${marks.map((m) => square(m.points)).join("")} ${total}/${full}\n${challenge()}`
  const goal = goals.find((g) => total < g)
  const campaign = mode.kind === "campaign" ? campaigns.find((c) => c.id === mode.id) : undefined
  return (
    <Dialog title="Resultado de la expedición" onClose={leave} className="quest-summary">
      <div className="dialog-heading">
        <h2>{game.title}</h2>
        <Close label="Cerrar el resultado" onClick={leave} />
      </div>
      <div className="quest-summary-body">
        <div className="quest-total">
          <strong>{total}</strong>
          <span>
            {mode.kind === "endless"
              ? `puntos en ${marks.length} ${marks.length === 1 ? "etapa" : "etapas"}. Tu récord son ${log.endless.stages}.`
              : `de ${full} puntos`}
          </span>
          {campaign && <Stars count={starsOf(total)} size={26} />}
        </div>
        {campaign && goal && <p>Con {goal} puntos ganas otra estrella.</p>}
        {rivalTotal !== undefined && (
          <p className="quest-rival" style={{ color: rival }}>
            <Users size={16} />
            {total > rivalTotal
              ? `Has ganado el duelo por ${total - rivalTotal} puntos.`
              : total < rivalTotal
                ? `Quien te retó gana por ${rivalTotal - total} puntos.`
                : "Empate exacto."}
          </p>
        )}
        {first && first.points !== total && (
          <p>Hoy ya habías jugado. Cuenta la primera vez: {first.points} puntos.</p>
        )}
        <Medals ids={fresh} />
        <ol className="quest-stages">
          {marks.map(({ points }, i) => {
            const round = run.rounds[i]
            const border = round.kind === "year" ? undefined : game.atlas.borders[round.pair]
            return (
              <li key={i}>
                <i style={{ background: tierColors[tierOf(points)] }} />
                <span>
                  {border ? border.title : "Mapa de " + yearLabel((round as { year: number }).year)}
                </span>
                <b>{points}</b>
                {border && (
                  <span className="quest-links">
                    <IconButton
                      label={"Abrir la ficha de " + border.title}
                      tip="none"
                      className="bare"
                      onClick={() => openBorder(border.pair)}
                    >
                      <Waypoints size={15} />
                    </IconButton>
                    {round.kind === "lines" && (
                      <IconButton
                        label={"Trazar la frontera de " + border.title}
                        tip="none"
                        className="bare"
                        onClick={() => trace(border.pair)}
                      >
                        <PencilLine size={15} />
                      </IconButton>
                    )}
                  </span>
                )}
              </li>
            )
          })}
        </ol>
        <button className="quest-shelf" onClick={collection}>
          <Globe2 size={18} />
          <span>
            <strong>
              {rank.name} · {shelf.tiers.size} de {shelf.total} fronteras recuperadas
            </strong>
            <small>
              {rank.next
                ? `Te faltan ${rank.next.from - shelf.tiers.size} para ${rank.next.name}.`
                : "Has llegado al último rango."}
            </small>
          </span>
          <ChevronRight size={16} />
        </button>
        <div className="quest-actions">
          <button className="quest-go" onClick={() => copy(challenge(), "Enlace del reto copiado")}>
            <Users size={16} /> Retar a alguien
          </button>
          <button onClick={() => copy(text(), "Resultado copiado")}>
            <Share2 size={15} /> Copiar resultado
          </button>
          {mode.kind !== "daily" && mode.kind !== "review" && (
            <button onClick={again}>
              <RotateCcw size={15} /> Otra vez
            </button>
          )}
          <button onClick={leave}>
            <X size={15} /> Volver
          </button>
        </div>
        {game.endless && marks.length > 12 && (
          <p className="quest-sources">El reto lleva tus doce primeras etapas.</p>
        )}
        {mode.kind === "daily" && mode.day === today() && (
          <p className="quest-sources">Mañana habrá otras cinco etapas. Son las mismas para todo el mundo.</p>
        )}
      </div>
    </Dialog>
  )
}
