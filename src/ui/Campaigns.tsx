import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  ImageDown,
  Link2,
  LoaderCircle,
  Map as MapIcon,
  Pause,
  Play,
  RotateCcw,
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
import "./films.css"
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

/** Every campaign, from the oldest to the most recent. */
export function CampaignLibrary({ go, close }: { go: (link: string) => void; close: () => void }) {
  const { library, failed } = useLibrary()
  return (
    <Dialog title={t("Grandes campañas", "Great campaigns")} onClose={close} className="film-library">
      <div className="dialog-heading">
        <div>
          <h2>{t("Grandes campañas", "Great campaigns")}</h2>
          <p>
            {t(
              "Elige una y síguela sobre el globo: por dónde fue, dónde se luchó y qué cambió en el mapa.",
              "Choose one and follow it over the globe: where it went, where it fought and what it changed on the map.",
            )}
          </p>
        </div>
        <Close label={t("Cerrar las campañas", "Close the campaigns")} onClick={close} />
      </div>
      <div className="film-shelf campaign-shelf" aria-busy={!library && !failed}>
        {failed && <p>{t("No se pudieron cargar las campañas.", "The campaigns could not be loaded.")}</p>}
        {library?.campaigns.map(({ id, stages }) => {
          const { title, subtitle, years } = library.words[id]
          return (
            <button key={id} aria-label={title} onClick={() => go("#campana/" + id)}>
              <span
                className="film-cover"
                style={{ backgroundImage: `url("./campaigns/${id}.webp")` }}
                aria-hidden
              />
              <span className="film-card">
                <small>{years + " · " + stages.length + t(" etapas", " stages")}</small>
                <strong>{title}</strong>
                <em>{subtitle}</em>
              </span>
            </button>
          )
        })}
      </div>
    </Dialog>
  )
}

export function CampaignBar({ march }: { march: March }) {
  const { stage, playing } = useMarch(march)
  const { stages } = march.campaign
  const places = useMemo(() => ruler(stages), [stages])
  const now = stages[stage - 1]
  return (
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
      <div className="campaign-ruler">
        <span>
          {now ? (
            <>
              <b>{march.tale.stages[now.id].date}</b>
              <i>
                {stage}/{stages.length}
              </i>
            </>
          ) : (
            <b>{march.tale.years}</b>
          )}
        </span>
        <div>
          <i style={{ width: (stage ? places[stage - 1] : 0) * 100 + "%" }} aria-hidden />
          {stages.map(({ id }, i) => {
            const { date, title } = march.tale.stages[id]
            return (
              <button
                key={id}
                aria-label={date + ". " + title}
                title={title}
                aria-current={i + 1 === stage ? "step" : undefined}
                className={i + 1 < stage ? "past" : undefined}
                style={{ left: places[i] * 100 + "%" }}
                onClick={() => {
                  march.stop()
                  march.go(i + 1)
                }}
              />
            )
          })}
        </div>
      </div>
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
  const panel = useRef<HTMLElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const mounted = useRef(true)
  useCentre(panel, layout)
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
      aria-label={tale.title}
      aria-busy={loading}
    >
      <div className="sheet-actions">
        <button
          className="eyebrow campaign-back"
          onClick={() => (stage ? march.step(-stage) : launch("#campanas"))}
        >
          {stage ? tale.title : t("Todas las campañas", "All campaigns")}
        </button>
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
        <Close onClick={close} label={t("Volver al atlas", "Back to the atlas")} />
      </div>
      <div className="sheet-body" ref={body}>
        {failed && (
          <button className="takeoff" onClick={march.retry}>
            <RotateCcw size={16} /> {t("Cargar el mapa otra vez", "Load the map again")}
          </button>
        )}
        {text ? (
          <>
            <p className="campaign-date">{text.date}</p>
            <h2>{text.title}</h2>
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
            {now.plan && <BattlePlan key={now.plan} id={now.plan} />}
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
            <p className="prose">{tale.lead}</p>
            <button className="takeoff" onClick={march.play}>
              <Play size={16} fill="currentColor" /> {t("Empezar la campaña", "Start the campaign")}
            </button>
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
            <ol className="campaign-stages">
              {campaign.stages.map(({ id }, i) => (
                <li key={id}>
                  <button onClick={() => march.go(i + 1)}>
                    <b>{i + 1}</b>
                    <span>
                      <small>{tale.stages[id].date}</small>
                      {tale.stages[id].title}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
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
