import { epochs } from "../epochs.ts"
import type { Epoch } from "../epochs.ts"
import { happenings } from "./events.ts"
import type { Happening } from "./events.ts"

/** Something for the film to stop at. A map only appears on its own date. */
export type Beat = { year: number } & ({ map: Epoch; event?: never } | { event: Happening; map?: never })

export const maps = epochs.filter((e) => e.year)

/** Maps show the end of their year, so the events of that year come first.
 * The map of 1914 is the exception. It is dated on the first of June. */
const place = (beat: Beat) => beat.year + (beat.map ? (beat.year === 1914 ? 0.1 : 0.9) : 0.5)

export function beatsOf(from: number, to: number, keep: (event: Happening) => boolean = () => true): Beat[] {
  const list: Beat[] = [
    ...maps.map((map) => ({ year: map.year, map })),
    ...happenings.filter(keep).map((event) => ({ year: event.year, event })),
  ].filter(({ year }) => year >= from && year <= to)
  const order = new Map(list.map((beat, i) => [beat, i]))
  return list.sort((a, b) => place(a) - place(b) || order.get(a)! - order.get(b)!)
}

/** The civil year between two beats. There is no year zero. */
export function yearBetween(a: number, b: number, t: number) {
  const serial = (year: number) => (year < 0 ? year + 1 : year)
  const now = Math.floor(serial(a) + (serial(b) - serial(a)) * t + 1e-9)
  return now <= 0 ? now - 1 : now
}
