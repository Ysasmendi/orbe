import type { Scene } from "./stories/model.ts"
import { mapId, epochById } from "./epochs.ts"
import type { Epoch } from "./epochs.ts"
import { unpackAreas } from "./atlas.ts"
import type { Areas } from "./atlas.ts"
import { angular, decode, framePaths, R } from "./geo.ts"
import type { Place, Point, Position } from "./geo.ts"

export const groups = {
  battle: {
    label: "Grandes batallas",
    one: "Historia militar",
    color: "#ffd48a",
    source: "Lectura histórica",
    about:
      "Selección de combates y campañas. Los puntos aproximan los escenarios, que a veces se extendieron cientos de kilómetros.",
  },
  active: {
    label: "Volcanes activos",
    one: "Volcanismo del Holoceno",
    color: "#ff8261",
    source: "Smithsonian · GVP",
    about:
      "Centros con una erupción observada o datada en el Holoceno según el Smithsonian. Pueden estar en reposo. El catálogo no indica alertas en tiempo real.",
  },
  extinct: {
    label: "Volcanes extintos",
    one: "Volcán extinto",
    color: "#adcfec",
    source: "Más sobre el lugar",
    about:
      "Selección de antiguos edificios volcánicos, incluidos restos erosionados. Puede seguir habiendo otros volcanes activos en la misma región.",
  },
  fault: {
    label: "Fallas geológicas",
    one: "Traza de falla",
    color: "#ffad80",
    source: "GEM · Base de fallas activas",
    about:
      "Trazas de la base de fallas activas de GEM. Su cobertura y precisión varían por región. Las líneas representan fallas cartografiadas, sin estimar el riesgo sísmico.",
  },
  impact: {
    label: "Grandes impactos",
    one: "Impacto meteorítico",
    color: "#cfa9ff",
    source: "Sobre la estructura",
    about:
      "Grandes estructuras de impacto. El tamaño indica el diámetro cartografiado de la estructura. La erosión y los sedimentos pueden ocultarla. Ma significa millones de años.",
  },
  quake: {
    label: "Grandes terremotos",
    one: "Epicentro sísmico",
    color: "#5ce1d8",
    source: "USGS · ComCat",
    about:
      "Epicentros de magnitud 7,8 o superior, entre 1900 y 2025 según el catálogo USGS. Fechas en UTC. Las localizaciones más antiguas tienen mayor incertidumbre.",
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
import { fetchNames } from "./time/names.ts"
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
  Normal: "Normal",
  Reverse: "Inversa",
  Dextral: "Dextral",
  Sinistral: "Sinistral",
  "Strike-Slip": "De desgarre",
  "Blind Thrust": "Cabalgamiento ciego",
  Subduction_Thrust: "Cabalgamiento de subducción",
  Dextral_Transform: "Transformante dextral",
  Sinistral_Transform: "Transformante sinistral",
  "Reverse-Strike-Slip": "Inversa con desgarre",
  "Normal-Strike-Slip": "Normal con desgarre",
  "Dextral-Reverse": "Dextral inversa",
  "Dextral-Normal": "Dextral normal",
  "Sinistral-Reverse": "Sinistral inversa",
  "Sinistral-Normal": "Sinistral normal",
  "Reverse-Dextral": "Inversa dextral",
  "Reverse-Sinistral": "Inversa sinistral",
  "Normal-Dextral": "Normal dextral",
  "Normal-Sinistral": "Normal sinistral",
  "Dextral-Oblique": "Dextral oblicua",
}
export type FaultRow = [number, string, string, string, string]
export function unpackFaults(raw: FaultRow[]): Discovery[] {
  return raw.map(([n, name, kind, region, line]) => {
    const t = trace(line)
    const badge = slips[kind] ?? "Movimiento sin clasificar"
    return {
      id: "gem-" + n,
      group: "fault",
      title: name || "Falla sin nombre",
      region,
      badge,
      trace: t,
      lon: t.lon,
      lat: t.lat,
      span: Math.max(14, t.span * 1.14),
      url: "https://github.com/GEMScienceTools/gem-global-active-faults",
      facts: [
        [
          "Longitud del tramo",
          "≈ " + t.length.toLocaleString("es-ES", { maximumSignificantDigits: 3 }) + " km",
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
async function load<T>(name: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch("./layers/" + name + ".json", { signal })
  if (!res.ok) throw new Error("No se pudo leer la capa")
  return res.json()
}
const catalogue = new Map<Group, Promise<Discovery[]>>()
export function collection(group: Group) {
  let pending = catalogue.get(group)
  if (!pending) {
    pending = (
      group === "fault" ? load<FaultRow[]>("faults").then(unpackFaults) : load<Discovery[]>(group)
    ).catch((error) => {
      catalogue.delete(group)
      throw error
    })
    catalogue.set(group, pending)
  }
  return pending
}
// Cache only completed maps. A scrub across several centuries can leave
// an aborted request for the same year the reader eventually returns to.
const maps = new Map<string, Snapshot>()
/** A map that has already arrived. */
export const peek = (epoch: Epoch) => maps.get(mapId(epoch))
export async function snapshot(epoch: Epoch, signal?: AbortSignal) {
  const id = mapId(epoch)
  if (!epochById.has(id) || !epoch.year) throw new Error("Fecha desconocida")
  let map = maps.get(id)
  if (!map) {
    const [raw] = await Promise.all([
      load<Parameters<typeof unpackTime>[1]>("time-" + id, signal),
      fetchNames(),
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
