import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react"
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  ImageDown,
  Link2,
  List,
  LoaderCircle,
  Map as MapIcon,
  Pause,
  Play,
  RotateCcw,
  Route,
  Swords,
  Users,
} from "lucide-react"
import { loadCampaigns } from "../campaigns/load"
import type { Library } from "../campaigns/load"
import type { March } from "../campaigns/march"
import { ruler } from "../campaigns/model"
import type { Side, Tone, Trust } from "../campaigns/model"
import { epochById, yearLabel } from "../epochs"
import type { Viewport } from "../globe/camera"
import { number, t } from "../i18n"
import { certainty } from "../time/certainty"
import { BattlePlan } from "./BattlePlan"
import { Close, Dialog, IconButton } from "./common"
import { useCentre } from "./Worlds"
import "./campaigns.css"

const useMarch = (march: March) => useSyncExternalStore(march.subscribe, march.snapshot)
const useLibrary = () => {
  const [library, setLibrary] = useState<Library>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let mounted = true
    loadCampaigns().then(
      (found) => mounted && setLibrary(found),
      () => mounted && setFailed(true),
    )
    return () => {
      mounted = false
    }
  }, [])
  return { library, failed }
}

const eras = [
  { name: t("Todas", "All"), includes: (_year: number) => true },
  { name: t("Antigüedad", "Antiquity"), includes: (year: number) => year < 500 },
  { name: t("XVI–XVII", "1500–1699"), includes: (year: number) => year >= 1500 && year < 1700 },
  { name: t("XVIII–XIX", "1700–1899"), includes: (year: number) => year >= 1700 && year < 1900 },
]

/** Every campaign, from the oldest to the most recent. */
export function CampaignLibrary({ go, close }: { go: (link: string) => void; close: () => void }) {
  const { library, failed } = useLibrary()
  const [era, setEra] = useState(0)
  const shelf = useRef<HTMLDivElement>(null)
  const shown = library?.campaigns.filter(({ stages }) => eras[era].includes(stages[0].when))
  const stops = shown?.reduce((total, { stages }) => total + stages.length, 0)
  const title = t("Grandes campañas", "Great campaigns")
  return (
    <Dialog title={title} onClose={close} className="campaign-library">
      <div className="dialog-heading">
        <div>
          <p className="eyebrow">
            <Swords size={16} aria-hidden /> {t("Historia en el mapa", "History on the map")}
          </p>
          <h2>{title}</h2>
        </div>
        <Close label={t("Cerrar las campañas", "Close the campaigns")} onClick={close} />
      </div>
      <div className="campaign-eras" role="group" aria-label={t("Filtrar por época", "Filter by period")}>
        {eras.map(({ name }, i) => (
          <button
            key={name}
            aria-pressed={i === era}
            aria-label={i > 1 ? t("Siglos " + name, name) : name}
            onClick={() => {
              setEra(i)
              shelf.current?.scrollTo({ top: 0 })
            }}
          >
            {name}
          </button>
        ))}
        <span role="status">
          {shown &&
            t(`${shown.length} campañas · ${stops} etapas`, `${shown.length} campaigns · ${stops} stages`)}
        </span>
      </div>
      <div className="campaign-shelf" ref={shelf} aria-busy={!library && !failed}>
        {failed && <p>{t("No se pudieron cargar las campañas.", "The campaigns could not be loaded.")}</p>}
        {!library && !failed && (
          <LoaderCircle className="loading-icon" aria-label={t("Cargando", "Loading")} />
        )}
        {library &&
          shown?.map(({ id, stages }) => {
            const { title, subtitle, years } = library.words[id]
            const count = stages.length + t(" etapas", " stages")
            const plan = stages.some((stage) => stage.plan)
            const detail = t("Plano de batalla", "Battle plan")
            return (
              <button
                key={id}
                aria-label={title}
                aria-description={[subtitle, years, count, plan && detail].filter(Boolean).join(". ")}
                onClick={() => go("#campana/" + id)}
              >
                <img src={`./campaigns/${id}.webp`} alt="" loading="lazy" decoding="async" />
                <span className="campaign-cover">
                  <small>{years}</small>
                  <strong>{title}</strong>
                  <span>{subtitle}</span>
                </span>
                <span className="campaign-length">
                  {plan ? <Swords size={15} aria-label={detail} /> : <Route size={14} aria-hidden />}
                  {count}
                </span>
              </button>
            )
          })}
      </div>
    </Dialog>
  )
}

function StageList({ march, close }: { march: March; close?: () => void }) {
  const { stage } = useMarch(march)
  const { campaign, tale } = march
  const list = useRef<HTMLOListElement>(null)
  const modal = !!close
  useEffect(() => {
    if (!modal) return
    // The parent dialog first has to run showModal().
    const frame = requestAnimationFrame(() => {
      list.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "center" })
    })
    return () => cancelAnimationFrame(frame)
  }, [modal, stage])
  return (
    <ol className="campaign-stages" ref={list}>
      {campaign.stages.map(({ id, plan }, i) => (
        <li key={id}>
          <button
            aria-current={i + 1 === stage ? "step" : undefined}
            onClick={() => {
              if (i + 1 !== stage) march.step(i + 1 - stage)
              close?.()
            }}
          >
            <b>{i + 1}</b>
            <span>
              <small>{tale.stages[id].date}</small>
              {tale.stages[id].title}
            </span>
            {plan && <Swords size={16} aria-label={t("Plano de batalla", "Battle plan")} />}
            {stage === i + 1 && <Check size={18} aria-hidden />}
          </button>
        </li>
      ))}
    </ol>
  )
}

/** Keep the dates proportional where possible. Each marker owns the
 * space to the midpoints of its neighbours, including on a phone. */
function StageTrack({ march }: { march: March }) {
  const { stage } = useMarch(march)
  const { stages } = march.campaign
  const track = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const element = track.current!
    const measure = () => setWidth(element.clientWidth)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  const inset = Math.min(0.5 / stages.length, 20 / (width || 1))
  const span = 1 - inset * 2
  const places = ruler(stages, (2 * inset) / span).map((p) => inset + p * span)
  const pct = (x: number) => x * 100 + "%"
  return (
    <div className="campaign-ruler" ref={track}>
      <i aria-hidden style={{ left: pct(inset), right: pct(inset) }}>
        <i style={{ width: pct(stage ? (places[stage - 1] - inset) / span : 0) }} />
      </i>
      {stages.map(({ id }, i) => {
        const { date, title } = march.tale.stages[id]
        const left = i ? (places[i - 1] + places[i]) / 2 : 0
        const right = i + 1 < stages.length ? (places[i] + places[i + 1]) / 2 : 1
        return (
          <button
            key={id}
            aria-label={date + ". " + title}
            aria-current={i + 1 === stage ? "step" : undefined}
            className={i + 1 < stage ? "past" : undefined}
            tabIndex={i === Math.max(0, stage - 1) ? 0 : -1}
            style={{ left: pct(left), right: pct(1 - right) }}
            onClick={() => march.step(i + 1 - stage)}
            onKeyDown={(event) => {
              if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return
              const jump: Record<string, number> = {
                ArrowLeft: i - 1,
                ArrowRight: i + 1,
                Home: 0,
                End: stages.length - 1,
              }
              const next = jump[event.key]
              if (next === undefined) return
              event.preventDefault()
              track.current?.querySelectorAll("button")[next]?.focus({ preventScroll: true })
            }}
          >
            <i style={{ left: pct((places[i] - left) / (right - left)) }} />
            <span
              aria-hidden
              style={{
                left: pct((places[i] - left) / (right - left)),
                transform: `translateX(-${pct(places[i])})`,
              }}
            >
              <small>{date}</small>
              {title}
            </span>
          </button>
        )
      })}
    </div>
  )
}

export function CampaignBar({ march }: { march: March }) {
  const { stage, playing } = useMarch(march)
  const { stages } = march.campaign
  const [open, setOpen] = useState(false)
  const now = stages[stage - 1]
  const current = now && march.tale.stages[now.id]
  const date = current?.date ?? march.tale.years
  const heading = t("Índice de etapas", "Campaign stages")
  const count = stage ? `${stage} / ${stages.length}` : stages.length + t(" etapas", " stages")
  return (
    <>
      <section
        className="realm-bar veil-bar campaign-bar glass"
        aria-label={t("Etapas de la campaña", "Stages of the campaign")}
      >
        <IconButton
          label={
            playing ? t("Parar la campaña", "Stop the campaign") : t("Seguir la campaña", "Play the campaign")
          }
          tip="top"
          className="realm-play"
          onClick={march.toggle}
        >
          {playing ? <Pause size={18} /> : <Play size={18} fill="currentColor" />}
        </IconButton>
        <IconButton
          label={t("Etapa anterior", "Previous stage")}
          tip="none"
          className="bare"
          disabled={!stage}
          onClick={() => march.step(-1)}
        >
          <ChevronLeft size={20} />
        </IconButton>
        <button
          className="campaign-index-open"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={heading}
          aria-description={[count, date, current?.title ?? march.tale.title].join(". ")}
          onClick={() => {
            march.stop()
            setOpen(true)
          }}
        >
          <List size={18} aria-hidden />
          <span>
            <small>{date}</small>
            <strong>{current?.title ?? march.tale.title}</strong>
          </span>
          <b>{count}</b>
        </button>
        <StageTrack march={march} />
        <IconButton
          label={t("Etapa siguiente", "Next stage")}
          tip="none"
          className="bare"
          disabled={stage === stages.length}
          onClick={() => march.step(1)}
        >
          <ChevronRight size={20} />
        </IconButton>
      </section>
      {open && (
        <Dialog title={heading} onClose={() => setOpen(false)} className="campaign-index">
          <div className="dialog-heading">
            <div>
              <p className="eyebrow">{heading}</p>
              <h2>{march.tale.title}</h2>
            </div>
            <Close label={t("Cerrar el índice", "Close the index")} onClick={() => setOpen(false)} />
          </div>
          <StageList march={march} close={() => setOpen(false)} />
        </Dialog>
      )}
    </>
  )
}

const trusts: Record<Trust, string> = {
  known: t("Bien documentado", "Well documented"),
  debated: t("Se discute", "Debated"),
  legend: t("Leyenda", "Legend"),
}
/** "Battle of Cannae", from the address of its page. */
const pageName = (link: string) =>
  link.includes("wikipedia.org/wiki/")
    ? decodeURIComponent(link.split("/wiki/")[1]).replaceAll("_", " ")
    : new URL(link).hostname.replace("www.", "")

/** What each colour and line means on the map that is open. */
function Legend({ march }: { march: March }) {
  const { campaign, ground } = march
  const { stage } = useMarch(march)
  const shown = (stage ? campaign.stages.slice(0, stage) : campaign.stages).flatMap((s) => s.legs ?? [])
  const lands = ground?.called && (Object.entries(ground.called) as [Tone, string][])
  // Where the lands have names of their own, the sides only name the roads.
  const sides = (Object.entries(campaign.sides) as [Side, string][]).filter(
    ([side]) => !lands || shown.some((leg) => leg.side === side),
  )
  return (
    <ul className="campaign-legend">
      {sides.map(([side, name]) => (
        <li key={side}>
          <i className={lands && "campaign-line"} style={{ background: `var(--march-${side})` }} /> {name}
        </li>
      ))}
      {lands?.map(([tone, name]) => (
        <li key={tone + name}>
          <i style={{ background: `var(--land-${tone})` }} /> {name}
        </li>
      ))}
      {Object.keys(ground?.fresh ?? {}).length > 0 && !ground?.called?.fresh && (
        <li>
          <i style={{ background: "var(--land-fresh)" }} />
          {t("Lo que cambia en esta etapa", "What changes at this stage")}
        </li>
      )}
      {shown.some(({ force }) => force) && (
        <li>
          <i className="campaign-band" /> {t("Más ancha, más soldados", "Wider means more soldiers")}
        </li>
      )}
      {shown.some(({ loose, rival }) => loose && !rival) && (
        <li>
          <i className="campaign-dash" /> {t("Ruta aproximada", "Approximate route")}
        </li>
      )}
      {shown.some(({ rival }) => rival) && (
        <li>
          <i className="campaign-dash thin" /> {t("Otra ruta posible", "Another possible route")}
        </li>
      )}
      {campaign.circles && (
        <li>
          <i className="campaign-circle" /> {campaign.circles}
        </li>
      )}
    </ul>
  )
}

export function CampaignPanel({
  march,
  close,
  share,
  save,
  launch,
  layout,
}: {
  march: March
  close: () => void
  share: () => void
  save: () => Promise<void>
  /** Open another part of Orbe by its address. */
  launch: (link: string) => void
  layout: (area?: Viewport) => void
}) {
  const { stage, before } = useMarch(march)
  const { loading, failed } = useSyncExternalStore(march.terrain.subscribe, march.terrain.snapshot)
  const { library } = useLibrary()
  const [saving, setSaving] = useState(false)
  const [folded, setFolded] = useState(false)
  const bodyId = useId()
  const panel = useRef<HTMLElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const mounted = useRef(true)
  useCentre(panel, layout, true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  useEffect(() => {
    body.current?.scrollTo({ top: 0 })
  }, [stage])
  const { campaign, tale, ground } = march
  const now = campaign.stages[stage - 1]
  const text = now && tale.stages[now.id]
  const army = march.army()
  const last = stage === march.last
  const epoch = ground && epochById.get(ground.map)

  /** The stage of the other side that happened closest to this one. */
  const mirror = (id: string) => {
    const other = library?.campaigns.find((c) => c.id === id)
    if (!other || !now) return "#campana/" + id
    const near = other.stages.reduce((a, b) =>
      Math.abs(b.when - now.when) < Math.abs(a.when - now.when) ? b : a,
    )
    return "#campana/" + id + "/" + near.id
  }
  return (
    <article
      ref={panel}
      className="details realm-panel veil-panel campaign-panel glass"
      data-window
      data-folded={folded || undefined}
      aria-label={tale.title}
      aria-busy={loading}
    >
      <div className="sheet-actions">
        {folded ? (
          <button className="campaign-resume" onClick={() => setFolded(false)}>
            <span>{text?.title ?? tale.title}</span>
          </button>
        ) : (
          <button
            className="campaign-back"
            aria-label={
              stage ? t("Volver a ", "Back to ") + tale.title : t("Todas las campañas", "All campaigns")
            }
            onClick={() => (stage ? march.step(-stage) : launch("#campanas"))}
          >
            <ChevronLeft size={16} aria-hidden />
            <span>{stage ? tale.title : t("Campañas", "Campaigns")}</span>
          </button>
        )}
        <IconButton
          label={t("Copiar enlace a esta etapa", "Copy link to this stage")}
          className="bare"
          onClick={share}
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
        <IconButton
          label={
            folded ? t("Mostrar la ficha", "Show the story") : t("Plegar la ficha", "Collapse the story")
          }
          className="bare campaign-fold"
          data-unfold
          aria-expanded={!folded}
          aria-controls={bodyId}
          onClick={() => {
            if (panel.current) delete panel.current.dataset.snap
            setFolded(!folded)
          }}
        >
          {folded ? <ChevronUp /> : <ChevronDown />}
        </IconButton>
        <Close onClick={close} label={t("Volver al atlas", "Back to the atlas")} />
      </div>
      <div className="sheet-body" ref={body} hidden={folded} id={bodyId}>
        {failed && (
          <button className="takeoff" onClick={march.retry}>
            <RotateCcw size={16} /> {t("Cargar el mapa otra vez", "Load the map again")}
          </button>
        )}
        {text ? (
          <>
            <p className="campaign-date">{text.date}</p>
            <h2 aria-live="polite">{text.title}</h2>
            <p className="prose">{text.text}</p>
            {text.figure && (
              <p className="campaign-figure">
                <strong>{text.figure[0]}</strong> <span>{text.figure[1]}</span>
              </p>
            )}
            {army && (
              <div className="campaign-army">
                <span>
                  <Users size={14} /> {t("En la columna principal", "In the main column")}
                  <b>{number(Math.round(army.now * 1000), { maximumSignificantDigits: 3 })}</b>
                </span>
                <i aria-hidden>
                  <i style={{ width: Math.min(100, (army.now / army.most) * 100) + "%" }} />
                </i>
              </div>
            )}
            {now.plan && (
              <BattlePlan key={now.plan} id={now.plan} sides={campaign.sides} pause={march.stop} />
            )}
            {last && campaign.before && (
              <div
                className="mode-selector campaign-compare"
                role="group"
                aria-label={t("Compara el mapa", "Compare the map")}
              >
                <button aria-pressed={before} onClick={() => march.compare(true)}>
                  {t("Antes", "Before")}
                </button>
                <button aria-pressed={!before} onClick={() => march.compare(false)}>
                  {t("Después", "After")}
                </button>
              </div>
            )}
            <p className={"campaign-trust trust-" + now.trust}>
              <b>{trusts[now.trust]}</b> {text.doubt}
            </p>
          </>
        ) : (
          <>
            <p className="campaign-date">{tale.years}</p>
            <h2>{tale.title}</h2>
            <p className="campaign-subtitle">{tale.subtitle}</p>
            <button className="takeoff" onClick={march.play}>
              <Play size={16} fill="currentColor" /> {t("Empezar la campaña", "Start the campaign")}
            </button>
            <p className="prose">{tale.lead}</p>
            <dl className="campaign-big">
              {tale.big.map(([value, meaning]) => (
                <div key={meaning}>
                  <dt>{value}</dt>
                  <dd>{meaning}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
        {now && campaign.twin && (
          <button className="campaign-other" onClick={() => launch(mirror(campaign.twin!))}>
            <Swords size={16} />
            <span>
              {t("Míralo desde el otro bando", "See it from the other side")}
              <small>{library?.words[campaign.twin]?.title}</small>
            </span>
          </button>
        )}
        {(last || !now) && campaign.related && (
          <button className="campaign-other" onClick={() => launch("#campana/" + campaign.related)}>
            <BookOpen size={16} />
            <span>
              {t("Sigue también esta campaña", "Follow this campaign too")}
              <small>{library?.words[campaign.related]?.title}</small>
            </span>
          </button>
        )}
        {last && (
          <button className="campaign-other" onClick={() => launch("#campanas")}>
            <MapIcon size={16} />
            <span>{t("Elegir otra campaña", "Choose another campaign")}</span>
          </button>
        )}
        {!now && (
          <>
            <h3 className="eyebrow">{t("Las etapas", "The stages")}</h3>
            <StageList march={march} />
          </>
        )}
        <h3 className="eyebrow">{t("Qué ves en el mapa", "What the map shows")}</h3>
        <Legend march={march} />
        {epoch && (
          <p className="trace-note">
            {(t("Territorios: mapa de ", "Territories: map of ") + yearLabel(epoch.year)).replace(
              /\.?$/,
              ". ",
            )}
            {certainty(epoch.year).text}
          </p>
        )}
        {now ? (
          <p className="campaign-links">
            {t("Fuentes: ", "Sources: ")}
            {now.links.map((link) => (
              <a key={link} href={link} target="_blank" rel="noopener noreferrer">
                {pageName(link)} <ExternalLink size={10} />
              </a>
            ))}
          </p>
        ) : (
          <>
            <h3 className="eyebrow">{t("Cómo está hecho", "How it was made")}</h3>
            <p className="trace-note">{tale.method}</p>
          </>
        )}
      </div>
    </article>
  )
}
