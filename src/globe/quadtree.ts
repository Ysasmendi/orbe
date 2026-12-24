import { R, RAD, fromWorld, smooth, unit } from "../geo.ts"
import type { Projection } from "./camera.ts"
import { globalRange } from "./relief.ts"

// A tile references one Web Mercator cell. The two polar caps use the base
// equirectangular textures beyond ±85.05°, where Mercator ends.
export type Cell = { x: number; y: number; z: number; cap: number; id: string; depth?: number }
export const tileId = (x: number, y: number, z: number) => z + "/" + x + "/" + y
export const ancestor = (cell: Cell, z: number) => {
  const d = 2 ** (cell.z - z)
  return tileId(Math.floor(cell.x / d), Math.floor(cell.y / d), z)
}

// A skirt between matching grids can show through at grazing angles. Keep
// it only at a change of mesh or DEM resolution, or where the two patches
// have different fades to the base map at one end of the edge.
type TerrainEdge = { level: number; fade: number[] }
export function skirtEdges(cell: Cell, tiles: Map<string, TerrainEdge>) {
  const { x, y, z } = cell
  const current = tiles.get(cell.id)
  const n = 2 ** z
  function needs(dx: number, dy: number) {
    const other = tiles.get(tileId((x + dx + n) % n, y + dy, z))
    if (!current || !other || other.level !== current.level) return 1
    const side = dx ? 2 : 0
    return Number(current.fade[side] !== other.fade[side] || current.fade[side + 1] !== other.fade[side + 1])
  }
  return [needs(-1, 0), needs(1, 0), needs(0, -1), needs(0, 1)]
}

// Each unset edge keeps its full-resolution neighbour. At the edge of a
// loaded region the vertex and fragment shaders fade back to the base map.
export function transitionEdges(cell: Cell, loaded: Set<string>): [number, number, number, number] {
  const { x, y, z } = cell
  const missing = (i: number, j: number) => {
    for (let k = Math.min(14, z + 2); k >= 7; k--) {
      const factor = 2 ** (k - z),
        n = 2 ** k
      const tx = (Math.floor((x + 0.5 + i) * factor) + n) % n
      if (loaded.has(tileId(tx, Math.floor((y + 0.5 + j) * factor), k))) return 0
    }
    return 1
  }
  return [missing(-0.51, 0), missing(0.51, 0), missing(0, -0.51), missing(0, 0.51)]
}

// Reject a surface patch only if every corner of its height envelope falls
// outside the same clipping plane. Work in homogeneous coordinates to keep
// tiles straddling the eye plane when tilting nearly parallel to a ridge.
function intersects(x: number, y: number, n: number, view: Projection, maxHeight: number) {
  const { eye, right, up, back, width, height, cx, cy, opticalFocal: focal } = view
  const west = (x / n - 0.5) * Math.PI * 2
  const step = Math.PI / n
  const north = fromWorld(0, y / n).lat * RAD
  const south = fromWorld(0, (y + 1) / n).lat * RAD
  const curve = R * (north - south) * step * 0.27
  const padding = (focal + Math.max(width, height)) * curve + 50
  let planes = 0
  for (let i = 0; i < 3; i++) {
    const lon = west + i * step
    const sin = Math.sin(lon),
      cos = Math.cos(lon)
    for (let j = 0; j < 3; j++) {
      const lat = north + (south - north) * j * 0.5
      const px = sin * Math.cos(lat),
        py = Math.sin(lat),
        pz = cos * Math.cos(lat)
      for (let k = 0; k < 2; k++) {
        const r = R + k * maxHeight
        const a = eye[0] - px * r,
          b = eye[1] - py * r,
          c = eye[2] - pz * r
        const distance = back[0] * a + back[1] * b + back[2] * c
        const rx = (right[0] * a + right[1] * b + right[2] * c) * focal
        const ry = (up[0] * a + up[1] * b + up[2] * c) * focal
        if (rx <= cx * distance + padding) planes |= 1
        if (-rx <= (width - cx) * distance + padding) planes |= 2
        if (ry <= (height - cy) * distance + padding) planes |= 4
        if (-ry <= cy * distance + padding) planes |= 8
        if (distance >= -curve) planes |= 16
        if (planes === 31) return true
      }
    }
  }
  return false
}

export function visibleCells(view: Projection, coarse = false, ultra = false) {
  const cells: Cell[] = []
  const { eye, range, opticalFocal: focal, width, height, seated } = view
  const eyeDistance = Math.hypot(...eye)
  const maxHeight = 9 * view.verticalScale
  // Raised peaks behind the sea-level horizon can still be visible.
  const horizon = Math.acos(Math.min(1, R / eyeDistance)) + Math.acos(R / (R + maxHeight))
  const globe = Math.max(0.56, Math.min(1.4, Math.min(width, height) / 850))
  const threshold = range > 9500 ? 500 * globe : Math.max(325, 465 * globe) * (coarse ? 1.38 : 1)
  const density = ultra && range < 1600 && !coarse ? 0.74 : 1
  const maxLevel = range >= globalRange ? 4 : ultra || (seated && !coarse) ? 14 : 13
  // The regional pyramid starts at z5. Retain its much denser DEM on
  // distant slopes and at northern latitudes where Mercator cells shrink.
  const regional = smooth(850, 2050, range) * (1 - smooth(6400, 11000, range))
  const regionalThreshold = threshold * (1 - regional * (coarse ? 0.39 : 0.52))

  function cell(x: number, y: number, z: number) {
    const n = 2 ** z
    const { lon, lat } = fromWorld((x + 0.5) / n, (y + 0.5) / n)
    const [a, b, c] = unit(lon, lat)
    const extent = (Math.PI * 2) / n
    const cos = Math.cos(lat * RAD)
    const side = R * extent * cos
    const angle = Math.min(Math.PI, extent * cos * (0.775 + extent * 0.38))
    if (
      horizon + angle < Math.PI &&
      a * eye[0] + b * eye[1] + c * eye[2] < Math.cos(horizon + angle) * eyeDistance
    )
      return
    const radius = angle * R + maxHeight
    const dist = view.visibleDepth(R * a, R * b, R * c, radius)
    if (dist === undefined) return
    if (z > 3 && !intersects(x, y, n, view, maxHeight)) return
    const centerDistance = Math.hypot(eye[0] - R * a, eye[1] - R * b, eye[2] - R * c)
    const distance = Math.max(seated ? 0.4 : range * 0.57, centerDistance - side * 0.34)
    // At low pitch the far side of the view disappears into the haze.
    // Spend geometry near the camera, with a coarse mesh at the horizon.
    const close = range < 1600
    // Carry a coarse mesh to the true horizon, including over open water.
    if (
      close &&
      dist - radius > range * 5.7 &&
      dist - radius > Math.sqrt(eyeDistance * eyeDistance - R * R) + 28
    )
      return
    // The continuous screen-size estimate is for a representative part of
    // the tile. The horizon cutoffs, however, must apply to the *whole*
    // tile. A corner of a continent-sized parent can be under the camera.
    // Using its centre here would prune every descendant in that region.
    const nearest = centerDistance - radius
    // From a cockpit the ridges on the skyline are the view, not a backdrop.
    const lod = seated
      ? 1 + 1.2 * smooth(16, 60, nearest) + 5 * smooth(70, 150, nearest)
      : close && nearest > range * 5.7
        ? 10
        : close && nearest > range * 2.7
          ? 2.45
          : 1
    const limit = z < 5 ? regionalThreshold : threshold
    if (z < maxLevel && (side * focal) / distance > limit * lod * density) {
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) cell(2 * x + i, 2 * y + j, z + 1)
    } else {
      cells.push({ x, y, z, cap: 0, id: tileId(x, y, z), depth: dist })
    }
  }
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) cell(x, y, 2)
  for (const cap of [-1, 1]) {
    // Both polar discs fit in a sphere of radius 551 km before relief.
    if ((eye[1] * cap) / eyeDistance < Math.cos(horizon + 0.09)) continue
    const depth = view.visibleDepth(0, cap * R, 0, 551 + maxHeight)
    if (depth === undefined) continue
    for (let i = 0; i < 8; i++) cells.push({ x: i, y: 0, z: 3, cap, depth, id: "cap" + cap + "-" + i })
  }
  return cells
}
