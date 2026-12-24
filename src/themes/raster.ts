import type { Areas } from "../atlas.ts"
import { clamp } from "../geo.ts"

export const W = 4096
export const H = 2048

/** Which territory covers each cell, from 1. Its shape is filled row by row
 * and then reaches a little out to sea, so that no beach is left blank. */
export function rasterise(areas: Areas, order: Map<string, number>, w = W, h = H, spread = 4) {
  const grid = new Uint16Array(w * h)
  for (const { code, rings, minY, maxY, minX, maxX } of areas) {
    const id = order.get(code)! + 1
    const top = clamp(Math.ceil(((90 - maxY) / 180) * h - 0.5), 0, h - 1),
      bottom = clamp(Math.floor(((90 - minY) / 180) * h - 0.5), 0, h - 1)
    // A tiny island may fall between two rows. Give it one cell.
    const x = clamp(Math.floor((((minX + maxX) / 2 + 180) / 360) * w), 0, w - 1),
      y = clamp(Math.floor(((90 - (minY + maxY) / 2) / 180) * h), 0, h - 1)
    if ((maxX - minX) * w < 720 && (maxY - minY) * h < 360) grid[y * w + x] ||= id
    if (bottom < top) continue
    const rows: number[][] = Array.from({ length: bottom - top + 1 }, () => [])
    for (const ring of rings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [ax, ay] = ring[j],
          [bx, by] = ring[i]
        if (ay === by) continue
        const from = Math.max(top, Math.ceil(((90 - Math.max(ay, by)) / 180) * h - 0.5)),
          to = Math.min(bottom, Math.ceil(((90 - Math.min(ay, by)) / 180) * h - 0.5) - 1)
        for (let row = from; row <= to; row++) {
          const lat = 90 - ((row + 0.5) / h) * 180
          rows[row - top].push(ax + ((lat - ay) / (by - ay)) * (bx - ax))
        }
      }
    }
    rows.forEach((cuts, row) => {
      cuts.sort((a, b) => a - b)
      const base = (row + top) * w
      for (let i = 0; i + 1 < cuts.length; i += 2) {
        const left = Math.max(0, Math.ceil(((cuts[i] + 180) / 360) * w - 0.5)),
          right = Math.min(w - 1, Math.floor(((cuts[i + 1] + 180) / 360) * w - 0.5))
        grid.fill(id, base + left, base + right + 1)
      }
    })
  }
  extend(grid, w, h, spread)
  return grid
}

function extend(grid: Uint16Array, w: number, h: number, steps: number) {
  let edge: number[] = []
  for (let y = 1; y < h - 1; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      if (
        grid[i] &&
        (!grid[i - w] || !grid[i + w] || !grid[x ? i - 1 : i + w - 1] || !grid[x < w - 1 ? i + 1 : i - w + 1])
      )
        edge.push(i)
    }
  for (let step = 0; step < steps; step++) {
    const next: number[] = []
    for (const i of edge) {
      const x = i % w,
        y = (i - x) / w
      for (const j of [
        y ? i - w : i,
        y < h - 1 ? i + w : i,
        x ? i - 1 : i + w - 1,
        x < w - 1 ? i + 1 : i - w + 1,
      ])
        if (!grid[j]) {
          grid[j] = grid[i]
          next.push(j)
        }
    }
    edge = next
  }
}

/** Every pair of territories that touch, as positions from 0. */
export function neighbours(grid: Uint16Array, w = W, h = H): [number, number][] {
  const pairs = new Set<number>()
  for (let y = 1; y < h; y += 2)
    for (let x = 1; x < w; x++) {
      const i = y * w + x,
        a = grid[i]
      if (!a) continue
      for (const b of [grid[i - 1], grid[i - w]])
        if (b && b !== a) pairs.add(Math.min(a, b) * 65536 + Math.max(a, b))
    }
  return [...pairs].map((n) => [Math.floor(n / 65536) - 1, (n % 65536) - 1])
}
