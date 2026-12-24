import { epochs } from "../epochs.ts"
import { lineageById, lineageOf, lineages } from "./lineages.ts"
import type { Lineage } from "./lineages.ts"
import { nameOf } from "./names.ts"
import { centuries as palette, plain } from "../palette.ts"

type Row = [year: number, area: number, lon?: number, lat?: number, room?: number]
type Life = { colour: number; region?: 1; at: Row[] }
type Measures = {
  names: Record<string, Life>
  changes: Record<string, [from: string, to: string, area: number][]>
}
/** One name on one map. Areas are in thousands of square kilometres. */
export type Mark = {
  name: string
  area: number
  lon?: number
  lat?: number
  /** Kilometres from the label to the nearest edge. */
  room: number
  region: boolean
}
/** A state or a curated life that can be followed on the map. */
export type Subject = { id: string; title: string; colour: string; lineage?: Lineage }
export type Moment = { year: number; own: number; colonies: number; names: string[] }
export type Change = { from: number; to: number; gained: [string, number][]; lost: [string, number][] }

/** The dates of the world maps, in order. */
export const years = epochs.filter((e) => e.year).map((e) => e.year)
/** The collection changes here, so sizes on either side do not compare. */
export const SEAM = 1886
export const sameSource = (a: number, b: number) => a < SEAM === b < SEAM

/** The sizes, labels and exchanges of land measured on every world map. */
export class Ledger {
  private lives = new Map<string, { colour: number; region: boolean; at: Map<number, Row> }>()
  private marks = new Map<number, Mark[]>()
  private changes = new Map<number, Measures["changes"][string]>()

  constructor(...parts: Measures[]) {
    for (const { names, changes } of parts) {
      for (const [name, { colour, region, at }] of Object.entries(names)) {
        let life = this.lives.get(name)
        if (!life) this.lives.set(name, (life = { colour, region: !!region, at: new Map() }))
        for (const row of at) {
          life.at.set(row[0], row)
          const [year, area, lon, lat, room = 0] = row
          const list = this.marks.get(year)
          const mark = { name, area, lon, lat, room, region: !!region }
          if (list) list.push(mark)
          else this.marks.set(year, [mark])
        }
      }
      for (const [year, list] of Object.entries(changes)) this.changes.set(Number(year), list)
    }
    for (const list of this.marks.values()) list.sort((a, b) => b.room - a.room)
  }

  on(year: number) {
    return this.marks.get(year) ?? []
  }
  isRegion(name: string) {
    return this.lives.get(name)?.region ?? false
  }
  tint(name: string, year: number) {
    const life = this.lives.get(name)
    if (!life || life.region) return plain
    return lineageOf(name, year)?.colour ?? palette[life.colour]
  }

  /** "roma" is a curated life. Any other text is a name of the maps. */
  subject(id: string): Subject | undefined {
    const lineage = lineageById.get(id)
    if (lineage) return { id, title: lineage.title, colour: lineage.colour, lineage }
    if (!this.lives.has(id)) return
    return { id, title: nameOf(id), colour: this.tint(id, [...this.lives.get(id)!.at.keys()][0]) }
  }
  /** The most useful life for a name on a map. */
  subjectOf(name: string, year: number) {
    return this.subject(lineageOf(name, year)?.id ?? name)
  }
  belongs({ id, lineage }: Subject, name: string, year: number) {
    if (!lineage) return name === id
    return lineage.names.some((s) => s.name === name && year >= s.from && year <= s.to)
  }

  moments(subject: Subject): Moment[] {
    const spans = subject.lineage?.names ?? [
      { name: subject.id, from: -Infinity, to: Infinity, colony: false },
    ]
    const found = new Map<number, Moment>()
    for (const { name, from, to, colony } of spans)
      for (const [year, area] of this.lives.get(name)?.at.values() ?? []) {
        if (year < from || year > to) continue
        let moment = found.get(year)
        if (!moment) found.set(year, (moment = { year, own: 0, colonies: 0, names: [] }))
        moment[colony ? "colonies" : "own"] += area
        moment.names.push(name)
      }
    return [...found.values()].sort((a, b) => a.year - b.year)
  }

  /** Land won and lost between consecutive maps, without internal moves. */
  exchanges(subject: Subject): Change[] {
    const list: Change[] = []
    years.forEach((to, i) => {
      const from = years[i - 1]
      const flows = i ? this.changes.get(to) : undefined
      if (!flows) return
      const gained: [string, number][] = [],
        lost: [string, number][] = []
      for (const [a, b, area] of flows) {
        const had = !!a && this.belongs(subject, a, from),
          has = !!b && this.belongs(subject, b, to)
        if (had === has) continue
        if (has) gained.push([a, area])
        else lost.push([b, area])
      }
      if (gained.length || lost.length) list.push({ from, to, gained, lost })
    })
    return list
  }

  search(text: string, limit = 12): Subject[] {
    const plainText = (t: string) =>
      t
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
    const query = plainText(text.trim())
    if (!query) return []
    const rank = (title: string) => {
      const at = plainText(title).indexOf(query)
      return at < 0 ? Infinity : at === 0 ? 0 : 1
    }
    const curated = lineages.filter(
      (l) => rank(l.title) < 2 || l.names.some((s) => rank(nameOf(s.name)) === 0),
    )
    const names = [...this.lives]
      .map(([name, life]) => ({ name, order: rank(nameOf(name)), maps: life.at.size }))
      .filter(({ order }) => order < 2)
      .sort((a, b) => a.order - b.order || b.maps - a.maps)
    return [...curated.map((l) => l.id), ...names.map((n) => n.name)]
      .slice(0, limit)
      .map((id) => this.subject(id)!)
  }
}

let pending: Promise<Ledger> | undefined
export function fetchLedger() {
  pending ??= Promise.all(
    ["lives-1871", "lives-2019"].map(async (name) => {
      const reply = await fetch("./layers/" + name + ".json")
      if (!reply.ok) throw new Error("No se pudo leer la historia de los territorios")
      return (await reply.json()) as Measures
    }),
  )
    .then((parts) => new Ledger(...parts))
    .catch((error) => {
      pending = undefined
      throw error
    })
  return pending
}
