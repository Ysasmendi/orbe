import type { Sound } from "../ambience"
import { yearLabel } from "../epochs"
import { arrival, modes, voiceOrder } from "../journey"
import type { Plan } from "../journey"
import type { Part, SoundLocation } from "../score"

/** Every sentence of the living score's panel. The composer only deals in
 * codes, so this is the one file to translate. */
export const text = {
  living: "Partitura viva",
  legend: "La melodía sigue el relieve de tu pantalla, de izquierda a derecha",
  waiting: "Pulsa reproducir y mueve el globo",
  tune: "Melodía",
  key: "Tono",
  orchestra: "Orquesta",
  keep: "Grabar mi viaje",
  stop: "Terminar y guardar",
  keepHint: "Graba lo que suena mientras exploras",
  unable: "Este navegador no permite grabar la música.",
  file: "Mi viaje · Orbe",
  quiet: "Silencio",
}

const keys = ["Do", "Re♭", "Re", "Mi♭", "Mi", "Fa", "Fa♯", "Sol", "La♭", "La", "Si♭", "Si"]
const scales: Record<string, string> = {
  lydian: "lidio",
  major: "mayor",
  mixolydian: "mixolidio",
  dorian: "dórico",
  minor: "menor",
}
export const keyName = (plan: Plan) => keys[plan.key] + " " + scales[modes[plan.mode].id]

const voices: Partial<Record<Part, string>> = {
  violin: "Violines",
  viola: "Violas",
  cello: "Violonchelos",
  flute: "Flauta",
  oboe: "Oboe",
  clarinet: "Clarinete",
  horn: "Trompa",
  harp: "Arpa",
  piano: "Piano",
}
const sections: Record<Plan["section"], string> = {
  llegada: "llegada",
  tema: "tema",
  desarrollo: "desarrollo",
  crecida: "todos juntos",
  recuerdo: "recuerdo del comienzo",
  regreso: "regreso",
  vuelo: "en vuelo",
}
const techniques: Record<Plan["technique"], string> = {
  none: "",
  reflection: "reflejo en el agua",
  echo: "eco en la montaña",
  slow: "el tema, a cámara lenta",
  climb: "el tema, más arriba",
}
export function tuneLine(plan: Plan) {
  const memory = plan.section === "recuerdo"
  const how =
    memory && plan.chapter
      ? "recuerdo del lugar anterior"
      : techniques[plan.technique] || sections[plan.section]
  return voices[memory ? plan.second : plan.lead] + " · " + how
}

export function orchestraLine(year?: number) {
  if (!year) return "Completa, de hoy"
  const missing = voiceOrder.filter((part) => year < arrival[part]!)
  if (!missing.length) return "Completa, " + yearLabel(year)
  return (
    yearLabel(year) +
    (year < 1550
      ? ": sin cuerda frotada ni piano"
      : ": sin " + list(missing.map((v) => voices[v]!.toLowerCase())))
  )
}

const sounds: Record<Sound, string> = {
  viento: "viento",
  olas: "olas",
  "mar abierto": "mar abierto",
  río: "río",
  lluvia: "lluvia",
  grillos: "grillos",
  pájaros: "pájaros",
  hielo: "hielo que cruje",
  volcán: "volcán",
}
export function airLine(found: Sound[]) {
  const line = list(found.map((s) => sounds[s]))
  return line ? line[0].toUpperCase() + line.slice(1) : text.quiet
}

const list = (items: string[]) =>
  items.length < 2 ? (items[0] ?? "") : items.slice(0, -1).join(", ") + " y " + items[items.length - 1]

export const placeName = (scene: SoundLocation, name: string) => (scene.moving ? "En vuelo · " + name : name)
