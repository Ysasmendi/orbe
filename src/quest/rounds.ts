import { t, same } from "../i18n.ts"
import type { Atlas, Border } from "../atlas.ts"
import { epochs } from "../epochs.ts"
import { framePaths, mix, wrap } from "../geo.ts"
import type { Position } from "../geo.ts"
import { lengths, routeOf } from "../trace.ts"

/** Three ways of losing your bearings: in space, on the ground, in time. */
export type Kind = "place" | "lines" | "year"
export type Round =
  { kind: "place" | "lines"; pair: string; variant: number } | { kind: "year"; year: number; variant: number }

export const kinds: Record<Kind, { name: string; rule: string }> = {
  place: {
    name: t("Frontera sin nombre", "Border without a name"),
    rule: t(
      "Te dejan junto a una frontera sin rótulos. Lee el terreno, gasta víveres en pistas y clava tu bandera en el globo. Después, averigua por qué la línea va por ahí.",
      "You are left beside a border with no labels. Read the land, spend supplies on clues and plant your flag on the globe. Then work out why the line runs there.",
    ),
  },
  lines: {
    name: t("Tres líneas", "Three lines"),
    rule: t(
      "Tres trazados separan dos países, pero solo uno existe. Busca el río, la cresta o la regla que lo sostiene.",
      "Three lines separate two countries, but only one exists. Look for the river, the ridge or the ruler that holds it up.",
    ),
  },
  year: {
    name: t("Mapa sin fecha", "Map without a date"),
    rule: t(
      "Estás en otro siglo. Mira cómo se repartía el mundo y mueve el reloj hasta el año del mapa.",
      "You are in another century. See how the world was divided and move the clock to the year of the map.",
    ),
  },
}

/** How well known each country is to someone who reads Spanish or English. This is an
 * editorial guess, used only to order the rounds from easy to hard. */
const famous = new Set(
  "ESP FRA PRT ITA DEU GBR CHE AUT USA MEX CAN BRA ARG CHL PER CHN IND RUS EGY MAR TUR GRC NOR SWE KOR PRK POL BEL NLD NPL".split(
    " ",
  ),
)
const familiar = new Set(
  "COL VEN ECU BOL PRY URY CUB PAN GTM CRI NIC HND DOM HTI FIN UKR IRL HUN CZE SVK ROU BGR HRV SRB DNK AND LUX IRN IRQ ISR JOR SYR LBN SAU PAK AFG MNG KAZ VNM THA KHM LAO MMR IDN PNG MYS DZA TUN LBY SDN ETH KEN TZA ZAF NAM NGA SEN COD SAH MLI MRT BGD".split(
    " ",
  ),
)
const fame = (code: string) => (famous.has(code) ? 1 : familiar.has(code) ? 2 : 3)
/** From 1, two famous neighbours, to 5. */
export const levelOf = ({ a, b }: Border) => Math.max(1, Math.min(5, fame(a.code) + fame(b.code) - 1))

// Bases, buffer zones and islets are in the atlas, but they aren't a line
// that somebody could recognise from the ground.
const special = new Set("ESB CYN CNM USG WSB KAS KAB BRI GRL HKG MAC GIB SXM MAF VAT MCO".split(" "))
export const kmOf = (border: Border) => border.sections.reduce((sum, s) => sum + s.km, 0)
const cache = new WeakMap<Atlas, Border[]>()
/** Every border that can be recovered in the game, in a stable order. */
export function playable(atlas: Atlas) {
  let list = cache.get(atlas)
  if (!list) {
    list = Object.values(atlas.borders)
      .filter((b) => !special.has(b.a.code) && !special.has(b.b.code) && kmOf(b) >= 35)
      .sort((x, y) => (x.pair < y.pair ? -1 : 1))
    cache.set(atlas, list)
  }
  return list
}
const drawable = new WeakMap<Border, boolean>()
/** «Tres líneas» needs one stroke between two ends that fits on a screen. */
export function hasLines(border: Border) {
  let yes = drawable.get(border)
  if (yes === undefined) {
    const km = kmOf(border)
    yes = km > 90 && km < 3400 && !!routeOf(border)
    drawable.set(border, yes)
  }
  return yes
}
export const years = epochs.filter((e) => e.year !== 0).map((e) => e.year)
const easyYears = [1492, 1815, 1914, 1938, 1945, 1960, 1989, 1991, 2012]
const hardYears = years.filter((y) => !easyYears.includes(y))

/** What each level gives and takes away. */
export function terms(level: number) {
  const i = Math.max(1, Math.min(5, level)) - 1
  return {
    supplies: [12, 11, 10, 9, 8][i],
    range: [1050, 820, 640, 500, 400][i],
  }
}

/** Where along the border the visitor is dropped. Variants use different
 * places, so that a border can come back without being the same round. */
export function dropPoint(border: Border, variant: number): Position {
  const share = [0.5, 0.24, 0.76][variant % 3]
  // An uncertain stretch would be a poor place to look for reasons.
  const firm = border.sections.filter((s) => s.status === "regular")
  const sections = firm.length ? firm : border.sections
  let left = share * sections.reduce((sum, s) => sum + s.km, 0)
  for (const { points, km } of sections) {
    if (left > km && points !== sections.at(-1)!.points) {
      left -= km
      continue
    }
    const at = lengths(points),
      goal = (Math.min(left, km) / Math.max(km, 0.001)) * at.at(-1)!
    const i = Math.max(
      1,
      at.findIndex((d) => d >= goal),
    )
    const part = (goal - at[i - 1]) / (at[i] - at[i - 1] || 1)
    const [x, y] = points[i - 1],
      [u, v] = points[i]
    return { lon: wrap(x + wrap(u - x) * part), lat: mix(y, v, part) }
  }
  return framePaths(sections.map((s) => s.points))
}

/** A small generator with a fixed sequence for each seed. */
export function chance(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let n = Math.imul(a ^ (a >>> 15), a | 1)
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61)
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296
  }
}
export function hash(text: string) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return h >>> 0
}
export function shuffled<T>(list: readonly T[], next: () => number): T[] {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

/** Days are counted on the visitor's calendar, not in UTC. */
export const today = (date = new Date()) =>
  Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 864e5)
export const dateOf = (day: number) => new Date(day * 864e5 + 432e5)

/** Walk through a shuffled list, one item per day, before repeating any. */
function turn<T>(list: T[], day: number, salt: string) {
  const lap = Math.floor(day / list.length)
  return shuffled(list, chance(hash(salt + lap)))[day % list.length]
}
/** The same five stages for everybody on a calendar day, from easy to hard. */
export function dailyRounds(atlas: Atlas, day: number): Round[] {
  const all = playable(atlas)
  const place = (levels: number[], salt: string): Round => ({
    kind: "place",
    pair: turn(
      all.filter((b) => levels.includes(levelOf(b))),
      day,
      salt,
    ).pair,
    variant: day % 3,
  })
  return [
    place([1, 2], "alba"),
    { kind: "lines", pair: turn(all.filter(hasLines), day, "linea").pair, variant: day % 4 },
    place([3], "camino"),
    { kind: "year", year: turn(day % 3 ? years : easyYears, day, "siglo"), variant: 0 },
    place([4, 5], "cumbre"),
  ]
}

export const regions = ["europa", "africa", "asia", "america"] as const
export type Region = (typeof regions)[number]
export const regionNames: Record<Region, string> = {
  europa: t("Europa", "Europe"),
  africa: t("África", "Africa"),
  asia: same("Asia"),
  america: t("América", "Americas"),
}
// The atlas names its regions in the language of its file.
const regionWords: Record<Region, RegExp> = {
  europa: /europ/i,
  africa: /[áa]frica/i,
  asia: /asia/i,
  america: /am[ée]rica/i,
}
export const inRegion = ({ a, b }: Border, region: Region) =>
  regionWords[region].test(a.region) || regionWords[region].test(b.region)

const pick = <T>(list: readonly T[], next: () => number) => list[Math.floor(next() * list.length)]
/** Prefer what the visitor has not recovered yet. */
export function freeRounds(
  atlas: Atlas,
  seed: number,
  { region, level, known }: { region?: Region; level: number; known: ReadonlySet<string> },
): Round[] {
  const next = chance(seed)
  const near = playable(atlas).filter((b) => !region || inRegion(b, region))
  const byLevel = (goal: number) => {
    for (let gap = 0; gap < 5; gap++) {
      const list = near.filter((b) => Math.abs(levelOf(b) - goal) <= gap)
      if (list.length >= 6) return list
    }
    return near
  }
  const used = new Set<string>()
  const border = (goal: number, lines = false) => {
    let list = byLevel(goal).filter((b) => !used.has(b.pair) && (!lines || hasLines(b)))
    if (!list.length) list = near.filter((b) => !used.has(b.pair) && (!lines || hasLines(b)))
    const fresh = list.filter((b) => !known.has(b.pair))
    const { pair } = pick(fresh.length ? fresh : list, next)
    used.add(pair)
    return pair
  }
  const goals = [level, level, level, level + 1].map((n) => Math.min(5, n))
  const places = goals.map((goal): Round => ({
    kind: "place",
    pair: border(goal),
    variant: Math.floor(next() * 3),
  }))
  const lines: Round = { kind: "lines", pair: border(level, true), variant: Math.floor(next() * 4) }
  // A single continent has no maps of its own, so it gets another landscape.
  const fourth: Round = region
    ? places[2]
    : { kind: "year", year: pick(level < 3 ? easyYears : hardYears, next), variant: 0 }
  return [places[0], lines, places[1], fourth, places[3]]
}

/** Stage n, from 0, of the expedition that only ends when you get lost. */
export function endlessRound(atlas: Atlas, seed: number, n: number): Round {
  const next = chance(hash(seed + ":" + n))
  const level = Math.min(5, 1 + Math.floor(n / 3))
  const kind: Kind = (["place", "lines", "place", "year"] as const)[n % 4]
  if (kind === "year")
    return { kind, year: pick(level < 3 ? easyYears : level < 5 ? years : hardYears, next), variant: 0 }
  const list = shuffled(
    playable(atlas).filter((b) => levelOf(b) === level && (kind === "place" || hasLines(b))),
    chance(hash(seed + kind + level)),
  )
  return { kind, pair: list[n % list.length].pair, variant: Math.floor(next() * 3) }
}

export type Campaign = {
  id: string
  name: string
  image: string
  text: string
  level: number
  /** Stars that open it. */
  needs: number
  rounds: Round[]
}
const at = (pair: string, variant = 0): Round => ({ kind: "place", pair, variant })
const of3 = (pair: string, variant = 0): Round => ({ kind: "lines", pair, variant })
const old = (year: number): Round => ({ kind: "year", year, variant: 0 })
export const campaigns: Campaign[] = [
  {
    id: "primeros-pasos",
    name: t("Primeros pasos", "First steps"),
    image: "pirineos",
    text: t("Cinco lugares para aprender a leer el terreno.", "Five places to learn how to read the land."),
    level: 1,
    needs: 0,
    rounds: [at("ESP-FRA"), of3("ESP-PRT", 1), at("CHN-NPL"), old(1914), at("MEX-USA", 1)],
  },
  {
    id: "agua",
    name: t("El agua que separa", "The water between"),
    image: "mekong",
    text: t(
      "Un río se ve desde lejos y se mueve cuando quiere. Mal vecino, buena frontera.",
      "You can see a river from afar, and it moves when it likes. A bad neighbour and a good border.",
    ),
    level: 2,
    needs: 0,
    rounds: [at("DEU-FRA", 1), at("LAO-THA"), of3("ARG-URY", 2), at("BGR-ROU"), at("CHN-RUS", 1)],
  },
  {
    id: "cumbres",
    name: t("Por la cresta", "Along the ridge"),
    image: "andes",
    text: t(
      "Donde el agua duda hacia qué lado caer, alguien puso un límite.",
      "Where water hesitates over which way to fall, somebody set a limit.",
    ),
    level: 2,
    needs: 2,
    rounds: [at("ARG-CHL", 1), of3("FRA-ITA", 1), at("GEO-RUS"), at("NOR-SWE"), at("CHN-IND", 1)],
  },
  {
    id: "regla",
    name: t("Con regla y sin mapa", "With a ruler and no map"),
    image: "sahara",
    text: t(
      "Rectas trazadas en despachos muy lejanos sobre tierras que nadie había medido.",
      "Straight lines ruled in distant offices over land that nobody had measured.",
    ),
    level: 2,
    needs: 4,
    rounds: [at("EGY-SDN"), at("CAN-USA", 1), at("IDN-PNG"), of3("DZA-MLI", 2), at("LBY-TCD")],
  },
  {
    id: "relojes",
    name: t("Relojes parados", "Stopped clocks"),
    image: "bosforo",
    text: t(
      "Cinco mapas del mundo a los que alguien ha borrado la fecha.",
      "Five maps of the world whose dates have been rubbed out.",
    ),
    level: 2,
    needs: 6,
    rounds: [old(1938), old(1989), old(1815), old(1492), old(1900)],
  },
  {
    id: "cicatrices",
    name: t("Cicatrices", "Scars"),
    image: "coreas",
    text: t("Líneas que quedaron donde se detuvo una guerra.", "Lines left where a war came to a halt."),
    level: 3,
    needs: 8,
    rounds: [at("KOR-PRK"), at("FIN-RUS", 1), old(1945), of3("HND-SLV", 1), at("BOL-PRY")],
  },
  {
    id: "africa",
    name: t("El reparto de África", "The partition of Africa"),
    image: "gambia",
    text: t(
      "Dedos de tierra, meridianos y ríos repartidos entre imperios.",
      "Fingers of land, meridians and rivers shared out between empires.",
    ),
    level: 3,
    needs: 10,
    rounds: [at("GMB-SEN"), at("NAM-ZMB"), of3("KEN-TZA", 3), old(1960), at("CMR-NGA", 1)],
  },
  {
    id: "selva",
    name: t("Selva adentro", "Deep in the forest"),
    image: "borneo",
    text: t(
      "Bajo los árboles, una frontera puede tardar un siglo en encontrarse.",
      "Under the trees, a border can take a century to find.",
    ),
    level: 3,
    needs: 13,
    rounds: [at("BRA-COL"), of3("ECU-PER", 1), at("IDN-MYS"), at("GUY-VEN"), at("COD-COG")],
  },
  {
    id: "seda",
    name: t("Rutas de la seda", "Silk roads"),
    image: "aral",
    text: t(
      "Pasos, oasis y valles donde se cruzan más pueblos que caminos.",
      "Passes, oases and valleys where more peoples meet than roads.",
    ),
    level: 4,
    needs: 16,
    rounds: [at("AFG-PAK", 1), of3("KAZ-UZB", 2), at("KGZ-TJK"), old(1279), at("CHN-KAZ")],
  },
  {
    id: t("norte", "north"),
    name: t("Luz del norte", "Northern light"),
    image: "fiordos",
    text: t(
      "Fiordos, taiga y tundra. En verano el sol tampoco ayuda a saber la hora.",
      "Fjords, taiga and tundra. In summer even the sun is no help in telling the time.",
    ),
    level: 4,
    needs: 19,
    rounds: [at("FIN-SWE"), at("NOR-RUS"), of3("FIN-NOR", 1), old(1000), at("EST-RUS")],
  },
  {
    id: "antiguos",
    name: t("Antes de los mapas", "Before the maps"),
    image: "nilo",
    text: t("Imperios que nunca vieron su propio contorno.", "Empires that never saw their own outline."),
    level: 4,
    needs: 22,
    rounds: [old(-323), old(100), old(700), old(1200), old(-500)],
  },
  {
    id: "incognita",
    name: t("Tierra incógnita", "Terra incognita"),
    image: "okavango",
    text: t(
      "Pocas pistas, poca altura y ningún nombre conocido. Suerte.",
      "Few clues, little height and no familiar names. Good luck.",
    ),
    level: 5,
    needs: 25,
    rounds: [at("BEN-NER"), of3("CAF-CMR", 1), at("MOZ-SWZ"), at("GUY-SUR"), at("TKM-UZB", 1)],
  },
]
/** Points, out of 5000, for one, two and three stars. */
export const goals = [2200, 3200, 4100] as const
export const starsOf = (points: number) => goals.filter((g) => points >= g).length
