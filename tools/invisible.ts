/** Measure how often the invisible borders and the political ones agree. */
import { readFileSync, writeFileSync } from "node:fs"
import { countryAt, unpack, unpackAreas } from "../src/atlas.ts"
import {
  borderPaths,
  chance,
  compare,
  landPlaces,
  sheetPaths,
  themes,
  unpackSheet,
} from "../src/invisible/model.ts"
import type { Summary } from "../src/invisible/model.ts"

const read = (name: string) => JSON.parse(readFileSync("public/" + name + ".json", "utf8"))
const atlas = unpack(read("atlas/countries"), read("atlas/borders"))
const areas = unpackAreas(read("atlas/areas"))
const sheets = themes.map((theme) => unpackSheet(theme, read("invisible/" + theme)))
const land = landPlaces(areas, 120_000)
const round = (x: number) => Math.round(x * 1000) / 1000
const summary = { borders: {}, pairs: {} } as Summary
for (const sheet of sheets) {
  const match = compare(borderPaths(atlas), sheet.index)
  const random = chance(land, sheet.index)
  summary.borders[sheet.theme] = {
    share: round(match.share),
    chance: round(random),
    km: Math.round(match.km),
  }
  const rows = [...match.groups].filter(([, g]) => g.km > 300).sort((a, b) => b[1].share - a[1].share)
  console.log(
    sheet.theme,
    summary.borders[sheet.theme],
    rows
      .slice(0, 14)
      .map(([p, g]) => p + " " + Math.round(g.share * 100))
      .join(", "),
  )
}
const onLand = new Map<string, boolean>()
const counts = (p: { lon: number; lat: number }) => {
  const key = p.lon.toFixed(3) + "," + p.lat.toFixed(3)
  if (!onLand.has(key)) onLand.set(key, !!countryAt(areas, p))
  return onLand.get(key)!
}
for (const a of sheets)
  for (const b of sheets) {
    if (a === b || a.theme === "mares" || b.theme === "mares") continue
    summary.pairs[a.theme + "-" + b.theme] = round(compare(sheetPaths(a), b.index, counts).share)
  }
console.log(summary.pairs)
writeFileSync("public/invisible/summary.json", JSON.stringify(summary, null, 2) + "\n")
