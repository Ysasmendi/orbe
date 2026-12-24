/** The Iron Curtain, which no map of today draws as such.
 *
 *   curl -LO https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_1_states_provinces.geojson
 *   node --experimental-strip-types tools/plates.ts ne_10m_admin_1_states_provinces.geojson
 *
 * Inside Germany it follows the edge between the eastern and the western
 * states. Towards the south it follows borders of the atlas. */
import { readFileSync, writeFileSync } from "node:fs"
import { unpack } from "../src/atlas.ts"
import { angular, R } from "../src/geo.ts"
import type { Point } from "../src/geo.ts"

type State = {
  properties: { iso_3166_2: string }
  geometry: { type: string; coordinates: Point[][][] | Point[][] }
}
const { features } = JSON.parse(readFileSync(process.argv[2], "utf8")) as { features: State[] }
const read = (name: string) => JSON.parse(readFileSync("public/atlas/" + name + ".json", "utf8"))
const atlas = unpack(read("countries"), read("borders"))

const outline = (states: string[]) =>
  features
    .filter((f) => states.includes(f.properties.iso_3166_2))
    .flatMap(({ geometry: { type, coordinates } }) =>
      type === "Polygon" ? (coordinates as Point[][]) : (coordinates as Point[][][]).flat(),
    )
const key = ([lon, lat]: Point) => lon.toFixed(4) + "," + lat.toFixed(4)

/** Stretches of the lines that meet a condition, point by point. */
function stretches(lines: Point[][], wanted: (p: Point) => boolean) {
  const result: Point[][] = []
  for (const line of lines) {
    let part: Point[] = []
    for (const p of [...line, undefined]) {
      if (p && wanted(p)) part.push(p)
      else {
        if (part.length > 1) result.push(part)
        part = []
      }
    }
  }
  return result
}
const west = new Set(outline(["DE-SH", "DE-NI", "DE-HE", "DE-BY"]).flat().map(key))
const inner = stretches(outline(["DE-MV", "DE-BB", "DE-ST", "DE-TH", "DE-SN"]), (p) => west.has(key(p)))
const bavaria = outline(["DE-BY"]).flat()
const nearBavaria = ([lon, lat]: Point) =>
  bavaria.some(([x, y]) => Math.hypot((x - lon) * 0.64, y - lat) < 0.06)
const pair = (id: string) => atlas.borders[id].sections.map((s) => s.points)
const parts: [string, Point[][]][] = [
  ["Entre las dos Alemanias", inner],
  ["Checoslovaquia y Baviera", stretches(pair("CZE-DEU"), nearBavaria)],
  ["Checoslovaquia y Austria", [...pair("AUT-CZE"), ...pair("AUT-SVK")]],
  ["Hungría y Austria", pair("AUT-HUN")],
  ["Yugoslavia y Austria", pair("AUT-SVN")],
  ["Yugoslavia e Italia", pair("ITA-SVN")],
]
const length = (line: Point[]) =>
  line
    .slice(1)
    .reduce((km, [lon, lat], i) => km + R * angular({ lon, lat }, { lon: line[i][0], lat: line[i][1] }), 0)
let total = 0
for (const [name, lines] of parts) {
  const km = lines.reduce((sum, line) => sum + length(line), 0)
  total += km
  console.log(name, lines.length, Math.round(km) + " km")
}
console.log("Total", Math.round(total) + " km")
const round = (n: number) => Math.round(n * 1000) / 1000
writeFileSync(
  "public/plates/telon.json",
  JSON.stringify(parts.flatMap(([, lines]) => lines.map((line) => line.map((p) => p.map(round))))),
)
