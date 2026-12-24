import { same, t } from "./i18n.ts"
import type { Areas, Atlas, Border, Category, Landscape } from "./atlas.ts"
import { countryAt } from "./atlas.ts"
import { angular, clamp, contains, distanceToPath, framePaths, mix, R, RAD, wrap } from "./geo.ts"
import type { Place, Point, Position } from "./geo.ts"
import { Course } from "./globe/flight.ts"

/** A border reduced to one line that joins two endpoints.
 * Enclaves and distant sectors cannot be drawn in a single stroke. */
export type Route = {
  border: Border
  parts: { type: Category; points: Point[] }[]
  points: Point[]
  km: number
  gap: number
  partial: boolean
  frame: Place
}
const at = ([lon, lat]: Point): Position => ({ lon, lat })
export const span = (a: Point, b: Point) => angular(at(a), at(b)) * R

type Piece = { type: Category; points: Point[] }
const first = (chain: Piece[]) => chain[0].points[0]
const last = (chain: Piece[]) => chain.at(-1)!.points.at(-1)!
const flipped = (chain: Piece[]) =>
  chain.map(({ type, points }) => ({ type, points: [...points].reverse() })).reverse()

export function routeOf(border: Border): Route | undefined {
  const course = new Course(border)
  const chains = course.stretches
    .map(({ legs, from, to }) => ({
      km: to - from,
      chain: legs.map(({ segment, reverse }): Piece => ({
        type: segment.type,
        points: reverse ? [...segment.points].reverse() : segment.points,
      })),
    }))
    .sort((a, b) => b.km - a.km)
  let { chain: parts, km } = chains.shift()!
  // A small third country can interrupt a border, as Andorra does in the
  // Pyrenees. Carry on at the other side, but leave closed enclaves out.
  const bridge = course.length * 0.12
  for (const { chain, km: size } of chains) {
    if (size < course.length * 0.03 || span(first(chain), last(chain)) < size * 0.25) continue
    const options = [chain, flipped(chain)].flatMap((c) => [
      { gap: span(last(parts), first(c)), joined: [...parts, ...c] },
      { gap: span(last(c), first(parts)), joined: [...c, ...parts] },
    ])
    const best = options.reduce((a, b) => (b.gap < a.gap ? b : a))
    if (best.gap > bridge) continue
    parts = best.joined
    km += size
  }
  const points = parts.flatMap((p) => p.points)
  const gap = span(points[0], points.at(-1)!)
  // Loops around a whole country have no two ends to join, and a line of a
  // few kilometres is shorter than the detail of the relief underneath it.
  if (km < 25 || gap < 12 || gap / km < 0.08 || km / course.length < 0.6) return
  const partial = parts.length < course.legs.length
  return { border, parts, points, km, gap, partial, frame: framePaths([points]) }
}

export function lengths(points: Point[]) {
  const km = [0]
  for (let i = 1; i < points.length; i++) km.push(km[i - 1] + span(points[i - 1], points[i]))
  return km
}

/** Evenly spaced points, so that a finely drawn river mouth doesn't weigh
 * more than a straight line across a desert. */
export function resample(points: Point[], count: number): Point[] {
  const km = lengths(points),
    total = km.at(-1)!
  let i = 1
  return Array.from({ length: count }, (_, n) => {
    const d = (total * n) / (count - 1)
    while (i < km.length - 1 && km[i] < d) i++
    const t = clamp((d - km[i - 1]) / (km[i] - km[i - 1] || 1), 0, 1)
    const [x, y] = points[i - 1],
      [u, v] = points[i]
    return [wrap(x + wrap(u - x) * t), mix(y, v, t)]
  })
}

/** Which country lies to the left of the line, walking from start to end. */
export function sides({ border, points, gap }: Route, areas: Areas) {
  const { a, b } = border
  const near = areas.filter((p) => p.code === a.code || p.code === b.code)
  const samples = resample(points, 41)
  let votes = 0
  for (const reach of [0.012, 0.04, 0.1])
    for (let i = 1; i < samples.length - 1; i++) {
      const [x, y] = samples[i]
      const k = Math.cos(y * RAD)
      const dx = wrap(samples[i + 1][0] - samples[i - 1][0]) * k,
        dy = samples[i + 1][1] - samples[i - 1][1]
      const d = (gap * reach) / (R * RAD) / (Math.hypot(dx, dy) || 1)
      const left = countryAt(near, { lon: wrap(x - (dy * d) / k), lat: y + dx * d })
      const right = countryAt(near, { lon: wrap(x + (dy * d) / k), lat: y - dx * d })
      votes += Number(left === a.code) + Number(right === b.code)
      votes -= Number(left === b.code) + Number(right === a.code)
    }
  return votes >= 0 ? { left: a.code, right: b.code } : { left: b.code, right: a.code }
}

// The loop runs forward along the drawing and back along the real line.
// Its winding number is negative where the drawing passes to the left.
type Edge = [x: number, y: number, u: number, v: number]
function edges(points: Point[], lon: number) {
  const list: Edge[] = []
  for (let i = 1; i < points.length; i++) {
    const x = wrap(points[i - 1][0] - lon)
    const step = wrap(points[i][0] - points[i - 1][0])
    if (Math.abs(x + step) < 180) list.push([x, points[i - 1][1], x + step, points[i][1]])
  }
  return list
}
const loop = (drawn: Point[], real: Point[]) => [...drawn, ...[...real].reverse(), drawn[0]]

function winding(list: Edge[], x: number, y: number) {
  let turns = 0
  for (const [a, b, c, d] of list)
    if (b > y !== d > y && x > a + ((c - a) * (y - b)) / (d - b)) turns += d > b ? -1 : 1
  return turns
}

export type Strip = { lat: number; height: number; from: number; to: number }
export type Exchange = { code: string; km2: number; strips: Strip[] }

/** Scan the land between both lines, row by row. Intersecting it with the
 * present-day outline of each country leaves out the sea and third parties. */
export function exchange(route: Route, drawn: Point[], areas: Areas, rows = 360): [Exchange, Exchange] {
  const { left, right } = sides(route, areas)
  const lon0 = route.frame.lon
  const boundary = edges(loop(drawn, route.points), lon0)
  let low = 90,
    high = -90
  for (const [, y] of [...drawn, ...route.points]) {
    low = Math.min(low, y)
    high = Math.max(high, y)
  }
  const step = Math.max(1e-6, (high - low) / rows)
  const scan = (list: Edge[]) => {
    const lines: [number, number][][] = Array.from({ length: rows }, () => [])
    for (const [x, y, u, v] of list) {
      if (y === v) continue
      const first = Math.max(0, Math.ceil((Math.min(y, v) - low) / step - 0.5))
      const last = Math.min(rows - 1, Math.ceil((Math.max(y, v) - low) / step - 0.5) - 1)
      for (let r = first; r <= last; r++) {
        const lat = low + (r + 0.5) * step
        lines[r].push([x + ((u - x) * (lat - y)) / (v - y), v > y ? -1 : 1])
      }
    }
    for (const line of lines) line.sort((a, b) => a[0] - b[0])
    return lines
  }
  const land = (code: string) =>
    scan(
      areas
        .filter((p) => p.code === code && p.maxY > low && p.minY < high)
        .flatMap((p) => p.rings.flatMap((ring) => edges([...ring, ring[0]], lon0))),
    )
  const between = scan(boundary)
  const gain = (code: string, from: string, sign: number): Exchange => {
    const owner = land(from)
    const strips: Strip[] = []
    let km2 = 0
    for (let r = 0; r < rows; r++) {
      const lat = low + (r + 0.5) * step
      const scale = step * (R * RAD) ** 2 * Math.cos(lat * RAD)
      let turns = 0
      for (let i = 0; i + 1 < between[r].length; i++) {
        turns += between[r][i][1]
        if (turns * sign <= 0) continue
        const x = between[r][i][0],
          y = between[r][i + 1][0]
        for (let j = 0; j + 1 < owner[r].length; j += 2) {
          const start = Math.max(x, owner[r][j][0]),
            end = Math.min(y, owner[r][j + 1][0])
          if (end <= start) continue
          km2 += (end - start) * scale
          strips.push({ lat, height: step, from: lon0 + start, to: lon0 + end })
        }
      }
    }
    return { code, km2, strips }
  }
  const a = gain(right, left, -1),
    b = gain(left, right, 1)
  return a.code === route.border.a.code ? [a, b] : [b, a]
}

const nameable = new Set([
  same("Cumbre"),
  same("Lago"),
  same("Isla"),
  same("Meseta"),
  same("Sierra"),
  same("Valle"),
  same("Depresión"),
  same("Paso de montaña"),
  same("Catarata"),
  same("Humedal"),
  same("Delta"),
  same("Laguna"),
  same("Desierto"),
])
/** Named places that would change country with the drawn line. */
export function movedPlaces(atlas: Atlas, route: Route, drawn: Point[], areas: Areas) {
  const { a, b } = route.border
  const boundary = edges(loop(drawn, route.points), route.frame.lon)
  const near = areas.filter((p) => p.code === a.code || p.code === b.code)
  const found: { place: Landscape; to: string; km: number }[] = []
  for (const place of Object.values(atlas.landscapes)) {
    if (!nameable.has(place.landform) || place.span > route.gap) continue
    if (angular(place, route.frame) * R > route.frame.span * 1.5 + route.gap) continue
    if (!winding(boundary, wrap(place.lon - route.frame.lon), place.lat)) continue
    const from = countryAt(near, place)
    if (!from) continue
    const km = distanceToPath(place, route.points)
    found.push({ place, to: from === a.code ? b.code : a.code, km })
  }
  // A summit on the line itself belongs to both sides.
  return found.filter((f) => f.km > 1).sort((x, y) => y.km - x.km)
}

export type Terrain = { heights: number[]; crest: number; valley: number; detour: number }
/** Heights along a line, and how often it runs above or below the ground at
 * both sides. The reach is wider than one sample of the regional relief. */
export function terrain(points: Point[], height: (p: Position) => number): Terrain {
  const count = 161
  const samples = resample(points, count)
  const km = lengths(points).at(-1)!
  const reach = clamp(km / 110, 4, 9) / (R * RAD)
  let crest = 0,
    valley = 0
  const heights = samples.map(([lon, lat], i) => {
    const here = height({ lon, lat })
    const before = samples[Math.max(0, i - 2)],
      after = samples[Math.min(count - 1, i + 2)]
    const k = Math.max(0.05, Math.cos(lat * RAD))
    const dx = wrap(after[0] - before[0]) * k,
      dy = after[1] - before[1]
    const d = reach / (Math.hypot(dx, dy) || 1)
    const left = height({ lon: wrap(lon - (dy * d) / k), lat: lat + dx * d })
    const right = height({ lon: wrap(lon + (dy * d) / k), lat: lat - dx * d })
    if (here > Math.max(left, right) + 0.03) crest++
    else if (here < Math.min(left, right) - 0.015) valley++
    return Math.round(here * 1000)
  })
  return {
    heights,
    crest: crest / count,
    valley: valley / count,
    detour: km / Math.max(0.001, span(points[0], points.at(-1)!)),
  }
}

export type Criterion = "straight" | "crest" | "valley" | "mixed"
export function criterion({ crest, valley, detour }: Terrain): Criterion {
  if (detour < 1.035) return "straight"
  if (crest > 0.36 && crest > valley * 1.4) return "crest"
  if (valley > 0.36 && valley > crest * 1.4) return "valley"
  return "mixed"
}

export type Comparison = {
  line: Point[]
  km: number
  share: number
  tolerance: number
  mean: number
  far: { km: number; place: Position; type: Category }
  gains: [Exchange, Exchange]
  moved: ReturnType<typeof movedPlaces>
  mine: Terrain
  real: Terrain
}

/** Allow a hand-drawn line some margin: 2.5 % of the distance between ends. */
export const toleranceOf = (route: Route) => Math.max(2, route.gap * 0.025)
export function closeness(route: Route, line: Point[]) {
  const tolerance = toleranceOf(route)
  const samples = resample(route.points, 401)
  const apart = samples.map((p) => distanceToPath(at(p), line))
  const share = apart.filter((d) => d <= tolerance).length / apart.length
  return { samples, apart, share, tolerance }
}

export function compare(
  route: Route,
  line: Point[],
  atlas: Atlas,
  areas: Areas,
  height: (p: Position) => number,
): Comparison {
  const { samples, apart, share, tolerance } = closeness(route, line)
  const worst = apart.indexOf(Math.max(...apart))
  const place = at(samples[worst])
  const { type } = route.parts.reduce(
    (best, { type, points }) => {
      const d = distanceToPath(place, points)
      return d < best.d ? { d, type } : best
    },
    { d: Infinity, type: route.parts[0].type },
  )
  return {
    line,
    km: lengths(line).at(-1)!,
    share,
    tolerance,
    mean: apart.reduce((a, b) => a + b, 0) / apart.length,
    far: { km: apart[worst], place, type },
    gains: exchange(route, line, areas),
    moved: movedPlaces(atlas, route, line, areas),
    mine: terrain(line, height),
    real: terrain(route.points, height),
  }
}

// Links carry the drawing itself. Use only letters, digits, - and _, since
// chat applications cut a link at many of the other printable characters.
const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
const PRECISION = 5000
const LIMIT = 110

function simplify(points: Point[], tolerance: number): Point[] {
  const keep = new Set([0, points.length - 1])
  const pending: [number, number][] = [[0, points.length - 1]]
  while (pending.length) {
    const [i, j] = pending.pop()!
    let worst = tolerance,
      index = -1
    for (let k = i + 1; k < j; k++) {
      const d = distanceToPath(at(points[k]), [points[i], points[j]])
      if (d > worst) {
        worst = d
        index = k
      }
    }
    if (index < 0) continue
    keep.add(index)
    pending.push([i, index], [index, j])
  }
  return points.filter((_, i) => keep.has(i))
}

export function writeTrace(route: Route, line: Point[]) {
  let tolerance = route.gap * 0.0012
  let short = simplify(line, tolerance)
  while (short.length > LIMIT) short = simplify(line, (tolerance *= 1.5))
  let text = "",
    x = Math.round(route.points[0][0] * PRECISION),
    y = Math.round(route.points[0][1] * PRECISION)
  const turn = 360 * PRECISION
  for (const [lon, lat] of short.slice(1, -1)) {
    const u = Math.round(lon * PRECISION),
      v = Math.round(lat * PRECISION)
    let dx = (u - x) % turn
    if (Math.abs(dx) > turn / 2) dx -= Math.sign(dx) * turn
    for (const delta of [dx, v - y]) {
      let value = delta < 0 ? -2 * delta - 1 : 2 * delta
      for (; value >= 32; value = Math.floor(value / 32)) text += alphabet[32 + (value % 32)]
      text += alphabet[value]
    }
    x = u
    y = v
  }
  return text || "-"
}

/** Undefined for damaged links and for lines that wander off the map. */
export function readTrace(route: Route, text: string): Point[] | undefined {
  const start = route.points[0],
    end = route.points.at(-1)!
  if (text === "-") return [start, end]
  const values: number[] = []
  let value = 0,
    scale = 1
  for (const char of text) {
    const bits = alphabet.indexOf(char)
    if (bits < 0 || scale > 32 ** 5) return
    value += (bits % 32) * scale
    scale *= 32
    if (bits >= 32) continue
    values.push(value % 2 ? -(value + 1) / 2 : value / 2)
    value = 0
    scale = 1
  }
  if (scale > 1 || !values.length || values.length % 2 || values.length > LIMIT * 2) return
  let x = Math.round(start[0] * PRECISION),
    y = Math.round(start[1] * PRECISION)
  const line: Point[] = [start]
  for (let i = 0; i < values.length; i += 2) {
    x += values[i]
    y += values[i + 1]
    const point: Point = [wrap(x / PRECISION), y / PRECISION]
    if (Math.abs(point[1]) > 89 || angular(at(point), route.frame) * R > route.frame.span * 4) return
    line.push(point)
  }
  line.push(end)
  return line
}

/** Somewhere to write the name of each country beside the empty line. */
export function nameSpots(route: Route, areas: Areas) {
  const { frame, points, border } = route
  const outline = resample(points, 90)
  const size = frame.span / (R * RAD)
  const spots: { code: string; name: string; place: Position }[] = []
  for (const { code, name } of [border.a, border.b]) {
    const own = areas.filter((p) => p.code === code)
    let best = -Infinity,
      place: Position | undefined
    for (let i = -7; i <= 7; i++)
      for (let j = -7; j <= 7; j++) {
        const lat = frame.lat + (j / 14) * size
        const lon = wrap(frame.lon + ((i / 14) * size) / Math.cos(frame.lat * RAD))
        if (!own.some((p) => contains(p.rings[0], lon, lat))) continue
        const p = { lon, lat }
        // Two long names on the same row would run into each other.
        const other = spots[0]?.place
        if (other && Math.abs(lat - other.lat) < size * 0.09) {
          if (Math.abs(wrap(lon - other.lon)) * Math.cos(lat * RAD) < size * 0.4) continue
        }
        const score = Math.min(distanceToPath(p, outline), frame.span * 0.2) - 0.22 * angular(p, frame) * R
        if (score > best) {
          best = score
          place = p
        }
      }
    if (place) spots.push({ code, name, place })
  }
  return spots
}

export type Challenge = { pair: string; image: string; brief: string }
export const challenges: Challenge[] = [
  {
    pair: "ESP-FRA",
    image: "pirineos",
    brief: t(
      "1659. Dos monarquías firman la paz tras una larga guerra. Une los dos mares con una línea que ambas puedan aceptar.",
      "1659. Two monarchies make peace after a long war. Join the two seas with a line that both can accept.",
    ),
  },
  {
    pair: "EGY-SDN",
    image: "nilo",
    brief: t(
      "Hay que separar dos administraciones entre el Sáhara y el mar Rojo. El Nilo cruza el camino de sur a norte.",
      "Two administrations must be separated between the Sahara and the Red Sea. The Nile cuts across the way from south to north.",
    ),
  },
  {
    pair: "LAO-THA",
    image: "mekong",
    brief: t(
      "Siam y la Indochina francesa necesitan un límite fácil de reconocer sobre el terreno. Mira qué ofrece el paisaje.",
      "Siam and French Indochina need a boundary that is easy to recognise on the ground. See what the landscape has to offer.",
    ),
  },
  {
    pair: "CHN-NPL",
    image: "everest",
    brief: t(
      "Entre la meseta tibetana y los valles del sur se levanta la cordillera más alta del planeta. Decide por dónde partirla.",
      "Between the Tibetan Plateau and the valleys to the south rises the highest mountain range on the planet. Decide where to split it.",
    ),
  },
  {
    pair: "GMB-SEN",
    image: "gambia",
    brief: t(
      "Una potencia colonial controla un río navegable y otra, las tierras que lo rodean. Los dos extremos están en la misma costa.",
      "One colonial power controls a navigable river, and another the lands around it. Both ends lie on the same coast.",
    ),
  },
  {
    pair: "KOR-PRK",
    image: "coreas",
    brief: t(
      "1953. Hay que detener una guerra y separar a dos ejércitos. ¿Dónde dejarías la línea?",
      "1953. A war must stop and two armies must be kept apart. Where would you leave the line?",
    ),
  },
  {
    pair: "ESP-PRT",
    image: "raya",
    brief: t(
      "Dos reinos medievales se reparten el oeste de la península. Hay ríos encajados y también llanuras abiertas.",
      "Two medieval kingdoms share out the west of the peninsula. There are deep river valleys, and open plains too.",
    ),
  },
  {
    pair: "IDN-PNG",
    image: "nueva-guinea",
    brief: t(
      "Varias potencias europeas parten en dos una isla enorme, con un interior de montañas y selva que apenas conocen.",
      "European powers cut a huge island in two. They barely know its interior of mountains and rainforest.",
    ),
  },
  {
    pair: "GEO-RUS",
    image: "caucaso",
    brief: t(
      "Una muralla de montañas corre entre el mar Negro y el Caspio. Elige a qué altura pones el límite.",
      "A wall of mountains runs between the Black Sea and the Caspian. Choose how high to set the boundary.",
    ),
  },
  {
    pair: "MEX-USA",
    image: "rio-bravo",
    brief: t(
      "1848. Acaba de terminar una guerra. La línea debe llegar del golfo de México al Pacífico a través del desierto.",
      "1848. A war has just ended. The line must run from the Gulf of Mexico to the Pacific, through the desert.",
    ),
  },
  {
    pair: "LBY-TCD",
    image: "sahara",
    brief: t(
      "Un desierto sin ríos permanentes y un macizo volcánico en medio. El reparto se decide lejos de aquí, sobre un mapa.",
      "A desert with no permanent rivers, and a volcanic massif in the middle. The land is being divided far from here, on a map.",
    ),
  },
  {
    pair: "BWA-NAM",
    image: "kalahari",
    brief: t(
      "Dos imperios se reparten el Kalahari. Uno de ellos quiere que su territorio llegue hasta el Zambeze.",
      "Two empires are sharing out the Kalahari. One of them wants its territory to reach the Zambezi.",
    ),
  },
]
export const challengeOf = (pair: string) => challenges.find((c) => c.pair === pair)

/** The same line for everyone on a given calendar day. Medium-sized borders
 * fit the screen and still show the relief. */
export function daily(atlas: Atlas, date = new Date()) {
  const list = Object.values(atlas.borders)
    .filter((b) => {
      const km = b.sections.reduce((sum, s) => sum + s.km, 0)
      return km > 140 && km < 2600 && !challengeOf(b.pair) && routeOf(b)
    })
    .map((b) => b.pair)
    .sort()
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 864e5)
  // 89 shares no factor with the list unless its length is a multiple of 89.
  const stride = list.length % 89 ? 89 : 97
  return atlas.borders[list[(day * stride) % list.length]]
}
