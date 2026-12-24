import type { Atlas } from "../atlas.ts"
import { english, t } from "../i18n.ts"
import type { Theme, Zone } from "./model.ts"

export const themeNames: Record<Theme, string> = {
  placas: t("Placas", "Plates"),
  vida: t("Vida", "Life"),
  climas: t("Climas", "Climates"),
  cuencas: t("Agua", "Water"),
  lenguas: t("Lenguas", "Languages"),
  horas: t("Horas", "Hours"),
  mares: t("Mares", "Seas"),
}
/** What each territory of a map is called. */
export const kinds: Record<Theme, string> = {
  placas: t("Placa", "Plate"),
  vida: t("Reino de la vida", "Realm of life"),
  climas: t("Clima", "Climate"),
  cuencas: t("Cuenca", "River basin"),
  lenguas: t("Familia de lenguas", "Language family"),
  horas: t("Hora oficial", "Official time"),
  mares: t("Aguas", "Waters"),
}
const destinations: Record<string, string> = {
  Atlántico: t("El agua acaba en el Atlántico.", "The water ends in the Atlantic."),
  Mediterráneo: t(
    "El agua acaba en el Mediterráneo o en el mar Negro.",
    "The water ends in the Mediterranean or the Black Sea.",
  ),
  Pacífico: t("El agua acaba en el Pacífico.", "The water ends in the Pacific."),
  Índico: t("El agua acaba en el Índico.", "The water ends in the Indian Ocean."),
  Ártico: t(
    "El agua acaba en el Ártico o en la bahía de Hudson.",
    "The water ends in the Arctic or in Hudson Bay.",
  ),
  Interior: t(
    "El agua no llega a ningún océano. Acaba en un lago, en la arena o en el aire.",
    "The water never reaches an ocean. It ends in a lake, in the sand or in the air.",
  ),
}
export const destination = ({ sea }: Zone) => (sea ? destinations[sea] : undefined)

export function zoneName(atlas: Atlas, theme: Theme, zone: Zone) {
  if (theme === "mares" && !zone.rest) {
    // Use the names of the atlas, which already exist in both languages.
    const codes = zone.claim ?? [zone.code!]
    if (codes.every((code) => Object.hasOwn(atlas.countries, code)))
      return codes.map((code) => atlas.countries[code].name).join(" / ")
  }
  return english ? (zone.en ?? zone.name) : zone.name
}
