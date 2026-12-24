import { english } from "../i18n.ts"

/** The maps write their names in Spanish, and the rest of the code uses them
 * as keys. This list says how English readers see them. A name that is not
 * on it is the same in both languages. */
const names = new Map<string, string>()

export const nameOf = (name: string) => names.get(name) ?? name

let pending: Promise<void> | undefined
/** Every map waits for the list, so its names never change on the screen. */
export function fetchNames() {
  if (!english) return
  pending ??= fetch("./layers/en/territories.json")
    .then((reply) => {
      if (!reply.ok) throw new Error("Names are missing")
      return reply.json()
    })
    .then((list: Record<string, string>) => {
      for (const [spanish, translated] of Object.entries(list)) names.set(spanish, translated)
    })
    .catch(() => {
      // The Spanish names still make a useful map.
      pending = undefined
    })
  return pending
}
