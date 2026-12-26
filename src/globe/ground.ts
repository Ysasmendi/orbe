/**
 * Two tileable surfaces for the last few kilometres, where satellite pixels
 * and height samples are wider than the things on the ground. They only bend
 * the light and tint the material. Heights, borders and contours never move.
 *
 * Red and green hold the slope, blue the height. Alpha is the depth of the
 * cracks in the rock, or a random number for each tree crown.
 */
const noise = (seed: number, count: number) => {
  const values = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0
    values[i] = (seed >>> 0) / 4294967296
  }
  return values
}
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)

/** Periodic gradient noise, between about -1 and 1. */
function layer(size: number, cells: number, seed: number) {
  const angles = noise(seed, cells * cells).map((v) => v * Math.PI * 2)
  // Every pixel samples four corners, but the direction at each corner is fixed.
  const east = Float64Array.from(angles, Math.cos)
  const north = Float64Array.from(angles, Math.sin)
  const result = new Float32Array(size * size)
  const at = (i: number, j: number, x: number, y: number) => {
    const k = ((j + cells) % cells) * cells + ((i + cells) % cells)
    return east[k] * x + north[k] * y
  }
  for (let y = 0; y < size; y++) {
    const v = (y * cells) / size,
      j = Math.floor(v),
      dy = v - j,
      wy = ease(dy)
    for (let x = 0; x < size; x++) {
      const u = (x * cells) / size,
        i = Math.floor(u),
        dx = u - i,
        wx = ease(dx)
      const top = at(i, j, dx, dy) * (1 - wx) + at(i + 1, j, dx - 1, dy) * wx
      const bottom = at(i, j + 1, dx, dy - 1) * (1 - wx) + at(i + 1, j + 1, dx - 1, dy - 1) * wx
      result[y * size + x] = 1.5 * (top * (1 - wy) + bottom * wy)
    }
  }
  return result
}

function pack(size: number, height: Float32Array, extra: Float32Array, strength: number) {
  const bytes = new Uint8Array(size * size * 4)
  const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)))
  for (let y = 0; y < size; y++) {
    const above = ((y + size - 1) % size) * size,
      below = ((y + 1) % size) * size,
      row = y * size
    for (let x = 0; x < size; x++) {
      const i = row + x
      const dx = height[row + ((x + 1) % size)] - height[row + ((x + size - 1) % size)]
      const dy = height[below + x] - height[above + x]
      bytes[i * 4] = byte(0.5 + dx * strength)
      bytes[i * 4 + 1] = byte(0.5 + dy * strength)
      bytes[i * 4 + 2] = byte(height[i])
      bytes[i * 4 + 3] = byte(extra[i])
    }
  }
  return bytes
}

export function rockSurface(size: number) {
  const height = new Float32Array(size * size).fill(0.5)
  const cracks = new Float32Array(size * size)
  let weight = 0.27
  for (const [k, cells] of [4, 8, 16, 32, 64, 128].entries()) {
    if (cells * 2 > size) break
    const values = layer(size, cells, 7919 * (k + 3))
    for (let i = 0; i < height.length; i++) {
      // Folding the noise at zero gives sharp edges between smooth faces.
      const ridge = 1 - Math.min(1, Math.abs(values[i]) * 2.2)
      height[i] += weight * (0.55 * values[i] + 0.45 * (0.5 - ridge))
    }
    weight *= 0.62
  }
  // Joints between blocks. They break off where the rock is sound.
  const sound = layer(size, 4, 90121),
    bend = layer(size, 32, 5113)
  for (const [across, share] of [
    [9, 1],
    [23, 0.7],
  ]) {
    const jitter = noise(across * 977, across * across * 2)
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const i = y * size + x
        const u = (x * across) / size + bend[i] * 0.22,
          v = (y * across) / size + bend[(i + size * 7) % bend.length] * 0.22
        let first = Infinity,
          second = Infinity
        for (let b = Math.floor(v) - 1; b <= v + 1; b++)
          for (let a = Math.floor(u) - 1; a <= u + 1; a++) {
            const k = 2 * (((b + across) % across) * across + ((a + across) % across))
            const dx = a + jitter[k] - u,
              dy = b + jitter[k + 1] - v
            const d = dx * dx + dy * dy
            if (d < first) {
              second = first
              first = d
            } else second = Math.min(second, d)
          }
        const joint = Math.max(0, 1 - (Math.sqrt(second) - Math.sqrt(first)) / 0.13)
        cracks[i] = Math.max(cracks[i], share * joint * Math.min(1, Math.max(0, sound[i] * 2.4 + 0.25)))
      }
  }
  return pack(size, height, cracks, 3.4)
}

export function canopySurface(size: number, across = 16) {
  const jitter = noise(4111, across * across * 3)
  const height = new Float32Array(size * size)
  const crown = new Float32Array(size * size)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = (x * across) / size,
        v = (y * across) / size
      let best = Infinity,
        id = 0
      for (let j = Math.floor(v) - 1; j <= v + 1; j++)
        for (let i = Math.floor(u) - 1; i <= u + 1; i++) {
          const k = 3 * (((j + across) % across) * across + ((i + across) % across))
          const radius = 0.72 + 0.5 * jitter[k + 2]
          const dx = i + 0.15 + 0.7 * jitter[k] - u,
            dy = j + 0.15 + 0.7 * jitter[k + 1] - v
          const d = (dx * dx + dy * dy) / (radius * radius)
          if (d < best) {
            best = d
            id = jitter[k + 2]
          }
        }
      const i = y * size + x
      height[i] = Math.sqrt(Math.max(0, 1 - best * 1.15))
      crown[i] = id
    }
  return pack(size, height, crown, 1.5)
}
