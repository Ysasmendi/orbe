import WorkerModule from "./relief.worker.ts?worker&inline"
import { reliefPixels } from "./relief.ts"
import { readImage } from "./tiles.ts"
import type { Pixels } from "./tiles.ts"

type Job = { bitmap: ImageBitmap; resolve: (pixels: Pixels) => void; reject: (error: unknown) => void }

function decode(bitmap: ImageBitmap) {
  const image = readImage(bitmap)
  reliefPixels(image)
  return image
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

  read = async (bitmap: ImageBitmap) => {
    if (!this.worker) return decode(bitmap)
    const image = readImage(bitmap)
    const id = this.counter++
    return new Promise<Pixels>((resolve, reject) => {
      this.pending.set(id, { bitmap, resolve, reject })
      try {
        this.worker!.postMessage({ id, image }, [image.rgba.buffer])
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
    for (const { bitmap, resolve, reject } of this.pending.values()) {
      try {
        resolve(decode(bitmap))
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
