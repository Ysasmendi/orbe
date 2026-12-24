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
import { categories, percent, types } from "../atlas"
import type { Atlas, Border } from "../atlas"
import type { Place, Position } from "../geo"
import type { Viewport } from "../globe/camera"
import type { Lab, Nation } from "../worlds/lab"
import { firstPlan, LONGEST_NAME } from "../worlds/plan"
import type { Plan } from "../worlds/plan"
import { MARGIN, natural, palette } from "../worlds/rules"
import type { Choice, Verdict } from "../worlds/rules"
import { Close, IconButton, Toggle } from "./common"

const rounded = new Intl.NumberFormat("es-ES", { maximumSignificantDigits: 2 })
const times = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 })
const area = (km2: number) => "≈ " + rounded.format(km2) + " km²"
const useLab = (lab: Lab) => useSyncExternalStore(lab.subscribe, lab.snapshot)

const rules: { key: keyof Choice; name: string; options: string[] }[] = [
  { key: "mountains", name: "Montañas", options: ["No cuentan", "Frenan", "Muralla"] },
  { key: "rivers", name: "Ríos", options: ["No cuentan", "Frenan"] },
  { key: "sea", name: "Mar", options: ["Barrera", "Camino"] },
]

type Idea = { title: string; text: string; plan: Partial<Plan> }
const ideas: Idea[] = [
  {
    title: "¿Y si Francia no existiera?",
    text: "Sus vecinos se reparten el hueco.",
    plan: { removed: ["FRA"] },
  },
  {
    title: "¿Y si Cartago siguiera en pie?",
    text: "Sin Italia, Túnez ni Libia, y con el mar como camino.",
    plan: {
      choice: { ...natural, sea: 1 },
      removed: ["ITA", "LBY", "TUN"],
      founded: [{ name: "Cartago", lon: 10.32, lat: 36.85 }],
    },
  },
  {
    title: "¿Y si los Andes tuvieran un solo centro?",
    text: "Cuzco sustituye a Lima, Quito y La Paz.",
    plan: { removed: ["BOL", "ECU", "PER"], founded: [{ name: "Cuzco", lon: -71.97, lat: -13.52 }] },
  },
  {
    title: "¿Y si la Tierra fuera llana?",
    text: "Ni montañas ni ríos. Solo cuenta la distancia.",
    plan: { choice: { ...natural, mountains: 0, rivers: 0 } },
  },
]
const same = (a: Plan, b: Plan) => JSON.stringify(a) === JSON.stringify(b)

export function WorldBar({ lab, home }: { lab: Lab; home: () => void }) {
  const { playing, busy, failed, loading, compare, founding, plan } = useLab(lab)
  const moment = useSyncExternalStore(lab.watch, () => Math.round(lab.progress() * 500) / 500)
  const waiting = busy || loading
  const changed = !same(plan, firstPlan)
  return (
    <section className="realm-bar glass" aria-label="Reproducción del mundo">
      <IconButton
        label={playing ? "Pausar" : moment >= 1 ? "Ver crecer otra vez" : "Reproducir"}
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
            ? "Leyendo el relieve…"
            : busy
              ? "Calculando 2 millones de casillas…"
              : failed
                ? "No se pudo calcular este mundo"
                : moment >= 1
                  ? "Todas las fronteras cerradas"
                  : moment === 0
                    ? "Solo capitales"
                    : "Los países avanzan"}
        </span>
        <input
          type="range"
          min="0"
          max="1"
          step="0.002"
          value={moment}
          disabled={waiting || failed}
          aria-label="Avance de los países"
          aria-valuetext={percent(moment)}
          onChange={(e) => lab.seek(Number(e.target.value))}
        />
      </label>
      <div className="realm-actions">
        <button
          aria-pressed={compare}
          disabled={waiting || failed}
          onClick={() => lab.setCompare(!compare)}
          aria-label="Comparar con las fronteras de hoy"
        >
          <Waypoints size={16} /> Comparar
        </button>
        <button
          aria-pressed={founding}
          disabled={waiting || failed}
          onClick={() => lab.setFounding(!founding)}
          aria-label="Fundar un país"
        >
          <Flag size={16} /> Fundar
        </button>
        {changed && (
          <IconButton label="Volver al mundo inicial" tip="top" className="bare" onClick={home}>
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
      aria-label="Fundar un país"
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
      <label htmlFor={id}>¿Cómo se llama tu país?</label>
      <div>
        <input
          id={id}
          ref={input}
          value={name}
          maxLength={LONGEST_NAME}
          placeholder="País nuevo"
          autoComplete="off"
          onChange={(e) => setName(e.target.value)}
        />
        <button className="trace-go">
          <Flag size={15} /> Fundar
        </button>
        <Close label="Cancelar" onClick={close} />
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
      {row("Salida", ["Escalonada", "A la vez"], Number(level), (i) => lab.change({ level: !!i }))}
      <p>
        {level
          ? "Todas las capitales arrancan a la vez. Gana quien tiene más sitio libre alrededor."
          : "Los países grandes salen antes, para que cada uno acabe más o menos con su tamaño real. Así, lo que decide el relieve es la forma."}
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
    new Intl.ListFormat("es", { type: "conjunction" }).format(
      group.map((n) => n.name).sort((a, b) => a.localeCompare(b, "es")),
    )
  const change = today ? km2 / today - 1 : 0
  return (
    <section className="realm-nation" aria-label={nation.name}>
      <header>
        <i style={{ background: palette[nation.colour] }} />
        <h3>{nation.name}</h3>
        <Close label="Cerrar país" onClick={() => lab.select()} />
      </header>
      <p>
        {nation.capital ? <>Sale de {nation.capital} y ocupa </> : <>Ocupa </>}
        <b>{km2 ? area(km2) : "menos de una casilla"}</b>
        {today && km2 ? (
          Math.abs(change) < 0.1 ? (
            <>, casi lo mismo que hoy</>
          ) : change >= 1 ? (
            <>, {times.format(change + 1)} veces lo que hoy</>
          ) : (
            <>
              , un {percent(Math.abs(change))} {change > 0 ? "más" : "menos"} que hoy
            </>
          )
        ) : null}
        .
      </p>
      {kept.length > 0 && <p>Conserva como vecinos a {list(kept)}.</p>}
      {fresh.length > 0 && (
        <p>
          {code ? "Gana frontera con " : "Tiene frontera con "}
          {list(fresh)}.
        </p>
      )}
      <div>
        <button onClick={() => look(nation.spot)}>
          <MapPin size={14} /> Acercar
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
          <Trash2 size={14} /> Quitar del mundo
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
                    En una Tierra llana coincidiría un {percent(flat)}. {border.note}
                  </p>
                  <button className="stop-jump" onClick={() => open(border.pair)}>
                    <Waypoints size={13} /> Abrir la ficha <ChevronRight size={12} />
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
        Parte de cada tipo de frontera que reaparece. La raya clara marca lo que saldría en una Tierra llana.
      </caption>
      <tbody>
        {rows.map(({ type, now, plain }) => (
          <tr key={type}>
            <th scope="row">{categories[type].label}</th>
            <td>
              <span className="realm-track" title={"En una Tierra llana, " + percent(plain)}>
                <i style={{ width: (now / top) * 100 + "%" }} />
                <s style={{ left: (plain / top) * 100 + "%" }} />
              </span>
            </td>
            <td>
              {percent(now)}
              <span className="sr-only">, y {percent(plain)} en una Tierra llana</span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** Centre the globe in the part of the window that stays free. */
/** Keep the globe centred in the space that a panel leaves free. */
export function useCentre(panel: { current: HTMLElement | null }, layout: (area?: Viewport) => void) {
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
      const top = stacked && bar && bar.top < box.top ? bar.bottom + 8 : 8,
        bottom = (stacked ? box.top : (bar?.top ?? whole.height)) - 8,
        left = stacked ? 8 : box.right + 8,
        right =
          tools.width && !(stacked && tools.width > whole.width * 0.6) ? tools.left - 8 : whole.width - 8
      const width = Math.max(120, right - left),
        height = Math.max(120, bottom - top)
      report.current({ x: left + width / 2, y: top + height / 2, width, height })
    }
    const observer = new ResizeObserver(measure)
    observer.observe(root)
    observer.observe(sheet)
    return () => {
      observer.disconnect()
      report.current()
    }
  }, [panel])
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
    <article ref={panel} className="details realm-panel glass" data-window aria-label="Mundos posibles">
      <div className="sheet-actions">
        <span className="eyebrow">Mundos posibles</span>
        <IconButton label="Copiar enlace a este mundo" className="bare" onClick={share}>
          <Link2 size={17} />
        </IconButton>
        <IconButton
          label="Guardar imagen"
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
        <Close onClick={close} label="Volver al atlas" />
      </div>
      <div className="sheet-body" ref={body}>
        {founding ? (
          <p className="realm-tip">
            <Flag size={16} /> Toca un lugar en tierra firme para poner la capital de tu país.
          </p>
        ) : nation ? (
          <Selected lab={lab} nation={nation} look={look} />
        ) : (
          <>
            <h2>¿Y si las fronteras las decidiera el relieve?</h2>
            <p className="prose">
              Cada país sale de su capital y avanza por el terreno de verdad. Subir montañas, cruzar ríos y
              echarse al mar cuesta tiempo. Donde dos se encuentran nace una frontera. Toca un país para verlo
              o quitarlo.
            </p>
          </>
        )}
        {failed && (
          <button className="takeoff" onClick={() => lab.retry() || location.reload()}>
            <RotateCcw size={16} /> Intentarlo otra vez
          </button>
        )}

        <h3 className="eyebrow">Las reglas</h3>
        <Rules lab={lab} />

        {edited && (
          <>
            <h3 className="eyebrow">Tus cambios</h3>
            <ul className="realm-changes">
              {plan.removed.map((code) => (
                <li key={code}>
                  <span>Sin {lab.atlas.countries[code]?.name ?? code}</span>
                  <IconButton
                    label={"Devolver " + (lab.atlas.countries[code]?.name ?? code)}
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
                    label={"Quitar " + f.name}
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
            <h3 className="eyebrow">¿Se parece al mundo de hoy?</h3>
            <div className="trace-match">
              <strong>{percent(verdict.share)}</strong>
              <span>
                de las fronteras de hoy reaparece a menos de {MARGIN} km.
                {!plain && ` En una Tierra llana sería un ${percent(flatShare)}.`}
              </span>
            </div>
            <div className="realm-switch">
              <span>Verlas sobre el globo</span>
              <Toggle label="Fronteras de hoy" enabled={compare} onChange={lab.setCompare} />
            </div>
            {compare && (
              <p className="realm-key">
                <span className="realm-hit" /> Reaparece <span className="realm-miss" /> No reaparece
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
                Las que el relieve repite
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
              Las que no salen de aquí
            </Borders>
          </div>
        )}

        <h3 className="eyebrow">Para empezar</h3>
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
          Es un juego con datos reales, no una teoría de la historia. Las casillas miden unos 20 km y los
          costes de subir o cruzar son una elección de Orbe. Que una frontera coincida no demuestra que el
          relieve sea su causa. Quedan fuera la Antártida y los territorios más pequeños.
        </p>
      </div>
    </article>
  )
}
