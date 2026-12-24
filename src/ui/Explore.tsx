import { useEffect, useMemo, useRef, useState } from "react"
import {
  BookOpen,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  ChevronRight,
  Compass,
  Earth,
  MapPin,
  Maximize,
  Mountain,
  Search,
  Shuffle,
  Waypoints,
} from "lucide-react"
import { locale, t } from "../i18n"
import { landformName } from "../names"
import { categories, types, originTypes, origins } from "../atlas"
import type { Atlas, Category } from "../atlas"
import { buildIndex, chapters, describe, filterBorders, fromLink, linkOf, matchesTrace } from "../explore"
import type { Destination, Result, BorderFilter } from "../explore"
import { Close, Dialog, Stroke } from "./common"
import { DiscoverIndex } from "./Discover"
import type { Feature } from "../discover/model"
import { panoramas } from "../globe/camera"
import type { Panorama } from "../globe/camera"

type Travel = { atlas: Atlas; go: (d: Destination) => void; close: () => void }
export type Tab = "indice" | "viajes" | "fronteras" | "paises" | "paisajes" | "guardados"
export type CatalogStart = { tab: Tab; category?: BorderFilter }
export const tabs: Record<Tab, string> = {
  indice: t("Índice", "Index"),
  viajes: t("Viajes", "Journeys"),
  fronteras: t("Fronteras", "Borders"),
  paises: t("Países", "Countries"),
  paisajes: t("Paisajes", "Landscapes"),
  guardados: t("Guardados", "Saved"),
}

function ResultRow({ result, go }: { result: Result; go: Travel["go"] }) {
  const { title, subtitle, type, target } = result
  const Icon =
    target.kind === "country"
      ? Earth
      : target.kind === "border"
        ? target.event
          ? BookOpen
          : Waypoints
        : target.kind === "landscape"
          ? Mountain
          : MapPin
  return (
    <button className="result-row" onClick={() => go(target)}>
      <span className="result-symbol" style={{ color: type ? categories[type].color : undefined }}>
        <Icon size={18} />
      </span>
      <div>
        <strong>{title}</strong>
        <small>{subtitle}</small>
      </div>
      <ChevronRight size={16} />
    </button>
  )
}

export function Catalog({
  atlas,
  go,
  close,
  start,
  saved,
  random,
  panorama,
  open,
}: Travel & {
  open: (link: Feature["link"]) => void
  start: CatalogStart
  saved: string[]
  random: () => void
  panorama?: (place: Panorama) => void
}) {
  const [tab, setTab] = useState<Tab>(start.tab)
  const [filter, setFilter] = useState<BorderFilter>(start.category ?? "all")
  const [form, setForm] = useState("")
  const [limit, setLimit] = useState(60)
  const [query, setQuery] = useState("")
  const landscapes = useMemo(() => Object.values(atlas.landscapes), [atlas])
  const forms = useMemo(
    () =>
      [...new Set(landscapes.map((p) => p.landform))].sort((a, b) =>
        landformName(a).localeCompare(landformName(b), locale),
      ),
    [landscapes],
  )
  const search = useMemo(() => buildIndex(atlas), [atlas])
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    list.current?.scrollTo(0, 0)
    setLimit(60)
  }, [tab, filter, query, form])
  const rows = useMemo(() => {
    if (tab === "paisajes") {
      const results = query
        ? search(query, Infinity).filter((r) => r.target.kind === "landscape")
        : landscapes.map((p) => describe(atlas, { kind: "landscape", id: p.id }))
      return form ? results.filter((r) => atlas.landscapes[r.target.id].landform === form) : results
    }
    const present = query ? new Set(search(query, Infinity).map((i) => linkOf(i.target))) : undefined
    const base =
      tab === "fronteras"
        ? filterBorders(atlas, filter)
            .map((b) => {
              const result = describe(atlas, { kind: "border", id: b.pair })
              if (filter.startsWith("origin-"))
                return { ...result, type: b.origin, subtitle: origins[b.origin] }
              const first = b.sections.find((s) => matchesTrace(s.type, filter))!
              return {
                ...result,
                type: first.type,
                subtitle: t("Frontera · ", "Border · ") + categories[first.type].label,
              }
            })
            .sort((a, b) => a.title.localeCompare(b.title, locale))
        : tab === "paises"
          ? atlas.names.map((c) => describe(atlas, { kind: "country", id: c.code }))
          : saved
              .map((id) => fromLink(id, atlas))
              .filter((v) => v !== undefined)
              .map((v) => describe(atlas, v))
    return present ? base.filter((r) => present.has(linkOf(r.target))) : base
  }, [tab, atlas, search, saved, filter, query, form, landscapes])
  const places = (
    <>
      {chapters.map((c) => (
        <button key={c.id} className="chapter" onClick={() => go({ kind: "chapter", id: c.id })}>
          <img src={"./places/" + c.id + ".webp"} alt="" loading="lazy" decoding="async" />
          <span className="chapter-region">
            {c.type ? <Stroke small type={c.type} /> : <Compass size={14} />} {c.region}
          </span>
          <strong>{c.title}</strong>
          <ArrowUpRight size={17} />
        </button>
      ))}
    </>
  )
  return (
    <Dialog title={t("Explorar el atlas", "Explore the atlas")} onClose={close} className="catalog">
      <div className="dialog-heading">
        <h2>{t("Explorar", "Explore")}</h2>
        <button className="random-text" onClick={random}>
          <Shuffle size={16} /> <span>{t("Vuelo aleatorio", "Random flight")}</span>
        </button>
        <Close onClick={close} />
      </div>
      <div className="tabs" role="group" aria-label={t("Colecciones", "Collections")}>
        {(Object.keys(tabs) as Tab[]).map((k) => (
          <button
            key={k}
            aria-pressed={tab === k}
            onClick={() => {
              setTab(k)
              setQuery("")
            }}
          >
            {tabs[k]}
            {k === "guardados" && saved.length > 0 && <small> {saved.length}</small>}
          </button>
        ))}
      </div>
      {tab !== "indice" && tab !== "viajes" && tab !== "guardados" && (
        <div className="catalog-filter">
          <label>
            <Search size={17} />
            <input
              aria-label={t("Filtrar resultados", "Filter results")}
              value={query}
              onChange={(e) => setQuery(e.currentTarget.value)}
              placeholder={
                tab === "paises"
                  ? t("Buscar país o territorio", "Search for a country or territory")
                  : tab === "paisajes"
                    ? t("Buscar paisaje", "Search for a landscape")
                    : t("Buscar frontera", "Search for a border")
              }
            />
          </label>
          {tab === "paisajes" && (
            <select
              aria-label={t("Accidente geográfico", "Type of landform")}
              value={form}
              onChange={(e) => setForm(e.currentTarget.value)}
            >
              <option value="">{t("Todos los tipos", "All types")}</option>
              {forms.map((k) => (
                <option key={k} value={k}>
                  {landformName(k)}
                </option>
              ))}
            </select>
          )}
          {tab === "fronteras" && (
            <select
              aria-label={t("Tipo de frontera", "Type of border")}
              value={filter}
              onChange={(e) => setFilter(e.currentTarget.value as typeof filter)}
            >
              <option value="all">{t("Todos los tipos", "All types")}</option>
              <optgroup label={t("Por trazado", "By line")}>
                <option value="natural">{t("Naturales", "Natural")}</option>
                <option value="political">{t("Políticas y trazadas", "Political and drawn")}</option>
                {types.map((k) => (
                  <option key={k} value={k}>
                    {categories[k].label}
                  </option>
                ))}
              </optgroup>
              <optgroup label={t("Por origen", "By origin")}>
                {originTypes.map((k) => (
                  <option key={k} value={"origin-" + k}>
                    {origins[k]}
                  </option>
                ))}
              </optgroup>
            </select>
          )}
        </div>
      )}
      {tab === "indice" ? (
        <DiscoverIndex atlas={atlas} go={open} places={places} />
      ) : (
        <div
          className="catalog-content"
          ref={list}
          onScroll={(e) => {
            const el = e.currentTarget
            if (limit < rows.length && el.scrollTop + el.clientHeight >= el.scrollHeight - 400)
              setLimit((n) => n + 60)
          }}
        >
          {tab === "viajes" ? (
            <div className="gallery">
              {panorama &&
                panoramas.map((place) => (
                  <button
                    key={place.id}
                    className="chapter panorama"
                    onClick={() => panorama(place)}
                    aria-label={place.name + t(" en relieve", " in relief")}
                  >
                    <img src={"./places/relieve-" + place.id + ".webp"} alt="" decoding="async" />
                    <span className="chapter-region">
                      <Mountain size={14} /> {t("Relieve 3D", "3D relief")}
                    </span>
                    <strong>{place.name}</strong>
                    <Maximize size={16} />
                  </button>
                ))}
              {places}
            </div>
          ) : (
            <>
              {tab === "fronteras" && types.includes(filter as Category) && (
                <div className="group-explanation">
                  <Stroke type={filter as Category} />
                  <span>{categories[filter as Category].explanation}</span>
                </div>
              )}
              {tab === "guardados" && saved.length === 0 ? (
                <div className="empty-state">
                  <Bookmark />
                  <h3>{t("Tu colección de lugares", "Your collection of places")}</h3>
                  <p>
                    {t(
                      "Pulsa el marcador de una ficha para volver a ese país, frontera, paisaje o viaje desde aquí.",
                      "Select the bookmark in any panel to return to that country, border, landscape or journey from here.",
                    )}
                  </p>
                  <button onClick={() => setTab("viajes")}>
                    {t("Descubrir viajes", "Discover journeys")} <ArrowRight size={16} />
                  </button>
                </div>
              ) : (
                <div className="catalog-rows">
                  {rows.slice(0, limit).map((r) => (
                    <ResultRow key={linkOf(r.target)} result={r} go={go} />
                  ))}
                  {!rows.length && (
                    <p className="empty-search">
                      {t("Sin coincidencias para esta búsqueda.", "Nothing matches this search.")}
                    </p>
                  )}
                </div>
              )}
              {rows.length > limit && (
                <button className="more-places" onClick={() => setLimit((n) => n + 60)}>
                  {t("Mostrar más", "Show more")}
                </button>
              )}
            </>
          )}
        </div>
      )}
    </Dialog>
  )
}
