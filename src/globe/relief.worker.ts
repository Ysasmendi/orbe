import { reliefPixels } from "./relief.ts"
import type { Pixels } from "./tiles.ts"

// Keep the expensive multi-scale gradients off the animation thread. Only
// the backing store changes owner. No second height pyramid is retained.
globalThis.onmessage = ({ data }: MessageEvent<{ id: number; image: Pixels }>) => {
  const { id, image } = data
  const packed = reliefPixels(image)
  globalThis.postMessage({ id, image }, { transfer: [packed.buffer] })
}
