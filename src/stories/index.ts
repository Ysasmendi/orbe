import { t } from "../i18n.ts"
import { prose } from "../prose.ts"
import { normalize } from "../explore.ts"
import type { Epoch } from "../epochs.ts"
import { epochById, yearLabel } from "../epochs.ts"
import { angular, arc, R } from "../geo.ts"
import type { Point, Position } from "../geo.ts"
import { alexander, charlemagne, greece, rome } from "./antiquity.ts"
import { columbus, company, silver, spain } from "./empires.ts"
import { colonies, destiny } from "./america.ts"
import type { Scene, Story, Stop } from "./model.ts"
import { period, storyLink } from "./model.ts"

export const stories = [
  greece,
  alexander,
  rome,
  charlemagne,
  columbus,
  spain,
  silver,
  company,
  colonies,
  destiny,
]

if (prose)
  for (const book of stories) {
    const { stops, ...text } = prose.stories[book.id] ?? { stops: {} }
    Object.assign(book, text)
    for (const stop of book.stops) {
      if (stops[stop.id]) [stop.place, stop.title, stop.text] = stops[stop.id]
      stop.date = prose.date(stop.date)
      if (stop.focus)
        stop.focus = { ...stop.focus, caption: prose.captions[stop.focus.caption] ?? stop.focus.caption }
    }
  }

export function overview(book: Story) {
  // Seville, Potosí and Manila span more than a hemisphere. For this
  // story the overview follows the documented crossing of the Pacific.
  const points = book.stops.flatMap((s, i) => {
    const port = s.via || book.stops[i + 1]?.via
    return book === silver && !port
      ? []
      : [{ lat: s.lat, lon: s.lon }, ...(s.via ?? s.journey ?? []).map(([lon, lat]) => ({ lon, lat }))]
  })
  return frame(points)
}

export function stopFrame(stop: Stop) {
  const around = stop.include ?? stop.journey
  if (!around) return
  return frame([stop, ...around.map(([lon, lat]) => ({ lon, lat }))])
}

function frame(points: Position[]) {
  let center = points[0],
    distance = 0
  for (const [i, a] of points.entries())
    for (let j = 0; j < i; j++) {
      const b = points[j]
      const d = angular(a, b)
      if (d > distance) {
        center = arc(a, b, 0.5)
        distance = d
      }
    }
  return { center, points }
}

export function readScene(id: string, place?: string): Scene | undefined {
  const book = stories.find((b) => b.id === id)
  if (!book) return
  const index = place ? book.stops.findIndex((s) => s.id === place) : 0
  if (index >= 0) return { book, index }
}

// Show the same event from another coast, or connect two episodes that
// explain one another. Each link also works in the opposite direction.
const related = new Map<string, Scene>()
function connect(a: Story, from: string, b: Story, to: string) {
  const left = readScene(a.id, from)!,
    right = readScene(b.id, to)!
  related.set(storyLink(left), right)
  related.set(storyLink(right), left)
}
connect(greece, "mileto", rome, "tiber")
connect(greece, "maraton", alexander, "granico")
connect(alexander, "alejandria", rome, "accio")
connect(rome, "ravena", charlemagne, "roma")
connect(charlemagne, "pavia", spain, "pavia")
connect(charlemagne, "roncesvalles", spain, "pirineos")
connect(columbus, "palos", silver, "sevilla")
connect(columbus, "tordesillas", spain, "lisboa")
connect(spain, "gante", silver, "cuzco")
connect(spain, "bruselas", silver, "potosi")
connect(spain, "milan", silver, "acapulco")
connect(spain, "armada", company, "londres")
connect(silver, "manila", company, "canton")
connect(company, "boston", colonies, "boston")
connect(silver, "havana", colonies, "paris")
connect(colonies, "apalaches", destiny, "ohio")
connect(colonies, "filadelfia", destiny, "osullivan")
connect(silver, "tenochtitlan", destiny, "guadalupe-hidalgo")
export const relatedStory = (scene: Scene) => related.get(storyLink(scene))

const routes = new WeakMap<Story, { end: number; line: Point[] }[]>()
export function tracks(book: Story) {
  const cached = routes.get(book)
  if (cached) return cached
  const all: { end: number; line: Point[] }[] = []
  for (const [end, stop] of book.stops.entries()) {
    if (!stop.journey && (!stop.via || end === 0)) continue
    const a = stop.journey ? stop : book.stops[end - 1]
    const line: Point[] = [[a.lon, a.lat]]
    let origin = { lat: a.lat, lon: a.lon }
    for (const [lon, lat] of stop.journey ?? [...stop.via!, [stop.lon, stop.lat]]) {
      const target = { lat, lon }
      const count = Math.max(1, Math.ceil((R * angular(origin, target)) / 22))
      for (let j = 1; j <= count; j++) {
        const p = arc(origin, target, j / count)
        line.push([p.lon, p.lat])
      }
      origin = target
    }
    all.push({ end, line })
  }
  routes.set(book, all)
  return all
}

export function visibleTracks({ book, index }: Scene) {
  return tracks(book).filter((leg) => !book.stops[leg.end].journey || leg.end === index)
}

export type HistoricalResult = {
  id: string
  title: string
  subtitle: string
  history: Epoch | Scene
}

const index = stories.map((book) => ({
  book,
  title: normalize(book.title),
  key: normalize(book.title + " " + book.keywords),
  places: book.stops.map((s) => normalize([s.place, s.title, s.date].join(" "))),
  notes: book.stops.map((s) => normalize([s.place, s.text, s.focus?.caption].join(" "))),
}))

const fillers = t(
  ["la", "de", "las", "el", "los", "del", "en", "un", "y"],
  ["the", "of", "in", "a", "an", "and", "de", "la", "el"],
)
export function searchHistory(query: string) {
  const key = normalize(query)
  const results: HistoricalResult[] = []
  if (key.length < 2) return results
  // "Mapa de 500 a. C.", "500 BC", "AD 100" or "map of 1492".
  const calendar =
    /^(?:mapa (?:de )?|map (?:of |for )?)?(?:ad )?(\d{1,4})(?: ?([ad]) ?c| ?(bce?|ad|ce))?$/.exec(key)
  const year = calendar
    ? Number(calendar[1]) *
      (calendar[2] === "a" || calendar[3]?.startsWith("b") || query.trimStart().startsWith("-") ? -1 : 1)
    : undefined
  const words = key.split(" ").filter((w) => !fillers.includes(w))
  if (!words.length) return results
  const matches = (s: string) =>
    words.every((w) => (" " + s + " ").includes(" " + w + (w.length < 3 || /^[ivx]+$/.test(w) ? " " : "")))
  for (const [id, map] of epochById) {
    if (map.year && (year === map.year || (key.length >= 4 && !year && matches(normalize(map.name))))) {
      results.push({
        id: "#tiempo/" + id,
        title: yearLabel(map.year) + " · " + map.name,
        subtitle: map.regional ? t("Mapa de EE. UU.", "US map") : t("Mapa mundial", "World map"),
        history: map,
      })
    }
  }
  for (const entry of index) {
    const { book } = entry
    function add(i: number, whole = false) {
      const history = { book, index: i },
        stop = book.stops[i]
      results.push({
        id: storyLink(history),
        history,
        title: whole ? book.title : stop.place,
        subtitle: whole ? t("Relato · ", "Story · ") + period(book) : book.title + " · " + stop.date,
      })
    }
    // A year can contain multiple stops even within a single book.
    if (year !== undefined) {
      for (const [i, s] of book.stops.entries()) if (s.year <= year && year <= (s.through ?? s.year)) add(i)
      continue
    }
    // A named place such as Guanahaní should open that chapter even if
    // it also features in the keywords of the whole book.
    const title = matches(entry.title)
    let i = entry.places.findIndex(matches)
    if (!title && i < 0 && key.length >= 4)
      i = entry.notes.findIndex((s) => (" " + s + " ").includes(" " + key + " "))
    if (title || (i < 0 && matches(entry.key))) add(0, true)
    else if (i >= 0) add(i)
  }
  if (!year) {
    const rank = ({ history }: HistoricalResult) =>
      "year" in history ? 2 : matches(normalize(history.book.title)) ? 0 : 1
    results.sort((a, b) => rank(a) - rank(b))
  }
  return results.slice(0, 6)
}
