import { useEffect, useRef } from "react"
import type { Orchestra } from "../audio"
import type { Plan, Tone } from "../journey"
import { text } from "./musicText"

const W = 240,
  H = 74

const ridge = (profile: number[]) => {
  const low = Math.min(...profile)
  const span = Math.max(Math.max(...profile) - low, 0.06)
  const y = (h: number) => H - 8 - ((h - low) / span) * (H - 30)
  return profile.map((h, i) => ((i / (profile.length - 1)) * W).toFixed(1) + " " + y(h).toFixed(1)).join("L")
}

function dots(line: Tone[], beats: number) {
  const degrees = line.map((t) => t.degree)
  const low = Math.min(...degrees)
  const span = Math.max(4, Math.max(...degrees) - low)
  return line.map((t) => ({
    ...t,
    x: (t.start / (beats * 4)) * W + 4,
    width: Math.max(5, (t.length / (beats * 4)) * W - 5),
    y: H - 16 - ((t.degree - low) / span) * (H - 30),
  }))
}

/** The land that is being played, with its melody written on top. */
export function Skyline({ player, plan }: { player?: Orchestra; plan?: Plan }) {
  const cursor = useRef<SVGLineElement>(null)
  const notes = useRef<SVGGElement>(null)
  useEffect(() => {
    if (!player || !plan) return
    let frame = 0
    const draw = () => {
      frame = requestAnimationFrame(draw)
      const now = player.reading
      if (!now || now.plan !== plan) return
      const x = (now.beats / (plan.beats * 4)) * W
      cursor.current?.setAttribute("transform", "translate(" + x.toFixed(1) + ")")
      for (const [i, node] of [...(notes.current?.children ?? [])].entries()) {
        const { start, length } = plan.line[i]
        node.classList.toggle("sounding", now.beats >= start && now.beats < start + length)
      }
    }
    draw()
    return () => cancelAnimationFrame(frame)
  }, [player, plan])
  if (!plan) return <p className="skyline-empty">{text.waiting}</p>
  const profile = plan.profile.length > 1 ? plan.profile : [0, 0]
  return (
    <figure className="skyline">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={text.legend}>
        <path className="land" d={"M" + ridge(profile) + `L${W} ${H}L0 ${H}Z`} />
        <line ref={cursor} className="cursor" y1="0" y2={H} />
        <g ref={notes}>
          {dots(plan.line, plan.beats).map((n) => (
            <rect key={n.start} x={n.x} y={n.y - 2} width={n.width} height="4" rx="2" />
          ))}
        </g>
      </svg>
      <figcaption>{text.legend}</figcaption>
    </figure>
  )
}
