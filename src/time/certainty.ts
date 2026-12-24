import { t } from "../i18n.ts"
import { SEAM } from "./ledger.ts"

/** How far a map can be trusted. This scale is ours. The precision field of
 * the early source gives the same value to nearly every territory. */
const levels = {
  1: {
    label: t("Orientativo", "Rough guide"),
    text: t(
      "Mapa dibujado siglos después a partir de fuentes escasas. Sirve para situar los estados, no para saber por dónde pasaba una frontera.",
      "A map drawn centuries later from scarce sources. It helps to place the states, not to know where a border ran.",
    ),
  },
  2: {
    label: t("Reconstrucción", "Reconstruction"),
    text: t(
      "Hay tratados y mapas de la época para muchas zonas, sobre todo en Europa. En el resto, los límites son aproximados o solo reclamados.",
      "Treaties and maps of the time exist for many areas, above all in Europe. Elsewhere, the boundaries are approximate or merely claimed.",
    ),
  },
  3: {
    label: t("Catálogo con fechas", "Dated catalogue"),
    text: t(
      "Los límites siguen un catálogo académico de estados con la fecha de cada cambio. Las líneas están simplificadas.",
      "The boundaries follow an academic catalogue of states that dates each change. The lines are simplified.",
    ),
  },
} as const

export type Level = keyof typeof levels
export function certainty(year: number) {
  const level: Level = year >= SEAM ? 3 : year >= 1492 ? 2 : 1
  return { level, ...levels[level] }
}

/** A plain sentence about the years that no map covers. */
export function gap(map: number, now: number) {
  const past = now - map - (map < 0 && now > 0 ? 1 : 0)
  if (past <= 0) return t("El reloj está en la fecha del mapa.", "The clock is on the date of the map.")
  return past === 1
    ? t("Ha pasado un año desde este mapa.", "One year has passed since this map.")
    : t(`Han pasado ${past} años desde este mapa.`, `${past} years have passed since this map.`)
}
