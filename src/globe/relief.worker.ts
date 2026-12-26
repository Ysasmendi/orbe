import { preparePixels } from "./preparePixels.ts"
import type { Pixels, TerrainMap } from "./tiles.ts"

function unpack(bitmap: ImageBitmap): Pixels {
  const { width: w, height: h } = bitmap
  const ctx = new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true })!
  ctx.drawImage(bitmap, 0, 0)
  bitmap.close()
  return { w, h, rgba: ctx.getImageData(0, 0, w, h).data }
}

type Job = { id: number; map: TerrainMap } & ({ bitmap: ImageBitmap } | { image: Pixels })

// Keep the pixel readback and multi-scale gradients off the animation
// thread. Transfer the resulting buffers without retaining a second copy.
globalThis.onmessage = ({ data }: MessageEvent<Job>) => {
  const { id, map } = data
  const image = "bitmap" in data ? unpack(data.bitmap) : data.image
  preparePixels(image, map)
  const transfer = [image.rgba.buffer]
  if (image.packed) transfer.push(image.packed.buffer)
  globalThis.postMessage({ id, image }, { transfer })
}
