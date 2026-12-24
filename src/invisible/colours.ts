import { tintOf } from "../globe/painted.ts"
import type { Tint } from "../globe/painted.ts"
import { mix } from "../geo.ts"
import { territories } from "../palette.ts"
import type { Sheet, Zone } from "./model.ts"

/** Neighbours never share a tone. See `tones` in tools/invisible.py. */
const tones = [...territories, "#d8a3bd", "#aeb9c9"]
/** Close to the usual colours of climate maps. */
const climates: Record<string, string> = {
  Af: "#1f6fd0",
  Am: "#3f9be8",
  Aw: "#7cc4f0",
  BWh: "#e8553f",
  BWk: "#e99a8c",
  BSh: "#f0a53a",
  BSk: "#f0d178",
  Cs: "#f4ec3c",
  Cw: "#8fdc8a",
  Cf: "#4cae4a",
  Ds: "#d46ad8",
  Dw: "#8f86dc",
  Df: "#3f8fa0",
  ET: "#b3bcc4",
  EF: "#f2f7fb",
}
const waters: Record<string, string> = {
  Atlántico: "#4f97dd",
  Mediterráneo: "#b57be0",
  Pacífico: "#4fb98a",
  Índico: "#e79a45",
  Ártico: "#9fd3ea",
  Interior: "#dc6156",
}
/** From the first hour of the day to the last one. */
const hours = ["#5b4fae", "#3f7fd0", "#43b3a8", "#c9cf62", "#ee9d49", "#d8566a", "#8a4fae"]

export const contested = "#efe6d2"
export const shared = "#aab4c2"

function between(a: Tint, b: Tint, t: number): Tint {
  return [0, 1, 2, 3].map((i) => Math.round(mix(a[i], b[i], t))) as Tint
}

function colour(theme: Sheet["theme"], zone: Zone): Tint {
  if (theme === "climas") return tintOf(climates[zone.code!] ?? tones[zone.tone])
  if (theme === "cuencas") {
    const base = tintOf(waters[zone.sea!] ?? tones[zone.tone])
    // One hue for each sea, lighter or darker from one basin to the next.
    const step = zone.rest ? -0.42 : [0, 0.34, -0.2, 0.18, -0.32, 0.46, -0.1, 0.26, 0.1][zone.tone]
    return between(base, step > 0 ? [255, 255, 255, 255] : [10, 18, 32, 255], Math.abs(step))
  }
  if (theme === "horas") {
    const at = Math.min(0.9999, ((zone.minutes! + 720) / 1561) * 1) * (hours.length - 1)
    const i = Math.floor(at)
    const tint = between(tintOf(hours[i]), tintOf(hours[i + 1]), at - i)
    // Every other hour is a little darker, so that the bands can be told apart.
    return Math.round(zone.minutes! / 60) % 2 ? between(tint, [10, 18, 32, 255], 0.2) : tint
  }
  if (theme === "mares") {
    if (zone.rest) return [0, 0, 0, 0]
    if (zone.state) return tintOf(zone.state === "disputed" ? contested : shared)
  }
  return tintOf(tones[zone.tone])
}

/** The scales above keep the hues of their usual maps, with a drop of milk
 * so that they sit next to the pastels of the rest of Orbe. */
const scaled = new Set<Sheet["theme"]>(["climas", "cuencas", "horas"])
export const colours = ({ theme, zones }: Sheet) =>
  zones.map((zone) => {
    const tint = colour(theme, zone)
    return scaled.has(theme) ? between(tint, [226, 219, 205, 255], 0.3) : tint
  })
export const css = ([r, g, b]: Tint) => `rgb(${r},${g},${b})`
