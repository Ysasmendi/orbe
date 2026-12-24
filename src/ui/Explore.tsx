import { useEffect, useMemo, useRef, useState } from "react"
import {
  BookOpen,
  ArrowDownLeft,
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
  X,
} from "lucide-react"
import { locale, t } from "../i18n"
import { landformName } from "../names"
import { categories, types, originTypes, origins } from "../atlas"
import type { Atlas, Category } from "../atlas"
import {
  normalize,
  buildIndex,
  chapters,
  describe,
  filterBorders,
  fromLink,
  linkOf,
  matchesTrace,
} from "../explore"
import type { Destination, Result, BorderFilter } from "../explore"
import { Close, Dialog, Stroke } from "./common"
import { DiscoverIndex } from "./Discover"
import { findFeatures } from "../discover"
import type { Feature, FeatureHit } from "../discover/model"
import { fetchBook } from "../records"
import { chronicleSearch } from "../chronicleSearch"
import { searchHistory } from "../stories"
import type { HistoricalResult } from "../stories"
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

function ResultRow({
  result,
  active = false,
  go,
  index,
  listbox = false,
}: {
  result: Result
  active?: boolean
  go: Travel["go"]
  index: number
  listbox?: boolean
}) {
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
    <button
      id={listbox ? "result-" + index : undefined}
      className={"result-row" + (active ? " active" : "")}
      role={listbox ? "option" : undefined}
      aria-selected={listbox ? active : undefined}
      onClick={() => go(target)}
      tabIndex={listbox ? -1 : 0}
    >
      <span className="result-symbol" style={{ color: type ? categories[type].color : undefined }}>
        <Icon size={18} />
      </span>
      <div>
        <strong>{title}</strong>
        <small>{subtitle}</small>
      </div>
      {active ? <ArrowDownLeft size={17} /> : <ChevronRight size={16} />}
    </button>
  )
}

type PanoramaOption = { id: string; title: string; subtitle: string; panorama: Panorama }

function findPanoramas(query: string): PanoramaOption[] {
  const key = normalize(query)
  if (key.length < 3 && key !== "3d") return []
  return panoramas
    .filter(({ name }) => {
      const tags = normalize(
        name + t(" en relieve 3D panoramas panorámicas", " in 3D relief panoramas panoramic views"),
      ).split(" ")
      return key.split(" ").every((word) => tags.some((tag) => tag.startsWith(word)))
    })
    .map((panorama) => ({
      id: "relieve-" + panorama.id,
      panorama,
      title: panorama.name,
      subtitle: t("Panorámica · Relieve 3D", "Panorama · 3D relief"),
    }))
}

export function SearchBox({
  atlas,
  go,
  close,
  open,
  activate,
  past,
  panorama,
  launch,
}: {
  atlas?: Atlas
  go: Travel["go"]
  close: () => void
  open: boolean
  activate: () => void
  past: (value: HistoricalResult["history"]) => void
  launch: (link: Feature["link"]) => void
  panorama?: (place: Panorama) => void
}) {
  const ref = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState("")
  const [active, setActive] = useState(0)
  const search = useMemo(() => (atlas ? buildIndex(atlas) : undefined), [atlas])
  const [historyIndex, indexHistory] = useState<ReturnType<typeof chronicleSearch>>()
  const [historyBusy, setHistoryBusy] = useState(false)
  useEffect(() => {
    if (!atlas || !open || historyIndex) return
    let disposed = false
    setHistoryBusy(true)
    fetchBook("chronicles")
      .then((book) => {
        if (!disposed) indexHistory(() => chronicleSearch(atlas, book))
      })
      .catch(() => {})
      .finally(() => {
        if (!disposed) setHistoryBusy(false)
      })
    return () => {
      disposed = true
    }
  }, [atlas, open, historyIndex])
  const canShowRelief = !!panorama
  const suggestions = useMemo<(Result | HistoricalResult | PanoramaOption | FeatureHit)[]>(() => {
    if (!atlas || !search) return []
    if (!query.trim())
      return ["pirineos", "everest", "paralelo-49", "rio-bravo", "coreas"].map((id) =>
        describe(atlas, { kind: "chapter", id }),
      )
    const atlasRows = search(query, 32)
    if (
      atlasRows.length === 1 &&
      atlasRows[0].target.kind === "border" &&
      normalize(atlasRows[0].title) === normalize(query)
    )
      return atlasRows
    const history = historyIndex?.(query) ?? []
    const times = searchHistory(query)
    const first = atlasRows.findIndex((r) => normalize(r.title) === normalize(query))
    const split = first === 0 ? 1 : times.length ? 0 : 5
    return [
      ...(canShowRelief ? findPanoramas(query) : []),
      ...atlasRows.slice(0, split),
      ...times,
      ...findFeatures(query, 4).filter((hit) => canShowRelief || !hit.link.startsWith("#relieve")),
      ...atlasRows.slice(split, 5),
      ...history,
      ...atlasRows.slice(5),
    ].slice(0, 32)
  }, [query, atlas, search, historyIndex, canShowRelief])
  function choose(result: Result | HistoricalResult | PanoramaOption | FeatureHit) {
    if ("feature" in result) launch(result.link)
    else if ("panorama" in result) panorama?.(result.panorama)
    else if ("history" in result) past(result.history)
    else go(result.target)
  }
  useEffect(() => {
    if (open) {
      ref.current?.focus()
    } else {
      ref.current?.blur()
      setQuery("")
      setActive(0)
    }
  }, [open])
  useEffect(() => {
    if (open) document.getElementById("result-" + active)?.scrollIntoView({ block: "nearest" })
  }, [active, open, query])
  return (
    <div data-window className={"search-wrapper " + (open ? "expanded" : "")} role="search">
      <div className="search glass" onClick={activate}>
        <Search size={19} />
        <input
          ref={ref}
          aria-label={t("Buscar país o frontera", "Search for a country or border")}
          placeholder={t("País, frontera, paisaje o fecha…", "Country, border, landscape or date…")}
          value={query}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
          role="combobox"
          aria-expanded={open}
          aria-controls="suggestions"
          aria-autocomplete="list"
          aria-activedescendant={open && suggestions.length ? "result-" + active : undefined}
          onFocus={activate}
          onChange={(e) => {
            setQuery(e.currentTarget.value)
            setActive(0)
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && suggestions[active]) {
              e.preventDefault()
              choose(suggestions[active])
            }
            if ((e.key === "ArrowDown" || e.key === "ArrowUp") && suggestions.length) {
              e.preventDefault()
              setActive(
                (a) => (a + (e.key === "ArrowDown" ? 1 : -1) + suggestions.length) % suggestions.length,
              )
            }
          }}
        />
        {open ? (
          <button
            aria-label={t("Cerrar búsqueda", "Close search")}
            className="clear-search"
            onClick={(e) => {
              e.stopPropagation()
              close()
            }}
          >
            <X size={18} />
          </button>
        ) : (
          <kbd>/</kbd>
        )}
      </div>
      {open && (
        <div className="suggestions glass">
          <h3 className="eyebrow">
            {query.trim() ? t("Resultados", "Results") : t("Viajes sugeridos", "Suggested journeys")}
          </h3>
          <div role="listbox" id="suggestions" className="result-list">
            {suggestions.map((r, i) =>
              !("target" in r) ? (
                <button
                  key={"feature" in r ? r.link + r.title : r.id}
                  id={"result-" + i}
                  role="option"
                  aria-selected={active === i}
                  className={"result-row" + (active === i ? " active" : "")}
                  tabIndex={-1}
                  onClick={() => choose(r)}
                >
                  <span className="result-symbol">
                    {"feature" in r ? (
                      <r.feature.icon size={18} />
                    ) : "panorama" in r ? (
                      <Mountain size={18} />
                    ) : "year" in r.history ? (
                      <Earth size={18} />
                    ) : (
                      <BookOpen size={18} />
                    )}
                  </span>
                  <div>
                    <strong>{r.title}</strong>
                    <small>{r.subtitle}</small>
                  </div>
                  <ChevronRight size={16} />
                </button>
              ) : (
                <ResultRow
                  key={linkOf(r.target)}
                  index={i}
                  active={active === i}
                  result={r}
                  go={go}
                  listbox
                />
              ),
            )}
          </div>
          {!atlas || (historyBusy && !suggestions.length) ? (
            <p className="empty-search">{t("Cargando el atlas…", "Loading the atlas…")}</p>
          ) : (
            suggestions.length === 0 && (
              <p className="empty-search">
                {t(
                  "Prueba con un país, una cordillera, un tratado o una fecha.",
                  "Try a country, a mountain range, a treaty or a date.",
                )}
              </p>
            )
          )}
        </div>
      )}
    </div>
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
                  {rows.slice(0, limit).map((r, i) => (
                    <ResultRow key={linkOf(r.target)} result={r} index={i} go={go} />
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
