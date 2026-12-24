import type { Atlas } from "../atlas.ts"
import { t } from "../i18n.ts"
import { Track, borderTrack, smoothTrack } from "./track.ts"

/** One dated place under a flight. Its text lives in prose.es.ts and prose.en.ts. */
export type Milestone = { id: string; lon: number; lat: number }
export type Prose = Record<string, Record<string, Note>>
/** Date or figure, name of the place, what happened, and who says so. */
export type Note = { when: string; place: string; text: string; source: string; link: string }

type Way = [lon: number, lat: number, clearance: number][]
type River = { from: [number, number]; to: [number, number]; clearance: number; radius: number }
export type Route = {
  id: string
  title: string
  line: string
  pair: string
  hour: number
  way: Way | River
  milestones: Milestone[]
}

/** Clearances are kilometres above the highest ground just ahead. */
export const routes: Route[] = [
  {
    id: "cervino",
    title: t("El Cervino y el hielo que mueve la raya", "The Matterhorn and the ice that moves the line"),
    line: t(
      "Rodea la cumbre y sigue una frontera que cambia porque el glaciar se funde.",
      "Circle the summit and follow a border that shifts because its glacier is melting.",
    ),
    pair: "CHE-ITA",
    hour: 9.2,
    way: [
      [7.755, 46.034, 0.5],
      [7.735, 46.004, 0.42],
      [7.702, 45.993, 0.35],
      [7.668, 45.989, 0.3],
      [7.638, 45.985, 0.22],
      [7.627, 45.973, 0.22],
      [7.643, 45.961, 0.25],
      [7.678, 45.949, 0.25],
      [7.7075, 45.935, 0.18],
      [7.732, 45.929, 0.22],
      [7.752, 45.94, 0.2],
      [7.782, 45.957, 0.25],
      [7.817, 45.962, 0.3],
      [7.846, 45.95, 0.35],
      [7.862, 45.936, 0.3],
    ],
    milestones: [
      { id: "cumbre", lon: 7.6586, lat: 45.9763 },
      { id: "carrel", lon: 7.651, lat: 45.9718 },
      { id: "testa-grigia", lon: 7.7075, lat: 45.9345 },
      { id: "gorner", lon: 7.8, lat: 45.963 },
    ],
  },
  {
    id: "monte-perdido",
    title: t("La puerta de Roldán", "Roland’s gateway"),
    line: t(
      "Cruza el Pirineo por una brecha de la cresta y baja al cañón de Ordesa.",
      "Cross the Pyrenees through a gap in the crest and drop into the Ordesa canyon.",
    ),
    pair: "ESP-FRA",
    hour: 16.4,
    way: [
      [-0.008, 42.762, 0.35],
      [-0.01, 42.735, 0.28],
      [-0.008, 42.712, 0.24],
      [-0.02, 42.701, 0.2],
      [-0.0336, 42.6908, 0.12],
      [-0.044, 42.672, 0.2],
      [-0.045, 42.654, 0.18],
      [-0.025, 42.643, 0.14],
      [0.0, 42.641, 0.14],
      [0.018, 42.65, 0.16],
      [0.03, 42.668, 0.2],
      [0.0345, 42.677, 0.16],
      [0.05, 42.669, 0.2],
      [0.055, 42.645, 0.16],
      [0.051, 42.62, 0.16],
      [0.052, 42.595, 0.2],
    ],
    milestones: [
      { id: "gavarnie", lon: -0.008, lat: 42.697 },
      { id: "brecha", lon: -0.0336, lat: 42.6908 },
      { id: "ordesa", lon: -0.012, lat: 42.643 },
      { id: "monte-perdido", lon: 0.0342, lat: 42.6756 },
    ],
  },
  {
    id: "arribes",
    title: t("El Duero encajonado", "The walled-in Douro"),
    line: t(
      "Vuela entre las paredes que España y Portugal se repartieron para hacer electricidad.",
      "Fly between the walls that Spain and Portugal shared out to make electricity.",
    ),
    pair: "ESP-PRT",
    hour: 17,
    way: { from: [-6.535, 41.281], to: [-6.796, 41.118], clearance: 0.13, radius: 0.5 },
    milestones: [
      { id: "zamora", lon: -6.575, lat: 41.248 },
      { id: "reparto", lon: -6.648, lat: 41.248 },
      { id: "presa", lon: -6.6856, lat: 41.2117 },
      { id: "mazouco", lon: -6.765, lat: 41.15 },
    ],
  },
  {
    id: "santa-elena",
    title: t("El cañón que nadie quiso medir", "The canyon nobody would measure"),
    line: t(
      "Un pasillo de roca de 450 metros, con México a un lado y Estados Unidos al otro.",
      "A corridor of rock 450 metres deep, with Mexico on one side and the United States on the other.",
    ),
    pair: "MEX-USA",
    hour: 8.6,
    way: { from: [-103.782, 29.252], to: [-103.575, 29.156], clearance: 0.13, radius: 0.35 },
    milestones: [
      { id: "rodeo", lon: -103.752, lat: 29.226 },
      { id: "hill", lon: -103.715, lat: 29.181 },
      { id: "cauce", lon: -103.667, lat: 29.17 },
      { id: "boca", lon: -103.613, lat: 29.165 },
    ],
  },
  {
    id: "iguazu",
    title: t("Hasta la Garganta del Diablo", "Up to the Devil’s Throat"),
    line: t(
      "Remonta el río desde el punto donde se tocan tres países hasta las cataratas.",
      "Follow the river upstream from the point where three countries meet to the falls.",
    ),
    pair: "ARG-BRA",
    hour: 9.5,
    way: { from: [-54.592, -25.594], to: [-54.405, -25.65], clearance: 0.12, radius: 0.5 },
    milestones: [
      { id: "triple", lon: -54.59, lat: -25.594 },
      { id: "mojones", lon: -54.52, lat: -25.628 },
      { id: "cabeza-de-vaca", lon: -54.465, lat: -25.643 },
      { id: "garganta", lon: -54.4367, lat: -25.6953 },
    ],
  },
  {
    id: "wadi-rum",
    title: t("El desierto que cambió de dueño", "The desert that changed hands"),
    line: t(
      "Pasa entre torres de arenisca hasta una línea recta que dos reinos movieron en 1965.",
      "Weave between sandstone towers to a straight line that two kingdoms moved in 1965.",
    ),
    pair: "JOR-SAU",
    hour: 16.8,
    way: [
      [35.452, 29.51, 0.25],
      [35.446, 29.48, 0.16],
      [35.432, 29.45, 0.16],
      [35.437, 29.42, 0.18],
      [35.42, 29.395, 0.16],
      [35.418, 29.365, 0.16],
      [35.421, 29.335, 0.2],
      [35.4315, 29.311, 0.2],
      [35.437, 29.294, 0.2],
      [35.425, 29.284, 0.2],
      [35.395, 29.291, 0.16],
      [35.355, 29.3, 0.14],
      [35.315, 29.308, 0.14],
    ],
    milestones: [
      { id: "grabados", lon: 35.437, lat: 29.465 },
      { id: "lawrence", lon: 35.428, lat: 29.405 },
      { id: "umm-ad-dami", lon: 35.4326, lat: 29.3077 },
      { id: "trueque", lon: 35.39, lat: 29.292 },
    ],
  },
  {
    id: "fitz-roy",
    title: t("La frontera que falta", "The missing border"),
    line: t(
      "Pasa junto al Fitz Roy y sal al hielo donde Argentina y Chile aún no han trazado la línea.",
      "Pass Fitz Roy and come out over the ice where Argentina and Chile have yet to draw the line.",
    ),
    pair: "ARG-CHL",
    hour: 9,
    way: [
      [-72.905, -49.325, 0.4],
      [-72.945, -49.312, 0.32],
      [-72.985, -49.297, 0.28],
      [-73.02, -49.284, 0.26],
      [-73.048, -49.2705, 0.22],
      [-73.075, -49.262, 0.22],
      [-73.105, -49.27, 0.24],
      [-73.14, -49.285, 0.24],
      [-73.165, -49.31, 0.2],
      [-73.165, -49.345, 0.18],
      [-73.15, -49.375, 0.2],
    ],
    milestones: [
      { id: "chalten", lon: -73.0433, lat: -49.2713 },
      { id: "acuerdo", lon: -73.11, lat: -49.272 },
      { id: "hielo", lon: -73.165, lat: -49.32 },
    ],
  },
  {
    id: "victoria",
    title: t("El humo que truena", "The smoke that thunders"),
    line: t(
      "Baja por el Zambeze, salta la catarata y zigzaguea por las gargantas que dejó atrás.",
      "Follow the Zambezi over the falls and zigzag through the gorges they left behind.",
    ),
    pair: "ZMB-ZWE",
    hour: 8.4,
    way: { from: [25.8, -17.88], to: [25.955, -17.998], clearance: 0.12, radius: 0.32 },
    milestones: [
      { id: "livingstone", lon: 25.846, lat: -17.905 },
      { id: "catarata", lon: 25.8565, lat: -17.9244 },
      { id: "puente", lon: 25.8571, lat: -17.9284 },
      { id: "gargantas", lon: 25.8575, lat: -17.965 },
    ],
  },
  {
    id: "everest",
    title: t("La cima compartida", "The shared summit"),
    line: t(
      "Sube desde el glaciar de Khumbu y cruza de Nepal a China por el techo del mundo.",
      "Climb from the Khumbu glacier and cross from Nepal to China over the roof of the world.",
    ),
    pair: "CHN-NPL",
    hour: 8.2,
    way: [
      [86.822, 27.955, 0.6],
      [86.84, 27.978, 0.5],
      [86.866, 27.984, 0.4],
      [86.895, 27.976, 0.35],
      [86.918, 27.974, 0.3],
      [86.932, 27.9765, 0.25],
      [86.9335, 27.987, 0.22],
      [86.925, 27.9955, 0.25],
      [86.905, 28.004, 0.35],
      [86.88, 28.012, 0.4],
      [86.862, 28.032, 0.4],
      [86.852, 28.062, 0.4],
    ],
    milestones: [
      { id: "collado", lon: 86.9295, lat: 27.973 },
      { id: "cumbre", lon: 86.925, lat: 27.9881 },
      { id: "medida", lon: 86.907, lat: 28.003 },
      { id: "tratado", lon: 86.862, lat: 28.03 },
    ],
  },
]

export const routeById = new Map(routes.map((r) => [r.id, r]))

export function trackOf({ way, pair }: Route, atlas: Atlas): Track {
  if (Array.isArray(way))
    return smoothTrack(
      way.map(([lon, lat, clearance]) => ({ lon, lat, clearance })),
      0.9,
    )
  const place = ([lon, lat]: [number, number]) => ({ lon, lat })
  return borderTrack(atlas.borders[pair], way.clearance, way.radius, place(way.from), place(way.to)).track
}

/** Loads only the language on the page. */
export const fetchProse = async (): Promise<Prose> =>
  t(
    () => import("./prose.es.ts").then((m) => m.prose),
    () => import("./prose.en.ts").then((m) => m.prose),
  )()
