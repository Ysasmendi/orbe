import { english } from "../i18n"
import type { Mode } from "./model"

export type Prose = typeof import("./prose.es")
let words: Promise<Prose> | undefined
/** Only the language on the screen is downloaded. */
export function loadThemes() {
  words ??= english ? import("./prose.en") : import("./prose.es")
  words.catch(() => (words = undefined))
  return words
}
/** Religion means one thing on the old maps and another today. */
export const page = (mode: Mode, year: number) => (mode === "fe" && !year ? "creencias" : mode)
