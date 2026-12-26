import { canopySurface, rockSurface } from "./ground.ts"

// Keep this one-off calculation out of the DEM queue during a descent.
globalThis.onmessage = ({ data: size }: MessageEvent<number>) => {
  const rock = rockSurface(size)
  const canopy = canopySurface(size)
  globalThis.postMessage({ rock, canopy }, { transfer: [rock.buffer, canopy.buffer] })
}
