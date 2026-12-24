export type Tint = [red: number, green: number, blue: number, alpha: number]

/** A map that covers the globe with coloured territories. Each pixel keeps
 * its territory in red, from 1, and in green and blue the moment when its
 * colour arrives. */
export interface Painted {
  /** Changes with every map, so that the renderer knows when to load it. */
  pixels?: Uint8Array
  width: number
  height: number
  /** How far the colours have spread, from 0 to 1. */
  progress: () => number
  /** Colours in order. An alpha of 0 leaves the ground as it is. */
  tints: () => Tint[]
  /** The territory that stands out, from 1. */
  readonly chosen?: number
  /** Where it paints. */
  readonly covers: "land" | "sea" | "all"
}

export function tintOf(hex: string, alpha = 255): Tint {
  const value = parseInt(hex.slice(1), 16)
  return [value >> 16, (value >> 8) & 255, value & 255, alpha]
}
