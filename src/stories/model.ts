import { english } from "../i18n.ts"
import type { Place, Point } from "../geo.ts"
import type { Epoch } from "../epochs.ts"
import { epochById, yearLabel } from "../epochs.ts"
import type { references } from "./sources.ts"

export type Focus = { caption: string; areas: string[] }
export type Stop = Place & {
  id: string
  year: number
  through?: number
  date: string
  map: Epoch
  place: string
  title: string
  text: string
  reference: keyof typeof references
  document?: keyof typeof references
  focus?: Focus
  // Only for actual journeys. The optional bends keep a schematic track
  // on the correct side of the coastline, mountain pass or ocean basin.
  via?: Point[]
  // A journey which begins here and is only relevant to this episode.
  journey?: Point[]
  // Extra places to keep in shot when a treaty or event in one city
  // primarily affected a different part of the map.
  include?: Point[]
}
export type Story = {
  id: string
  title: string
  keywords: string
  intro: string
  stops: Stop[]
}
export type Scene = { book: Story; index: number }

export const focus = (caption: string, ...areas: string[]): Focus => ({ caption, areas })

export function stop(
  id: string,
  year: number,
  mapId: number | `eeuu-${number}`,
  place: string,
  lat: number,
  lon: number,
  span: number,
  title: string,
  text: string,
  reference: Stop["reference"],
  options: Partial<
    Pick<Stop, "focus" | "date" | "through" | "via" | "journey" | "document" | "include">
  > = {},
): Stop {
  const map = epochById.get(String(mapId))
  if (!map?.year) throw new Error("Missing historical map for " + id)
  const date = options.through ? interval(year, options.through) : yearLabel(year)
  return { id, year, date, map, place, lat, lon, span, title, text, reference, ...options }
}

function interval(start: number, end: number) {
  // "AD 98–117" keeps the letters in front.
  if (english && start > 0 && start < 1000) return yearLabel(start) + "–" + end
  return (Math.sign(start) === Math.sign(end) ? Math.abs(start) : yearLabel(start)) + "–" + yearLabel(end)
}
export function period(book: Story) {
  const last = book.stops.at(-1)!
  return interval(book.stops[0].year, last.through ?? last.year)
}
export const storyLink = ({ book, index }: Scene) => "#relato/" + book.id + "/" + book.stops[index].id
