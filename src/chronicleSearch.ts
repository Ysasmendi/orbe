import type { Atlas } from "./atlas.ts"
import type { RecordEntry } from "./records.ts"
import type { Result } from "./explore.ts"
import { borderWord, normalize } from "./explore.ts"
import { t } from "./i18n.ts"

const historyWord = t(/^historia\s+/, /^(?:history|historia)\s+(?:of\s+)?(?:the\s+)?/)
const fillers = t(
  ["para", "del", "por", "las", "los", "con", "entre"],
  ["the", "and", "for", "with", "from", "between"],
)

function excerpt(text: string, match: number) {
  const at = Math.max(0, text.lastIndexOf(" ", Math.max(0, match - 10)) + 1)
  const end = at + 57
  const cut = end < text.length ? Math.max(at + 35, text.lastIndexOf(" ", end)) : text.length
  return (at ? "…" : "") + text.slice(at, cut).trim() + (cut < text.length ? "…" : "")
}

// Keep the ordinary atlas available immediately. Index dated entries only
// after someone actually opens the search box and loads the historical text.
export function chronicleSearch(atlas: Atlas, book: Record<string, RecordEntry>) {
  const rows = Object.entries(book).flatMap(([pair, record]) => {
    const title = atlas.borders[pair]?.title
    if (!title) return []
    return record.events.map(([when, body]) => {
      const place = record.places?.[when]?.name ?? ""
      const document = record.documents?.[when]?.[0] ?? ""
      const text = normalize(body)
      const location = normalize(place)
      const date = normalize(when)
      const terms = normalize([when, place, document, body].join(" "))
      return {
        pair,
        title,
        when,
        body,
        place,
        document,
        date,
        location,
        text,
        terms,
        all: terms + " " + normalize(title),
      }
    })
  })
  return (input: string, limit = 8): Result[] => {
    const term = normalize(input).replace(historyWord, "")
    if (term.length < 3 || borderWord.test(term)) return []
    const words = term.split(" ").filter((w) => w.length >= 3 && !fillers.includes(w))
    if (!words.length) return []
    const matches = []
    for (const row of rows) {
      // A country's name alone should open the country. A country and a
      // date, landmark or event, on the other hand, are an explicit match.
      if (!words.every((w) => row.all.includes(w)) || !words.some((w) => row.terms.includes(w))) continue
      const exact = row.text.indexOf(term)
      const place = row.location.includes(term)
      const score =
        row.date === term
          ? 0
          : row.location === term
            ? 1
            : place
              ? 2
              : exact >= 0
                ? 3
                : row.terms.includes(term)
                  ? 4
                  : 5
      // Prefer an episode with a mapped location when equally relevant.
      matches.push({
        row,
        score: score - (row.place ? 0.2 : 0) - (row.document?.length ? 0.1 : 0),
        exact,
        place,
      })
    }
    return matches
      .sort((a, b) => a.score - b.score)
      .slice(0, limit)
      .map(({ row, place, exact }) => {
        const word = words.find((w) => row.text.includes(w) && !normalize(row.title).includes(w))
        const context =
          place || (row.place && row.date === term)
            ? row.place
            : exact < 0 && !word && row.document
              ? row.document
              : excerpt(row.body, exact >= 0 ? exact : word ? row.text.indexOf(word) : 0)
        return {
          title: row.when + " · " + row.title,
          subtitle: context,
          target: { kind: "border", id: row.pair, event: parseInt(row.when, 10) },
        }
      })
  }
}
