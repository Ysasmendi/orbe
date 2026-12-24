import { t, same } from "../i18n.ts"
import { closestEpoch, epochById, epochs, mapId } from "../epochs.ts"
import { clamp, wrap } from "../geo.ts"
import type { Point } from "../geo.ts"

/** A story made by a visitor. It travels in links and files that anybody can
 * write, so every value read from one goes through `readTale`. Texts are only
 * ever shown as plain text. There is no field for markup, links or images. */
export type Kind = "place" | "route" | "pen" | "area" | "text"
export type Mark = {
  id: string
  kind: Kind
  points: Point[]
  text: string
  color: number
  size: number
  /** Still visible, but quieter, in the scenes that follow. */
  stay: boolean
}
/** What the author saw in the part of the map that no panel covered. */
export type View = {
  lat: number
  lon: number
  tilt: number
  bearing: number
  /** Kilometres from top to bottom, at the centre of the view. */
  km: number
  /** Width divided by height. */
  shape: number
}
export type Scene = {
  id: string
  title: string
  date: string
  text: string
  /** A historical map, "hoy" for the current borders or "nada" for none. */
  map: string
  hour: number
  view: View
  marks: Mark[]
}
export type Tale = { title: string; author: string; intro: string; sources: string; scenes: Scene[] }

export const colors = [
  { name: t("Oro", "Gold"), value: "#ffd27a" },
  { name: same("Coral"), value: "#ff8a66" },
  { name: t("Rojo", "Red"), value: "#ff5d67" },
  { name: t("Rosa", "Pink"), value: "#ff9ad5" },
  { name: t("Violeta", "Violet"), value: "#c3a5ff" },
  { name: t("Azul", "Blue"), value: "#62d0ff" },
  { name: t("Verde", "Green"), value: "#6fe3a4" },
  { name: t("Blanco", "White"), value: "#fff8e8" },
] as const
const kinds: Kind[] = ["place", "route", "pen", "area", "text"]
export const kindNames: Record<Kind, string> = {
  place: t("Parada", "Stop"),
  route: t("Ruta", "Route"),
  pen: t("Dibujo", "Drawing"),
  area: t("Zona", "Area"),
  text: t("Rótulo", "Label"),
}
export const limits = {
  title: 90,
  author: 60,
  intro: 400,
  sources: 1500,
  sceneTitle: 90,
  date: 60,
  text: 900,
  label: 60,
  scenes: 40,
  marks: 60,
  points: 500,
  /** Points of the whole story. */
  total: 8000,
}
const fewest: Record<Kind, number> = { place: 1, text: 1, route: 2, pen: 2, area: 3 }

let serial = 0
export const newId = () => "e" + ++serial
export const noMap = "nada"
export const firstView: View = { lat: 24, lon: 10, tilt: 0, bearing: 0, km: 13500, shape: 1.3 }
export const emptyScene = (change: Partial<Scene> = {}): Scene => ({
  id: newId(),
  title: "",
  date: "",
  text: "",
  map: "hoy",
  hour: 12,
  view: firstView,
  marks: [],
  ...change,
})
export const emptyTale = (): Tale => ({
  title: "",
  author: "",
  intro: "",
  sources: "",
  scenes: [emptyScene()],
})
export const newMark = (kind: Kind, points: Point[], change: Partial<Mark> = {}): Mark => ({
  id: newId(),
  kind,
  points,
  text: "",
  color: kind === "text" ? 7 : kind === "area" ? 1 : 0,
  size: 1,
  stay: kind === "place" || kind === "route",
  ...change,
})

// Control characters, and those that reverse or hide the text around them.
// The joiner is kept because it holds many emoji together.
const hidden = /[^\P{C}\u200d]/gu
export function cleanText(value: unknown, most: number, lines = false) {
  if (typeof value !== "string") return ""
  // Cut before cleaning, so that a huge text costs nothing.
  const text = value.slice(0, most * 4).replace(/\r\n?/g, "\n")
  const parts = lines ? text.split("\n") : [text.replace(/[\n\t]/g, " ")]
  const plain = parts.map((line) => line.replace(/\t/g, " ").replace(hidden, "")).join("\n")
  return [...plain.replace(/\n{3,}/g, "\n\n")].slice(0, most).join("").trim()
}

type Loose = Record<string, unknown>
const record = (value: unknown): Loose =>
  value !== null && typeof value === "object" && !Array.isArray(value) ? (value as Loose) : {}
const list = (value: unknown, most: number): unknown[] => (Array.isArray(value) ? value.slice(0, most) : [])
const number = (value: unknown, low: number, high: number, fallback: number) =>
  typeof value === "number" && Number.isFinite(value) ? clamp(value, low, high) : fallback
const whole = (value: unknown, most: number, fallback: number) => Math.round(number(value, 0, most, fallback))

function readPoint(value: unknown): Point | undefined {
  if (!Array.isArray(value)) return
  const [lon, lat] = value
  if (typeof lon !== "number" || typeof lat !== "number") return
  if (!Number.isFinite(lon) || !Number.isFinite(lat) || Math.abs(lat) > 90 || Math.abs(lon) > 540) return
  return [Math.abs(lon) > 180 ? wrap(lon) : lon, clamp(lat, -89.9, 89.9)]
}

/** Keep only what a story can hold. Anything else is dropped, never kept
 * aside: an unknown field cannot reach the page, storage or a new link. */
export function readTale(value: unknown): Tale | undefined {
  const raw = record(value)
  let left = limits.total
  const scenes = list(raw.scenes, limits.scenes).map((item): Scene => {
    const scene = record(item),
      view = record(scene.view)
    const marks: Mark[] = []
    for (const entry of list(scene.marks, limits.marks)) {
      const mark = record(entry)
      const kind = kinds.find((k) => k === mark.kind)
      if (!kind) continue
      const most = fewest[kind] === 1 ? 1 : Math.min(limits.points, left)
      const points = list(mark.points, most)
        .map(readPoint)
        .filter((p) => p !== undefined)
      if (points.length < fewest[kind] || left < points.length) continue
      left -= points.length
      const text = cleanText(mark.text, limits.label)
      if (kind === "text" && !text) continue
      marks.push({
        id: newId(),
        kind,
        points,
        text,
        color: whole(mark.color, colors.length - 1, 0),
        size: whole(mark.size, 2, 1),
        stay: mark.stay === true,
      })
    }
    const map = typeof scene.map === "string" ? scene.map : ""
    return {
      id: newId(),
      title: cleanText(scene.title, limits.sceneTitle),
      date: cleanText(scene.date, limits.date),
      text: cleanText(scene.text, limits.text, true),
      map: map === noMap || epochById.has(map) ? map : "hoy",
      hour: number(scene.hour, 0, 24, 12),
      view: {
        lat: number(view.lat, -89.9, 89.9, firstView.lat),
        lon: number(view.lon, -180, 180, firstView.lon),
        tilt: number(view.tilt, 0, 81, 0),
        bearing: number(view.bearing, -180, 180, 0),
        km: number(view.km, 2, 60000, firstView.km),
        shape: number(view.shape, 0.2, 5, firstView.shape),
      },
      marks,
    }
  })
  if (!scenes.length) return
  return {
    title: cleanText(raw.title, limits.title),
    author: cleanText(raw.author, limits.author),
    intro: cleanText(raw.intro, limits.intro, true),
    sources: cleanText(raw.sources, limits.sources, true),
    scenes,
  }
}

/** A copy that shares nothing with the original, with new identifiers. */
export const copyTale = (tale: Tale) => readTale(tale) ?? emptyTale()

/** Marks of a scene, after those that remain from the scenes before it. */
export function visibleMarks(tale: Tale, index: number) {
  const shown: { mark: Mark; own: boolean }[] = []
  tale.scenes.slice(0, index).forEach((scene) => {
    for (const mark of scene.marks) if (mark.stay) shown.push({ mark, own: false })
  })
  for (const mark of tale.scenes[index]?.marks ?? []) shown.push({ mark, own: true })
  return shown
}

// — Files —
const format = "orbe-historia"
export const biggestFile = 3_000_000
export function writeFile(tale: Tale) {
  const scenes = tale.scenes.map(({ id: _, marks, ...scene }) => ({
    ...scene,
    marks: marks.map(({ id: _, ...mark }) => mark),
  }))
  return JSON.stringify({ format, version: 1, ...tale, scenes }, null, 1)
}
export function readFile(text: string) {
  if (text.length > biggestFile) return
  try {
    const raw = record(JSON.parse(text))
    return raw.format === format ? readTale(raw) : undefined
  } catch {
    return undefined
  }
}
export const fileName = (tale: Tale) =>
  (tale.title || "historia")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50)
    .replace(/^$/, "historia") + ".orbe.json"

// — Links —
// Points are stored as differences, with as many decimals as they need.
export function packPoints(points: Point[]) {
  let digits = 2
  const exact = (d: number) =>
    points.every((p) => p.every((v) => Math.abs(Math.round(v * 10 ** d) - v * 10 ** d) < 1e-6 * 10 ** d))
  while (digits < 5 && !exact(digits)) digits++
  let text = String(digits)
  const before = [0, 0]
  for (const point of points)
    point.forEach((value, i) => {
      const now = Math.round(value * 10 ** digits)
      let delta = now - before[i]
      before[i] = now
      delta = delta < 0 ? ~(delta << 1) : delta << 1
      while (delta >= 32) {
        text += String.fromCharCode((32 | (delta & 31)) + 63)
        delta >>= 5
      }
      text += String.fromCharCode(delta + 63)
    })
  return text
}
export function unpackPoints(text: unknown): Point[] {
  if (typeof text !== "string" || !/^[2-5][?-~]*$/.test(text)) return []
  const scale = 10 ** Number(text[0])
  const values: number[] = []
  let value = 0,
    shift = 0
  for (let i = 1; i < text.length && values.length < limits.total * 2; i++) {
    const bits = text.charCodeAt(i) - 63
    value |= (bits & 31) << shift
    shift += 5
    if (bits >= 32) {
      if (shift > 30) return []
      continue
    }
    values.push((value & 1 ? ~(value >> 1) : value >> 1) + (values.at(-2) ?? 0))
    value = shift = 0
  }
  const points: Point[] = []
  for (let i = 0; i + 1 < values.length; i += 2) points.push([values[i] / scale, values[i + 1] / scale])
  return points
}

const short = (value: number, digits: number) => Number(value.toFixed(digits))
function toRow({ title, author, intro, sources, scenes }: Tale) {
  return [
    title,
    author,
    intro,
    sources,
    scenes.map(({ title, date, text, map, hour, view: v, marks }) => [
      title,
      date,
      text,
      map,
      short(hour, 2),
      [
        short(v.lat, 4),
        short(v.lon, 4),
        short(v.tilt, 1),
        short(v.bearing, 1),
        short(v.km, 1),
        short(v.shape, 2),
      ],
      marks.map((m) => [
        kinds.indexOf(m.kind),
        packPoints(m.points),
        m.text,
        m.color,
        m.size,
        m.stay ? 1 : 0,
      ]),
    ]),
  ]
}
function fromRow(value: unknown) {
  const [title, author, intro, sources, scenes] = list(value, 5)
  return readTale({
    title,
    author,
    intro,
    sources,
    scenes: list(scenes, limits.scenes).map((item) => {
      const [title, date, text, map, hour, view, marks] = list(item, 7)
      const [lat, lon, tilt, bearing, km, shape] = list(view, 6)
      return {
        title,
        date,
        text,
        map,
        hour,
        view: { lat, lon, tilt, bearing, km, shape },
        marks: list(marks, limits.marks).map((mark) => {
          const [kind, points, text, color, size, stay] = list(mark, 6)
          return {
            kind: kinds[Number(kind)],
            points: unpackPoints(points),
            text,
            color,
            size,
            stay: stay === 1,
          }
        }),
      }
    }),
  })
}

function toBase64(bytes: Uint8Array) {
  let text = ""
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}
const fromBase64 = (text: string) =>
  Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0))

/** Read a stream to the end, unless it holds more than expected. A short
 * link can be made to unfold into gigabytes. */
async function collect(stream: ReadableStream<Uint8Array>, most: number) {
  const reader = stream.getReader()
  const parts: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > most) {
      await reader.cancel().catch(() => {})
      throw new Error("Historia demasiado grande")
    }
    parts.push(value)
  }
  const all = new Uint8Array(size)
  let at = 0
  for (const part of parts) {
    all.set(part, at)
    at += part.length
  }
  return all
}
const through = (bytes: Uint8Array<ArrayBuffer>, change: CompressionStream | DecompressionStream) =>
  new Blob([bytes]).stream().pipeThrough(change) as ReadableStream<Uint8Array>

export const linkStart = "#historia/"
const longestLink = 400_000
const biggestTale = 1_500_000

/** The whole story, inside the part of an address that browsers keep for
 * themselves and never send to a server. */
export async function writeLink(tale: Tale) {
  const bytes = new TextEncoder().encode(JSON.stringify(toRow(tale)))
  if (typeof CompressionStream === "undefined") return linkStart + "0" + toBase64(bytes)
  const small = await collect(through(bytes, new CompressionStream("deflate-raw")), Infinity)
  return linkStart + "1" + toBase64(small)
}
export async function readLink(hash: string) {
  const data = hash.startsWith(linkStart) ? hash.slice(linkStart.length) : ""
  if (data.length > longestLink || !/^[01][\w-]+$/.test(data)) return
  try {
    let bytes = fromBase64(data.slice(1))
    if (data[0] === "1")
      bytes = await collect(through(bytes, new DecompressionStream("deflate-raw")), biggestTale)
    return fromRow(JSON.parse(new TextDecoder().decode(bytes)))
  } catch {
    return undefined
  }
}

// — Dates —
/** The year that a date written by hand refers to. */
export function yearOf(date: string) {
  const before =
    /(\d{1,4})\s*(?:a\.?\s*(?:de\s+)?(?:c|n\.?\s*e)\b|antes de cristo|b\.?\s*c(?:\.?\s*e)?\b)/i.exec(date)
  if (before) return -Number(before[1]) || undefined
  const after =
    /(\d{1,4})\s*(?:d\.?\s*(?:de\s+)?(?:c|n\.?\s*e)\b|después de cristo|a\.?\s*d\b|c\.?\s*e\b)/i.exec(date) ??
    /\ba\.?\s*d\.?\s*(\d{1,4})/i.exec(date)
  if (after) return Number(after[1]) || undefined
  const years = date.match(/(?<!\d)\d{3,4}(?!\d)/g)
  return years ? Number(years[0]) || undefined : undefined
}
/** The closest world map to a date, or the current borders without one. */
export function mapFor(date: string) {
  const year = yearOf(date)
  if (!year || year > 2019) return "hoy"
  if (year < epochs[0].year) return noMap
  const epoch = closestEpoch(year)
  return epoch ? mapId(epoch) : "hoy"
}
