import { prose } from "./prose.ts"

/** The atlas files name each region and kind of landform in Spanish, and the
 * code uses those names as keys. Translate them only to show them. */
export const regionName = (name: string) => prose?.regions[name] ?? name
export const landformName = (name: string) => prose?.landforms[name] ?? name
