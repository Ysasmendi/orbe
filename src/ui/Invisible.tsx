import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  Clock3,
  CloudSunRain,
  Droplets,
  ExternalLink,
  ImageDown,
  Languages,
  Link2,
  List,
  LoaderCircle,
  MapPin,
  MapPinned,
  PawPrint,
  Puzzle,
  RotateCcw,
  Waves,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"
import type { Atlas } from "../atlas"
import type { Viewport } from "../globe/camera"
import { english, locale, number, same, t } from "../i18n"
import { colours, contested, css, shared } from "../invisible/colours"
import { REACH, themes } from "../invisible/model"
import type { Theme, Zone } from "../invisible/model"
import { destination, kinds, themeNames, zoneName } from "../invisible/names"
import { origins } from "../invisible/stories"
import type { Address, Entry, Over, Veil } from "../invisible/veil"
import { Close, IconButton } from "./common"
import { useCentre } from "./Worlds"

type Prose = typeof import("../invisible/prose.es")
let words: Promise<Prose> | undefined
/** Only the language on the screen is downloaded. */
export function loadProse() {
  words ??= english ? import("../invisible/prose.en") : import("../invisible/prose.es")
  words.catch(() => (words = undefined))
  return words
}

const icons: Record<Theme, LucideIcon> = {
  placas: Puzzle,
  vida: PawPrint,
  climas: CloudSunRain,
  cuencas: Droplets,
  lenguas: Languages,
  horas: Clock3,
  mares: Waves,
}
const useVeil = (veil: Veil) => useSyncExternalStore(veil.subscribe, veil.snapshot)
const share = (value: number) =>
  new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: value > 0 && value < 0.1 ? 1 : 0,
  }).format(value)
/** Spanish leaves four-figure numbers without a point. */
const area = (km2: number) => number(Number(km2.toPrecision(3))) + " km²"
const far = (km: number) =>
  km < 1
    ? t("junto al límite", "right by the limit")
    : t(
        "a " + number(km, { maximumSignificantDigits: 2 }) + " km del límite",
        number(km, { maximumSignificantDigits: 2 }) + " km from the limit",
      )

export function VeilBar({ veil }: { veil: Veil }) {
  const { theme, over, loading, failed } = useVeil(veil)
  const row = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // scrollIntoView would also move the page itself.
    const button = row.current?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (button)
      row.current!.scrollLeft = button.offsetLeft - (row.current!.clientWidth - button.offsetWidth) / 2
  }, [theme])
  return (
    <section className="realm-bar veil-bar" aria-label={t("Mapas invisibles", "Invisible maps")}>
      <div
        className="veil-themes glass"
        role="group"
        aria-label={t("Elige un mapa", "Choose a map")}
        ref={row}
      >
        {themes.map((name) => {
          const Icon = icons[name]
          return (
            <button key={name} aria-pressed={theme === name} onClick={() => void veil.open(name)}>
              {loading && theme === name ? (
                <LoaderCircle size={16} className="loading-icon" />
              ) : (
                <Icon size={16} />
              )}
              {themeNames[name]}
            </button>
          )
        })}
      </div>
      <label className="veil-over glass">
        <span>{t("Encima", "On top")}</span>
        <select
          value={over ?? ""}
          disabled={loading || failed}
          aria-label={t("Poner otro mapa encima", "Lay another map on top")}
          onChange={(e) => void veil.lay((e.target.value || undefined) as Over | undefined)}
        >
          <option value="">{t("Nada", "Nothing")}</option>
          <option value="paises">{t("Países", "Countries")}</option>
          {themes
            .filter((name) => name !== theme)
            .map((name) => (
              <option key={name} value={name}>
                {themeNames[name]}
              </option>
            ))}
        </select>
      </label>
    </section>
  )
}

function Swatch({ veil, zone }: { veil: Veil; zone: number }) {
  const { sheet } = useVeil(veil)
  const tint = sheet && colours(sheet)[zone - 1]
  return <i className="veil-swatch" style={{ background: tint?.[3] ? css(tint) : "#203a5c" }} />
}

function ZoneFacts({ atlas, theme, zone }: { atlas: Atlas; theme: Theme; zone: Zone }) {
  const inside = zone.in.filter(([code]) => Object.hasOwn(atlas.countries, code))
  const names = inside.slice(0, 4).map(([code]) => atlas.countries[code].name)
  const list = new Intl.ListFormat(locale, { type: "conjunction" })
  const more = inside.length - names.length
  if (more > 0) names.push(t(more === 1 ? "otro más" : more + " más", more + " more"))
  return (
    <>
      <p>
        {destination(zone)} {t("Ocupa", "It covers")} <b>{area(zone.km2)}</b>.
        {inside.length === 1 && t(" Entera en ", " All of it in ") + names[0] + "."}
        {inside.length > 1 && t(" Se reparte entre ", " It is shared by ") + list.format(names) + "."}
      </p>
      {theme === "mares" && zone.state && (
        <p>
          {zone.state === "disputed"
            ? t("Más de un país reclama estas aguas.", "More than one country claims these waters.")
            : t("Varios países las gestionan en común.", "Several countries manage them jointly.")}
        </p>
      )}
    </>
  )
}

function entryName(veil: Veil, { theme, zone }: Entry, country?: string) {
  const found = zone && veil.zone(theme, zone)
  if (found) return zoneName(veil.atlas, theme, found)
  if (theme === "mares") return country ? t("Tierra firme", "Dry land") : t("Sin datos", "No data")
  return country ? t("Sin datos", "No data") : t("Mar", "Sea")
}

function AddressCard({ veil, address }: { veil: Veil; address: Address }) {
  const { theme } = useVeil(veil)
  const { country, entries, common, lat, lon } = address
  const current = entries.find((e) => e.theme === theme)!
  const zone = current.zone ? veil.zone(theme, current.zone) : undefined
  const place = country && veil.atlas.countries[country]?.name
  const point =
    number(Math.abs(lat), { maximumFractionDigits: 1 }) +
    (lat < 0 ? "° S" : "° N") +
    " · " +
    number(Math.abs(lon), { maximumFractionDigits: 1 }) +
    (lon < 0 ? t("° O", "° W") : "° E")
  return (
    <section className="realm-nation veil-address" aria-label={t("Dirección invisible", "Invisible address")}>
      <header>
        <MapPinned size={18} />
        <h3>{place ?? t("En el mar", "At sea")}</h3>
        <Close label={t("Cerrar dirección", "Close address")} onClick={veil.forget} />
      </header>
      <p className="veil-point">{point}</p>
      <p>
        {t(
          "Todo lugar tiene una dirección que no sale en el sobre. Esta es la de aquí.",
          "Every place has an address that never goes on the envelope. This is the one here.",
        )}
      </p>
      <ul>
        {entries.map((entry) => {
          const Icon = icons[entry.theme]
          return (
            <li key={entry.theme}>
              <button aria-pressed={entry.theme === theme} onClick={() => void veil.open(entry.theme)}>
                <Icon size={16} />
                <span>
                  <small>{kinds[entry.theme]}</small>
                  <strong>{entryName(veil, entry, country)}</strong>
                  {entry.km !== undefined && <small>{far(entry.km)}</small>}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      {zone && current.zone && (
        <div className="veil-zone">
          <h4>
            <Swatch veil={veil} zone={current.zone} /> {zoneName(veil.atlas, theme, zone)}
          </h4>
          <ZoneFacts atlas={veil.atlas} theme={theme} zone={zone} />
        </div>
      )}
      <p className="veil-hint">
        {common
          ? t(
              `Comparte ${common[0]} de ${common[1]} datos con el lugar que tocaste antes.`,
              `It shares ${common[0]} of ${common[1]} details with the place you selected before.`,
            )
          : t(
              "Toca otro lugar y verás cuánto tienen en común.",
              "Select another place to see how much they have in common.",
            )}
      </p>
    </section>
  )
}

function Tale({ veil, index, prose }: { veil: Veil; index: number; prose: Prose }) {
  const { theme } = useVeil(veil)
  const story = veil.stories[index]
  const text = prose.tales[story.id]
  const count = veil.stories.length
  return (
    <section className="veil-tale" aria-label={text.title}>
      <span className="eyebrow">
        {index + 1} · {text.place}
      </span>
      <h2>{text.title}</h2>
      <p className="veil-figure">
        <strong>{text.figure}</strong>
        <span>{text.label}</span>
      </p>
      <p className="prose">{text.text}</p>
      <p className="veil-sources">
        {t("Fuentes: ", "Sources: ")}
        {story.sources.map(([name, url]) => (
          <a key={url} href={url} target="_blank" rel="noopener noreferrer">
            {name} <ExternalLink size={11} />
          </a>
        ))}
        <span>{t("Mapa de Orbe con ", "Orbe’s map with ") + origins[theme][0][0].split(" · ")[0]}</span>
      </p>
      <nav className="veil-steps" aria-label={t("Historias", "Stories")}>
        <IconButton
          label={t("Historia anterior", "Previous story")}
          tip="top"
          disabled={index === 0}
          onClick={() => veil.tell(index - 1)}
        >
          <ArrowLeft size={17} />
        </IconButton>
        <button onClick={() => veil.tell()}>
          <List size={15} /> {t("Todas", "All")}
        </button>
        <IconButton
          label={t("Historia siguiente", "Next story")}
          tip="top"
          disabled={index + 1 === count}
          onClick={() => veil.tell(index + 1)}
        >
          <ArrowRight size={17} />
        </IconButton>
      </nav>
    </section>
  )
}

/** How the map agrees with the borders of the countries, or with another. */
function Agreement({ veil, border }: { veil: Veil; border: (pair: string) => void }) {
  const { theme, sheet, summary, over, match } = useVeil(veil)
  const rows = useMemo(() => {
    if (over !== "paises" || !match) return []
    return [...match.groups]
      .filter(([, g]) => g.km > 300 && g.share >= 0.4)
      .sort((a, b) => b[1].share * b[1].km - a[1].share * a[1].km)
      .slice(0, 6)
  }, [match, over])
  if (!summary || !sheet) return null
  const countries = summary.borders[theme]
  const other = over && over !== "paises" ? over : undefined
  const pair = other ? (summary.pairs[other + "-" + theme] ?? match?.share) : undefined
  const chance = countries.chance
  const ratio = countries.share / Math.max(chance, 0.001)
  const verdict =
    theme === "horas"
      ? t(
          "Coinciden mucho, porque la hora la eligen los países.",
          "They match a lot, because countries choose their time.",
        )
      : ratio > 1.4 && countries.share > 0.1
        ? t("Coinciden más de lo que haría el azar.", "They match more than chance would.")
        : t("Se parece mucho a lo que haría el azar.", "That is close to what chance would do.")
  return (
    <>
      <h3 className="eyebrow">
        {other
          ? t("Encima: ", "On top: ") + themeNames[other]
          : t("¿Coincide con los países?", "Does it match the countries?")}
      </h3>
      {theme === "mares" && !other ? (
        <p className="veil-note">
          {t(
            "Estos límites están en el agua, así que no se pueden comparar con las fronteras de tierra. Pero nacen de ellas: cada uno empieza donde una frontera llega a la costa.",
            "These limits are in the water, so they cannot be compared with land borders. But they grow out of them: they start where a border reaches the coast.",
          )}
        </p>
      ) : (
        <div className="trace-match">
          <strong>{share(other ? (pair ?? 0) : countries.share)}</strong>
          <span>
            {other
              ? t(
                  `de las líneas de ese mapa pasa a menos de ${REACH} km de una de estas.`,
                  `of the lines on that map pass within ${REACH} km of one of these.`,
                )
              : t(
                  `de las fronteras de tierra pasa a menos de ${REACH} km de una de estas líneas. Al azar saldría un ${share(chance)}.`,
                  `of land borders pass within ${REACH} km of one of these lines. By chance it would be ${share(chance)}.`,
                )}
            {!other && " " + verdict}
          </span>
        </div>
      )}
      <button
        className="veil-lay"
        aria-pressed={over === "paises"}
        onClick={() => void veil.lay(over === "paises" ? undefined : "paises")}
      >
        {over === "paises"
          ? t("Quitar las fronteras de los países", "Remove the borders of countries")
          : t("Ver las fronteras de los países encima", "Lay the borders of countries on top")}
      </button>
      {over && match && (
        <p className="realm-key">
          <span className="realm-hit" /> {t("Coincide", "Matches")} <span className="realm-miss" />{" "}
          {t("No coincide", "Does not match")}
        </p>
      )}
      {rows.length > 0 && (
        <>
          <h3 className="eyebrow">{t("Las que más coinciden", "The best matches")}</h3>
          <ul className="realm-borders">
            {rows.map(([id, g]) => (
              <li key={id}>
                <button onClick={() => border(id)}>
                  <span>{veil.atlas.borders[id].title}</span>
                  <b>{share(g.share)}</b>
                  <ChevronRight size={13} />
                </button>
              </li>
            ))}
          </ul>
          <p className="veil-note">
            {t(
              "Que dos líneas vayan juntas no demuestra que una sea la causa de la otra.",
              "Two lines running together does not prove that one is the cause of the other.",
            )}
          </p>
        </>
      )}
    </>
  )
}

export function VeilPanel({
  veil,
  close,
  share: copy,
  save,
  border,
  layout,
}: {
  veil: Veil
  close: () => void
  share: () => void
  save: () => Promise<void>
  border: (pair: string) => void
  layout: (area?: Viewport) => void
}) {
  const { theme, sheet, loading, failed, story, address, locating } = useVeil(veil)
  const [prose, setProse] = useState<Prose>()
  const [saving, setSaving] = useState(false)
  const panel = useRef<HTMLElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const mounted = useRef(true)
  useCentre(panel, layout)
  useEffect(() => {
    mounted.current = true
    loadProse().then(
      (text) => mounted.current && setProse(text),
      () => {},
    )
    return () => {
      mounted.current = false
    }
  }, [])
  useEffect(() => {
    body.current?.scrollTo({ top: 0 })
  }, [theme, story, address])
  const text = prose?.maps[theme]
  return (
    <article
      ref={panel}
      className="details realm-panel veil-panel glass"
      data-window
      aria-label={t("Fronteras invisibles", "Invisible borders")}
      aria-busy={loading || locating}
    >
      <div className="sheet-actions">
        <span className="eyebrow">{t("Fronteras invisibles", "Invisible borders")}</span>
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
          <button className="takeoff" onClick={() => void veil.open(theme, story)}>
            <RotateCcw size={16} /> {t("Intentarlo otra vez", "Try again")}
          </button>
        )}
        {address ? (
          <AddressCard veil={veil} address={address} />
        ) : story !== undefined && prose ? (
          <Tale veil={veil} index={story} prose={prose} />
        ) : (
          text && (
            <>
              <h2>{text.title}</h2>
              <p className="prose">{text.text}</p>
              <p className="realm-tip">
                <MapPin size={16} />
                {t(
                  "Toca cualquier lugar del globo para leer su dirección invisible.",
                  "Select any place on the globe to read its invisible address.",
                )}
              </p>
            </>
          )
        )}
        {prose && (story === undefined || address) && (
          <>
            <h3 className="eyebrow">{t("Sorpresas de este mapa", "Surprises on this map")}</h3>
            <ol className="veil-stories">
              {veil.stories.map(({ id }, i) => (
                <li key={id}>
                  <button onClick={() => veil.tell(i)}>
                    <b>{i + 1}</b>
                    <span>
                      <strong>{prose.tales[id].title}</strong>
                      {prose.tales[id].place}
                    </span>
                    <ChevronRight size={15} />
                  </button>
                </li>
              ))}
            </ol>
          </>
        )}
        {sheet?.theme === theme && <Agreement veil={veil} border={border} />}
        {theme === "mares" && (
          <p className="realm-key veil-seas">
            <i className="veil-swatch" style={{ background: contested }} /> {t("En disputa", "Disputed")}
            <i className="veil-swatch" style={{ background: shared }} /> {t("En común", "Joint")}
          </p>
        )}
        {text && (
          <p className="trace-note">
            {text.method}{" "}
            {origins[theme].map(([name, url]) => (
              <a key={url} href={url} target="_blank" rel="noopener noreferrer">
                {same(name)} <ExternalLink size={10} />
              </a>
            ))}
          </p>
        )}
      </div>
    </article>
  )
}
