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
async function load(path: string): Promise<unknown> {
  const response = await fetch(path)
  if (!response.ok) throw new Error(path)
  return response.json()
}
export function fetchBook<K extends keyof Collections>(key: K): Promise<Collections[K]> {
  if (!pending[key]) {
    const spanish = "./atlas/" + key + ".json"
    const path = key === "chronicles" ? localized(spanish) : spanish
    pending[key] = load(path)
      // A chronicle in Spanish is better than none.
      .catch((err) => {
        if (path === spanish) throw err
        return load(spanish)
      })
      .catch((err) => {
        delete pending[key]
        throw err
      })
  }
  return pending[key] as Promise<Collections[K]>
}
