import { coverWeights } from "./cover.ts"
import { reliefPixels } from "./relief.ts"
import { terrainPixels } from "./terrain.ts"
import type { Pixels, TerrainMap } from "./tiles.ts"

// Regional heights already fit in one channel. For Terrarium heights and
// land cover, keep the source for picking and share the derived GPU buffer.
export function preparePixels(image: Pixels, map: TerrainMap) {
  if (map === "regional") reliefPixels(image)
  else if (map === "cover") image.packed = coverWeights(image)
  else image.packed = terrainPixels(image, map.row, map.zoom, [])
  return image
}
