import { useState } from "react"
import { Maximize2 } from "lucide-react"
import { t } from "../i18n"
import type { Campaign, PlanId } from "../campaigns/model"
import { plans } from "../campaigns/plans"
import { Close, Dialog } from "./common"

/** How a battle was won, in three moves. */
export function BattlePlan({
  id,
  sides,
  pause,
}: {
  id: PlanId
  sides: Campaign["sides"]
  pause: () => void
}) {
  const [phase, setPhase] = useState(0)
  const [expanded, setExpanded] = useState(false)
  const { title, scenery, bodies, phases } = plans[id]
  const [name, text] = phases[phase]
  const heading = t("La batalla en tres pasos", "The battle in three moves")
  const close = () => setExpanded(false)
  const plan = (
    <div className="plan-content">
      <svg
        className="plan-field"
        viewBox="0 0 320 200"
        role="img"
        aria-label={title + ". " + name + ". " + text}
      >
        {scenery.map((s) => (
          <g key={s.name}>
            <path className={"plan-" + s.kind} d={s.path} />
            <text
              className="plan-place"
              x={s.at[0]}
              y={s.at[1]}
              transform={s.at[0] < 40 ? `rotate(-90 ${s.at.join(" ")})` : undefined}
            >
              {s.name}
            </text>
          </g>
        ))}
        {bodies.map(({ side, posts }, i) => {
          // Those who leave fade where they last stood.
          const post =
            posts[phase] ??
            posts
              .slice(0, phase)
              .filter((p) => p !== null)
              .at(-1)!
          const [x, y, w, h, turn = 0] = post
          return (
            <g
              key={i}
              className="plan-body"
              style={{ transform: `translate(${x}px, ${y}px)`, opacity: posts[phase] ? 1 : 0 }}
            >
              <rect
                className={"plan-" + side}
                width={w}
                height={h}
                x={-w / 2}
                y={-h / 2}
                rx="2.5"
                style={{ transform: `rotate(${turn}deg)` }}
              />
            </g>
          )
        })}
        {bodies.map(({ posts, name: label, tag = "top" }, i) => {
          const post = posts[phase]
          if (!post || !label) return null
          const [x, y, w, h] = post
          const side = typeof tag === "string" ? tag : tag[phase]
          const [dx, dy, anchor] = {
            left: [-w / 2 - 5, 3, "end"],
            right: [w / 2 + 5, 3, "start"],
            top: [0, -h / 2 - 4, "middle"],
            below: [0, h / 2 + 15, "middle"],
            inside: [0, 3, "middle"],
          }[side] as [number, number, "end" | "start" | "middle"]
          return (
            <text
              key={i + "-" + phase}
              className={side === "inside" ? undefined : "plan-name"}
              x={x + dx}
              y={y + dy}
              textAnchor={anchor}
            >
              {label}
            </text>
          )
        })}
      </svg>
      <div className="plan-steps" role="group" aria-label={t("Pasos de la batalla", "Moves of the battle")}>
        {phases.map(([step], i) => (
          <button
            key={step}
            aria-pressed={i === phase}
            aria-description={step}
            onClick={() => {
              pause()
              setPhase(i)
            }}
          >
            {i + 1}
          </button>
        ))}
        <strong aria-live="polite">{name}</strong>
      </div>
      <p>{text}</p>
      <small>
        {t(
          "Es un esquema de Orbe para entender la idea. No está a escala.",
          "This is a sketch by Orbe to explain the idea. It is not to scale.",
        )}
      </small>
    </div>
  )
  return (
    <>
      <section className="battle-plan" aria-label={t("Cómo fue la batalla", "How the battle went")}>
        <h3 className="eyebrow">{heading}</h3>
        <button
          className="plan-open"
          aria-haspopup="dialog"
          onClick={() => {
            pause()
            setExpanded(true)
          }}
        >
          <Maximize2 size={15} aria-hidden />
          {t("Ampliar plano", "Enlarge plan")}
        </button>
        {plan}
      </section>
      {expanded && (
        <Dialog title={title} className="plan-dialog" onClose={close}>
          <div className="dialog-heading">
            <div className="plan-title">
              <p className="eyebrow">{heading}</p>
              <h2>{title}</h2>
              <ul className="campaign-legend">
                {(["own", "foe"] as const).map((side) => (
                  <li key={side}>
                    <i style={{ background: `var(--march-${side})` }} />
                    {sides[side]}
                  </li>
                ))}
              </ul>
            </div>
            <Close label={t("Cerrar el plano", "Close the plan")} onClick={close} />
          </div>
          {plan}
        </Dialog>
      )}
    </>
  )
}
