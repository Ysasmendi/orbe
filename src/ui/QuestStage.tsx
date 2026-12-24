import { t, same, locale } from "../i18n"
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
import { landformName } from "../names"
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

const metres = new Intl.NumberFormat(locale)
export const distance = (km: number) =>
  km < 10
    ? t("menos de 10 km", "less than 10 km")
    : metres.format(km < 1000 ? Math.round(km / 10) * 10 : Math.round(km / 100) * 100) + " km"

type Props = { game: Game; state: State; layout: (area?: Viewport) => void; leave: () => void }

function Header({ game, state, leave }: Pick<Props, "game" | "state" | "leave">) {
  const { rounds, marks } = game.run
  return (
    <header className="quest-head">
      <div>
        <span className="eyebrow">{game.title}</span>
        <Close label={t("Dejar la expedición", "Leave the expedition")} onClick={leave} />
      </div>
      <div className="quest-progress">
        {game.endless ? (
          <span>
            {t("Etapa", "Stage")} {state.index + 1}
            <span className="quest-lives" role="img" aria-label={t("Tiendas: ", "Tents: ") + state.lives}>
              {[0, 1, 2].map((i) => (
                <Tent key={i} size={15} data-lost={i >= (state.lives ?? 0) || undefined} />
              ))}
            </span>
          </span>
        ) : (
          <ol
            aria-label={t(
              `Etapa ${state.index + 1} de ${rounds.length}`,
              `Stage ${state.index + 1} of ${rounds.length}`,
            )}
          >
            {rounds.map((_, i) => (
              <li
                key={i}
                aria-current={i === state.index ? "step" : undefined}
                style={marks[i] && { background: tierColors[tierOf(marks[i].points)] }}
              />
            ))}
          </ol>
        )}
        <b>{t(`${game.total} puntos`, `${game.total} points`)}</b>
      </div>
    </header>
  )
}

function Supplies({
  left,
  whole,
  name = t("Víveres", "Supplies"),
}: {
  left: number
  whole: number
  name?: string
}) {
  return (
    <div className="quest-supplies" role="img" aria-label={`${name}: ${left}/${whole}`}>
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
      <span key={i} className="quest-blot" role="img" aria-label={t("tachado", "blotted out")}>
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
      <ul className="trace-hint" aria-label={t("En qué se apoya", "What it rests on")}>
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
          {t(
            `La línea va de ${metres.format(found.profile.low)} m a ${metres.format(found.profile.high)} m de altitud.`,
            `The line runs between ${metres.format(found.profile.low)} m and ${metres.format(found.profile.high)} m above sea level.`,
          )}
        </p>
      </>
    ) : (
      <p>{t("Esta línea no tiene perfil.", "This line has no profile.")}</p>
    )
  if (id === "archive")
    return found.page ? (
      <p className="quest-paper">
        <b>{found.page.when}</b> <Redacted pieces={found.page.pieces} />
      </p>
    ) : (
      <p>{t("No queda ningún papel.", "There are no papers left.")}</p>
    )
  if (id === "star") {
    const { low, high, south } = latitudeBand(here.lat)
    return (
      <p>
        {t(
          `Estás entre los ${low}° y los ${high}° de latitud ${south ? "sur" : "norte"}.`,
          `You are between ${low}° and ${high}° ${south ? "south" : "north"}.`,
        )}
      </p>
    )
  }
  if (id === "sun")
    return (
      <p>
        {t(
          `Cuando aquí es mediodía, el reloj de Greenwich marca más o menos las ${greenwichNoon(here.lon)}. La Tierra gira 15° cada hora.`,
          `When it is noon here, it is about ${greenwichNoon(here.lon)} in Greenwich. The Earth turns 15° every hour.`,
        )}
      </p>
    )
  if (id === "old") {
    const { names, same: kept } = found.rulers ?? { names: [], same: 0 }
    const list = new Intl.ListFormat(locale, { type: "conjunction" }).format(names)
    return (
      <p>
        {names.length > 0 &&
          t(`En 1914 el mapa pone aquí: ${list}. `, `In 1914 the map says this here: ${list}. `)}
        {kept === 1 &&
          t(
            "Uno de los países de aquel mapa sigue llamándose igual.",
            "One of the countries on that map still has the same name.",
          )}
        {kept > 1 &&
          t(
            "Dos de los países de aquel mapa siguen llamándose igual.",
            "Two of the countries on that map still have the same names.",
          )}
        {!names.length &&
          !kept &&
          t("En 1914 el mapa no dice quién gobierna aquí.", "The map of 1914 does not say who rules here.")}
      </p>
    )
  }
  if (id === "name") {
    const { name } = found
    return name ? (
      <p>
        {name.km < 15
          ? t("Aquí mismo está:", "Right here you find:")
          : t(
              `A unos ${distance(name.km)} al ${heading(here, name.place)} está:`,
              `About ${distance(name.km)} to the ${heading(here, name.place)} you find:`,
            )}{" "}
        <b>{name.name}</b>
        {` (${landformName(name.landform).toLowerCase()})`}.
      </p>
    ) : (
      <p>{t("Nadie conoce un nombre por aquí.", "Nobody knows a name around here.")}</p>
    )
  }
  return <p>{t("Ahora puedes alejarte más.", "Now you can move further away.")}</p>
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
      <aside
        ref={panel}
        className="quest-book glass"
        data-window
        aria-label={t("Cuaderno de campo", "Field notebook")}
      >
        <Header {...{ game, state, leave }} />
        <div className="quest-pages">
          {!field && photo && (
            <figure>
              <img src={photo} alt={t("El terreno que has visto", "The land you saw")} />
              <figcaption>{t("Lo que has visto", "What you saw")}</figcaption>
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
                        <b aria-label={t(`Cuesta ${cost} de tus víveres`, `Costs ${cost} of your supplies`)}>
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
        aria-label={field ? t("Sobre el terreno", "On the ground") : t("Clavar la bandera", "Plant the flag")}
      >
        {field ? (
          <>
            <Compass size={18} />
            <span role="status">
              {t(
                "Arrastra, inclina y acércate. ¿Qué mar, qué río, qué montañas son?",
                "Drag, tilt and move closer. Which sea, which river, which mountains are these?",
              )}
            </span>
            <button className="quest-go" onClick={game.guess}>
              {t("Sé dónde estoy", "I know where I am")} <ArrowRight size={16} />
            </button>
          </>
        ) : (
          <>
            <IconButton
              label={t("Volver al terreno", "Back to the ground")}
              tip="top"
              className="bare"
              onClick={game.back}
            >
              <ChevronLeft size={19} />
            </IconButton>
            <span role="status">
              {flag
                ? t("Puedes mover la bandera cuanto quieras", "You can move the flag as often as you like")
                : t(
                    "Acércate y toca el globo donde creas que estabas",
                    "Move closer and select the spot on the globe where you think you were",
                  )}
            </span>
            <button className="quest-go" disabled={!flag} onClick={game.plant}>
              <Flag size={16} /> {t("Clavar aquí", "Plant it here")}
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
        aria-label={t("Por qué está ahí la línea", "Why the line is there")}
      >
        <Header {...{ game, state, leave }} />
        <div className="quest-pages">
          <h2>{t("¿Por qué va la línea por ahí?", "Why does the line run there?")}</h2>
          <p>
            {t(
              "Solo una de estas historias es la de tu frontera. Recuerda lo que has visto.",
              "Only one of these stories belongs to your border. Remember what you saw.",
            )}
          </p>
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
      <aside
        ref={panel}
        className="quest-book glass"
        data-window
        aria-label={t("Tres líneas", "Three lines")}
      >
        <Header {...{ game, state, leave }} />
        <div className="quest-pages">
          <h2>{border.title}</h2>
          <p role="status">
            {tried.length
              ? t(
                  `La ${letters[tried[0]]} es inventada. Te queda un intento.`,
                  `${letters[tried[0]]} is made up. You have one try left.`,
                )
              : t(
                  "¿Cuál de las tres es la frontera real? Acércate y mira qué sigue cada una.",
                  "Which of the three is the real border? Move closer and see what each one follows.",
                )}
          </p>
          <div className="quest-letters">
            {candidates.map((_, i) => (
              <button
                key={i}
                aria-label={t("La línea ", "Line ") + letters[i]}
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
              <Lightbulb size={13} />{" "}
              {t("¿En qué se apoya la real? (−250 puntos)", "What does the real one rest on? (−250 points)")}
            </button>
          ) : (
            <ul className="trace-hint" aria-label={t("Pista", "Clue")}>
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
      <aside
        ref={panel}
        className="quest-book glass"
        data-window
        aria-label={t("Mapa sin fecha", "Map without a date")}
      >
        <Header {...{ game, state, leave }} />
        <div className="quest-pages">
          <h2>{t("¿De qué año es este mapa?", "What year is this map from?")}</h2>
          <p>
            {t(
              "Toca un territorio para saber quién lo gobierna. Cada pregunta cuesta 50 puntos. La costa es la de hoy en todos los mapas.",
              "Select a territory to find out who rules it. Each question costs 50 points. The coastline is today’s on every map.",
            )}
          </p>
          <Supplies left={supplies} whole={whole} name={t("Preguntas", "Questions")} />
          {asked.length > 0 && (
            <ul className="quest-asked" aria-live="polite">
              {asked.map(({ name }) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
          )}
        </div>
      </aside>
      <section ref={bar} className="quest-bar quest-clock glass" aria-label={t("Reloj", "Clock")}>
        <IconButton
          label={t("Mapa anterior", "Previous map")}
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
            aria-label={t("Año del mapa", "Year of the map")}
            aria-valuetext={yearLabel(years[year])}
            onChange={(e) => game.turnTo(Number(e.target.value))}
          />
        </label>
        <IconButton
          label={t("Mapa siguiente", "Next map")}
          tip="top"
          className="bare"
          disabled={year === years.length - 1}
          onClick={() => game.turnTo(year + 1)}
        >
          <ChevronRight size={19} />
        </IconButton>
        <button className="quest-go" onClick={game.date}>
          <Check size={16} /> {t("Poner fecha", "Set the date")}
        </button>
      </section>
    </div>
  )
}

function Sources({ list }: { list: Source[] }) {
  return (
    <p className="quest-sources">
      {t("Para comprobarlo:", "Check it here:")}{" "}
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
      aria-label={t("Resultado de la etapa", "Result of the stage")}
    >
      <Header {...{ game, state, leave }} />
      <div className="quest-pages">
        <h2>{border ? border.title : yearLabel((round as { year: number }).year)}</h2>
        {epoch && <p className="quest-pair">{epoch.name}</p>}
        <div className="quest-total">
          <strong>{points}</strong>
          <span>
            {round.kind === "place"
              ? t("de 1000 puntos", "out of 1000 points")
              : round.kind === "lines"
                ? tried[0] === real
                  ? t("La has visto a la primera", "You saw it first time")
                  : tried[1] === real
                    ? t("A la segunda. La real era la ", "On your second try. The real one was ") +
                      letters[real]
                    : t("La real era la ", "The real one was ") + letters[real]
                : years[year] === (round as { year: number }).year
                  ? t("Fecha exacta", "Exact date")
                  : t("Has dicho ", "You said ") + yearLabel(years[year])}
          </span>
        </div>
        {score && (
          <table className="quest-score">
            <tbody>
              <tr>
                <th scope="row">{t(`Bandera a ${distance(score.km)}`, `Flag at ${distance(score.km)}`)}</th>
                <td>{score.flag}</td>
              </tr>
              <tr>
                <th scope="row">
                  {score.country
                    ? t("En el país correcto", "In the right country")
                    : t("En otro país", "In another country")}
                </th>
                <td>{score.country}</td>
              </tr>
              <tr>
                <th scope="row">
                  {score.reason
                    ? t("Sabías por qué", "You knew why")
                    : t("Esa historia era de ", "That story belonged to ") + missed?.border.title}
                </th>
                <td>{score.reason}</td>
              </tr>
              <tr>
                <th scope="row">{t("Víveres sin gastar", "Unspent supplies")}</th>
                <td>{score.saved}</td>
              </tr>
            </tbody>
          </table>
        )}
        {rivalMark && (
          <p className="quest-rival" style={{ color: rival }}>
            <Users size={15} />{" "}
            {t(
              `Quien te retó sacó ${rivalMark.points} en esta etapa.`,
              `Your challenger scored ${rivalMark.points} on this stage.`,
            )}
          </p>
        )}
        {border && (
          <p className="quest-stamp" style={{ color: tierColors[tier] }}>
            {tier ? <Check size={16} /> : <RotateCcw size={16} />}
            {tier
              ? t("Frontera recuperada · ", "Border recovered · ") + tiers[tier]
              : t(
                  "Se te ha escapado. Volverá mañana en «Cuentas pendientes».",
                  "It got away. It will come back tomorrow in “Unfinished business”.",
                )}
          </p>
        )}
        <Medals ids={fresh} />
        <h3 className="eyebrow">
          {border
            ? t("Por qué va por ahí", "Why it runs there")
            : t("Qué estaba pasando", "What was happening")}
        </h3>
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
                      label: t(
                        "historical-basemaps, reconstrucción aproximada",
                        "historical-basemaps, approximate reconstruction",
                      ),
                      url: "https://github.com/aourednik/historical-basemaps",
                    },
                  ]
                : [{ label: same("CShapes 2.0"), url: "https://icr.ethz.ch/data/cshapes/" }]
            }
          />
        )}
      </div>
      <button className="quest-go" autoFocus onClick={game.next}>
        {game.last ? t("Ver el resultado", "See the result") : t("Siguiente etapa", "Next stage")}{" "}
        <ArrowRight size={17} />
      </button>
    </article>
  )
}

export function Stars({ count, size = 15 }: { count: number; size?: number }) {
  return (
    <span
      className="quest-stars"
      role="img"
      aria-label={count === 1 ? t("1 estrella", "1 star") : t(`${count} estrellas`, `${count} stars`)}
    >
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
    const page = import.meta.env.DEV
      ? link
      : link.replace("#expedicion/reto/", t("./expedicion.html#", "./expedition.html#"))
    return new URL(page, location.href).href
  }
  const date =
    mode.kind === "daily"
      ? " · " +
        new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", timeZone: "UTC" }).format(
          dateOf(mode.day),
        )
      : ""
  const text = () =>
    same("Orbe · ") +
    `${game.title}${date}\n${marks.map((m) => square(m.points)).join("")} ${total}/${full}\n${challenge()}`
  const goal = goals.find((g) => total < g)
  const campaign = mode.kind === "campaign" ? campaigns.find((c) => c.id === mode.id) : undefined
  return (
    <Dialog
      title={t("Resultado de la expedición", "Result of the expedition")}
      onClose={leave}
      className="quest-summary"
    >
      <div className="dialog-heading">
        <h2>{game.title}</h2>
        <Close label={t("Cerrar el resultado", "Close the result")} onClick={leave} />
      </div>
      <div className="quest-summary-body">
        <div className="quest-total">
          <strong>{total}</strong>
          <span>
            {mode.kind === "endless"
              ? t(
                  `puntos en ${marks.length} ${marks.length === 1 ? "etapa" : "etapas"}. Tu récord: ${log.endless.stages}.`,
                  `points in ${marks.length} ${marks.length === 1 ? "stage" : "stages"}. Your record: ${log.endless.stages}.`,
                )
              : t(`de ${full} puntos`, `out of ${full} points`)}
          </span>
          {campaign && <Stars count={starsOf(total)} size={26} />}
        </div>
        {campaign && goal && (
          <p>{t(`Con ${goal} puntos ganas otra estrella.`, `${goal} points earn another star.`)}</p>
        )}
        {rivalTotal !== undefined && (
          <p className="quest-rival" style={{ color: rival }}>
            <Users size={16} />
            {total > rivalTotal
              ? t(
                  `Has ganado el duelo por ${total - rivalTotal} puntos.`,
                  `You won the duel by ${total - rivalTotal} points.`,
                )
              : total < rivalTotal
                ? t(
                    `Quien te retó gana por ${rivalTotal - total} puntos.`,
                    `Your challenger wins by ${rivalTotal - total} points.`,
                  )
                : t("Empate exacto.", "An exact draw.")}
          </p>
        )}
        {first && first.points !== total && (
          <p>
            {t(
              `Hoy ya habías jugado. Cuenta la primera vez: ${first.points} puntos.`,
              `You had already played today. The first time counts: ${first.points} points.`,
            )}
          </p>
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
                  {border
                    ? border.title
                    : t("Mapa de ", "Map of ") + yearLabel((round as { year: number }).year)}
                </span>
                <b>{points}</b>
                {border && (
                  <span className="quest-links">
                    <IconButton
                      label={t("Abrir la ficha de ", "Open the panel for ") + border.title}
                      tip="none"
                      className="bare"
                      onClick={() => openBorder(border.pair)}
                    >
                      <Waypoints size={15} />
                    </IconButton>
                    {round.kind === "lines" && (
                      <IconButton
                        label={t("Trazar la frontera de ", "Draw the border of ") + border.title}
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
              {rank.name} ·{" "}
              {t(
                `${shelf.tiers.size} de ${shelf.total} fronteras recuperadas`,
                `${shelf.tiers.size} of ${shelf.total} borders recovered`,
              )}
            </strong>
            <small>
              {rank.next
                ? t(
                    `Para llegar a ${rank.next.name}, recupera ${rank.next.from - shelf.tiers.size} más.`,
                    `To reach ${rank.next.name}, recover ${rank.next.from - shelf.tiers.size} more.`,
                  )
                : t("Has llegado al último rango.", "You have reached the highest rank.")}
            </small>
          </span>
          <ChevronRight size={16} />
        </button>
        <div className="quest-actions">
          <button
            className="quest-go"
            onClick={() => copy(challenge(), t("Enlace del reto copiado", "Challenge link copied"))}
          >
            <Users size={16} /> {t("Retar a alguien", "Challenge someone")}
          </button>
          <button onClick={() => copy(text(), t("Resultado copiado", "Result copied"))}>
            <Share2 size={15} /> {t("Copiar resultado", "Copy result")}
          </button>
          {mode.kind !== "daily" && mode.kind !== "review" && (
            <button onClick={again}>
              <RotateCcw size={15} /> {t("Otra vez", "Play again")}
            </button>
          )}
          <button onClick={leave}>
            <X size={15} /> {t("Volver", "Back")}
          </button>
        </div>
        {game.endless && marks.length > 12 && (
          <p className="quest-sources">
            {t("El reto lleva tus doce primeras etapas.", "The challenge carries your first twelve stages.")}
          </p>
        )}
        {mode.kind === "daily" && mode.day === today() && (
          <p className="quest-sources">
            {t(
              "Mañana habrá otras cinco etapas. Son las mismas para todo el mundo.",
              "There will be five more stages tomorrow. They are the same for everybody.",
            )}
          </p>
        )}
      </div>
    </Dialog>
  )
}
