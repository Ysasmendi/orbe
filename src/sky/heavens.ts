import { RAD, unit, wrap } from "../geo.ts"
import type { Vector } from "../geo.ts"

/** Where the sun, the moon and the stars are around the turning Earth.
 * Vectors use the axes of the globe: x to 90° E, y to the north pole and
 * z to the Greenwich meridian. */
export type Heavens = {
  sun: Vector
  /** Kilometres from the centre of the Earth. */
  moon?: Vector
  /** Longitude below the vernal point: it fixes the stars to the sky. */
  aries: number
}

/** Low-precision position of the sun, good to about 0.01° in this century.
 * Astronomical Almanac, section C. */
export function almanac(ms: number) {
  const days = ms / 86400000 - 10957.5
  const mean = 280.46 + 0.9856474 * days
  const anomaly = (357.528 + 0.9856003 * days) * RAD
  const lambda = (mean + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * RAD
  const tilt = (23.439 - 0.0000004 * days) * RAD
  const ra = Math.atan2(Math.cos(tilt) * Math.sin(lambda), Math.cos(lambda)) / RAD
  const dec = Math.asin(Math.sin(tilt) * Math.sin(lambda)) / RAD
  const sidereal = 280.46061837 + 360.98564736629 * days
  return { ra, dec, lon: wrap(ra - sidereal), aries: wrap(-sidereal) }
}

/** The atlas light: the sun over the equator, at a chosen longitude. The
 * stars turn with it, as they are in the sky on that day of the year. */
export function atlasLight(lon: number, ms: number): Heavens {
  return { sun: unit(lon, 0), aries: wrap(lon - almanac(ms).ra) }
}

/** Solar time at a meridian, from 0 to 24. */
export function solarHour([x, , z]: Vector, lon: number) {
  return (12 + wrap(lon - Math.atan2(x, z) / RAD) / 15 + 24) % 24
}

/** Hours of daylight at a latitude, with the usual allowance for refraction
 * and for the size of the solar disc. */
export function daylight(lat: number, declination: number) {
  const a = -0.833 * RAD
  const phi = lat * RAD,
    d = declination * RAD
  const cosine = (Math.sin(a) - Math.sin(phi) * Math.sin(d)) / (Math.cos(phi) * Math.cos(d))
  if (cosine <= -1) return 24
  if (cosine >= 1) return 0
  return (Math.acos(cosine) / RAD / 180) * 24
}
