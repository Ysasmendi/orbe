import type { Point } from "../geo.ts"
import type { Leg } from "./model.ts"

/** The army that Charles Joseph Minard drew in 1869, as digitised by Leland
 * Wilkinson: longitude, latitude and thousands of people still marching. */
type Row = [lon: number, lat: number, thousands: number]
const there: Row[] = [
  [24, 54.9, 340],
  [24.5, 55, 340],
  [25.5, 54.5, 340],
  [26, 54.7, 320],
  [27, 54.8, 300],
  [28, 54.9, 280],
  [28.5, 55, 240],
  [29, 55.1, 210],
  [30, 55.2, 180],
  [30.3, 55.3, 175],
  [32, 54.8, 145],
  [33.2, 54.9, 140],
  [34.4, 55.5, 127.1],
  [35.5, 55.4, 100],
  [36, 55.5, 100],
  [37.6, 55.8, 100],
]
const back: Row[] = [
  [37.7, 55.7, 100],
  [37.5, 55.7, 98],
  [37, 55, 97],
  [36.8, 55, 96],
  [35.4, 55.3, 87],
  [34.3, 55.2, 55],
  [33.3, 54.8, 37],
  [32, 54.6, 24],
  [30.4, 54.4, 20],
  [29.2, 54.3, 20],
  [28.5, 54.2, 20],
  [28.3, 54.3, 20],
  [27.5, 54.5, 20],
  [26.8, 54.3, 12],
  [26.4, 54.4, 14],
  [25, 54.4, 8],
  [24.4, 54.4, 4],
  [24.2, 54.4, 4],
  [24.1, 54.4, 4],
]
/** The two bodies that left the main road. */
const north: Row[] = [
  [24, 55.1, 60],
  [24.5, 55.2, 60],
  [25.5, 54.7, 60],
  [26.6, 55.7, 40],
  [27.4, 55.6, 33],
  [28.7, 55.5, 33],
]
const northBack: Row[] = [
  [28.7, 55.5, 33],
  [29.2, 54.2, 30],
  [28.5, 54.1, 30],
  [28.3, 54.2, 28],
]
const riga: Row[] = [
  [24, 55.2, 22],
  [24.5, 55.3, 22],
  [24.6, 55.8, 6],
]
const rigaBack: Row[] = [
  [24.6, 55.8, 6],
  [24.2, 54.4, 6],
  [24.1, 54.4, 6],
]

const flow = (side: Leg["side"], rows: Row[]): Leg => ({
  side,
  points: rows.map(([lon, lat]): Point => [lon, lat]),
  force: rows.map(([, , thousands]) => thousands),
  exact: true,
})
export const advance = (from: number, to: number) => flow("own", there.slice(from, to + 1))
export const retreat = (from: number, to: number) => flow("foe", back.slice(from, to + 1))
export const wings = (part: "start" | "back" | "end") =>
  part === "start"
    ? [flow("own", north), flow("own", riga)]
    : part === "back"
      ? [flow("foe", northBack)]
      : [flow("foe", rigaBack)]
