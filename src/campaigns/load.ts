import { english } from "../i18n.ts"
import type { Campaign, Tale } from "./model.ts"

export type Library = { campaigns: Campaign[]; words: Record<string, Tale> }
let library: Promise<Library> | undefined
/** Only the language on the screen is downloaded. */
export function loadCampaigns() {
  library ??= Promise.all([
    import("./data.ts"),
    english ? import("./words.en.ts") : import("./words.es.ts"),
  ]).then(([{ campaigns }, { words }]) => ({ campaigns, words }))
  library.catch(() => (library = undefined))
  return library
}
