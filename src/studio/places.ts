import { english, t } from "../i18n.ts"
import type { Atlas } from "../atlas.ts"
import { normalize } from "../explore.ts"
import type { Point } from "../geo.ts"
import { stories } from "../stories/index.ts"
import { emptyScene, limits, mapFor, newMark, cleanText } from "./format.ts"
import type { Scene, Tale } from "./format.ts"
import { viewAround } from "./shape.ts"

export type Found = { name: string; detail: string; lon: number; lat: number; span: number }
type Row = [name: string, other: string, country: string, lon: number, lat: number, rank: number]
type Entry = { found: Found; keys: string[]; all: string; weight: number }

let pending: Promise<Row[]> | undefined
export function fetchTowns() {
  pending ??= fetch("./atlas/cities.json")
    .then((reply) => {
      if (!reply.ok) throw new Error("Faltan las ciudades")
      return reply.json() as Promise<Row[]>
    })
    .catch((error) => {
      pending = undefined
      throw error
    })
  return pending
}

/** The other name of a town is the one used in English, when it differs. */
export const townName = (spanish: string, other: string) => (english && other) || spanish

/** Towns, countries, landscapes and the stops of Orbe's own stories. */
export function placeFinder(atlas: Atlas, towns: Row[]) {
  const entries: Entry[] = []
  const add = (found: Found, names: string[], weight: number) => {
    const keys = names.map(normalize).filter(Boolean)
    entries.push({ found, keys, all: " " + keys.join(" ") + " " + normalize(found.detail) + " ", weight })
  }
  for (const [spanish, other, code, lon, lat, rank] of towns) {
    const name = townName(spanish, other)
    const country = Object.hasOwn(atlas.countries, code) ? atlas.countries[code].name : ""
    add({ name, detail: country, lon, lat, span: 260 }, [spanish, other], rank * 0.1)
  }
  for (const c of atlas.names) {
    const { name, region, lon, lat, span } = c
    add({ name, detail: t("País · ", "Country · ") + region, lon, lat, span }, [name, ...c.aliases], 0)
  }
  for (const { name, landform, lon, lat, span, alias, centerCode } of Object.values(atlas.landscapes)) {
    const country = atlas.countries[centerCode]?.name
    const detail = country ? landform + " · " + country : landform
    add({ name, detail, lon, lat, span }, [name, alias, landform + " " + name], 0.9)
  }
  for (const book of stories)
    for (const { place, lon, lat, span } of book.stops)
      add({ name: place, detail: t("Relato · ", "Story · ") + book.title, lon, lat, span }, [place], 1)

  return (text: string, most = 6): Found[] => {
    const query = normalize(text)
    if (query.length < 2) return []
    const words = query.split(" ")
    const hits: { found: Found; score: number }[] = []
    for (const { found, keys, all, weight } of entries) {
      if (!words.every((w) => all.includes(" " + w))) continue
      const score = keys.some((k) => k === query)
        ? 0
        : keys.some((k) => k.startsWith(query + " "))
          ? 2
          : keys.some((k) => query.startsWith(k + " "))
            ? 2.2
            : keys.some((k) => k.startsWith(query))
              ? 3
              : 5
      hits.push({ found, score: score + weight })
    }
    hits.sort((a, b) => a.score - b.score)
    const seen = new Set<string>()
    return hits
      .filter(({ found }) => {
        const key = found.name + Math.round(found.lon) + Math.round(found.lat)
        return !seen.has(key) && !!seen.add(key)
      })
      .slice(0, most)
      .map((h) => h.found)
  }
}
export type Finder = ReturnType<typeof placeFinder>

export type Line = { place: string; date: string; text: string }
/** One stop per line: «Sevilla, 1519: Salen cinco naves». */
export function readLines(text: string): Line[] {
  return text
    .split("\n")
    .map((line) => line.replace(/^\s*(?:[-*•]|\d{1,2}[.)])\s+/, "").trim())
    .filter(Boolean)
    .slice(0, limits.scenes)
    .map((line) => {
      const colon = line.indexOf(":")
      const head = (colon < 0 ? line : line.slice(0, colon)).trim()
      const note = colon < 0 ? "" : line.slice(colon + 1)
      // A date has a digit in it. «Santiago, Chile» names only a place.
      const comma = [...head.matchAll(/,/g)]
        .map((m) => m.index)
        .find((i) => /^\s*[^,]*\d/.test(head.slice(i + 1)))
      return {
        place: cleanText(comma === undefined ? head : head.slice(0, comma), limits.label),
        date: cleanText(comma === undefined ? "" : head.slice(comma + 1), limits.date),
        text: cleanText(note, limits.text),
      }
    })
    .filter((line) => line.place)
}

/** A whole story from a list of places: one scene for each, joined by routes. */
export function taleFrom(
  title: string,
  stops: (Line & { found: Found })[],
  shape: number,
  joined = true,
): Tale {
  let map = "hoy"
  const scenes = stops.map(({ date, text, found }, i): Scene => {
    const here: Point = [found.lon, found.lat]
    const before = stops[i - 1]?.found
    const there: Point | undefined = before && [before.lon, before.lat]
    const moved = there && (there[0] !== here[0] || there[1] !== here[1])
    if (date) map = mapFor(date)
    return emptyScene({
      title: found.name,
      date,
      text,
      map,
      view: viewAround(moved ? [there, here] : [here], shape, moved ? 320 : Math.min(1500, found.span * 3)),
      marks: [
        ...(moved && joined ? [newMark("route", [there, here])] : []),
        newMark("place", [here], { text: found.name }),
      ],
    })
  })
  return { title, author: "", intro: "", sources: "", scenes }
}
