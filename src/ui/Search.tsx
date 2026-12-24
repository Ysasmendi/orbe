import { Fragment, useEffect, useMemo, useRef, useState } from "react"
import {
  BookOpen,
  ArrowDownLeft,
  ChevronRight,
  Earth,
  MapPin,
  Mountain,
  Search,
  Waypoints,
  X,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { categories } from "../atlas"
import type { Atlas, Category } from "../atlas"
import { features, findFeatures } from "../discover"
import type { FeatureHit } from "../discover/model"
import { buildIndex, chapters, describe, linkOf, normalize } from "../explore"
import type { Result } from "../explore"
import { spelling } from "../fuzzy"
import { panoramas } from "../globe/camera"
import { t } from "../i18n"
import { fetchBook } from "../records"
import { chronicleSearch } from "../chronicleSearch"
import { searchHistory } from "../stories"
import type { HistoricalResult } from "../stories"
import { readStored, store } from "./common"

type Group = "best" | "recent" | "places" | "borders" | "past" | "todo" | "start"
type Kind = "country" | "border" | "landscape" | "chapter" | "map" | "story" | "feature"
/** Everything in Orbe has an address, so every result is a link. */
type Row = { link: string; title: string; subtitle: string; kind: Kind; type?: Category }

const groups: Record<Group, string> = {
  best: t("Lo más parecido", "Best match"),
  recent: t("Lo último que abriste", "Opened recently"),
  start: t("Para empezar", "To begin with"),
  places: t("Lugares", "Places"),
  borders: t("Fronteras", "Borders"),
  past: t("Épocas y episodios", "Ages and episodes"),
  todo: t("Qué hacer", "Things to do"),
}
const icons: Record<Kind, LucideIcon> = {
  country: Earth,
  border: Waypoints,
  landscape: Mountain,
  chapter: MapPin,
  map: Earth,
  story: BookOpen,
  feature: MapPin,
}
const sectionOf: Record<Kind, Group> = {
  country: "places",
  landscape: "places",
  chapter: "places",
  border: "borders",
  map: "past",
  story: "past",
  feature: "todo",
}

const fromAtlas = ({ target, title, subtitle, type }: Result): Row => ({
  link: linkOf(target),
  title,
  subtitle,
  type,
  kind: target.kind === "border" && target.event ? "story" : target.kind,
})
const fromPast = ({ id, title, subtitle, history }: HistoricalResult): Row => ({
  link: id,
  title,
  subtitle,
  kind: "year" in history ? "map" : "story",
})
const fromFeature = ({ link, title, subtitle }: FeatureHit): Row => ({
  link,
  title,
  subtitle,
  kind: "feature",
})

function findPanoramas(query: string): Row[] {
  const key = normalize(query)
  if (key.length < 3 && key !== "3d") return []
  return panoramas
    .filter(({ name }) => {
      const tags = normalize(
        name + t(" en relieve 3D panoramas panorámicas", " in 3D relief panoramas panoramic views"),
      ).split(" ")
      return key.split(" ").every((word) => tags.some((tag) => tag.startsWith(word)))
    })
    .map(({ id, name }) => ({
      link: "#relieve/" + id,
      title: name,
      subtitle: t("Panorámica · Relieve 3D", "Panorama · 3D relief"),
      kind: "landscape",
    }))
}

function savedRecent() {
  const list = readStored<Row[]>("recent", [])
  return Array.isArray(list)
    ? list.filter(
        (r) => r?.link?.startsWith("#") && typeof r.title === "string" && Object.hasOwn(icons, r.kind),
      )
    : []
}
const beginnings = ["pirineos", "everest", "paralelo-49", "coreas"]

export function SearchBox({
  atlas,
  close,
  open,
  activate,
  launch,
  relief,
}: {
  atlas?: Atlas
  close: () => void
  open: boolean
  activate: () => void
  launch: (link: string) => void
  /** False where the relief cannot be shown. */
  relief: boolean
}) {
  const ref = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState("")
  const [active, setActive] = useState(0)
  const [recent, setRecent] = useState(savedRecent)
  const search = useMemo(() => (atlas ? buildIndex(atlas) : undefined), [atlas])
  const [chronicles, setChronicles] = useState<ReturnType<typeof chronicleSearch>>()
  const [busy, setBusy] = useState(false)
  const repair = useMemo(
    () =>
      atlas && open
        ? spelling([
            ...atlas.names.flatMap((c) => [c.name, ...c.aliases]),
            ...chapters.map((c) => c.title),
            ...features.flatMap((f) => [f.title, f.keywords]),
            ...Object.values(atlas.landscapes).map((p) => p.name),
          ])
        : undefined,
    [atlas, open],
  )
  useEffect(() => {
    if (!atlas || !open || chronicles) return
    let disposed = false
    setBusy(true)
    fetchBook("chronicles")
      .then((book) => {
        if (!disposed) setChronicles(() => chronicleSearch(atlas, book))
      })
      .catch(() => {})
      .finally(() => {
        if (!disposed) setBusy(false)
      })
    return () => {
      disposed = true
    }
  }, [atlas, open, chronicles])

  const { rows, repaired } = useMemo(() => {
    if (!atlas || !search || !open) return { rows: [] }
    const usable = (row: Row) => relief || !row.link.startsWith("#relieve")
    const find = (text: string): (Row & { group: Group })[] => {
      const found = search(text, 32)
      const exact = found.findIndex((r) => normalize(r.title) === normalize(text))
      // The name of a border alone, or of two countries, asks for that border.
      if (exact === 0 && found.length === 1 && found[0].target.kind === "border")
        return [{ ...fromAtlas(found[0]), group: "best" }]
      const places = found.map(fromAtlas)
      const past = searchHistory(text).map(fromPast)
      const split = exact === 0 ? 1 : past.length ? 0 : 5
      const seen = new Set<string>()
      const ranked = [
        ...findPanoramas(text),
        ...places.slice(0, split),
        ...past,
        ...findFeatures(text, 4).map(fromFeature),
        ...places.slice(split, 5),
        ...(chronicles?.(text) ?? []).map(fromAtlas),
        ...places.slice(5),
      ]
        .filter((row) => usable(row) && !seen.has(row.link) && !!seen.add(row.link))
        .slice(0, 32)
      // Keep the best answer first and gather the others by kind, in the
      // order in which each kind first appears.
      const [first, ...others] = ranked
      const order = [...new Set(others.map((row) => sectionOf[row.kind]))]
      return first
        ? [
            { ...first, group: "best" },
            ...order.flatMap((group) =>
              others.filter((row) => sectionOf[row.kind] === group).map((row) => ({ ...row, group })),
            ),
          ]
        : []
    }
    if (!query.trim()) {
      const start = beginnings.map((id) => fromAtlas(describe(atlas, { kind: "chapter", id })))
      const todo = features.slice(0, 40).filter((f) => ["mundos", "trazar", "historia"].includes(f.id))
      return {
        rows: [
          ...recent.filter(usable).map((row) => ({ ...row, group: "recent" as const })),
          ...start
            .filter((row) => !recent.some((r) => r.link === row.link))
            .map((row) => ({ ...row, group: "start" as const })),
          ...todo
            .filter((f) => !recent.some((r) => r.link === f.link))
            .map((f) => ({
              ...fromFeature({ feature: f, title: f.title, subtitle: f.line, link: f.link }),
              group: "todo" as const,
            })),
        ],
      }
    }
    const rows = find(query)
    if (rows.length || busy) return { rows }
    const fixed = repair?.(query)
    const second = fixed ? find(fixed) : []
    return { rows: second, repaired: second.length ? fixed : undefined }
  }, [atlas, search, open, query, recent, chronicles, busy, repair, relief])

  function choose({ link, title, subtitle, kind, type }: Row) {
    const list = [{ link, title, subtitle, kind, type }, ...recent.filter((r) => r.link !== link)].slice(0, 5)
    setRecent(list)
    store("recent", list)
    launch(link)
  }
  useEffect(() => {
    if (open) ref.current?.focus()
    else {
      ref.current?.blur()
      setQuery("")
      setActive(0)
    }
  }, [open])
  useEffect(() => {
    if (open) document.getElementById("result-" + active)?.scrollIntoView({ block: "nearest" })
  }, [active, open, query])

  const sectionIcon = (row: Row) =>
    (row.kind === "feature" && features.find((f) => f.link === row.link)?.icon) || icons[row.kind]
  const move: Record<string, (a: number) => number> = {
    ArrowDown: (a) => (a + 1) % rows.length,
    ArrowUp: (a) => (a - 1 + rows.length) % rows.length,
    PageDown: (a) => Math.min(a + 6, rows.length - 1),
    PageUp: (a) => Math.max(a - 6, 0),
  }
  const blocks = [...new Set(rows.map((r) => r.group))]
  const loading = !atlas || (busy && !rows.length)
  return (
    <div data-window className={"search-wrapper " + (open ? "expanded" : "")} role="search">
      <div className="search glass" onClick={activate}>
        <Search size={19} />
        <input
          ref={ref}
          aria-label={t("Buscar país o frontera", "Search for a country or border")}
          aria-description={t(
            "También encuentra paisajes, fechas, relatos y cosas que hacer.",
            "It also finds landscapes, dates, stories and things to do.",
          )}
          placeholder={t("Un lugar, una fecha, una idea…", "A place, a date, an idea…")}
          value={query}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
          role="combobox"
          aria-expanded={open}
          aria-controls="suggestions"
          aria-autocomplete="list"
          aria-activedescendant={open && rows.length ? "result-" + active : undefined}
          onFocus={activate}
          onChange={(e) => {
            setQuery(e.currentTarget.value)
            setActive(0)
          }}
          onKeyDown={(e) => {
            if (!rows.length) return
            if (e.key === "Enter" && rows[active]) {
              e.preventDefault()
              choose(rows[active])
            } else if (Object.hasOwn(move, e.key)) {
              e.preventDefault()
              setActive(move[e.key])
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
          {repaired && (
            <p className="repaired">
              {t("Mostrando resultados de", "Showing results for")} <b>{repaired}</b>
            </p>
          )}
          <div
            role="listbox"
            id="suggestions"
            className="result-list"
            aria-label={t("Resultados", "Results")}
          >
            {blocks.map((group) => (
              <div role="group" key={group} aria-labelledby={"results-" + group}>
                <div className="eyebrow" id={"results-" + group} role="presentation">
                  {groups[group]}
                </div>
                {rows.map((row, i) => {
                  if (row.group !== group) return <Fragment key={row.link} />
                  const Icon = sectionIcon(row)
                  return (
                    <button
                      key={row.link}
                      id={"result-" + i}
                      role="option"
                      aria-selected={active === i}
                      className={"result-row" + (active === i ? " active" : "")}
                      tabIndex={-1}
                      onClick={() => choose(row)}
                    >
                      <span
                        className="result-symbol"
                        style={{ color: row.type ? categories[row.type].color : undefined }}
                      >
                        <Icon size={18} />
                      </span>
                      <div>
                        <strong>{row.title}</strong>
                        <small>{row.subtitle}</small>
                      </div>
                      {active === i ? <ArrowDownLeft size={17} /> : <ChevronRight size={16} />}
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
          {!rows.length && (
            <p className="empty-search">
              {loading
                ? t("Cargando el atlas…", "Loading the atlas…")
                : t(
                    "Prueba con un país, una cordillera, un tratado o una fecha.",
                    "Try a country, a mountain range, a treaty or a date.",
                  )}
            </p>
          )}
          <p className="unseen" role="status">
            {query.trim() && !loading
              ? rows.length === 1
                ? t("1 resultado", "1 result")
                : t(`${rows.length} resultados`, `${rows.length} results`)
              : ""}
          </p>
        </div>
      )}
    </div>
  )
}
