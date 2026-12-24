import { copyTale, readTale } from "./format.ts"
import type { Tale } from "./format.ts"

/** The visitor's own stories. They live only in this browser, one entry per
 * story, so that two open tabs do not erase each other's work. */
export type Kept = { id: string; tale: Tale; changed: number }
const prefix = "orbe:historia:"

export const freshId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => (n % 36).toString(36)).join("")

export function keep(id: string, tale: Tale) {
  try {
    localStorage.setItem(prefix + id, JSON.stringify({ changed: Date.now(), tale }))
    return true
  } catch {
    return false
  }
}
export function open(id: string): Kept | undefined {
  try {
    const value = JSON.parse(localStorage.getItem(prefix + id) ?? "null")
    const tale = readTale(value?.tale)
    return tale && { id, tale, changed: Number(value.changed) || 0 }
  } catch {
    return undefined
  }
}
export function forget(id: string) {
  try {
    localStorage.removeItem(prefix + id)
  } catch {
    // Without storage there was nothing to forget.
  }
}
export function all(): Kept[] {
  try {
    return Object.keys(localStorage)
      .filter((key) => key.startsWith(prefix))
      .map((key) => open(key.slice(prefix.length)))
      .filter((kept) => kept !== undefined)
      .sort((a, b) => b.changed - a.changed)
  } catch {
    return []
  }
}
export function add(tale: Tale) {
  const id = freshId()
  return { id, stored: keep(id, copyTale(tale)) }
}
