import { useRef, useState } from "react"
import type { ReactNode } from "react"
import { ArrowRight, ArrowUpRight, Sparkles } from "lucide-react"
import type { Atlas } from "../atlas"
import { number, t } from "../i18n"
import { features } from "../discover"
import { isNew, pickOfDay, sectionIds, sections } from "../discover/model"
import type { Feature, SectionId } from "../discover/model"

type Go = (link: Feature["link"]) => void
const current = sectionIds.filter((id) => features.some((f) => f.section === id))

function Card({ feature, go }: { feature: Feature; go: Go }) {
  const { icon: Icon, items } = feature
  const [failed, setFailed] = useState(false)
  return (
    <article className="feature">
      <button
        className="feature-open"
        aria-label={feature.title}
        aria-describedby={"linea-" + feature.id}
        onClick={() => go(feature.link)}
      >
        <span className="feature-picture">
          {feature.image && !failed ? (
            <img src={feature.image} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />
          ) : (
            <Icon size={46} />
          )}
        </span>
        <span className="feature-name">
          <Icon size={18} aria-hidden />
          <strong>{feature.title}</strong>
          {isNew(feature) && <small>{t("Nuevo", "New")}</small>}
        </span>
        <span className="feature-line" id={"linea-" + feature.id}>
          {feature.line}
        </span>
      </button>
      {items && (
        <ul>
          {items.slice(0, 4).map((item) => (
            <li key={item.link}>
              <button onClick={() => go(item.link)}>
                {item.title}
                <ArrowUpRight size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </article>
  )
}

export function DiscoverIndex({ atlas, go, places }: { atlas: Atlas; go: Go; places: ReactNode }) {
  const scroller = useRef<HTMLDivElement>(null)
  const [today] = useState(() => pickOfDay(features))
  const [active, setActive] = useState<SectionId>(current[0])
  const heading = (id: SectionId) => scroller.current?.querySelector<HTMLElement>("#indice-" + id)
  function follow() {
    const node = scroller.current!
    const top = node.getBoundingClientRect().top + 120
    const end = node.scrollTop + node.clientHeight >= node.scrollHeight - 4
    const passed = current.filter((id) => heading(id)!.getBoundingClientRect().top < top)
    setActive(end ? current.at(-1)! : (passed.at(-1) ?? current[0]))
  }
  const figures = [
    [number(Object.keys(atlas.borders).length), t("fronteras explicadas", "borders explained")],
    [number(Object.keys(atlas.landscapes).length), t("paisajes con nombre", "named landscapes")],
    [number(2526), t("años de mapas", "years of maps")],
  ]
  return (
    <div className="discover" ref={scroller} onScroll={follow}>
      <div className="discover-top">
        <div className="discover-title">
          <h2>{t("El mundo tiene mucho que contar", "The world has a lot to tell")}</h2>
          <dl>
            {figures.map(([value, label]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        {today && (
          <button className="discover-today" onClick={() => go(today.link)}>
            <img src={today.image} alt="" decoding="async" />
            <span className="eyebrow">
              <Sparkles size={14} /> {t("Para hoy", "For today")}
            </span>
            <strong>{today.title}</strong>
            <span>{today.feature.line}</span>
            <em>
              {t("Ir ahora", "Go now")} <ArrowRight size={16} />
            </em>
          </button>
        )}
      </div>
      <nav aria-label={t("Secciones del índice", "Index sections")}>
        {current.map((id) => (
          <button
            key={id}
            aria-current={active === id || undefined}
            onClick={() => {
              const node = heading(id)!
              node.scrollIntoView({ block: "start" })
              node.focus({ preventScroll: true })
            }}
          >
            {sections[id].title}
          </button>
        ))}
      </nav>
      {current.map((id) => (
        <section key={id} aria-labelledby={"indice-" + id}>
          <header>
            <h3 id={"indice-" + id} tabIndex={-1}>
              {sections[id].title}
            </h3>
            <p>{sections[id].line}</p>
          </header>
          <div className="feature-grid">
            {features
              .filter((f) => f.section === id)
              .map((f) => (
                <Card key={f.id} feature={f} go={go} />
              ))}
          </div>
          {id === "viajar" && (
            <div className="discover-places" role="group" aria-label={t("Todos los viajes", "All journeys")}>
              {places}
            </div>
          )}
        </section>
      ))}
    </div>
  )
}
