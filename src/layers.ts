import { unpackAreas } from "./atlas.ts"
import type { Areas } from "./atlas.ts"
import { angular, decode, framePaths, R } from "./geo.ts"
import type { Place, Point } from "./geo.ts"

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
export type Epoch = { year: number; name: string; story: string }
export const epochs: Epoch[] = [
  {
    year: 1815,
    name: "El mundo de Viena",
    story:
      "Tras las guerras napoleónicas, Austria vuelve al norte de Italia. En América se disputan las antiguas jurisdicciones de la monarquía española.",
  },
  {
    year: 1871,
    name: "Nuevas uniones",
    story:
      "Italia acaba de incorporar Roma y se proclama el Imperio alemán. En África conviven reinos, confederaciones y enclaves coloniales.",
  },
  {
    year: 1900,
    name: "Imperios y colonias",
    story:
      "El reparto colonial ha transformado África. En el océano Índico, el Raj británico todavía reúne territorios de las actuales India, Pakistán y Bangladés.",
  },
  {
    year: 1914,
    name: "Antes de la Gran Guerra",
    story:
      "El 1 de junio aún existen los imperios austrohúngaro, ruso y otomano. Sigue el Danubio y busca Bosnia para situar el comienzo de la crisis.",
  },
  {
    year: 1919,
    name: "Después del armisticio",
    story:
      "Austria y Hungría aparecen separadas y surge Checoslovaquia. Varias fronteras de Europa oriental siguen en negociación o en disputa.",
  },
  {
    year: 1938,
    name: "La Europa de Múnich",
    story:
      "Alemania se ha anexionado Austria y los Sudetes. Compara los contornos de Checoslovaquia y Polonia con el siguiente mapa.",
  },
  {
    year: 1945,
    name: "Un continente dividido",
    story:
      "Polonia se desplaza al oeste y Alemania queda bajo ocupación. En Asia, Corea ha salido del dominio japonés. Los ajustes continuarán durante años.",
  },
  {
    year: 1960,
    name: "El año de África",
    story:
      "Diecisiete países africanos alcanzan la independencia en un solo año. Muchos conservan los antiguos límites administrativos de las colonias.",
  },
  {
    year: 1975,
    name: "El fin del imperio portugués",
    story:
      "Angola y Mozambique se independizan. En el sur de Asia, el antiguo Pakistán Oriental ya aparece como Bangladés.",
  },
  {
    year: 1989,
    name: "Cae el Muro",
    story:
      "El Muro de Berlín se ha abierto. Aún hay dos Alemanias y la Unión Soviética se extiende hasta el Pacífico.",
  },
  {
    year: 1991,
    name: "La disolución soviética",
    story:
      "Quince repúblicas sustituyen a la Unión Soviética. En los Balcanes comienza la desintegración de Yugoslavia y su reconocimiento internacional llegará por etapas.",
  },
  {
    year: 2000,
    name: "El cambio de milenio",
    story:
      "Chequia y Eslovaquia llevan siete años separadas. Al sur del mar Rojo, Eritrea ya es independiente y Etiopía ha perdido su salida al mar.",
  },
  {
    year: 2012,
    name: "Dos Sudanes",
    story:
      "Sudán del Sur ha accedido a la independencia. En el archipiélago malayo, Timor Oriental lleva una década como Estado soberano.",
  },
  {
    year: 2019,
    name: "Último corte de CShapes",
    story:
      "Este mapa recoge la situación que codifica CShapes hasta el 31 de diciembre de 2019. Algunas diferencias con el atlas actual se deben a la escala y a los criterios cartográficos.",
  },
  {
    year: 0,
    name: "Fronteras actuales",
    story: "Vuelve al atlas de trazados y orígenes para explorar las historias de cada frontera.",
  },
]
export const epochByYear = new Map(epochs.map((e) => [e.year, e]))
export const closestEpoch = (year: number) =>
  year < 1815
    ? undefined
    : epochs.slice(0, -1).reduce((a, b) => (Math.abs(b.year - year) < Math.abs(a.year - year) ? b : a))
export type Snapshot = { year: number; areas: Areas; borders: Trace[] }
export type Overlay = {
  points: Discovery[]
  faults: Discovery[]
  epoch?: Epoch
  snapshot?: Snapshot
  compare: boolean
  selected?: Discovery
  territory?: string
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
async function load<T>(name: string): Promise<T> {
  const res = await fetch("./layers/" + name + ".json")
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
const maps = new Map<number, Promise<Snapshot>>()
export function snapshot(year: number) {
  if (!epochByYear.has(year) || !year) throw new Error("Fecha desconocida")
  let pending = maps.get(year)
  if (!pending) {
    if (maps.size >= 4) maps.delete(maps.keys().next().value!)
    pending = load<Parameters<typeof unpackTime>[1]>("time-" + year)
      .then((raw) => unpackTime(year, raw))
      .catch((error) => {
        maps.delete(year)
        throw error
      })
    maps.set(year, pending)
  }
  return pending
}
export function planetLink(item: Discovery) {
  return "#capa/" + item.group + "/" + item.id
}
