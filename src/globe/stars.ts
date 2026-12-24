import { RAD } from "../geo.ts"

const BYTES = 6

/** Position, brightness and colour of each star in the packed catalogue. */
export function readStars(data: ArrayBuffer) {
  const view = new DataView(data)
  const count = Math.floor(data.byteLength / BYTES)
  const position = new Float32Array(count * 3)
  const look = new Float32Array(count * 2)
  for (let i = 0; i < count; i++) {
    const at = i * BYTES
    const ra = (view.getUint16(at, true) / 65536) * 360 * RAD
    const dec = (view.getInt16(at + 2, true) / 32767) * 90 * RAD
    position.set([Math.sin(ra) * Math.cos(dec), Math.sin(dec), Math.cos(ra) * Math.cos(dec)], i * 3)
    look.set([view.getUint8(at + 4) / 25 - 2, view.getUint8(at + 5) / 100 - 0.4], i * 2)
  }
  return { position, look, count }
}
