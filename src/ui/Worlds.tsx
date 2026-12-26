import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import type { ReactNode } from "react"
import {
  ChevronRight,
  Flag,
  ImageDown,
  Link2,
  LoaderCircle,
  MapPin,
  Pause,
  Play,
  RotateCcw,
  Sprout,
  Trash2,
  Waypoints,
  X,
} from "lucide-react"
import { locale, t } from "../i18n"
import { categories, percent, types } from "../atlas"
import type { Atlas, Border } from "../atlas"
import type { Place, Position } from "../geo"
import type { Viewport } from "../globe/camera"
import type { Lab, Nation } from "../worlds/lab"
import { firstPlan, LONGEST_NAME } from "../worlds/plan"
import type { Plan } from "../worlds/plan"
import { territories } from "../palette"
import { MARGIN, natural } from "../worlds/rules"
import type { Choice, Verdict } from "../worlds/rules"
import { Close, IconButton, Toggle } from "./common"

const rounded = new Intl.NumberFormat(locale, { maximumSignificantDigits: 2 })
const times = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
const area = (km2: number) => "≈ " + rounded.format(km2) + " km²"
const useLab = (lab: Lab) => useSyncExternalStore(lab.subscribe, lab.snapshot)

const rules: { key: keyof Choice; name: string; options: string[] }[] = [
  {
    key: "mountains",
    name: t("Montañas", "Mountains"),
    options: [t("No cuentan", "Ignored"), t("Frenan", "Slow you down"), t("Muralla", "A wall")],
  },
  {
    key: "rivers",
    name: t("Ríos", "Rivers"),
    options: [t("No cuentan", "Ignored"), t("Frenan", "Slow you down")],
  },
  { key: "sea", name: t("Mar", "Sea"), options: [t("Barrera", "A barrier"), t("Camino", "A highway")] },
]

type Idea = { title: string; text: string; plan: Partial<Plan> }
const ideas: Idea[] = [
  {
    title: t("¿Y si Francia no existiera?", "What if France did not exist?"),
    text: t("Sus vecinos se reparten el hueco.", "Its neighbours share out the gap."),
    plan: { removed: ["FRA"] },
  },
  {
    title: t("¿Y si Cartago siguiera en pie?", "What if Carthage were still standing?"),
    text: t(
      "Sin Italia, Túnez ni Libia, y con el mar como camino.",
      "No Italy, Tunisia or Libya, and the sea as a highway.",
    ),
    plan: {
      choice: { ...natural, sea: 1 },
      removed: ["ITA", "LBY", "TUN"],
      founded: [{ name: t("Cartago", "Carthage"), lon: 10.32, lat: 36.85 }],
    },
  },
  {
    title: t("¿Y si los Andes tuvieran un solo centro?", "What if the Andes had a single centre?"),
    text: t("Cuzco sustituye a Lima, Quito y La Paz.", "Cusco replaces Lima, Quito and La Paz."),
    plan: {
      removed: ["BOL", "ECU", "PER"],
      founded: [{ name: t("Cuzco", "Cusco"), lon: -71.97, lat: -13.52 }],
    },
  },
  {
    title: t("¿Y si la Tierra fuera llana?", "What if the land were completely flat?"),
    text: t(
      "Ni montañas ni ríos. Solo cuenta la distancia.",
      "No mountains, no rivers. Only distance counts.",
    ),
    plan: { choice: { ...natural, mountains: 0, rivers: 0 } },
  },
]
const alike = (a: Plan, b: Plan) => JSON.stringify(a) === JSON.stringify(b)

export function WorldBar({ lab, home }: { lab: Lab; home: () => void }) {
  const { playing, busy, failed, loading, compare, founding, plan } = useLab(lab)
  const moment = useSyncExternalStore(lab.watch, () => Math.round(lab.progress() * 500) / 500)
  const waiting = busy || loading
  const changed = !alike(plan, firstPlan)
  return (
    <section className="realm-bar glass" aria-label={t("Reproducción del mundo", "World playback")}>
      <IconButton
        label={
          playing
            ? t("Pausar", "Pause")
            : moment >= 1
              ? t("Ver crecer otra vez", "Watch it grow again")
              : t("Reproducir", "Play")
        }
        tip="top"
        className="realm-play"
        disabled={waiting || failed}
        onClick={lab.play}
      >
        {waiting ? (
          <LoaderCircle size={19} className="loading-icon" />
        ) : playing ? (
          <Pause size={18} />
        ) : (
          <Play size={18} />
        )}
      </IconButton>
      <label className="realm-clock">
        <span role="status">
          {loading
            ? t("Leyendo el relieve…", "Reading the terrain…")
            : busy
              ? t("Calculando 2 millones de casillas…", "Working through 2 million cells…")
              : failed
                ? t("No se pudo calcular este mundo", "This world could not be calculated")
                : moment >= 1
                  ? t("Todas las fronteras cerradas", "All borders closed")
                  : moment === 0
                    ? t("Solo capitales", "Capitals only")
                    : t("Los países avanzan", "Countries are advancing")}
        </span>
        <input
          type="range"
          min="0"
          max="1"
          step="0.002"
          value={moment}
          disabled={waiting || failed}
          aria-label={t("Avance de los países", "Progress of the countries")}
          aria-valuetext={percent(moment)}
          onChange={(e) => lab.seek(Number(e.target.value))}
        />
      </label>
      <div className="realm-actions">
        <button
          aria-pressed={compare}
          disabled={waiting || failed}
          onClick={() => lab.setCompare(!compare)}
          aria-label={t("Comparar con las fronteras de hoy", "Compare with today’s borders")}
        >
          <Waypoints size={16} /> {t("Comparar", "Compare")}
        </button>
        <button
          aria-pressed={founding}
          disabled={waiting || failed}
          onClick={() => lab.setFounding(!founding)}
          aria-label={t("Fundar un país", "Found a country")}
        >
          <Flag size={16} /> {t("Fundar", "Found")}
        </button>
        {changed && (
          <IconButton
            label={t("Volver al mundo inicial", "Back to the original world")}
            tip="top"
            className="bare"
            onClick={home}
          >
            <RotateCcw size={17} />
          </IconButton>
        )}
      </div>
    </section>
  )
}

/** Name the country that is about to be founded. */
export function Foundation({
  place,
  close,
  found,
}: {
  place: Position
  close: () => void
  found: (name: string) => void
}) {
  const [name, setName] = useState("")
  const input = useRef<HTMLInputElement>(null)
  const id = useId()
  useEffect(() => input.current?.focus(), [place])
  return (
    <form
      className="realm-form glass"
      aria-label={t("Fundar un país", "Found a country")}
      onSubmit={(e) => {
        e.preventDefault()
        found(name)
      }}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return
        e.stopPropagation()
        close()
      }}
    >
      <label htmlFor={id}>{t("¿Cómo se llama tu país?", "What is your country called?")}</label>
      <div>
        <input
          id={id}
          ref={input}
          value={name}
          maxLength={LONGEST_NAME}
          placeholder={t("País nuevo", "New country")}
          autoComplete="off"
          onChange={(e) => setName(e.target.value)}
        />
        <button className="trace-go">
          <Flag size={15} /> {t("Fundar", "Found")}
        </button>
        <Close label={t("Cancelar", "Cancel")} onClick={close} />
      </div>
    </form>
  )
}

function Rules({ lab }: { lab: Lab }) {
  const { plan } = useLab(lab)
  const { choice, level } = plan
  const row = (name: string, options: string[], value: number, change: (i: number) => void) => (
    <div className="realm-rule" key={name}>
      <span>{name}</span>
      <div className="mode-selector" role="group" aria-label={name}>
        {options.map((option, i) => (
          <button key={option} aria-pressed={value === i} onClick={() => value !== i && change(i)}>
            {option}
          </button>
        ))}
      </div>
    </div>
  )
  return (
    <div className="realm-rules">
      {rules.map(({ key, name, options }) =>
        row(name, options, choice[key], (i) => lab.change({ choice: { ...choice, [key]: i } })),
      )}
      {row(
        t("Salida", "Start"),
        [t("Escalonada", "Staggered"), t("A la vez", "All at once")],
        Number(level),
        (i) => lab.change({ level: !!i }),
      )}
      <p>
        {level
          ? t(
              "Todas las capitales arrancan a la vez. Gana quien tiene más sitio libre alrededor.",
              "All the capitals start together. Whoever has the most free space around them wins.",
            )
          : t(
              "Los países grandes salen antes, para que cada uno acabe más o menos con su tamaño real. Así, lo que decide el relieve es la forma.",
              "Large countries start earlier, so that each one ends up close to its real size. That way, what the terrain decides is the shape.",
            )}
      </p>
    </div>
  )
}

function Selected({ lab, nation, look }: { lab: Lab; nation: Nation; look: (place: Position) => void }) {
  const { nations, plan } = useLab(lab)
  const { code, today, km2 } = nation
  const real = code
    ? lab.atlas.countries[code].borders.map((b) => (b.a.code === code ? b.b.code : b.a.code))
    : []
  const now = nation.neighbours.map((i) => nations[i])
  const kept = now.filter((n) => n.code && real.includes(n.code))
  const fresh = now.filter((n) => !kept.includes(n))
  const list = (group: Nation[]) =>
    new Intl.ListFormat(locale, { type: "conjunction" }).format(
      group.map((n) => n.name).sort((a, b) => a.localeCompare(b, locale)),
    )
  const change = today ? km2 / today - 1 : 0
  return (
    <section className="realm-nation" aria-label={nation.name}>
      <header>
        <i style={{ background: territories[nation.colour] }} />
        <h3>{nation.name}</h3>
        <Close label={t("Cerrar país", "Close country")} onClick={() => lab.select()} />
      </header>
      <p>
        {t(
          <>
            {nation.capital ? <>Sale de {nation.capital} y ocupa </> : <>Ocupa </>}
            <b>{km2 ? area(km2) : "menos de una casilla"}</b>
            {!today || !km2 ? null : Math.abs(change) < 0.1 ? (
              <>, casi lo mismo que hoy</>
            ) : change >= 1 ? (
              <>, {times.format(change + 1)} veces lo que hoy</>
            ) : (
              <>
                , un {percent(Math.abs(change))} {change > 0 ? "más" : "menos"} que hoy
              </>
            )}
            .
          </>,
          <>
            {nation.capital ? <>It sets out from {nation.capital} and covers </> : <>It covers </>}
            <b>{km2 ? area(km2) : "less than one cell"}</b>
            {!today || !km2 ? null : Math.abs(change) < 0.1 ? (
              <>, almost the same as today</>
            ) : change >= 1 ? (
              <>, {times.format(change + 1)} times its size today</>
            ) : (
              <>
                , {percent(Math.abs(change))} {change > 0 ? "more" : "less"} than today
              </>
            )}
            .
          </>,
        )}
      </p>
      {kept.length > 0 && (
        <p>
          {t("Conserva como vecinos a ", "It keeps these neighbours: ")}
          {list(kept)}.
        </p>
      )}
      {fresh.length > 0 && (
        <p>
          {code
            ? t("Gana frontera con ", "It gains a border with ")
            : t("Tiene frontera con ", "It has a border with ")}
          {list(fresh)}.
        </p>
      )}
      <div>
        <button onClick={() => look(nation.spot)}>
          <MapPin size={14} /> {t("Acercar", "Zoom in")}
        </button>
        <button
          onClick={() =>
            lab.change(
              code
                ? { removed: [...plan.removed, code] }
                : {
                    founded: plan.founded.filter(
                      (f) => f.lon !== nation.lon || f.lat !== nation.lat || f.name !== nation.name,
                    ),
                  },
            )
          }
        >
          <Trash2 size={14} /> {t("Quitar del mundo", "Remove from this world")}
        </button>
      </div>
    </section>
  )
}

type Row = { border: Border; share: number; flat: number; km: number }
function ranking(atlas: Atlas, verdict: Verdict, flat: Verdict) {
  const rows = [...verdict.pairs].map(([pair, { share, km }]): Row => ({
    border: atlas.borders[pair],
    share,
    km,
    flat: flat.pairs.get(pair)?.share ?? 0,
  }))
  return {
    repeated: rows
      .filter((r) => r.share >= 0.5 && r.share - r.flat >= 0.15 && r.km > 200)
      .sort((a, b) => b.share * b.km - a.share * a.km)
      .slice(0, 6),
    missed: rows
      .filter((r) => r.share < 0.05 && r.km > 400)
      .sort((a, b) => b.km - a.km)
      .slice(0, 6),
  }
}

function Borders({
  rows,
  look,
  open,
  children,
}: {
  rows: Row[]
  look: (place: Place) => void
  open: (pair: string) => void
  children: ReactNode
}) {
  const [chosen, setChosen] = useState<string>()
  if (!rows.length) return null
  return (
    <>
      <h3 className="eyebrow">{children}</h3>
      <ul className="realm-borders">
        {rows.map(({ border, share, flat }) => {
          const active = chosen === border.pair
          return (
            <li key={border.pair}>
              <button
                aria-expanded={active}
                onClick={() => {
                  setChosen(active ? undefined : border.pair)
                  if (!active) look(border.frame)
                }}
              >
                <span>{border.title}</span>
                <b>{percent(share)}</b>
              </button>
              {active && (
                <div>
                  <p>
                    {t(
                      `En una Tierra llana coincidiría un ${percent(flat)}.`,
                      `On a featureless Earth, ${percent(flat)} would match.`,
                    )}{" "}
                    {border.note}
                  </p>
                  <button className="stop-jump" onClick={() => open(border.pair)}>
                    <Waypoints size={13} /> {t("Abrir la ficha", "Open its panel")} <ChevronRight size={12} />
                  </button>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </>
  )
}

function Bars({ verdict, flat }: { verdict: Verdict; flat: Verdict }) {
  const rows = types
    .map((type) => ({
      type,
      now: verdict.types.get(type)?.share ?? 0,
      plain: flat.types.get(type)?.share ?? 0,
    }))
    .sort((a, b) => b.now - a.now)
  const top = Math.max(0.05, ...rows.flatMap((r) => [r.now, r.plain]))
  return (
    <table className="realm-bars">
      <caption>
        {t(
          "Parte de cada tipo de frontera que reaparece. La raya clara marca lo que saldría en una Tierra llana.",
          "Share of each type of border that reappears. The pale mark shows what you would get on a featureless Earth.",
        )}
      </caption>
      <tbody>
        {rows.map(({ type, now, plain }) => (
          <tr key={type}>
            <th scope="row">{categories[type].label}</th>
            <td>
              <span
                className="realm-track"
                title={t("En una Tierra llana, ", "On a featureless Earth, ") + percent(plain)}
              >
                <i style={{ width: (now / top) * 100 + "%" }} />
                <s style={{ left: (plain / top) * 100 + "%" }} />
              </span>
            </td>
            <td>
              {percent(now)}
              <span className="sr-only">
                {t(
                  `, y ${percent(plain)} en una Tierra llana`,
                  `, and ${percent(plain)} on a featureless Earth`,
                )}
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** Centre the globe in the part of the window that stays free. */
export function useCentre(
  panel: { current: HTMLElement | null },
  layout: (area?: Viewport) => void,
  belowHeader = false,
) {
  const report = useRef(layout)
  useLayoutEffect(() => {
    report.current = layout
  })
  useLayoutEffect(() => {
    const sheet = panel.current!
    const root = sheet.closest(".interface")!
    const measure = () => {
      const whole = root.getBoundingClientRect(),
        box = sheet.getBoundingClientRect(),
        bar = root.querySelector(".realm-bar, .realm-form, .age-mode .time-machine")?.getBoundingClientRect(),
        tools = root.querySelector(".nav-tools")!.getBoundingClientRect()
      const stacked = box.width > whole.width * 0.6
      const folded = !stacked && !!sheet.dataset.folded
      const header = belowHeader ? (root.querySelector("header")?.getBoundingClientRect().bottom ?? 0) : 0
      const top = (stacked && bar && bar.top < box.top ? bar.bottom : folded ? box.bottom : header) + 8,
        bottom = (stacked ? box.top : (bar?.top ?? whole.height)) - 8,
        left = stacked || folded ? 8 : box.right + 8,
        right =
          tools.width && !(stacked && tools.width > whole.width * 0.6) ? tools.left - 8 : whole.width - 8
      const width = Math.max(120, right - left),
        height = Math.max(120, bottom - top)
      report.current({ x: left + width / 2, y: top + height / 2, width, height })
    }
    const observer = new ResizeObserver(measure)
    observer.observe(root)
    observer.observe(sheet)
    const bar = root.querySelector(".realm-bar")
    if (bar) observer.observe(bar)
    return () => {
      observer.disconnect()
      report.current()
    }
  }, [panel, belowHeader])
}

export function WorldPanel({
  lab,
  close,
  share,
  save,
  look,
  border,
  change,
  layout,
}: {
  lab: Lab
  close: () => void
  share: () => void
  save: () => Promise<void>
  look: (place: Position | Place) => void
  border: (pair: string) => void
  change: (plan: Partial<Plan>) => void
  layout: (area?: Viewport) => void
}) {
  const { plan, nations, verdict, flat, compare, busy, failed, selected, founding } = useLab(lab)
  const [saving, setSaving] = useState(false)
  const mounted = useRef(true)
  const body = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLElement>(null)
  useCentre(panel, layout)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const nation = selected === undefined ? undefined : nations[selected]
  useEffect(() => {
    if (nation) body.current?.scrollTo({ top: 0 })
  }, [nation])
  const lists = useMemo(
    () => (verdict && flat ? ranking(lab.atlas, verdict, flat) : undefined),
    [lab, verdict, flat],
  )
  const plain = !plan.choice.mountains && !plan.choice.rivers
  const flatShare = useMemo(() => {
    if (!verdict || !flat) return 0
    // Only the borders that still have both countries.
    let hit = 0,
      total = 0
    for (const [pair, { km }] of verdict.pairs) {
      hit += km * (flat.pairs.get(pair)?.share ?? 0)
      total += km
    }
    return total ? hit / total : 0
  }, [verdict, flat])
  const edited = plan.removed.length + plan.founded.length > 0
  return (
    <article
      ref={panel}
      className="details realm-panel glass"
      data-window
      aria-label={t("Mundos posibles", "Possible worlds")}
    >
      <div className="sheet-actions">
        <span className="eyebrow">{t("Mundos posibles", "Possible worlds")}</span>
        <IconButton
          label={t("Copiar enlace a este mundo", "Copy link to this world")}
          className="bare"
          onClick={share}
        >
          <Link2 size={17} />
        </IconButton>
        <IconButton
          label={t("Guardar imagen", "Save image")}
          className="bare"
          disabled={saving || busy || failed}
          onClick={async () => {
            setSaving(true)
            await save()
            if (mounted.current) setSaving(false)
          }}
        >
          {saving ? <LoaderCircle size={16} className="loading-icon" /> : <ImageDown size={17} />}
        </IconButton>
        <Close onClick={close} label={t("Volver al atlas", "Back to the atlas")} />
      </div>
      <div className="sheet-body" ref={body}>
        {founding ? (
          <p className="realm-tip">
            <Flag size={16} />{" "}
            {t(
              "Toca un lugar en tierra firme para poner la capital de tu país.",
              "Select a spot on dry land to place your country’s capital.",
            )}
          </p>
        ) : nation ? (
          <Selected lab={lab} nation={nation} look={look} />
        ) : (
          <>
            <h2>
              {t("¿Y si las fronteras las decidiera el relieve?", "What if the terrain decided the borders?")}
            </h2>
            <p className="prose">
              {t(
                "Cada país sale de su capital y avanza por el terreno de verdad. Subir montañas, cruzar ríos y echarse al mar cuesta tiempo. Donde dos se encuentran nace una frontera. Toca un país para verlo o quitarlo.",
                "Each country sets out from its capital and advances over the real terrain. Climbing mountains, crossing rivers and putting to sea all take time. Where two countries meet, a border is born. Select a country to look at it or remove it.",
              )}
            </p>
          </>
        )}
        {failed && (
          <button className="takeoff" onClick={() => lab.retry() || location.reload()}>
            <RotateCcw size={16} /> {t("Intentarlo otra vez", "Try again")}
          </button>
        )}

        <h3 className="eyebrow">{t("Las reglas", "The rules")}</h3>
        <Rules lab={lab} />

        {edited && (
          <>
            <h3 className="eyebrow">{t("Tus cambios", "Your changes")}</h3>
            <ul className="realm-changes">
              {plan.removed.map((code) => (
                <li key={code}>
                  <span>
                    {t("Sin", "Without")} {lab.atlas.countries[code]?.name ?? code}
                  </span>
                  <IconButton
                    label={t("Devolver ", "Bring back ") + (lab.atlas.countries[code]?.name ?? code)}
                    tip="none"
                    className="bare"
                    onClick={() => lab.change({ removed: plan.removed.filter((c) => c !== code) })}
                  >
                    <X size={14} />
                  </IconButton>
                </li>
              ))}
              {plan.founded.map((f, i) => (
                <li key={i}>
                  <span>
                    <Sprout size={14} /> {f.name}
                  </span>
                  <IconButton
                    label={t("Quitar ", "Remove ") + f.name}
                    tip="none"
                    className="bare"
                    onClick={() => lab.change({ founded: plan.founded.filter((_, k) => k !== i) })}
                  >
                    <X size={14} />
                  </IconButton>
                </li>
              ))}
            </ul>
          </>
        )}

        {verdict && flat && lists && (
          <div className="realm-result" data-busy={busy || undefined}>
            <h3 className="eyebrow">
              {t("¿Se parece al mundo de hoy?", "Does it look like today’s world?")}
            </h3>
            <div className="trace-match">
              <strong>{percent(verdict.share)}</strong>
              <span>
                {t(
                  `de las fronteras de hoy reaparece a menos de ${MARGIN} km.`,
                  `of today’s borders reappear within ${MARGIN} km.`,
                )}
                {!plain &&
                  t(
                    ` En una Tierra llana sería un ${percent(flatShare)}.`,
                    ` On a featureless Earth it would be ${percent(flatShare)}.`,
                  )}
              </span>
            </div>
            <div className="realm-switch">
              <span>{t("Verlas sobre el globo", "See them on the globe")}</span>
              <Toggle
                label={t("Fronteras de hoy", "Today’s borders")}
                enabled={compare}
                onChange={lab.setCompare}
              />
            </div>
            {compare && (
              <p className="realm-key">
                <span className="realm-hit" /> {t("Reaparece", "Reappears")} <span className="realm-miss" />{" "}
                {t("No reaparece", "Does not reappear")}
              </p>
            )}
            {!plain && !edited && <Bars verdict={verdict} flat={flat} />}
            {!plain && (
              <Borders
                rows={lists.repeated}
                look={(place) => {
                  lab.setCompare(true)
                  look(place)
                }}
                open={border}
              >
                {t("Las que el relieve repite", "The ones the terrain repeats")}
              </Borders>
            )}
            <Borders
              rows={lists.missed}
              look={(place) => {
                lab.setCompare(true)
                look(place)
              }}
              open={border}
            >
              {t("Las que no salen de aquí", "The ones it cannot explain")}
            </Borders>
          </div>
        )}

        <h3 className="eyebrow">{t("Para empezar", "Ideas to start with")}</h3>
        <ul className="realm-ideas">
          {ideas.map(({ title, text, plan: next }) => (
            <li key={title}>
              <button onClick={() => change({ ...firstPlan, ...next })}>
                <span>
                  <strong>{title}</strong>
                  {text}
                </span>
                <ChevronRight size={15} />
              </button>
            </li>
          ))}
        </ul>
        <p className="trace-note">
          {t(
            "Es un juego con datos reales, no una teoría de la historia. Las casillas miden unos 20 km y los costes de subir o cruzar son una elección de Orbe. Que una frontera coincida no demuestra que el relieve sea su causa. Quedan fuera la Antártida y los territorios más pequeños.",
            "This is a game with real data, not a theory of history. The cells are about 20 km across, and the costs of climbing or crossing are Orbe’s own choice. A border that matches does not prove that the terrain is its cause. Antarctica and the smallest territories are left out.",
          )}
        </p>
      </div>
    </article>
  )
}
