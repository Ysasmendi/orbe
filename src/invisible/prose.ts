import { english } from "../i18n"

export type Prose = typeof import("./prose.es")
let words: Promise<Prose> | undefined
/** Only the language on the screen is downloaded. */
export function loadProse() {
  words ??= english ? import("./prose.en") : import("./prose.es")
  words.catch(() => (words = undefined))
  return words
}
