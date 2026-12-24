import type { Plugin } from "vite"

const site = "https://orbe.jaimedelatorre.com/"

/** What changes between index.html and en.html. Each Spanish text has to
 * appear in index.html, so the build stops when one of them goes stale. */
export const pageTexts: [es: string, en: string][] = [
  ['<html lang="es">', '<html lang="en">'],
  [
    "Explora las fronteras de la Tierra en 3D. Compara mapas desde 500 a. C. y sigue cien paradas históricas, desde las polis griegas hasta el Pacífico.",
    "Explore the borders of the Earth in 3D. Compare maps from 500 BC onwards and follow a hundred stops through history, from the Greek city-states to the Pacific.",
  ],
  ["./app/orbe.webmanifest", "./app/orbe.en.webmanifest"],
  ["<title>Orbe — Atlas de fronteras</title>", "<title>Orbe — An atlas of borders</title>"],
  [`<link rel="canonical" href="${site}" />`, `<link rel="canonical" href="${site}en.html" />`],
  ['property="og:locale" content="es_ES"', 'property="og:locale" content="en_GB"'],
  ["Orbe · Atlas de fronteras", "Orbe · An atlas of borders"],
  [
    "Recorre la historia de las fronteras desde 500 a. C., sigue a Alejandro Magno y descubre las rutas de los grandes imperios en un globo terráqueo en 3D.",
    "Travel through the history of borders from 500 BC, follow Alexander the Great and trace the routes of the great empires on a 3D globe.",
  ],
  [`property="og:url" content="${site}"`, `property="og:url" content="${site}en.html"`],
  [
    "El globo de Orbe con las fronteras de Europa, Asia y África dibujadas por colores sobre el relieve.",
    "The Orbe globe, with the borders of Europe, Asia and Africa drawn in colour over the relief.",
  ],
  [
    "Activa JavaScript para explorar el globo interactivo.",
    "Turn on JavaScript to explore the interactive globe.",
  ],
]

export function englishPage(html: string) {
  for (const [es, en] of pageTexts) {
    if (!html.includes(es)) throw new Error("tools/languages.ts: index.html no longer says «" + es + "»")
    html = html.replaceAll(es, en)
  }
  return html
}

/** Serves en.html while developing and writes it in a build. Both pages
 * load the same scripts, and the lang attribute picks the texts. */
export function languages(): Plugin {
  return {
    name: "orbe-languages",
    transformIndexHtml: (html, { originalUrl }) =>
      originalUrl && /^\/en\.html/.test(originalUrl) ? englishPage(html) : html,
    generateBundle: {
      order: "post",
      handler(_, bundle) {
        const page = bundle["index.html"]
        if (page?.type !== "asset") return
        this.emitFile({ type: "asset", fileName: "en.html", source: englishPage(String(page.source)) })
      },
    },
  }
}
