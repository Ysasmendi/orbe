import { readFileSync } from "node:fs"
import type { Plugin } from "vite"
import { unpack } from "../src/atlas.ts"
import { byChapter } from "../src/explore.ts"
import { challengeOf, routeOf } from "../src/trace.ts"

const site = "https://orbe.jaimedelatorre.com/"
const read = (name: string) => JSON.parse(readFileSync("public/atlas/" + name + ".json", "utf8"))
const escape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
const join = (a: string, b: string) => a + (/^h?i(?!e)/i.test(b.normalize("NFD")) ? " e " : " y ") + b

const worldPage = `<!doctype html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Un mundo posible · Orbe</title>
<meta name="description" content="Los países crecen desde sus capitales sobre el relieve real. Donde dos se encuentran nace una frontera.">
<meta property="og:type" content="website">
<meta property="og:locale" content="es_ES">
<meta property="og:site_name" content="Orbe">
<meta property="og:title" content="¿Y si las fronteras las decidiera el relieve?">
<meta property="og:description" content="Los países crecen desde sus capitales sobre el relieve real. Donde dos se encuentran nace una frontera.">
<meta property="og:url" content="${site}mundo.html">
<meta property="og:image" content="${site}mundo.jpg">
<meta name="twitter:card" content="summary_large_image">
<script>location.replace("./#mundo" + (location.hash ? "/" + location.hash.slice(1) : ""))</script>
</head>
<body style="background:#050914;color:#fcf4e2;font-family:sans-serif">
<p><a style="color:#efca91" href="./#mundo">Abrir este mundo en Orbe</a></p>
</body>
</html>
`

/** The page of a challenge, in the language of whoever sends it. */
const expeditionPage = (lang: "es" | "en") => {
  const english = lang === "en"
  const file = english ? "expedition.html" : "expedicion.html"
  const title = english ? "Could you tell where you are?" : "¿Sabrías decir dónde estás?"
  const text = english
    ? "You are left beside a border without a name. Work out where you are and why the line runs there."
    : "Te dejan junto a una frontera sin nombre. Averigua dónde estás y por qué la línea va por ahí."
  const target = (english ? "./en.html" : "./") + "#expedicion"
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · Orbe</title>
<meta name="description" content="${text}">
<meta property="og:type" content="website">
<meta property="og:locale" content="${english ? "en_GB" : "es_ES"}">
<meta property="og:site_name" content="Orbe">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${text}">
<meta property="og:url" content="${site}${file}">
<meta property="og:image" content="${site}expedicion.jpg">
<meta name="twitter:card" content="summary_large_image">
<script>location.replace("${target}" + (/^#[\\w-]+$/.test(location.hash) ? "/reto/" + location.hash.slice(1) : ""))</script>
</head>
<body style="background:#050914;color:#fcf4e2;font-family:sans-serif">
<p><a style="color:#efca91" href="${target}">${english ? "Open the challenge in Orbe" : "Abrir el reto en Orbe"}</a></p>
</body>
</html>
`
}

/** Whatever follows # never reaches a server, so every shared address had
 * the same preview. Write one small page per border that names it and then
 * sends the visitor on to the globe, keeping the drawing in the link. */
export function previewPages(): Plugin {
  return {
    name: "orbe-previews",
    apply: "build",
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "mundo.html", source: worldPage })
      this.emitFile({ type: "asset", fileName: "expedicion.html", source: expeditionPage("es") })
      this.emitFile({ type: "asset", fileName: "expedition.html", source: expeditionPage("en") })
      const atlas = unpack(read("countries"), read("borders"))
      for (const border of Object.values(atlas.borders)) {
        if (!routeOf(border)) continue
        const { pair, a, b } = border
        const cover = byChapter.get(challengeOf(pair)?.image ?? "")
        const title = escape(`¿Por dónde pondrías la frontera entre ${join(a.name, b.name)}?`)
        const text =
          "Orbe borra la línea y te deja el relieve. Dibújala tú y descubre por qué la real va por donde va."
        const image = site + (cover ? "traza/" + pair + ".jpg" : "orbe.jpg")
        const url = site + "traza/" + pair + ".html"
        const target = "../#traza/" + pair
        this.emitFile({
          type: "asset",
          fileName: "traza/" + pair + ".html",
          source: `<!doctype html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · Orbe</title>
<meta name="description" content="${text}">
<meta property="og:type" content="website">
<meta property="og:locale" content="es_ES">
<meta property="og:site_name" content="Orbe">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${text}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${image}">
<meta name="twitter:card" content="summary_large_image">
<script>location.replace("${target}" + (/^#[\\w-]+$/.test(location.hash) ? "/" + location.hash.slice(1) : ""))</script>
</head>
<body style="background:#050914;color:#fcf4e2;font-family:sans-serif">
<p><a style="color:#efca91" href="${target}">Abrir el reto en Orbe</a></p>
</body>
</html>
`,
        })
      }
    },
  }
}
