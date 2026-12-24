import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Flag,
  History,
  ImageDown,
  Link2,
  LoaderCircle,
  MapPin,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react"
import type { Viewport } from "../globe/camera"
import { yearLabel } from "../epochs"
import { locale, number, t } from "../i18n"
import { css } from "../invisible/colours"
import { faithOf, faiths, houseOf, lands, modes, powerName, rules, steps, yearsOf } from "../themes/model"
import type { Class, Mode, Realm } from "../themes/model"
import { moments, origins } from "../themes/moments"
import type { Moment } from "../themes/moments"
import type { Mosaic, Territory } from "../themes/mosaic"
import { modeNames } from "../themes/names"
import { lineageOf } from "../time/lineages"
import { loadThemes, page } from "../themes/prose"
import type { Prose } from "../themes/prose"
import { tintOf } from "../globe/painted"
import { Close, IconButton } from "./common"
import { modeIcons } from "./modes"
import { useCentre } from "./Worlds"

const useMosaic = (mosaic: Mosaic) => useSyncExternalStore(mosaic.subscribe, mosaic.snapshot)
const share = (value: number) =>
  new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: value > 0 && value < 0.1 ? 1 : 0,
  }).format(value)
const area = (km2: number) => number(Number(km2.toPrecision(3))) + " km²"
const inYear = (year: number) => (year ? t("en ", "in ") + yearLabel(year) : t("hoy", "today"))

export function ThemeBar({ mosaic }: { mosaic: Mosaic }) {
  const { mode, year, loading, playing } = useMosaic(mosaic)
  const row = useRef<HTMLDivElement>(null)
  const dates = yearsOf(mode)
  const at = dates.indexOf(year)
  // While the finger moves, the slider goes ahead of the map.
  const [drag, setDrag] = useState<number>()
  const pending = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(pending.current), [])
  useEffect(() => {
    // scrollIntoView would also move the page itself.
    const button = row.current?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (button)
      row.current!.scrollLeft = button.offsetLeft - (row.current!.clientWidth - button.offsetWidth) / 2
  }, [mode])
  const go = (by: number) => {
    mosaic.stop()
    mosaic.step(by)
  }
  return (
    <section className="realm-bar veil-bar theme-bar" aria-label={t("Mapas temáticos", "Map modes")}>
      {dates.length > 1 && (
        <div className="theme-time glass">
          <IconButton
            label={playing ? t("Parar los años", "Stop the years") : t("Pasar los años", "Play the years")}
            tip="top"
            className="theme-play"
            onClick={() => (playing ? mosaic.stop() : mosaic.play())}
          >
            {playing ? <Pause size={16} /> : <Play size={16} />}
          </IconButton>
          <IconButton
            label={t("Fecha anterior", "Earlier date")}
            tip="none"
            className="bare"
            disabled={at <= 0}
            onClick={() => go(-1)}
          >
            <ChevronLeft size={19} />
          </IconButton>
          <input
            type="range"
            aria-label={t("Fecha del mapa", "Date of the map")}
            aria-valuetext={yearLabel(dates[drag ?? at])}
            min={0}
            max={dates.length - 1}
            value={drag ?? at}
            onChange={(e) => {
              const next = Number(e.currentTarget.value)
              mosaic.stop()
              setDrag(next)
              clearTimeout(pending.current)
              pending.current = setTimeout(() => {
                setDrag(undefined)
                void mosaic.open(mode, dates[next])
              }, 180)
            }}
          />
          <IconButton
            label={t("Fecha siguiente", "Later date")}
            tip="none"
            className="bare"
            disabled={at === dates.length - 1}
            onClick={() => go(1)}
          >
            <ChevronRight size={19} />
          </IconButton>
          <strong aria-live={playing ? "off" : "polite"}>{yearLabel(dates[drag ?? at])}</strong>
        </div>
      )}
      <div
        className="veil-themes glass"
        role="group"
        aria-label={t("Elige un mapa", "Choose a map")}
        ref={row}
      >
        {modes.map((name) => {
          const Icon = modeIcons[name]
          return (
            <button
              key={name}
              aria-pressed={mode === name}
              onClick={() => {
                mosaic.stop()
                void mosaic.open(name)
              }}
            >
              {loading && mode === name ? (
                <LoaderCircle size={16} className="loading-icon" />
              ) : (
                <Icon size={16} />
              )}
              {modeNames[name]}
            </button>
          )
        })}
      </div>
    </section>
  )
}

const Swatch = ({ tint }: { tint: Class["tint"] }) => (
  <i className="veil-swatch" style={{ background: css(tint) }} />
)

/** A step of the scale in words. */
function stepName(mode: "riqueza" | "poblacion", step: number) {
  const limits = steps[mode]
  const from = limits[step],
    to = limits[step + 1]
  const write = (value: number) => (mode === "riqueza" ? "$" : "") + number(value)
  if (to === undefined) return t("Más de ", "More than ") + write(from)
  if (!from) return t("Menos de ", "Less than ") + write(to)
  return t(`De ${write(from)} a ${write(to)}`, `${write(from)} to ${write(to)}`)
}

function Legend({ mosaic }: { mosaic: Mosaic }) {
  const { shown, sheet, chart, index, chosen } = useMosaic(mosaic)
  const [all, setAll] = useState(false)
  if (!shown || !sheet || !chart || !index) return null
  if (shown === "terreno")
    return (
      <ul className="theme-legend">
        {lands.map(({ name, tint }, i) => (
          <li key={name}>
            <button aria-pressed={chosen === i + 1} onClick={() => mosaic.choose(i + 1)}>
              <Swatch tint={tintOf(tint)} /> <span>{name}</span>
              <b>{share(index.terrain.world[i])}</b>
            </button>
          </li>
        ))}
      </ul>
    )
  if (shown === "reinos") {
    const largest = chart.territories.map((land, i) => ({ land, i })).sort((a, b) => b.land.km2 - a.land.km2)
    return (
      <ol className="theme-legend">
        {largest.slice(0, all ? 24 : 8).map(({ land, i }) => (
          <li key={land.key}>
            <button onClick={() => mosaic.select(i)}>
              <Swatch tint={sheet.classes[sheet.ids[i] - 1].tint} /> <span>{land.name}</span>
              <b>{area(land.km2)}</b>
            </button>
          </li>
        ))}
        {!all && <More onClick={() => setAll(true)} />}
      </ol>
    )
  }
  const scale = shown === "riqueza" || shown === "poblacion"
  const listed = sheet.classes
    .filter((c) => !c.blank)
    .sort((a, b) => (scale ? Number(b.name) - Number(a.name) : b.km2 - a.km2))
  const blank = sheet.classes.find((c) => c.blank)
  const short = shown === "casas" && !all ? listed.slice(0, 9) : listed
  return (
    <ul className="theme-legend">
      {[...short, ...(blank ? [blank] : [])].map((c) => (
        <li key={c.id}>
          <button aria-pressed={chosen === c.id} onClick={() => mosaic.choose(c.id)}>
            <Swatch tint={c.tint} />
            <span>{scale && !c.blank ? stepName(shown, Number(c.name)) : c.name}</span>
            <b>{number(c.count)}</b>
          </button>
        </li>
      ))}
      {short.length < listed.length && <More onClick={() => setAll(true)} />}
    </ul>
  )
}
const More = ({ onClick }: { onClick: () => void }) => (
  <li>
    <button className="theme-more" onClick={onClick}>
      {t("Ver más", "Show more")}
    </button>
  </li>
)
const captions: Record<Mode, string> = {
  reinos: t("Los más grandes de esta fecha", "The largest at this date"),
  imperios: t("Territorios de cada potencia", "Territories of each power"),
  gobierno: t("Territorios de cada tipo", "Territories of each kind"),
  fe: t("Territorios de cada religión", "Territories of each religion"),
  casas: t("Tronos de cada familia", "Thrones of each family"),
  riqueza: t("Dólares de 2011 por persona y año", "2011 dollars per person per year"),
  poblacion: t("Personas por km²", "People per km²"),
  terreno: t("Parte de la tierra firme", "Share of all land"),
}

/** What each map says about one place. */
function facts(mosaic: Mosaic, { key }: Territory): [mode: Mode, title: string, note?: string][] {
  const { year, index, chart } = mosaic.snapshot()
  const realm: Realm = mosaic.realm(key) ?? {}
  const rows: [Mode, string, string?][] = []
  if (realm.o && index) {
    const [code, tie] = realm.o
    const power = powerName(index.powers[code])
    rows.push([
      "imperios",
      power,
      tie === "v"
        ? t("Protectorado o vasallo", "Protectorate or vassal")
        : tie === "m"
          ? t("Mandato internacional", "International mandate")
          : tie === "o"
            ? t("Territorio ocupado", "Occupied territory")
            : year
              ? t("Colonia o posesión", "Colony or possession")
              : t("Territorio dependiente o asociado", "Dependent or associated territory"),
    ])
  } else if (index && chart) {
    const code = index.powers[key]
      ? key
      : Object.keys(index.powers).find((power) => index.powers[power].names.includes(key))
    const count = chart.territories.filter((other) => chart.table[other.key]?.o?.[0] === code).length
    if (code && count)
      rows.push([
        "imperios",
        powerName(index.powers[code]),
        t(
          count === 1 ? "Manda en otro territorio del mapa" : `Manda en otros ${count} territorios del mapa`,
          count === 1
            ? "Rules one other territory on the map"
            : `Rules ${count} other territories on the map`,
        ),
      ])
  }
  const house = houseOf(realm)
  if (house)
    rows.push([
      "casas",
      house,
      realm.old
        ? t(
            "El mapa conserva un nombre anterior. En esta fecha ya mandaba esta casa.",
            "The map keeps an older name. By this date this house already ruled.",
          )
        : undefined,
    ])
  const faith = faithOf(realm)
  if (faith)
    rows.push([
      "fe",
      faiths[faith].name,
      Array.isArray(realm.f)
        ? [
            realm.f[1] && t(`≈ ${realm.f[1]} % de la población`, `≈ ${realm.f[1]}% of the population`),
            realm.f[2] && t("dato de ", "figure for ") + realm.f[2],
          ]
            .filter(Boolean)
            .join(" · ")
        : realm.i
          ? t("La de la potencia que gobernaba", "That of the ruling power")
          : t("La de sus gobernantes", "That of its rulers"),
    ])
  if (realm.g || realm.r)
    rows.push([
      "gobierno",
      realm.g ? rules[realm.g].name : t("Sin clasificar", "Unclassified"),
      [
        realm.r && t("Al frente: ", "Head: ") + realm.r,
        realm.e !== undefined &&
          t("Democracia electoral: ", "Electoral democracy: ") +
            number(realm.e, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) +
            t(" de 1", " out of 1"),
      ]
        .filter(Boolean)
        .join(" · "),
    ])
  if (realm.y)
    rows.push([
      "riqueza",
      "$" + number(realm.y[0]) + t(" por persona", " per person"),
      t("Dato de ", "Figure for ") + realm.y[1],
    ])
  if (realm.p) {
    const [thousands, density, from] = realm.p
    rows.push([
      "poblacion",
      number(density, { maximumSignificantDigits: 3 }) + t(" personas por km²", " people per km²"),
      "≈ " +
        number(thousands * 1000, { maximumSignificantDigits: 3 }) +
        t(" habitantes", " inhabitants") +
        t(", dato de ", ", figure for ") +
        from,
    ])
  }
  return rows
}

function Card({ mosaic, land, launch }: { mosaic: Mosaic; land: Territory; launch: (link: string) => void }) {
  const { mode, year, index } = useMosaic(mosaic)
  const realm = mosaic.realm(land.key)
  const rows = facts(mosaic, land)
  const ground = year === 0 ? index?.terrain.countries[land.key] : undefined
  const span = index?.years[land.key]
  const life = year ? lineageOf(land.key, year) : undefined
  return (
    <section className="realm-nation veil-address theme-card" aria-label={land.name}>
      <header>
        <Flag size={18} />
        <h3>{land.name}</h3>
        <Close label={t("Cerrar ficha", "Close card")} onClick={() => mosaic.select()} />
      </header>
      <p className="veil-point">
        {yearLabel(year)} · ≈ {area(land.km2)}
      </p>
      {rows.length ? (
        <ul>
          {rows.map(([name, title, note]) => {
            const Icon = modeIcons[name]
            return (
              <li key={name}>
                <button aria-pressed={name === mode} onClick={() => void mosaic.open(name)}>
                  <Icon size={16} />
                  <span>
                    <small>{modeNames[name]}</small>
                    <strong>{title}</strong>
                    {note && <small>{note}</small>}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      ) : (
        <p>
          {t(
            "Para este lugar y esta fecha no tenemos datos en los que confiar.",
            "We have no data we can trust for this place and date.",
          )}
        </p>
      )}
      {ground && (
        <button className="theme-ground" onClick={() => void mosaic.open("terreno")}>
          <small>{modeNames.terreno}</small>
          <span className="theme-strip" aria-hidden>
            {ground.map((part, i) => (
              <i key={i} style={{ flexGrow: part, background: lands[i].tint }} />
            ))}
          </span>
          <span>
            {ground
              .map((part, i) => ({ part, name: lands[i].name }))
              .sort((a, b) => b.part - a.part)
              .slice(0, 2)
              .filter(({ part }) => part >= 0.01)
              .map(({ part, name }) => name + " " + share(part))
              .join(" · ")}
          </span>
        </button>
      )}
      {year !== 0 && span && span[0] !== span[1] && (
        <p className="veil-hint">
          {t(
            `Este nombre sale en nuestros mapas desde ${yearLabel(span[0])} hasta ${yearLabel(span[1]).toLowerCase()}.`,
            `This name appears on our maps from ${yearLabel(span[0])} to ${yearLabel(span[1]).toLowerCase()}.`,
          )}
        </p>
      )}
      {life && (
        <button className="veil-lay" onClick={() => launch(`#vida/${life.id}/${year}`)}>
          <History size={15} /> {t("Ver cómo creció y menguó", "See how it grew and shrank")}
        </button>
      )}
      {/* The search opens the article itself, and still helps if it is renamed. */}
      {realm?.w && (
        <p className="veil-sources">
          <a
            href={"https://en.wikipedia.org/w/index.php?search=" + encodeURIComponent(realm.w)}
            target="_blank"
            rel="noopener noreferrer"
          >
            {t("Leer más en Wikipedia, en inglés", "Read more on Wikipedia")} <ExternalLink size={11} />
          </a>
        </p>
      )}
    </section>
  )
}

export function ThemePanel({
  mosaic,
  close,
  share: copy,
  save,
  visit,
  launch,
  layout,
}: {
  mosaic: Mosaic
  close: () => void
  share: () => void
  save: () => Promise<void>
  visit: (moment: Moment) => void
  /** Open another part of Orbe by its address. */
  launch: (link: string) => void
  layout: (area?: Viewport) => void
}) {
  const { mode, year, loading, failed, shown, sheet } = useMosaic(mosaic)
  const [prose, setProse] = useState<Prose>()
  const [saving, setSaving] = useState(false)
  const panel = useRef<HTMLElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const mounted = useRef(true)
  const { selection } = mosaic
  useCentre(panel, layout)
  useEffect(() => {
    mounted.current = true
    loadThemes().then(
      (text) => mounted.current && setProse(text),
      () => {},
    )
    return () => {
      mounted.current = false
    }
  }, [])
  const picked = selection?.key
  useEffect(() => {
    body.current?.scrollTo({ top: 0 })
  }, [mode, picked])
  const text = prose?.maps[page(mode, year)]
  // The ones about this map come first.
  const ordered = useMemo(
    () => [...moments].sort((a, b) => Number(b.mode === mode) - Number(a.mode === mode)),
    [mode],
  )
  return (
    <article
      ref={panel}
      className="details realm-panel veil-panel theme-panel glass"
      data-window
      aria-label={t("Mapas temáticos", "Map modes")}
      aria-busy={loading}
    >
      <div className="sheet-actions">
        <span className="eyebrow">{t("Mapas temáticos", "Map modes")}</span>
        <IconButton
          label={t("Copiar enlace a este mapa", "Copy link to this map")}
          className="bare"
          onClick={copy}
        >
          <Link2 size={17} />
        </IconButton>
        <IconButton
          label={t("Guardar imagen", "Save picture")}
          className="bare"
          disabled={saving || loading || failed}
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
        {failed && (
          <button className="takeoff" onClick={() => void mosaic.open()}>
            <RotateCcw size={16} /> {t("Intentarlo otra vez", "Try again")}
          </button>
        )}
        {selection ? (
          <Card mosaic={mosaic} land={selection} launch={launch} />
        ) : (
          text && (
            <>
              <h2>{text.title}</h2>
              <p className="prose">{text.text}</p>
              <p className="realm-tip">
                <MapPin size={16} />
                {t(
                  "Toca un territorio para abrir su ficha. Toca un color de la lista para verlo solo.",
                  "Select a territory to open its card. Select a colour in the list to see it alone.",
                )}
              </p>
            </>
          )
        )}
        {sheet && shown === mode && (
          <>
            <h3 className="eyebrow">
              {captions[mode]}, {inYear(year)}
            </h3>
            <Legend key={mode + year} mosaic={mosaic} />
          </>
        )}
        {prose && (
          <>
            <h3 className="eyebrow">{t("Momentos para empezar", "Moments to start from")}</h3>
            <ul className="veil-stories theme-moments">
              {ordered.map((moment) => {
                const { title, text } = prose.moments[moment.id]
                const Icon = modeIcons[moment.mode]
                return (
                  <li key={moment.id}>
                    <button onClick={() => visit(moment)}>
                      <b>
                        <Icon size={13} />
                      </b>
                      <span>
                        <strong>
                          {title} · {yearLabel(moment.year)}
                        </strong>
                        {text}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </>
        )}
        {text && (
          <p className="trace-note">
            {text.method}{" "}
            {origins[mode].map(([name, url]) => (
              <a key={url} href={url} target="_blank" rel="noopener noreferrer">
                {name} <ExternalLink size={10} />
              </a>
            ))}
          </p>
        )}
      </div>
    </article>
  )
}
