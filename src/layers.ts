import { english, locale, localized, same, t } from "./i18n.ts"
import type { Scene } from "./stories/model.ts"
import { mapId, epochById } from "./epochs.ts"
import type { Epoch } from "./epochs.ts"
import { unpackAreas } from "./atlas.ts"
import type { Areas } from "./atlas.ts"
import { angular, decode, framePaths, R } from "./geo.ts"
import type { Place, Point, Position } from "./geo.ts"

export const groups = {
  battle: {
    label: t("Grandes batallas", "Great battles"),
    one: t("Historia militar", "Military history"),
    color: "#ffd48a",
    source: t("Lectura histórica", "Read the history"),
    about: t(
      "Selección de combates y campañas. Los puntos aproximan los escenarios, que a veces se extendieron cientos de kilómetros.",
      "A selection of battles and campaigns. The dots mark approximate locations. Some of these battlefields stretched for hundreds of kilometres.",
    ),
  },
  active: {
    label: t("Volcanes activos", "Active volcanoes"),
    one: t("Volcanismo del Holoceno", "Holocene volcanism"),
    color: "#ff8261",
    source: same("Smithsonian · GVP"),
    about: t(
      "Centros con una erupción observada o datada en el Holoceno según el Smithsonian. Pueden estar en reposo. El catálogo no indica alertas en tiempo real.",
      "Volcanoes with an eruption observed or dated within the Holocene, according to the Smithsonian. They may be dormant. The catalogue does not give real-time alerts.",
    ),
  },
  extinct: {
    label: t("Volcanes extintos", "Extinct volcanoes"),
    one: t("Volcán extinto", "Extinct volcano"),
    color: "#adcfec",
    source: t("Más sobre el lugar", "More about this place"),
    about: t(
      "Selección de antiguos edificios volcánicos, incluidos restos erosionados. Puede seguir habiendo otros volcanes activos en la misma región.",
      "A selection of old volcanoes, including their eroded remains. Other volcanoes in the same region may still be active.",
    ),
  },
  fault: {
    label: t("Fallas geológicas", "Geological faults"),
    one: t("Traza de falla", "Fault trace"),
    color: "#ffad80",
    source: t("GEM · Base de fallas activas", "GEM · Active faults database"),
    about: t(
      "Trazas de la base de fallas activas de GEM. Su cobertura y precisión varían por región. Las líneas representan fallas cartografiadas, sin estimar el riesgo sísmico.",
      "Traces from the GEM active faults database. Coverage and precision vary by region. The lines show mapped faults and do not estimate earthquake risk.",
    ),
  },
  impact: {
    label: t("Grandes impactos", "Great impacts"),
    one: t("Impacto meteorítico", "Meteorite impact"),
    color: "#cfa9ff",
    source: t("Sobre la estructura", "About the structure"),
    about: t(
      "Grandes estructuras de impacto. El tamaño indica el diámetro cartografiado de la estructura. La erosión y los sedimentos pueden ocultarla. Ma significa millones de años.",
      "Large impact structures. The size shows the mapped diameter of the structure, which erosion and sediment may hide. Ma means millions of years.",
    ),
  },
  quake: {
    label: t("Grandes terremotos", "Great earthquakes"),
    one: t("Epicentro sísmico", "Earthquake epicentre"),
    color: "#5ce1d8",
    source: "USGS · ComCat",
    about: t(
      "Epicentros de magnitud 7,8 o superior, entre 1900 y 2025 según el catálogo USGS. Fechas en UTC. Las localizaciones más antiguas tienen mayor incertidumbre.",
      "Epicentres of magnitude 7.8 or above between 1900 and 2025, from the USGS catalogue. Dates in UTC. The oldest locations are the least certain.",
    ),
  },
} as const
export type Group = keyof typeof groups
export const groupKeys = Object.keys(groups) as Group[]
export type Trace = Place & { points: Point[]; length: number }
export type Discovery = Place & {
  id: string
  group: Group
  title: string
  region: string
  badge: string
  note?: string
  facts?: [string, string][]
  year?: number
  url: string
  trace?: Trace
}
export { closestEpoch, epochs, epochByYear } from "./epochs.ts"
export type { Epoch } from "./epochs.ts"
export type Snapshot = { year: number; regional?: true; areas: Areas; borders: Trace[] }
export type Overlay = {
  points: Discovery[]
  faults: Discovery[]
  epoch?: Epoch
  scene?: Scene
  snapshot?: Snapshot
  compare: boolean
  selected?: Discovery
  territory?: string
  /** A place that another page of the atlas has sent the reader to. */
  pin?: Position & { date: string; name: string }
}

function trace(encoded: string): Trace {
  const points = decode(encoded)
  let length = 0
  for (let i = 1; i < points.length; i++) {
    const [lon, lat] = points[i],
      [x, y] = points[i - 1]
    length += R * angular({ lon, lat }, { lon: x, lat: y })
  }
  return { ...framePaths([points]), points, length }
}

const slips: Record<string, string> = {
  Normal: same("Normal"),
  Reverse: t("Inversa", "Reverse"),
  Dextral: same("Dextral"),
  Sinistral: same("Sinistral"),
  "Strike-Slip": t("De desgarre", "Strike-slip"),
  "Blind Thrust": t("Cabalgamiento ciego", "Blind thrust"),
  Subduction_Thrust: t("Cabalgamiento de subducción", "Subduction thrust"),
  Dextral_Transform: t("Transformante dextral", "Dextral transform"),
  Sinistral_Transform: t("Transformante sinistral", "Sinistral transform"),
  "Reverse-Strike-Slip": t("Inversa con desgarre", "Reverse strike-slip"),
  "Normal-Strike-Slip": t("Normal con desgarre", "Normal strike-slip"),
  "Dextral-Reverse": t("Dextral inversa", "Dextral reverse"),
  "Dextral-Normal": same("Dextral normal"),
  "Sinistral-Reverse": t("Sinistral inversa", "Sinistral reverse"),
  "Sinistral-Normal": same("Sinistral normal"),
  "Reverse-Dextral": t("Inversa dextral", "Reverse dextral"),
  "Reverse-Sinistral": t("Inversa sinistral", "Reverse sinistral"),
  "Normal-Dextral": same("Normal dextral"),
  "Normal-Sinistral": same("Normal sinistral"),
  "Dextral-Oblique": t("Dextral oblicua", "Dextral oblique"),
}
export const unnamed = t("Falla sin nombre", "Unnamed fault")
export type FaultRow = [number, string, string, string, string]
export function unpackFaults(raw: FaultRow[]): Discovery[] {
  return raw.map(([n, name, kind, region, line]) => {
    const path = trace(line)
    const badge = slips[kind] ?? t("Movimiento sin clasificar", "Unclassified movement")
    return {
      id: "gem-" + n,
      group: "fault",
      title: name || unnamed,
      region,
      badge,
      trace: path,
      lon: path.lon,
      lat: path.lat,
      span: Math.max(14, path.span * 1.14),
      url: "https://github.com/GEMScienceTools/gem-global-active-faults",
      facts: [
        [
          t("Longitud del tramo", "Length of this trace"),
          "≈ " + path.length.toLocaleString(locale, { maximumSignificantDigits: 3 }) + " km",
        ],
      ],
    }
  })
}
export function unpackTime(
  year: number,
  raw: { areas: Record<string, string[][]>; borders: string[] },
): Snapshot {
  return { year, areas: unpackAreas(raw.areas), borders: raw.borders.map(trace) }
}
async function load<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(path, { signal })
  if (!res.ok) throw new Error("No se pudo leer la capa")
  return res.json()
}
const catalogue = new Map<Group, Promise<Discovery[]>>()
export function collection(group: Group) {
  let pending = catalogue.get(group)
  if (!pending) {
    pending = (
      group === "fault"
        ? load<FaultRow[]>("./layers/faults.json").then(unpackFaults)
        : load<Discovery[]>(localized("./layers/" + group + ".json"))
    ).catch((error) => {
      catalogue.delete(group)
      throw error
    })
    catalogue.set(group, pending)
  }
  return pending
}
// The areas of the old maps keep one name in the files, which stories and
// links use to find them. English names are a separate, optional list.
let territories: Record<string, string> = {}
let dictionary: Promise<void> | undefined
const loadTerritories = () =>
  (dictionary ??= load<typeof territories>("./layers/en/territories.json")
    .then((names) => {
      territories = names
    })
    .catch(() => {
      dictionary = undefined
    }))
export const territoryName = (name: string) => territories[name] ?? name

// Cache only completed maps. A scrub across several centuries can leave
// an aborted request for the same year the reader eventually returns to.
const maps = new Map<string, Snapshot>()
export async function snapshot(epoch: Epoch, signal?: AbortSignal) {
  const id = mapId(epoch)
  if (!epochById.has(id) || !epoch.year) throw new Error("Fecha desconocida")
  let map = maps.get(id)
  if (!map) {
    const [raw] = await Promise.all([
      load<Parameters<typeof unpackTime>[1]>("./layers/time-" + id + ".json", signal),
      english ? loadTerritories() : undefined,
    ])
    if (signal?.aborted) throw signal.reason
    map = { ...unpackTime(epoch.year, raw), regional: epoch.regional }
  }
  maps.delete(id)
  if (maps.size >= 4) maps.delete(maps.keys().next().value!)
  maps.set(id, map)
  return map
}
export function planetLink(item: Discovery) {
  return "#capa/" + item.group + "/" + item.id
}
