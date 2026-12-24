import { SEAM } from "./ledger.ts"

/** How far a map can be trusted. This scale is ours. The precision field of
 * the early source gives the same value to nearly every territory. */
const levels = {
  1: {
    label: "Orientativo",
    text: "Mapa dibujado siglos después a partir de fuentes escasas. Sirve para situar los estados, no para saber por dónde pasaba una frontera.",
  },
  2: {
    label: "Reconstrucción",
    text: "Hay tratados y mapas de la época para muchas zonas, sobre todo en Europa. En el resto, los límites son aproximados o solo reclamados.",
  },
  3: {
    label: "Catálogo con fechas",
    text: "Los límites siguen un catálogo académico de estados con la fecha de cada cambio. Las líneas están simplificadas.",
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
  if (past <= 0) return "El reloj está en la fecha del mapa."
  return past === 1 ? "Ha pasado un año desde este mapa." : `Han pasado ${past} años desde este mapa.`
}
