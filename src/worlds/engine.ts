import WorkerModule from "./worlds.worker.ts?worker&inline"
import type { Ground } from "./simulate.ts"
import { prepare, solve } from "./solve.ts"
import type { Materials, Problem, Solution } from "./solve.ts"

type Reply = { id: number; result?: unknown; error?: string }

/** Runs the simulation off the main thread, or on it where the browser
 * does not allow workers. */
export class Solver {
  private worker?: Worker
  private counter = 0
  private pending = new Map<number, { resolve: (value: never) => void; reject: (error: Error) => void }>()
  private ground?: Ground

  constructor() {
    try {
      const worker = new WorkerModule()
      worker.onmessage = ({ data }: MessageEvent<Reply>) => {
        const job = this.pending.get(data.id)
        this.pending.delete(data.id)
        if (data.error) job?.reject(new Error(data.error))
        else job?.resolve(data.result as never)
      }
      worker.onerror = (error) => {
        error.preventDefault()
        this.fail()
      }
      this.worker = worker
    } catch {
      // The simulation also runs here, though the page stops meanwhile.
    }
  }

  private fail() {
    this.worker?.terminate()
    this.worker = undefined
    for (const job of this.pending.values()) job.reject(new Error("worker"))
    this.pending.clear()
  }

  private ask<T>(message: object) {
    const id = this.counter++
    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, { resolve, reject })
      this.worker!.postMessage({ id, ...message })
    })
  }

  async prepare(materials: Materials): Promise<Ground> {
    const atlas = new URL("./atlas/areas.json", location.href).href
    if (this.worker) {
      try {
        return (this.ground = await this.ask<Ground>({ materials, atlas }))
      } catch (error) {
        if (this.worker) throw error
      }
    }
    const reply = await fetch(atlas)
    if (!reply.ok) throw new Error("No se pudieron leer los contornos")
    return (this.ground = prepare(materials, await reply.json()))
  }

  async solve(problem: Problem): Promise<Solution> {
    if (this.worker) {
      try {
        return await this.ask<Solution>({ problem })
      } catch (error) {
        if (this.worker) throw error
      }
    }
    return solve(this.ground!, problem)
  }

  dispose() {
    this.fail()
  }
}
