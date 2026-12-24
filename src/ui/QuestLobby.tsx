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
import { campaigns, regions, starsOf, today, years } from "../quest/rounds"
import type { Region } from "../quest/rounds"
import { tierOf, tiers } from "../quest/score"
import { tierColors } from "../quest/sketch"
import { Close, Dialog } from "./common"
import { Stars } from "./QuestStage"
import { useFreeArea } from "./Trace"

const levels = [
  { name: "Paseo", value: 1 },
  { name: "Travesía", value: 3 },
  { name: "Hazaña", value: 5 },
]
const names: Record<Mode["kind"], string> = {
  daily: "Expedición del día",
  campaign: "Ruta",
  free: "Expedición libre",
  review: "Cuentas pendientes",
  endless: "Sin retorno",
  duel: "Duelo",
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
    <Dialog title="Expediciones" onClose={close} className="quest-lobby">
      <div className="dialog-heading">
        <h2>Expediciones</h2>
        <Close label="Cerrar las expediciones" onClick={close} />
      </div>
      <div className="quest-hall">
        <p>
          El atlas ha perdido sus fronteras. Viaja a lugares sin nombre, averigua dónde estás y por qué la
          línea pasa por ahí. Cada una que resuelvas vuelve a encenderse en tu globo.
        </p>
        {run && (
          <div className="quest-resume">
            <span>
              Tienes a medias:{" "}
              <b>
                {run.mode.kind === "campaign"
                  ? campaigns.find((c) => c.id === (run.mode as { id: string }).id)!.name
                  : names[run.mode.kind]}
              </b>
              , etapa {run.marks.length + 1}
            </span>
            <button onClick={drop}>Descartar</button>
            <button className="quest-go" onClick={resume}>
              <Play size={15} /> Seguir
            </button>
          </div>
        )}
        <div className="quest-row">
          <button className="quest-daily" onClick={() => play({ kind: "daily", day })}>
            <CalendarDays size={22} />
            <span>
              <small>Expedición del día</small>
              <strong>
                {done ? `${done.points} de 5000 puntos` : "Cinco etapas, las mismas para todo el mundo"}
              </strong>
              {done && <small>Mañana, otra. Puedes repetirla, pero cuenta la primera.</small>}
            </span>
            {row > 0 && (
              <b title="Días seguidos">
                <Flame size={16} /> {row}
              </b>
            )}
            <ChevronRight size={18} />
          </button>
          <button className="quest-shelf" onClick={collection}>
            <Globe2 size={20} />
            <span>
              <small>Tu atlas · {rank.name}</small>
              <strong>
                {shelf.tiers.size} de {shelf.total} fronteras
              </strong>
              <i className="quest-meter">
                <i style={{ width: Math.min(100, ((shelf.tiers.size - from) / (to - from)) * 100) + "%" }} />
              </i>
            </span>
            <ChevronRight size={18} />
          </button>
        </div>

        <h3>
          Rutas{" "}
          <small>
            {stars} de {campaigns.length * 3} estrellas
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
                aria-label={name + (shut ? `. Se abre con ${needs} estrellas` : "")}
                onClick={() => play({ kind: "campaign", id })}
              >
                <img src={"./places/" + image + ".webp"} alt="" loading="lazy" decoding="async" />
                <span>
                  <strong>{name}</strong>
                  {shut ? (
                    <small>
                      <Lock size={12} /> {needs} estrellas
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

        <h3>A tu aire</h3>
        <div className="quest-modes">
          <section>
            <strong>Expedición libre</strong>
            <p>Cinco etapas al azar. Primero salen las fronteras que te faltan.</p>
            <div className="quest-chips" role="group" aria-label="Dónde">
              {[undefined, ...regions].map((r) => (
                <button key={r ?? "todo"} aria-pressed={region === r} onClick={() => setRegion(r)}>
                  {r ?? "Todo el mundo"}
                </button>
              ))}
            </div>
            <div className="quest-chips" role="group" aria-label="Dificultad">
              {levels.map(({ name, value }) => (
                <button key={value} aria-pressed={level === value} onClick={() => setLevel(value)}>
                  {name}
                </button>
              ))}
            </div>
            <button className="quest-go" onClick={() => play({ kind: "free", region, level })}>
              Salir <ArrowRight size={16} />
            </button>
          </section>
          <section>
            <strong>Sin retorno</strong>
            <p>
              Tres tiendas de campaña y etapas cada vez más difíciles. Con menos de 450 puntos pierdes una.
            </p>
            <p>
              {log.endless.stages
                ? `Tu récord: ${log.endless.stages} etapas y ${log.endless.points} puntos.`
                : "Aún no tienes récord."}
            </p>
            <button onClick={() => play({ kind: "endless", seed: Math.floor(Math.random() * 2 ** 31) })}>
              <Endless size={16} /> Adentrarme
            </button>
          </section>
          <section>
            <strong>Cuentas pendientes</strong>
            <p>
              Las que se te escapan vuelven al día siguiente. Si las reconoces, tardan cada vez más en volver.
              Así se quedan en la memoria.
            </p>
            <button disabled={!due} onClick={() => play({ kind: "review" })}>
              <RotateCcw size={15} /> {due ? `Repasar ${Math.min(5, due)}` : "Nada que repasar hoy"}
            </button>
          </section>
          <section>
            <strong>Traza tu frontera</strong>
            <p>
              Dibuja tú la línea sobre el relieve. Con un 30 % de parecido, esa frontera también entra en tu
              atlas.
            </p>
            <button onClick={trace}>
              <PencilLine size={15} /> Elegir una para trazar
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
      .sort((a, b) => b.tier - a.tier || a.title.localeCompare(b.title, "es"))
  }, [atlas, shelf, query])
  const dated = Object.entries(log.years).filter(([, points]) => tierOf(points))
  function backup() {
    const link = document.createElement("a")
    const { run: _, ...rest } = log
    link.href = URL.createObjectURL(new Blob([JSON.stringify(rest)], { type: "application/json" }))
    link.download = "orbe-mi-atlas.json"
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
    notify("Copia guardada")
  }
  return (
    <aside ref={panel} className="quest-book quest-atlas glass" data-window aria-label="Tu atlas">
      <header className="quest-head">
        <div>
          <span className="eyebrow">Tu atlas</span>
          <Close label="Volver a las expediciones" onClick={close} />
        </div>
      </header>
      <div className="quest-pages">
        <h2>{rank.name}</h2>
        <p>
          Has recuperado {shelf.tiers.size} de {shelf.total} fronteras y has fechado {dated.length} de{" "}
          {years.length} mapas.
          {rank.next && ` Te faltan ${rank.next.from - shelf.tiers.size} fronteras para ${rank.next.name}.`}
        </p>
        <ul className="quest-key">
          {([3, 2, 1, 0] as const).map((tier) => (
            <li key={tier}>
              <i style={{ background: tierColors[tier] }} /> {tiers[tier]}{" "}
              <b>
                {tier
                  ? [...shelf.tiers.values()].filter((t) => t === tier).length
                  : shelf.total - shelf.tiers.size}
              </b>
            </li>
          ))}
        </ul>
        <h3 className="eyebrow">Por continentes</h3>
        <ul className="quest-regions">
          {regions.map((region) => {
            const [have, all] = shelf.perRegion[region]
            return (
              <li key={region}>
                <span>{region}</span>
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
        <h3 className="eyebrow">Recuperadas</h3>
        {shelf.tiers.size > 8 && (
          <label className="layer-search">
            <Search size={16} />
            <input
              type="search"
              aria-label="Buscar en tu atlas"
              placeholder="Buscar un país…"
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
          <p>{query ? "Ninguna con ese nombre." : "Todavía ninguna. La primera ruta es un buen comienzo."}</p>
        )}
        {dated.length > 0 && (
          <>
            <h3 className="eyebrow">Mapas fechados</h3>
            <p>
              {dated
                .map(([year]) => Number(year))
                .sort((a, b) => a - b)
                .map(yearLabel)
                .join(" · ")}
            </p>
          </>
        )}
        <h3 className="eyebrow">Medallas</h3>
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
        <h3 className="eyebrow">Llévatelo</h3>
        <p>
          Todo se guarda solo en este navegador. Descarga una copia para no perderlo o para seguir en otro
          aparato.
        </p>
        <div className="quest-actions">
          <button onClick={backup}>
            <Download size={15} /> Guardar copia
          </button>
          <button onClick={() => file.current?.click()}>
            <Upload size={15} /> Recuperar copia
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
              else if (copy) notify("Ese archivo no es una copia de tu atlas")
            }}
          />
        </div>
      </div>
    </aside>
  )
}
