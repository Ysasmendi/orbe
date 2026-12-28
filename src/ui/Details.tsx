import { useEffect, useMemo, useRef } from "react"
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleHelp,
  Compass,
  Crosshair,
  ExternalLink,
  Globe2,
  Info,
  Link2,
  Mountain,
  Pause,
  Play,
  Route,
  Waypoints,
} from "lucide-react"
import {
  approximateLength,
  categories,
  distribution,
  lineSources,
  neighbor,
  origins,
  percent,
  statusLabels,
  studyUrl,
} from "../atlas"
import { same, t } from "../i18n"
import { landformName } from "../names"
import type { Atlas, Border, Category, Country, Segment, Selection } from "../atlas"
import type { Destination } from "../explore"
import type { Discovery } from "../layers"
import { chapters, byChapter, linkOf, surroundings } from "../explore"
import { coordinate } from "../geo"
import { Close, Coloring, IconButton, Stroke } from "./common"

import type { BorderActions } from "./Records"
import { Records } from "./Records"

type Navigate = (target: Destination) => void

function LandscapeInfo({ id, atlas, go }: { id: string; atlas: Atlas; go: Navigate }) {
  const place = atlas.landscapes[id]
  const { borders, visits } = useMemo(() => surroundings(atlas, place), [atlas, place])
  return (
    <>
      <h2>{place.name}</h2>
      <div className="subtitle">
        <Mountain size={16} /> {landformName(place.landform)}
        {place.region && (
          <>
            {" "}
            <span>·</span> {place.region}
          </>
        )}
      </div>
      <div className="coordinates">
        <Crosshair size={14} />
        {coordinate(place.lat, "lat")} <span>·</span> {coordinate(place.lon, "lon")}
      </div>
      {borders.length > 0 && (
        <>
          <div className="rule" />
          <h3 className="eyebrow">{t("Fronteras cercanas", "Nearby borders")}</h3>
          <div className="neighbors">
            {borders.map((b) => (
              <button key={b.pair} onClick={() => go({ kind: "border", id: b.pair })}>
                <div>
                  <strong>{b.title}</strong>
                  <small>{origins[b.origin]}</small>
                </div>
                <div className="samples">
                  {b.types.slice(0, 2).map((t) => (
                    <Stroke key={t} type={t} small />
                  ))}
                </div>
                <ChevronRight size={16} />
              </button>
            ))}
          </div>
        </>
      )}
      {visits.length > 0 && (
        <div className="related-stops">
          {visits.map((c) => (
            <button key={c.id} onClick={() => go({ kind: "chapter", id: c.id })}>
              <img src={"./places/" + c.id + ".webp"} alt="" />
              <div>
                <small>{t("Viaje cercano", "Nearby journey")}</small>
                <strong>{c.title}</strong>
              </div>
              <ArrowUpRight size={17} />
            </button>
          ))}
        </div>
      )}
    </>
  )
}

type Colors = {
  byOrigin: boolean
  change: (origin: boolean) => void
  selected?: Category
  isolate: (type?: Category) => void
}

function Composition({
  borders,
  colors,
  jump,
}: {
  borders: Border[]
  colors: Colors
  jump?: (type: Category) => void
}) {
  const { byOrigin, change, selected, isolate } = colors
  const { total, parts } = distribution(borders, byOrigin)
  return (
    <section
      className="composition"
      aria-label={t("Distribución por longitud de las fronteras", "Borders by share of length")}
    >
      <Coloring byOrigin={byOrigin} change={change} />
      <div className="measure">
        <span>{t("Longitud en el mapa", "Length on the map")}</span>
        <strong>{approximateLength(total)}</strong>
      </div>
      <div className="bar" aria-hidden>
        {parts.map(({ type, share }) => (
          <span
            key={type}
            style={{
              flex: share,
              background: categories[type].color,
              opacity: selected && type !== selected ? 0.25 : 1,
            }}
          />
        ))}
      </div>
      <div className="breakdown">
        {parts.map(({ type, km, share }) => {
          const label = categories[type].label
          const segments = jump && !byOrigin ? borders[0].sections.filter((s) => s.type === type).length : 0
          const text = (
            <>
              <Stroke type={type} small />
              <span>
                {label}
                {segments > 0 && (
                  <small>
                    {segments} {segments === 1 ? t("tramo", "stretch") : t("tramos", "stretches")}
                  </small>
                )}
              </span>
              <span className="km">{approximateLength(km)}</span>
              <strong>{percent(share)}</strong>
            </>
          )
          if (jump && !byOrigin)
            return (
              <button key={type} onClick={() => jump(type)}>
                {text}
                <ChevronRight size={14} />
              </button>
            )
          if (parts.length === 1) return <div key={type}>{text}</div>
          return (
            <button
              key={type}
              aria-pressed={selected === type}
              aria-label={t("Filtrar por ", "Filter by ") + label}
              onClick={() => isolate(selected === type ? undefined : type)}
            >
              {text}
            </button>
          )
        })}
      </div>
      {selected && (
        <button className="text-link" onClick={() => isolate()}>
          {t("Mostrar todas", "Show all")}
        </button>
      )}
    </section>
  )
}

function CountryInfo({ country, go, colors }: { country: Country; go: Navigate; colors: Colors }) {
  const { selected, byOrigin } = colors
  const matches = country.borders.filter(
    (b) => !selected || (byOrigin ? b.origin === selected : b.types.includes(selected)),
  )
  return (
    <>
      <h2>{country.name}</h2>
      <div className="subtitle">
        <Globe2 size={16} /> {country.region}
      </div>
      {country.borders.length ? (
        <>
          <Composition borders={country.borders} colors={colors} />
          <div className="rule" />
          <h3 className="eyebrow">
            {t("Fronteras compartidas", "Shared borders")} <span>{matches.length}</span>
          </h3>
          <div className="neighbors">
            {matches.map((b) => {
              const other = neighbor(b, country)
              return (
                <button key={b.pair} onClick={() => go({ kind: "border", id: b.pair })}>
                  <div>
                    <strong>{other.name}</strong>
                    <small>{origins[b.origin]}</small>
                  </div>
                  <div className="samples">
                    {(selected ? [selected] : byOrigin ? [b.origin] : b.types.slice(0, 3)).map((t) => (
                      <Stroke key={t} type={t} small />
                    ))}
                  </div>
                  <ChevronRight size={16} />
                </button>
              )
            })}
          </div>
        </>
      ) : (
        <p className="prose">
          {t(
            "Este territorio no tiene fronteras terrestres representadas en el atlas. Puedes explorar su litoral y su relieve en el globo.",
            "This territory has no land borders shown in the atlas. You can explore its coast and its relief on the globe.",
          )}
        </p>
      )}
    </>
  )
}

function SectionPicker({
  border,
  section,
  go,
  colors,
}: {
  border: Border
  section?: Segment
  go: Navigate
  colors: Colors
}) {
  const n = border.sections.length
  const jump = (section?: number) => go({ kind: "border", id: border.pair, section })
  if (!section)
    return (
      <Composition
        borders={[border]}
        colors={colors}
        jump={(type) => jump(border.sections.find((s) => s.type === type)!.index)}
      />
    )
  const i = section.index
  return (
    <div className="traces">
      <h3 className="eyebrow">
        {t("Tramo", "Stretch")} {i + 1} {t("de", "of")} {n} <span>{approximateLength(section.km)}</span>
      </h3>
      <div className="section-picker">
        <Stroke type={section.type} />
        <strong>{categories[section.type].label}</strong>
        {n > 1 && (
          <>
            <IconButton
              label={t("Tramo anterior", "Previous stretch")}
              tip="none"
              className="bare"
              onClick={() => jump((i + n - 1) % n)}
            >
              <ChevronLeft size={16} />
            </IconButton>
            <IconButton
              label={t("Tramo siguiente", "Next stretch")}
              tip="none"
              className="bare"
              onClick={() => jump((i + 1) % n)}
            >
              <ChevronRight size={16} />
            </IconButton>
          </>
        )}
      </div>
      <p>{categories[section.type].explanation}</p>
      <p className="line-source">
        {t("Cartografía ·", "Mapping ·")} {lineSources[section.source]}
      </p>
      <button className="text-link" onClick={() => jump()}>
        <Route size={15} /> {t("Ver la frontera completa", "See the whole border")}
      </button>
    </div>
  )
}

function BorderInfo({
  border,
  section,
  go,
  method,
  colors,
  actions,
}: {
  actions: BorderActions
  border: Border
  section?: Segment
  go: Navigate
  method: () => void
  colors: Colors
}) {
  const statuses = Array.from(new Set((section ? [section] : border.sections).map((s) => s.status))).filter(
    (s) => s !== "regular",
  )
  const stops = chapters.filter((c) => c.pair === border.pair)
  return (
    <>
      <h2 className="pair">
        <button onClick={() => go({ kind: "country", id: border.a.code })}>{border.a.name}</button>
        <span> · </span>
        <button onClick={() => go({ kind: "country", id: border.b.code })}>{border.b.name}</button>
      </h2>
      <div className="subtitle">
        <Waypoints size={16} /> {origins[border.origin]}
      </div>
      <p className="prose">{border.note}</p>
      {statuses.length > 0 && (
        <div className="notice">
          <Info size={15} />
          {statuses.map((s) => statusLabels[s]).join(" · ")}
        </div>
      )}
      <Records border={border} {...actions} />
      {section && <div className="rule" />}
      <SectionPicker border={border} section={section} go={go} colors={colors} />
      {stops.length > 0 && (
        <div className="related-stops">
          {stops.map((stop) => (
            <button key={stop.id} onClick={() => go({ kind: "chapter", id: stop.id })}>
              <img src={"./places/" + stop.id + ".webp"} alt="" />
              <div>
                <small>{t("Volar a", "Fly to")}</small>
                <strong>{stop.title}</strong>
              </div>
              <ArrowUpRight size={17} />
            </button>
          ))}
        </div>
      )}
      <div className="reference">
        <button onClick={method}>
          <CircleHelp size={13} /> {t("Método y fuentes", "Method and sources")}
        </button>
        {border.study && (
          <a
            href={studyUrl(border.study)}
            target="_blank"
            rel="noopener noreferrer"
            title={same("International Boundary Study")}
          >
            {t("Estudio", "Study")} {border.study} <ExternalLink size={12} />
          </a>
        )}
      </div>
    </>
  )
}

type Tour = { tour: boolean; setTour: (active: boolean) => void }

function ChapterInfo({ id, atlas, go, tour, setTour }: { id: string; atlas: Atlas; go: Navigate } & Tour) {
  const c = byChapter.get(id)!
  const index = chapters.indexOf(c)
  const border = c.pair ? atlas.borders[c.pair] : undefined
  const next = chapters[(index + 1) % chapters.length]
  return (
    <>
      <h2>{c.title}</h2>
      <div className="subtitle">
        {c.type ? <Stroke small type={c.type} /> : <Compass size={16} />}
        {c.type ? categories[c.type].label : t("Paisaje", "Landscape")} <span>·</span> {c.region}
      </div>
      <p className="prose">{c.text}</p>
      <div className="coordinates">
        <Crosshair size={14} />
        {coordinate(c.lat, "lat")} <span>·</span> {coordinate(c.lon, "lon")}
      </div>
      {border && (
        <button className="chapter-pair" onClick={() => go({ kind: "border", id: border.pair })}>
          <Waypoints size={18} />
          <span>
            <small>{t("Frontera", "Border")}</small>
            <strong>{border.title}</strong>
          </span>
          <ChevronRight size={17} />
        </button>
      )}
      <div className="next">
        <button
          className="previous"
          aria-label={t("Viaje anterior", "Previous journey")}
          onClick={() =>
            go({ kind: "chapter", id: chapters[(index + chapters.length - 1) % chapters.length].id })
          }
        >
          <ArrowLeft size={16} />
        </button>
        <button className="follow" onClick={() => setTour(!tour)} aria-pressed={tour}>
          {tour ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
          {tour ? t("Pausar recorrido", "Pause tour") : t("Iniciar recorrido", "Start tour")}
        </button>
        <button
          className="previous"
          aria-label={t("Siguiente viaje", "Next journey")}
          onClick={() => go({ kind: "chapter", id: next.id })}
        >
          <ArrowRight size={16} />
        </button>
      </div>
    </>
  )
}

const stretchName = {
  water: t("Río o lago", "River or lake"),
  ridge: t("Montaña", "Mountain"),
  straight: t("Tramo geométrico", "Geometric stretch"),
  colonial: origins.colonial,
  history: origins.history,
  pact: origins.pact,
  conflict: origins.conflict,
}

function placeLabel(place: Selection | Discovery, atlas: Atlas) {
  if ("group" in place)
    return { title: place.title, subtitle: [place.region, place.badge].filter(Boolean).join(" · ") }
  if (place.kind === "country") {
    const country = atlas.countries[place.id]
    return { title: country.name, subtitle: country.region }
  }
  const border = atlas.borders[place.id]
  const section = place.section === undefined ? undefined : border.sections[place.section]
  return {
    title: border.title,
    type: section?.type ?? border.origin,
    subtitle: section
      ? stretchName[section.type] + " · " + approximateLength(section.km)
      : origins[border.origin],
  }
}

/** A tap on the globe identifies the place first. The same swipe or button
 * as on a folded campaign opens the full article, without a second flight. */
export function PlacePreview({
  place,
  atlas,
  expand,
  close,
}: {
  place: Selection | Discovery
  atlas: Atlas
  expand: () => void
  close: () => void
}) {
  const { title, subtitle, type } = placeLabel(place, atlas)
  return (
    <article
      className="details place-preview glass"
      data-window
      data-folded
      data-snap="peek"
      aria-label={t("Lugar seleccionado", "Selected place")}
    >
      <div className="sheet-actions">
        <button
          className="open-place"
          data-unfold
          aria-label={t("Abrir ficha de ", "Open panel for ") + title}
          aria-description={subtitle}
          onClick={expand}
        >
          <span>
            <strong>{title}</strong>
            <small>
              {type && <Stroke type={type} small />}
              {subtitle}
            </small>
          </span>
          <ChevronUp size={19} />
        </button>
        <Close onClick={close} label={t("Cerrar ficha", "Close panel")} />
      </div>
    </article>
  )
}

export function Details({
  target,
  atlas,
  colors,
  back,
  close,
  go,
  bookmark,
  saved,
  copy,
  refocus,
  method,
  tour,
  setTour,
  actions,
}: {
  actions: BorderActions
  target: Destination
  atlas: Atlas
  colors: Colors
  back?: () => void
  close: () => void
  go: Navigate
  bookmark: () => void
  saved: boolean
  copy: () => void
  refocus: () => void
  method: () => void
} & Tour) {
  const scrolling = useRef<HTMLDivElement>(null)
  const link = linkOf(target)
  useEffect(() => {
    scrolling.current?.scrollTo(0, 0)
  }, [link])
  const label =
    target.kind === "landscape"
      ? t("Paisaje", "Landscape")
      : target.kind === "country"
        ? t("Territorio", "Territory")
        : target.kind === "chapter"
          ? t("Viaje ", "Journey ") +
            String(chapters.indexOf(byChapter.get(target.id)!) + 1).padStart(2, "0") +
            " / " +
            chapters.length
          : t("Frontera", "Border")
  const border = target.kind === "border" ? atlas.borders[target.id] : undefined
  return (
    <article className="details glass" data-window aria-label={t("Ficha del atlas", "Atlas panel")}>
      <div className="sheet-actions">
        {back && (
          <IconButton label={t("Volver", "Back")} tip="none" className="bare back" onClick={back}>
            <ArrowLeft size={17} />
          </IconButton>
        )}
        <span className="eyebrow">{label}</span>
        <IconButton label={t("Centrar vista", "Centre the view")} className="bare" onClick={refocus}>
          <Crosshair size={16} />
        </IconButton>
        <IconButton
          label={saved ? t("Quitar de guardados", "Remove from saved places") : t("Guardar", "Save")}
          className="bare"
          aria-pressed={saved}
          onClick={bookmark}
        >
          <Bookmark size={16} fill={saved ? "currentColor" : "none"} />
        </IconButton>
        <IconButton label={t("Copiar enlace", "Copy link")} className="bare" onClick={copy}>
          <Link2 size={17} />
        </IconButton>
        <Close onClick={close} label={t("Cerrar ficha", "Close panel")} />
      </div>
      <div className="sheet-body" ref={scrolling} aria-live="polite">
        {target.kind === "landscape" ? (
          <LandscapeInfo id={target.id} atlas={atlas} go={go} />
        ) : target.kind === "country" ? (
          <CountryInfo country={atlas.countries[target.id]} go={go} colors={colors} />
        ) : target.kind === "chapter" ? (
          <ChapterInfo id={target.id} {...{ atlas, go, tour, setTour }} />
        ) : (
          <BorderInfo
            actions={{ ...actions, event: target.event }}
            border={border!}
            section={target.section === undefined ? undefined : border!.sections[target.section]}
            go={go}
            method={method}
            colors={colors}
          />
        )}
      </div>
    </article>
  )
}
