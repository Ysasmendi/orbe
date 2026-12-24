import type { Sound } from "../ambience"
import { yearLabel } from "../epochs"
import { locale, same, t } from "../i18n"
import { arrival, modes, voiceOrder } from "../journey"
import type { Plan } from "../journey"
import type { Part, SoundLocation } from "../score"

/** Every sentence of the living score's panel. The composer only deals in
 * codes. */
export const text = {
  living: t("Partitura viva", "Living score"),
  legend: t(
    "La melodía sigue el relieve de tu pantalla, de izquierda a derecha",
    "The melody follows the relief on your screen, from left to right",
  ),
  waiting: t("Pulsa reproducir y mueve el globo", "Press play and move the globe"),
  tune: t("Melodía", "Melody"),
  key: t("Tono", "Key"),
  orchestra: t("Orquesta", "Orchestra"),
  keep: t("Grabar mi viaje", "Record my journey"),
  stop: t("Terminar y guardar", "Finish and save"),
  keepHint: t("Graba lo que suena mientras exploras", "Record what you hear while you explore"),
  unable: t("Este navegador no permite grabar la música.", "This browser cannot record the music."),
  file: t("Mi viaje · Orbe", "My journey · Orbe"),
  quiet: t("Silencio", "Silence"),
}

const keys = t(
  ["Do", "Re♭", "Re", "Mi♭", "Mi", "Fa", "Fa♯", "Sol", "La♭", "La", "Si♭", "Si"],
  ["C", "D♭", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"],
)
const scales: Record<string, string> = {
  lydian: t("lidio", "Lydian"),
  major: t("mayor", "major"),
  mixolydian: t("mixolidio", "Mixolydian"),
  dorian: t("dórico", "Dorian"),
  minor: t("menor", "minor"),
}
export const keyName = (plan: Plan) => keys[plan.key] + " " + scales[modes[plan.mode].id]

const voices: Partial<Record<Part, string>> = {
  violin: t("Violines", "Violins"),
  viola: same("Violas"),
  cello: t("Violonchelos", "Cellos"),
  flute: t("Flauta", "Flute"),
  oboe: same("Oboe"),
  clarinet: t("Clarinete", "Clarinet"),
  horn: t("Trompa", "Horn"),
  harp: t("Arpa", "Harp"),
  piano: same("Piano"),
}
const sections: Record<Plan["section"], string> = {
  llegada: t("llegada", "arrival"),
  tema: t("tema", "theme"),
  desarrollo: t("desarrollo", "development"),
  crecida: t("todos juntos", "everyone together"),
  recuerdo: t("recuerdo del comienzo", "a memory of the beginning"),
  regreso: t("regreso", "return"),
  vuelo: t("en vuelo", "in flight"),
}
const techniques: Record<Plan["technique"], string> = {
  none: "",
  reflection: t("reflejo en el agua", "reflected in the water"),
  echo: t("eco en la montaña", "echo in the mountains"),
  slow: t("el tema, a cámara lenta", "the theme in slow motion"),
  climb: t("el tema, más arriba", "the theme, higher up"),
}
export function tuneLine(plan: Plan) {
  const memory = plan.section === "recuerdo"
  const how =
    memory && plan.chapter
      ? t("recuerdo del lugar anterior", "a memory of the last place")
      : techniques[plan.technique] || sections[plan.section]
  return voices[memory ? plan.second : plan.lead] + " · " + how
}

export function orchestraLine(year?: number) {
  if (!year) return t("Completa, de hoy", "Complete, as today")
  const date = yearLabel(year)
  const missing = voiceOrder.filter((part) => year < arrival[part]!)
  if (!missing.length) return t(`Completa, ${date}`, `Complete, ${date}`)
  if (year < 1550) return t(`${date}: sin cuerda frotada ni piano`, `${date}: no bowed strings or piano`)
  const names = list(missing.map((v) => voices[v]!.toLowerCase()))
  return t(`${date}: sin ${names}`, `${date}: no ${names}`)
}

const sounds: Record<Sound, string> = {
  viento: t("viento", "wind"),
  olas: t("olas", "waves"),
  "mar abierto": t("mar abierto", "open sea"),
  río: t("río", "river"),
  lluvia: t("lluvia", "rain"),
  grillos: t("grillos", "crickets"),
  pájaros: t("pájaros", "birds"),
  hielo: t("hielo que cruje", "cracking ice"),
  volcán: t("volcán", "volcano"),
}
export function airLine(found: Sound[]) {
  const line = list(found.map((s) => sounds[s]))
  return line ? line[0].toUpperCase() + line.slice(1) : text.quiet
}

const list = (items: string[]) => new Intl.ListFormat(locale).format(items)

export const placeName = (scene: SoundLocation, name: string) =>
  scene.moving ? t(`En vuelo · ${name}`, `In flight · ${name}`) : name
