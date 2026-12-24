import { normalize } from "./explore.ts"

/** Letters to add, drop, change or swap, up to a limit. */
export function distance(a: string, b: string, limit = 2) {
  if (Math.abs(a.length - b.length) > limit) return limit + 1
  let before: number[] = []
  let last = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    let least = i
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1]
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (same ? 0 : 1))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        row[j] = Math.min(row[j], before[j - 2] + 1)
      least = Math.min(least, row[j])
    }
    if (least > limit) return limit + 1
    before = last
    last = row
  }
  return last[b.length]
}

/** Repairs a query with the words of the atlas: "imalaya" → "himalaya".
 * Names given first win when two are equally close. */
export function spelling(names: Iterable<string>) {
  const words = new Set<string>()
  for (const name of names)
    for (const word of normalize(name).split(" ")) if (word.length > 3) words.add(word)
  const list = [...words]
  return (query: string) => {
    const typed = normalize(query).split(" ")
    const fixed = typed.map((word) => {
      if (word.length < 4 || words.has(word) || /\d/.test(word)) return word
      const limit = word.length < 6 ? 1 : 2
      let best = word,
        least = limit + 1
      for (const candidate of list) {
        const d = distance(word, candidate, Math.min(limit, least - 1))
        if (d < least) {
          least = d
          best = candidate
          if (d === 1) break
        }
      }
      return best
    })
    const result = fixed.join(" ")
    return result === typed.join(" ") ? undefined : result
  }
}
