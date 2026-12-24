import type { Place } from "../geo.ts"
import { same, t } from "../i18n.ts"
import type { Mode } from "./model.ts"

export type Moment = Place & { id: string; mode: Mode; year: number; place?: string }
/** Dates where a map has something to tell. Their figures are checked
 * against the data in tests/themes.test.ts. */
export const moments = [
  { id: "mongoles", mode: "casas", year: 1279, lon: 82, lat: 43, span: 7600 },
  { id: "carlos", mode: "casas", year: 1530, lon: 8, lat: 45, span: 2900 },
  { id: "reforma", mode: "fe", year: 1600, lon: 13, lat: 52, span: 3400 },
  { id: "borbones", mode: "casas", year: 1715, lon: 4, lat: 46, span: 2900 },
  { id: "ricos", mode: "riqueza", year: 1900, lon: -90, lat: 38, span: 8000 },
  { id: "reparto", mode: "imperios", year: 1914, lon: 28, lat: 8, span: 9500 },
  { id: "sombras", mode: "gobierno", year: 1938, lon: 14, lat: 49, span: 4600 },
  { id: "africa", mode: "imperios", year: 1960, lon: 12, lat: 8, span: 7600 },
  { id: "techo", mode: "terreno", year: 0, place: "BTN", lon: 90.4, lat: 27.5, span: 1100 },
] as const satisfies Moment[]

type Source = [name: string, url: string]
const basemaps: Source = [
  same("Historical Basemaps · GPL 3.0"),
  "https://github.com/aourednik/historical-basemaps",
]
const cshapes: Source = [same("CShapes 2.0 · CC BY-NC-SA 4.0"), "https://icr.ethz.ch/data/cshapes/"]
const vdem: Source = [same("V-Dem 16 · CC BY-SA 4.0"), "https://doi.org/10.23696/vdemds26"]
const maddison: Source = [same("Maddison 2023 · CC BY 4.0"), "https://doi.org/10.1111/joes.12618"]
const factbook: Source = [same("The World Factbook"), "https://github.com/factbook/factbook.json"]
const wikipedia: Source = [
  t("Wikipedia, enlazada en cada ficha", "Wikipedia, linked from each card"),
  "https://en.wikipedia.org/wiki/Lists_of_state_leaders_by_century",
]
export const origins: Record<Mode, Source[]> = {
  reinos: [basemaps],
  imperios: [cshapes, basemaps],
  gobierno: [vdem, basemaps],
  fe: [wikipedia, factbook, basemaps],
  casas: [wikipedia, basemaps],
  riqueza: [maddison, basemaps],
  poblacion: [maddison, basemaps],
  terreno: [[same("NOAA ETOPO 2022"), "https://www.ncei.noaa.gov/products/etopo-global-relief-model"]],
}
