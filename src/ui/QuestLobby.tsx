import { t, locale } from "../i18n"
import { useMemo, useRef, useState } from "react"
import {
  ArrowRight,
  CalendarDays,
  ChevronRight,
  Download,
  Flame,
  Globe2,
  Infinity as Endless,
  Lock,
  PencilLine,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Upload,
} from "lucide-react"
import type { Atlas } from "../atlas"
import { yearLabel } from "../epochs"
import { normalize } from "../explore"
import type { Viewport } from "../globe/camera"
import { allStars, medals, pending, rankOf, streak } from "../quest/log"
import type { Log, Mode, Shelf } from "../quest/log"
import { campaigns, regionNames, regions, starsOf, today, years } from "../quest/rounds"
import type { Region } from "../quest/rounds"
import { tierOf, tiers } from "../quest/score"
import { tierColors } from "../quest/sketch"
import { Close, Dialog } from "./common"
import { Stars } from "./QuestStage"
import { useFreeArea } from "./Trace"

const levels = [
  { name: t("Paseo", "Stroll"), value: 1 },
  { name: t("Travesía", "Trek"), value: 3 },
  { name: t("Hazaña", "Feat"), value: 5 },
]
const names: Record<Mode["kind"], string> = {
  daily: t("Expedición del día", "Daily expedition"),
  campaign: t("Ruta", "Route"),
  free: t("Expedición libre", "Free expedition"),
  review: t("Cuentas pendientes", "Unfinished business"),
  endless: t("Sin retorno", "No return"),
  duel: t("Duelo", "Duel"),
}

export function QuestLobby({
  atlas,
  log,
  shelf,
  close,
  play,
  resume,
  drop,
  collection,
  trace,
}: {
  atlas: Atlas
  log: Log
  shelf: Shelf
  close: () => void
  play: (mode: Mode) => void
  resume: () => void
  drop: () => void
  collection: () => void
  trace: () => void
}) {
  const day = today()
  const rank = rankOf(shelf.tiers.size)
  const row = streak(log, day)
  const stars = allStars(log)
  const done = Object.hasOwn(log.daily, String(day)) ? log.daily[day] : undefined
  const due = pending(log, day).filter((pair) => Object.hasOwn(atlas.borders, pair)).length
  const [region, setRegion] = useState<Region>()
  const [level, setLevel] = useState(1)
  const { run } = log
  const from = rank.from,
    to = rank.next?.from ?? shelf.total
  return (
    <Dialog title={t("Expediciones", "Expeditions")} onClose={close} className="quest-lobby">
      <div className="dialog-heading">
        <h2>{t("Expediciones", "Expeditions")}</h2>
        <Close label={t("Cerrar las expediciones", "Close the expeditions")} onClick={close} />
      </div>
      <div className="quest-hall">
        <p>
          {t(
            "El atlas ha perdido sus fronteras. Viaja a lugares sin nombre, averigua dónde estás y por qué la línea pasa por ahí. Cada una que resuelvas vuelve a encenderse en tu globo.",
            "The atlas has lost its borders. Travel to places without a name, and work out where you are and why the line runs there. Each one you solve lights up again on your globe.",
          )}
        </p>
        {run && (
          <div className="quest-resume">
            <span>
              {t("Tienes a medias:", "Unfinished:")}{" "}
              <b>
                {run.mode.kind === "campaign"
                  ? campaigns.find((c) => c.id === (run.mode as { id: string }).id)!.name
                  : names[run.mode.kind]}
              </b>
              {t(", etapa ", ", stage ")}
              {run.marks.length + 1}
            </span>
            <button onClick={drop}>{t("Descartar", "Discard")}</button>
            <button className="quest-go" onClick={resume}>
              <Play size={15} /> {t("Seguir", "Continue")}
            </button>
          </div>
        )}
        <div className="quest-row">
          <button className="quest-daily" onClick={() => play({ kind: "daily", day })}>
            <CalendarDays size={22} />
            <span>
              <small>{t("Expedición del día", "Daily expedition")}</small>
              <strong>
                {done
                  ? t(`${done.points} de 5000 puntos`, `${done.points} out of 5000 points`)
                  : t("Cinco etapas, las mismas para todo el mundo", "Five stages, the same for everybody")}
              </strong>
              {done && (
                <small>
                  {t(
                    "Mañana, otra. Puedes repetirla, pero cuenta la primera.",
                    "Another one tomorrow. You can play it again, but the first time counts.",
                  )}
                </small>
              )}
            </span>
            {row > 0 && (
              <b title={t("Días seguidos", "Days in a row")}>
                <Flame size={16} /> {row}
              </b>
            )}
            <ChevronRight size={18} />
          </button>
          <button className="quest-shelf" onClick={collection}>
            <Globe2 size={20} />
            <span>
              <small>
                {t("Tu atlas", "Your atlas")} · {rank.name}
              </small>
              <strong>
                {t(
                  `${shelf.tiers.size} de ${shelf.total} fronteras`,
                  `${shelf.tiers.size} of ${shelf.total} borders`,
                )}
              </strong>
              <i className="quest-meter">
                <i style={{ width: Math.min(100, ((shelf.tiers.size - from) / (to - from)) * 100) + "%" }} />
              </i>
            </span>
            <ChevronRight size={18} />
          </button>
        </div>

        <h3>
          {t("Rutas", "Routes")}{" "}
          <small>
            {t(`${stars} de ${campaigns.length * 3} estrellas`, `${stars} of ${campaigns.length * 3} stars`)}
          </small>
        </h3>
        <div className="quest-routes">
          {campaigns.map(({ id, name, image, text, needs }) => {
            const shut = stars < needs
            const best = log.campaigns[id] ?? 0
            return (
              <button
                key={id}
                disabled={shut}
                aria-label={
                  name + (shut ? t(`. Se abre con ${needs} estrellas`, `. Opens with ${needs} stars`) : "")
                }
                onClick={() => play({ kind: "campaign", id })}
              >
                <img src={"./places/" + image + ".webp"} alt="" loading="lazy" decoding="async" />
                <span>
                  <strong>{name}</strong>
                  {shut ? (
                    <small>
                      <Lock size={12} /> {t(`${needs} estrellas`, `${needs} stars`)}
                    </small>
                  ) : (
                    <>
                      <small>{text}</small>
                      <Stars count={starsOf(best)} />
                    </>
                  )}
                </span>
              </button>
            )
          })}
        </div>

        <h3>{t("A tu aire", "Your own way")}</h3>
        <div className="quest-modes">
          <section>
            <strong>{t("Expedición libre", "Free expedition")}</strong>
            <p>
              {t(
                "Cinco etapas al azar. Primero salen las fronteras que te faltan.",
                "Five random stages. The borders you are missing come first.",
              )}
            </p>
            <div className="quest-chips" role="group" aria-label={t("Dónde", "Where")}>
              {[undefined, ...regions].map((r) => (
                <button key={r ?? "todo"} aria-pressed={region === r} onClick={() => setRegion(r)}>
                  {r ? regionNames[r] : t("Todo el mundo", "The whole world")}
                </button>
              ))}
            </div>
            <div className="quest-chips" role="group" aria-label={t("Dificultad", "Difficulty")}>
              {levels.map(({ name, value }) => (
                <button key={value} aria-pressed={level === value} onClick={() => setLevel(value)}>
                  {name}
                </button>
              ))}
            </div>
            <button className="quest-go" onClick={() => play({ kind: "free", region, level })}>
              {t("Salir", "Set out")} <ArrowRight size={16} />
            </button>
          </section>
          <section>
            <strong>{t("Sin retorno", "No return")}</strong>
            <p>
              {t(
                "Tres tiendas de campaña y etapas cada vez más difíciles. Con menos de 450 puntos pierdes una.",
                "Three tents, and stages that keep getting harder. Below 450 points you lose a tent.",
              )}
            </p>
            <p>
              {log.endless.stages
                ? t(
                    `Tu récord: ${log.endless.stages} etapas y ${log.endless.points} puntos.`,
                    `Your record: ${log.endless.stages} stages and ${log.endless.points} points.`,
                  )
                : t("Aún no tienes récord.", "You have no record yet.")}
            </p>
            <button onClick={() => play({ kind: "endless", seed: Math.floor(Math.random() * 2 ** 31) })}>
              <Endless size={16} /> {t("Adentrarme", "Venture in")}
            </button>
          </section>
          <section>
            <strong>{t("Cuentas pendientes", "Unfinished business")}</strong>
            <p>
              {t(
                "Las que se te escapan vuelven al día siguiente. Si las reconoces, tardan cada vez más en volver. Así se quedan en la memoria.",
                "Borders that get away come back the next day. When you recognise them, they take longer and longer to return. That is how they stay in your memory.",
              )}
            </p>
            <button disabled={!due} onClick={() => play({ kind: "review" })}>
              <RotateCcw size={15} />{" "}
              {due
                ? t(`Repasar ${Math.min(5, due)}`, `Review ${Math.min(5, due)}`)
                : t("Nada que repasar hoy", "Nothing to review today")}
            </button>
          </section>
          <section>
            <strong>{t("Traza tu frontera", "Draw your border")}</strong>
            <p>
              {t(
                "Dibuja tú la línea sobre el relieve. Con un 30 % de parecido, esa frontera también entra en tu atlas.",
                "Draw the line yourself over the relief. With a 30% match, that border joins your atlas too.",
              )}
            </p>
            <button onClick={trace}>
              <PencilLine size={15} /> {t("Elegir una para trazar", "Choose one to draw")}
            </button>
          </section>
        </div>
      </div>
    </Dialog>
  )
}

/** The globe behind this panel shows only what has been recovered. */
export function QuestAtlas({
  atlas,
  log,
  shelf,
  close,
  layout,
  openBorder,
  restore,
  notify,
}: {
  atlas: Atlas
  log: Log
  shelf: Shelf
  close: () => void
  layout: (area?: Viewport) => void
  openBorder: (pair: string) => void
  restore: (text: string) => void
  notify: (text: string) => void
}) {
  const { panel } = useFreeArea(layout, "atlas")
  const [query, setQuery] = useState("")
  const file = useRef<HTMLInputElement>(null)
  const rank = rankOf(shelf.tiers.size)
  const list = useMemo(() => {
    const words = normalize(query).split(" ")
    return [...shelf.tiers]
      .map(([pair, tier]) => ({ pair, tier, title: atlas.borders[pair].title }))
      .filter(({ title }) => words.every((w) => normalize(title).includes(w)))
      .sort((a, b) => b.tier - a.tier || a.title.localeCompare(b.title, locale))
  }, [atlas, shelf, query])
  const dated = Object.entries(log.years).filter(([, points]) => tierOf(points))
  function backup() {
    const link = document.createElement("a")
    const { run: _, ...rest } = log
    link.href = URL.createObjectURL(new Blob([JSON.stringify(rest)], { type: "application/json" }))
    link.download = t("orbe-mi-atlas.json", "orbe-my-atlas.json")
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
    notify(t("Copia guardada", "Copy saved"))
  }
  return (
    <aside
      ref={panel}
      className="quest-book quest-atlas glass"
      data-window
      aria-label={t("Tu atlas", "Your atlas")}
    >
      <header className="quest-head">
        <div>
          <span className="eyebrow">{t("Tu atlas", "Your atlas")}</span>
          <Close label={t("Volver a las expediciones", "Back to the expeditions")} onClick={close} />
        </div>
      </header>
      <div className="quest-pages">
        <h2>{rank.name}</h2>
        <p>
          {t(
            `Has recuperado ${shelf.tiers.size} de ${shelf.total} fronteras y has fechado ${dated.length} de ${years.length} mapas.`,
            `You have recovered ${shelf.tiers.size} of ${shelf.total} borders and dated ${dated.length} of ${years.length} maps.`,
          )}
          {rank.next &&
            t(
              ` Para llegar a ${rank.next.name}, recupera ${rank.next.from - shelf.tiers.size} más.`,
              ` To reach ${rank.next.name}, recover ${rank.next.from - shelf.tiers.size} more.`,
            )}
        </p>
        <ul className="quest-key">
          {([3, 2, 1, 0] as const).map((tier) => (
            <li key={tier}>
              <i style={{ background: tierColors[tier] }} /> {tiers[tier]}{" "}
              <b>
                {tier
                  ? [...shelf.tiers.values()].filter((x) => x === tier).length
                  : shelf.total - shelf.tiers.size}
              </b>
            </li>
          ))}
        </ul>
        <h3 className="eyebrow">{t("Por continentes", "By continent")}</h3>
        <ul className="quest-regions">
          {regions.map((region) => {
            const [have, all] = shelf.perRegion[region]
            return (
              <li key={region}>
                <span>{regionNames[region]}</span>
                <i className="quest-meter">
                  <i style={{ width: (have / all) * 100 + "%" }} />
                </i>
                <b>
                  {have}/{all}
                </b>
              </li>
            )
          })}
        </ul>
        <h3 className="eyebrow">{t("Recuperadas", "Recovered")}</h3>
        {shelf.tiers.size > 8 && (
          <label className="layer-search">
            <Search size={16} />
            <input
              type="search"
              aria-label={t("Buscar en tu atlas", "Search your atlas")}
              placeholder={t("Buscar un país…", "Search for a country…")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        )}
        {list.length ? (
          <ul className="quest-found">
            {list.map(({ pair, tier, title }) => (
              <li key={pair}>
                <button onClick={() => openBorder(pair)}>
                  <i style={{ background: tierColors[tier] }} /> {title} <ChevronRight size={14} />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p>
            {query
              ? t("Ninguna con ese nombre.", "None with that name.")
              : t(
                  "Todavía ninguna. La primera ruta es un buen comienzo.",
                  "None yet. The first route is a good place to start.",
                )}
          </p>
        )}
        {dated.length > 0 && (
          <>
            <h3 className="eyebrow">{t("Mapas fechados", "Dated maps")}</h3>
            <p>
              {dated
                .map(([year]) => Number(year))
                .sort((a, b) => a - b)
                .map(yearLabel)
                .join(" · ")}
            </p>
          </>
        )}
        <h3 className="eyebrow">{t("Medallas", "Medals")}</h3>
        <ul className="quest-medals">
          {medals.map(({ id, name, how }) => (
            <li key={id} data-on={Object.hasOwn(log.medals, id) || undefined}>
              <Sparkles size={16} />
              <span>
                <strong>{name}</strong>
                <small>{how}</small>
              </span>
            </li>
          ))}
        </ul>
        <h3 className="eyebrow">{t("Llévatelo", "Take it with you")}</h3>
        <p>
          {t(
            "Todo se guarda solo en este navegador. Descarga una copia para no perderlo o para seguir en otro aparato.",
            "Everything is kept in this browser only. Download a copy so as not to lose it, or to carry on with another device.",
          )}
        </p>
        <div className="quest-actions">
          <button onClick={backup}>
            <Download size={15} /> {t("Guardar copia", "Save a copy")}
          </button>
          <button onClick={() => file.current?.click()}>
            <Upload size={15} /> {t("Recuperar copia", "Restore a copy")}
          </button>
          <input
            ref={file}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={async (e) => {
              const [copy] = e.target.files ?? []
              e.target.value = ""
              if (copy && copy.size < 2_000_000) restore(await copy.text())
              else if (copy)
                notify(t("Ese archivo no es una copia de tu atlas", "That file is not a copy of your atlas"))
            }}
          />
        </div>
      </div>
    </aside>
  )
}
