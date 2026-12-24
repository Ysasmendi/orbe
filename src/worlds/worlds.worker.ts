import type { Ground } from "./simulate.ts"
import { prepare, solve } from "./solve.ts"
import type { Materials, Problem } from "./solve.ts"

let ground: Ground | undefined

globalThis.onmessage = async ({
  data,
}: MessageEvent<{ id: number; materials?: Materials; atlas?: string; problem?: Problem }>) => {
  const { id, materials, atlas, problem } = data
  try {
    if (materials) {
      const reply = await fetch(atlas!)
      if (!reply.ok) throw new Error("No se pudieron leer los contornos")
      ground = prepare(materials, await reply.json())
      globalThis.postMessage({ id, result: ground })
    } else {
      const result = solve(ground!, problem!)
      globalThis.postMessage({ id, result }, { transfer: [result.owner.buffer, result.pixels.buffer] })
    }
  } catch (error) {
    globalThis.postMessage({ id, error: String(error) })
  }
}
