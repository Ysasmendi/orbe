import type { LucideIcon } from "lucide-react"
import { normalize } from "../explore.ts"
import { locale, t } from "../i18n.ts"

/**
 * One thing a visitor can do in Orbe. Each lives in its own file in
 * src/features/ and appears by itself in the index and in the search box.
 * See docs/indice.md.
 */
export type Feature = {
  /** Same as the file name, in lower case with hyphens. */
  id: string
  section: SectionId
  /** Two to four words. */
  title: string
  /** One sentence that makes someone want to try it. It ends in a full stop. */
  line: string
  /** Address that opens the feature. App.followLink must understand it. */
  link: `#${string}`
  /** Other addresses that belong to it, without what follows the slash. */
  routes?: `#${string}`[]
  icon: LucideIcon
  /** A 960 × 540 picture under public/, written "./discover/id.webp". */
  image?: string
  /** Words people may type in the search box, besides the title. */
  keywords: string
  /** Lower comes first within the section. 50 if missing. */
  order?: number
  /** Date it was published, as 2026-12-24. Marks it as new for 30 days. */
  since?: string
  /** Good places to begin, at most twelve. */
  items?: FeatureItem[]
}
export type FeatureItem = {
  title: string
  note?: string
  link: `#${string}`
  /** Only a picture of this very place. */
  image?: string
}

export const sections = {
  mirar: {
    title: t("Mirar", "Look"),
    line: t(
      "El planeta de cerca, de lejos y a cualquier hora.",
      "The planet from near and far, at any hour.",
    ),
  },
  viajar: {
    title: t("Viajar", "Travel"),
    line: t("Vuelos y recorridos que te llevan de la mano.", "Flights and tours that show you the way."),
  },
  entender: {
    title: t("Entender", "Understand"),
    line: t(
      "Por qué el mapa es como es y cómo era antes.",
      "Why the map looks as it does, and how it used to look.",
    ),
  },
  imaginar: {
    title: t("Imaginar", "Imagine"),
    line: t("Mapas que no existen, hechos por ti.", "Maps that do not exist, made by you."),
  },
  jugar: {
    title: t("Jugar", "Play"),
    line: t("Ponte a prueba contra el mapa de verdad.", "Test yourself against the real map."),
  },
  escuchar: {
    title: t("Escuchar", "Listen"),
    line: t("La música y los sonidos de cada paisaje.", "The music and sounds of every landscape."),
  },
} as const
export type SectionId = keyof typeof sections
export const sectionIds = Object.keys(sections) as SectionId[]

export function arrange(list: Feature[]) {
  return [...list].sort(
    (a, b) =>
      sectionIds.indexOf(a.section) - sectionIds.indexOf(b.section) ||
      (a.order ?? 50) - (b.order ?? 50) ||
      a.title.localeCompare(b.title, locale),
  )
}

export function isNew({ since }: Feature, today = new Date()) {
  const days = since ? (today.getTime() - Date.parse(since)) / 86_400_000 : -1
  return days >= 0 && days <= 30
}

/** The feature that the address belongs to, if any. */
export function featureAt(list: Feature[], hash: string) {
  const root = (link: string) => link.split("/")[0]
  return (
    list.find((f) => f.link === hash) ??
    list.find((f) => f.routes?.some((r) => root(r) === root(hash))) ??
    list.find((f) => root(f.link) === root(hash))
  )
}

export type FeatureHit = { feature: Feature; title: string; subtitle: string; link: Feature["link"] }

export function featureSearch(list: Feature[]) {
  const rows = list.flatMap((feature) => {
    const section = sections[feature.section].title
    const hit = {
      feature,
      title: feature.title,
      subtitle: section + " · " + feature.line,
      link: feature.link,
    }
    return [
      {
        hit,
        title: normalize(feature.title),
        all: normalize([feature.title, feature.keywords, section].join(" ")).split(" "),
      },
      ...(feature.items ?? []).map((item) => ({
        hit: {
          feature,
          title: item.title,
          subtitle: feature.title + (item.note ? " · " + item.note : ""),
          link: item.link,
        },
        title: normalize(item.title),
        all: normalize(item.title).split(" "),
      })),
    ]
  })
  return (input: string, limit = 5): FeatureHit[] => {
    const term = normalize(input)
    if (term.length < 3) return []
    const words = term.split(" ")
    return rows
      .filter(({ all }) => words.every((w) => all.some((tag) => tag.startsWith(w))))
      .sort((a, b) => Number(b.title.startsWith(term)) - Number(a.title.startsWith(term)))
      .slice(0, limit)
      .map(({ hit }) => hit)
  }
}

/** Something different each day, the same for everyone. */
export function pickOfDay(list: Feature[], now = new Date()) {
  const options = list.flatMap((feature) =>
    [feature, ...(feature.items ?? [])]
      .filter(({ image }) => image)
      .map(({ title, link, image }) => ({ feature, title, link, image })),
  )
  const day = Math.floor((now.getTime() - now.getTimezoneOffset() * 60_000) / 86_400_000)
  // A stride with no common factor visits every option before repeating.
  let stride = Math.max(1, Math.round(options.length * 0.38))
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)
  while (gcd(stride, options.length) > 1) stride++
  return options.length ? options[(day * stride) % options.length] : undefined
}
