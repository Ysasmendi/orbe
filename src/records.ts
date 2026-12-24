import { localized } from "./i18n.ts"

export type Stop = { name: string; lat: number; lon: number }
export type RecordEntry = {
  events: [string, string][]
  reference?: string
  documents?: Record<string, [string, string]>
  places?: Record<string, Stop>
}
type Collections = {
  chronicles: Record<string, RecordEntry>
  profiles: Record<string, number[][]>
}
const pending: Partial<Record<keyof Collections, Promise<unknown>>> = {}
export function fetchBook<K extends keyof Collections>(key: K): Promise<Collections[K]> {
  if (!pending[key]) {
    pending[key] = fetch(
      key === "chronicles" ? localized("./atlas/chronicles.json") : "./atlas/" + key + ".json",
    )
      .then((r) => {
        if (!r.ok) throw new Error(key)
        return r.json()
      })
      .catch((err) => {
        delete pending[key]
        throw err
      })
  }
  return pending[key] as Promise<Collections[K]>
}
