import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react"
import type { ReactNode, RefObject } from "react"
import { ArrowRight, Check, Compass, Hand, Music, X } from "lucide-react"
import { categories } from "../atlas"
import type { Atlas, Category, Selection } from "../atlas"
import { angular } from "../geo"
import type { Position } from "../geo"
import type { Globe } from "../globe/engine"
import type { Pose, Viewport } from "../globe/camera"
import { addressIn, english, remember, same, t } from "../i18n"
import { pickOfDay } from "../discover/model"
import { features } from "../discover"

type Step = "cover" | "turn" | "ruler" | "ridge" | "river" | "time" | "end"
const lessons: Step[] = ["turn", "ruler", "ridge", "river", "time"]

type Quiz = { pair: string; answer: Category; right: string }
const quizzes: Partial<Record<Step, Quiz>> = {
  ruler: {
    pair: "EGY-SDN",
    answer: "straight",
    right: t(
      "Un acuerdo de 1899 eligió el paralelo 22 y lo cruzó por el desierto. En Orbe, las líneas trazadas con regla son amarillas.",
      "An agreement of 1899 chose the 22nd parallel and ran it across the desert. In Orbe, lines drawn with a ruler are yellow.",
    ),
  },
  ridge: {
    pair: "ESP-FRA",
    answer: "ridge",
    right: t(
      "España y Francia se separan en los Pirineos. Las líneas que siguen montañas son verdes.",
      "Spain and France part ways in the Pyrenees. Lines that follow mountains are green.",
    ),
  },
}
const choices: { type: Category; label: string }[] = [
  { type: "water", label: t("Un río", "A river") },
  { type: "ridge", label: t("Una montaña", "A mountain range") },
  { type: "straight", label: t("Una regla", "A ruler") },
]
const ages = [
  {
    year: 100,
    label: "100",
    note: t("Roma rodea todo el Mediterráneo.", "Rome surrounds the whole Mediterranean."),
  },
  {
    year: 1492,
    label: "1492",
    note: t(
      "Termina la guerra de Granada y Colón se echa al mar.",
      "The war of Granada ends and Columbus sets sail.",
    ),
  },
  {
    year: 1914,
    label: "1914",
    note: t(
      "Cuatro imperios se tocan en el este de Europa. En unos años no quedará ninguno.",
      "Four empires meet in the east of Europe. Within a few years none will be left.",
    ),
  },
  { year: 0, label: t("Hoy", "Today"), note: t("El mapa que conoces.", "The map you know.") },
]
const touch = matchMedia("(pointer: coarse)").matches

type Props = {
  atlas?: Atlas
  globe?: Globe
  pose: Pose
  /** Receives what the visitor touches on the globe. */
  pick: RefObject<((s?: Selection) => void) | undefined>
  /** Shows or hides the borders, and points at one of them. */
  lines: (visible: boolean, pair?: string) => void
  time: (year: number) => void
  layout: (area?: Viewport) => void
  music: () => void
  leave: (link?: `#${string}`) => void
}

export function FirstVisit({ atlas, globe, pose, pick, lines, time, layout, music, leave }: Props) {
  const [step, setStep] = useState<Step>("cover")
  const [done, setDone] = useState(false)
  const [reply, setReply] = useState("")
  const [wrong, setWrong] = useState<Category[]>([])
  const [age, setAge] = useState(3)
  const from = useRef<Position>(pose)
  const words = useRef<HTMLDivElement>(null)
  const [today] = useState(() => pickOfDay(features))
  const at = lessons.indexOf(step)

  // The words take the left side, or the lower part of a phone. The camera
  // centres every place in what is left of the map.
  useLayoutEffect(() => {
    const node = words.current!
    const update = () => {
      const { innerWidth: w, innerHeight: h } = window
      const box = node.getBoundingClientRect()
      layout(
        w < 730 && w <= h
          ? { x: w / 2, y: (box.top + 54) / 2, width: w, height: Math.max(160, box.top - 54) }
          : { x: (box.right + w) / 2, y: h / 2, width: Math.max(200, w - box.right), height: h },
      )
    }
    const observer = new ResizeObserver(update)
    observer.observe(node)
    window.addEventListener("resize", update)
    return () => {
      observer.disconnect()
      window.removeEventListener("resize", update)
      layout()
    }
  }, [layout])

  function advance() {
    const next = step === "cover" ? "turn" : (lessons[at + 1] ?? "end")
    setStep(next)
    setDone(false)
    setReply("")
    setWrong([])
    lines(next !== "turn" && next !== "time", quizzes[next]?.pair)
    if (!globe || !atlas) return
    const quiz = quizzes[next]
    if (next === "turn") from.current = { ...globe.rig.pose }
    if (quiz) globe.fly(atlas.borders[quiz.pair].frame, globe.hardware ? 34 : 0)
    if (next === "river") globe.fly({ lon: 22, lat: 1, span: 3300 }, 0)
    if (next === "time") {
      setAge(3)
      time(0)
      globe.fly({ lon: 17, lat: 45, span: 3900 }, 0)
    }
    if (next === "end") {
      time(0)
      globe.rig.reset()
    }
  }
  useEffect(() => {
    words.current?.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true })
  }, [step])

  const watch = useEffectEvent(() => {
    if (step === "turn" && !done && !globe?.rig.flying && angular(from.current, pose) > 0.42) setDone(true)
  })
  useEffect(() => watch(), [pose.lat, pose.lon])

  useEffect(() => {
    pick.current = (choice) => {
      if (step !== "river" || done || !atlas) return
      if (choice?.kind !== "border")
        return setReply(
          t("Casi. Prueba justo encima de una línea azul.", "Nearly. Try right on a blue line."),
        )
      const { title, sections } = atlas.borders[choice.id]
      const { type } = sections[choice.section ?? 0]
      if (type !== "water")
        return setReply(
          title +
            ": " +
            categories[type].label.toLowerCase() +
            ". " +
            t("Busca una línea azul.", "Look for a blue line."),
        )
      setDone(true)
      setReply(
        title +
          ". " +
          t(
            "Los ríos y los lagos son azules. Toca cualquier línea del atlas y te contará su historia.",
            "Rivers and lakes are blue. Select any line in the atlas and it will tell you its story.",
          ),
      )
    }
    return () => {
      pick.current = undefined
    }
  }, [step, done, atlas, pick])

  function answer(type: Category) {
    const quiz = quizzes[step]!
    if (type === quiz.answer) {
      setDone(true)
      setReply(quiz.right)
    } else {
      setWrong((list) => [...list, type])
      setReply(
        t("Por ahí no. Mira bien la forma de la línea.", "Not that. Look closely at the shape of the line."),
      )
    }
  }
  function show() {
    if (!globe || !atlas) return
    if (step === "turn") globe.rig.move({ ...globe.rig.pose, lon: globe.rig.pose.lon - 80, lat: 5 })
    if (step === "river") pick.current?.({ kind: "border", id: "COD-COG", section: 0 })
    if (step === "time") travel(2)
  }
  function travel(index: number) {
    setAge(index)
    time(ages[index].year)
    if (index !== 3) setDone(true)
  }

  const quiz = quizzes[step]
  let title: string, body: ReactNode
  if (step === "cover") {
    title = t("Cada frontera tiene un motivo", "Every border has a reason")
    body = t(
      "Unas las puso un río. Otras, una montaña. Otras, alguien con una regla. En un minuto sabrás distinguirlas.",
      "Some were set by a river. Others by a mountain range. Others by someone with a ruler. In a minute you will be able to tell them apart.",
    )
  } else if (step === "turn") {
    title = t("Gira la Tierra", "Turn the Earth")
    body = done
      ? t(
          "Así se mueve todo en Orbe. Para acercarte, usa dos dedos o la rueda.",
          "That is how everything moves in Orbe. To get closer, use two fingers or the wheel.",
        )
      : touch
        ? t("Pon un dedo encima y arrastra.", "Put a finger on it and drag.")
        : t("Arrástrala, o usa las flechas del teclado.", "Drag it, or use the arrow keys.")
  } else if (quiz) {
    title = t("¿Quién puso esta línea?", "Who put this line here?")
    body = atlas?.borders[quiz.pair].title
  } else if (step === "river") {
    title = t("Ahora busca tú un río", "Now find a river yourself")
    body = t("Las líneas azules van por el agua. Toca una.", "The blue lines run along water. Select one.")
  } else if (step === "time") {
    title = t("El mapa no siempre fue así", "The map was not always like this")
    body = ages[age].note
  } else {
    title = t("Ya sabes leer el mapa", "Now you can read the map")
    body = t(
      "Quedan más de trescientas fronteras, veinticinco siglos y unos cuantos mundos inventados.",
      "There are over three hundred borders left, twenty-five centuries and a few invented worlds.",
    )
  }

  return (
    <section className={"first-visit at-" + step} aria-label={t("Primera visita", "First visit")}>
      <div className="first-top">
        <span className="first-brand">
          <img src="./orbe.svg" alt="" />
          {same("Orbe")}
        </span>
        <a
          href={addressIn(english ? "es" : "en")}
          lang={english ? "es" : "en"}
          hrefLang={english ? "es" : "en"}
          onClick={() => remember(english ? "es" : "en")}
        >
          {english ? "Español" : "English"}
        </a>
        <button onClick={music}>
          <Music size={16} /> <span>{t("Música", "Music")}</span>
        </button>
        {step !== "cover" && step !== "end" && (
          <button onClick={() => leave()}>
            <X size={16} /> {t("Saltar", "Skip")}
          </button>
        )}
      </div>
      <div className="first-words" ref={words}>
        {at >= 0 && (
          <div
            className="first-progress"
            role="img"
            aria-label={t(`Paso ${at + 1} de ${lessons.length}`, `Step ${at + 1} of ${lessons.length}`)}
          >
            {lessons.map((id, i) => (
              <i key={id} className={i < at || (i === at && done) ? "past" : i === at ? "now" : ""} />
            ))}
          </div>
        )}
        <h1 tabIndex={-1} key={step}>
          {title}
        </h1>
        <p>{body}</p>
        {quiz && (
          <div className="first-choices" role="group" aria-label={title}>
            {choices.map(({ type, label }) => (
              <button
                key={type}
                disabled={wrong.includes(type) || (done && type !== quiz.answer)}
                className={done && type === quiz.answer ? "right" : ""}
                style={{ color: done && type === quiz.answer ? categories[type].color : undefined }}
                onClick={() => !done && answer(type)}
              >
                {done && type === quiz.answer && <Check size={17} />}
                {label}
              </button>
            ))}
          </div>
        )}
        {step === "time" && (
          <div className="first-ages" role="group" aria-label={t("Elige una época", "Choose an age")}>
            {ages.map(({ year, label }, i) => (
              <button key={year} aria-pressed={age === i} onClick={() => travel(i)}>
                {label}
              </button>
            ))}
          </div>
        )}
        <p className="first-reply" role="status">
          {reply}
        </p>
        <div className="first-actions">
          {step === "cover" ? (
            <>
              <button className="primary" disabled={!atlas} onClick={advance}>
                {t("Empezar", "Begin")} <ArrowRight size={18} />
              </button>
              <button onClick={() => leave()}>{t("Entrar sin más", "Go straight in")}</button>
            </>
          ) : step === "end" ? (
            <>
              <button className="primary" onClick={() => leave("#explorar")}>
                <Compass size={18} /> {t("Ver todo lo que hay", "See everything")}
              </button>
              {today && (
                <button onClick={() => leave(today.link)}>
                  {today.title} <ArrowRight size={16} />
                </button>
              )}
              <button onClick={() => leave()}>{t("Quedarme con el globo", "Stay with the globe")}</button>
            </>
          ) : done ? (
            <button className="primary" onClick={advance}>
              {t("Seguir", "Continue")} <ArrowRight size={18} />
            </button>
          ) : (
            !quiz && (
              <button onClick={show}>
                <Hand size={16} /> {t("Enséñamelo", "Show me")}
              </button>
            )
          )}
        </div>
      </div>
    </section>
  )
}
