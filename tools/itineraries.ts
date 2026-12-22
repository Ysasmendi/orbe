// Select the cells most useful when a reader first opens a close-up.
// These samples form a bounded offline cache, independent of screen size.
import summits from "../src/globe/summits.json" with { type: "json" }
import { chapters } from "../src/explore.ts"
import { readFileSync } from "node:fs"
import { CameraRig } from "../src/globe/camera.ts"
import { visibleCells, ancestor } from "../src/globe/quadtree.ts"
import { angular, fromWorld, R, RAD, decode, toWorld } from "../src/geo.ts"

const dem = new Set<string>()
const cover = new Set<string>()
const backup = new Set<string>()
const materials = new Set<string>()

for (const chapter of chapters) {
  if (chapter.span > 250) continue
  const scores = new Map<string, number>()
  for (const [w, h, weight] of [
    [1440, 900, 2],
    [1366, 768, 2],
    [1024, 768, 1],
    [390, 844, 1],
    [1920, 1080, 1],
  ]) {
    const rig = new CameraRig()
    rig.resize(w, h)
    rig.sheet = true
    rig.reducedMotion = true
    rig.fly(chapter, chapter.tilt, chapter.bearing)
    rig.tick(performance.now(), 16)
    const p = rig.projection
    for (const c of visibleCells(p)) {
      if (c.z < 7 || c.cap) continue
      const { lon, lat } = fromWorld((c.x + 0.5) / 2 ** c.z, (c.y + 0.5) / 2 ** c.z)
      const pixel = p.project(lon, lat)
      const d = Math.hypot((pixel.x - p.cx) / w, (pixel.y - p.cy) / h)
      const score = weight / (0.1 + d * d)
      scores.set(c.id, (scores.get(c.id) ?? 0) + score)
      if (c.z > 7 && d < 0.8 && p.range < 900) cover.add(ancestor(c, c.z - 1))
    }
  }
  for (const [id] of [...scores.entries()].sort((a, b) => b[1] - a[1]).slice(0, 40)) dem.add(id)

  // Keep a coarser parent behind the horizon. At grazing angles a band
  // beyond the first view would otherwise depend on the network.
  const maximum = Math.max(
    7,
    Math.floor(Math.log2((2 * Math.PI * R * Math.cos(chapter.lat * RAD)) / (chapter.span * 3.4))),
  )
  for (const [w, h] of [
    [1440, 900],
    [390, 844],
  ]) {
    const rig = new CameraRig()
    rig.resize(w, h)
    rig.sheet = true
    rig.reducedMotion = true
    rig.fly(chapter, 80, chapter.bearing)
    rig.tick(performance.now(), 16)
    const p = rig.projection
    for (const c of visibleCells(p)) {
      if (c.z < 7 || c.cap) continue
      const center = fromWorld((c.x + 0.5) / 2 ** c.z, (c.y + 0.5) / 2 ** c.z)
      const radius = ((R * 2 * Math.PI) / 2 ** c.z) * Math.cos(center.lat * RAD) * 0.75
      const distance = angular(p.origin, center) * R
      if (distance > p.range * 2.6 + radius) continue
      let have = false
      for (let z = c.z; z >= 7; z--) if (dem.has(ancestor(c, z))) have = true
      if (!have) backup.add(ancestor(c, Math.min(maximum, c.z)))
      if (c.z >= 8 && distance < p.range * 1.35 + radius)
        materials.add(ancestor(c, Math.min(maximum, c.z - 1)))
    }
  }
}
for (const key of backup) dem.add(key)
for (const key of materials) cover.add(key)

// Keep a contiguous corridor under the trans-Pyrenean flight, even when
// the camera points away from the original chapter's field of view.
function include(lat: number, lon: number, z: number, padding: number) {
  const p = toWorld({ lat, lon })
  const x = p.x * 2 ** z,
    y = p.y * 2 ** z
  for (let i = Math.floor(x - padding); i <= x + padding; i++)
    for (let j = Math.floor(y - padding); j <= y + padding; j++) {
      dem.add([z, i, j].join("/"))
      cover.add([z - 1, i >> 1, j >> 1].join("/"))
    }
}
const all = JSON.parse(readFileSync("public/atlas/borders.json", "utf8"))
for (const segment of all["ESP-FRA"].segments) {
  for (const [lon, lat] of decode(segment[3])) {
    include(lat, lon, 10, 0.3)
    include(lat, lon, 11, 0)
  }
}
for (const [lat, lon] of [
  [27.988, 86.925],
  [28.267, -16.64],
  [42.47, 1.98],
  [43.344, -1.766],
  [42.68, 0.632],
]) {
  include(lat, lon, 12, 0.5)
}
// Hold terrain and cover behind the whole Copernicus frame, including
// the two summits that can be reached from search and the thematic layers.
for (const place of summits) {
  for (const z of [10, 11, 12]) {
    const km = (2 * Math.PI * R * Math.cos(place.lat * RAD)) / 2 ** z
    include(place.lat, place.lon, z, (place.span * (z === 12 ? 0.34 : 0.6)) / km)
  }
}
console.log(JSON.stringify({ dem: [...dem], cover: [...cover] }))
