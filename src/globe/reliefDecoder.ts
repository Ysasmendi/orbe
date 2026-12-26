import WorkerModule from "./relief.worker.ts?worker&inline"
import { preparePixels } from "./preparePixels.ts"
import { readImage } from "./tiles.ts"
import type { Pixels, TerrainMap } from "./tiles.ts"

type Job = {
  bitmap: ImageBitmap
  map: TerrainMap
  resolve: (pixels: Pixels) => void
  reject: (error: unknown) => void
}

export class ReliefDecoder {
  private worker?: Worker
  private counter = 0
  private pending = new Map<number, Job>()

  constructor() {
    try {
      const worker = new WorkerModule()
      worker.onmessage = ({ data }: MessageEvent<{ id: number; image: Pixels }>) => {
        this.pending.get(data.id)?.resolve(data.image)
        this.pending.delete(data.id)
      }
      worker.onerror = (error) => {
        error.preventDefault()
        this.fallback()
      }
      worker.onmessageerror = this.fallback
      this.worker = worker
    } catch {
      // Some embedded browsers disallow workers. The map still works.
    }
  }

  read = async (bitmap: ImageBitmap, map: TerrainMap) => {
    if (!this.worker) return preparePixels(readImage(bitmap), map)
    const id = this.counter++
    return new Promise<Pixels>((resolve, reject) => {
      this.pending.set(id, { bitmap, map, resolve, reject })
      if (typeof OffscreenCanvas !== "undefined") {
        try {
          // Retain the original for recovery until the worker replies.
          this.worker!.postMessage({ id, bitmap, map })
          return
        } catch {
          // Some browsers support transferring but not cloning a bitmap.
        }
      }
      try {
        const image = readImage(bitmap)
        this.worker!.postMessage({ id, image, map }, [image.rgba.buffer])
      } catch {
        this.fallback()
      }
    })
  }

  // The bitmap is valid up to the point where its derived data is ready.
  // It can restore a transferred buffer if the worker fails to start.
  private fallback = () => {
    this.worker?.terminate()
    this.worker = undefined
    for (const { bitmap, map, resolve, reject } of this.pending.values()) {
      try {
        resolve(preparePixels(readImage(bitmap), map))
      } catch (error) {
        reject(error)
      }
    }
    this.pending.clear()
  }

  dispose() {
    this.worker?.terminate()
    this.worker = undefined
    for (const job of this.pending.values()) job.reject(new DOMException("Cancelado", "AbortError"))
    this.pending.clear()
  }
}
