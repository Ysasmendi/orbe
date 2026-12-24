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

// The story itself is in the link, where no server can read it. The preview
// can only say what kind of page it is, and that Orbe did not write it.
const talePage = (english: boolean) => {
  const t = (es: string, en: string) => (english ? en : es)
  const home = t("./", "./en.html")
  return `<!doctype html>
<html lang="${t("es", "en")}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${t("La historia de un visitante", "A visitor’s story")} · Orbe</title>
<meta name="description" content="${t("Una historia sobre el globo, hecha por un visitante con Orbe. Orbe no ha comprobado su contenido.", "A story told on the globe, made by a visitor with Orbe. Orbe has not checked what it says.")}">
<meta property="og:type" content="website">
<meta property="og:locale" content="${t("es_ES", "en_GB")}">
<meta property="og:site_name" content="Orbe">
<meta property="og:title" content="${t("Alguien te cuenta una historia sobre el globo", "Somebody has a story to tell you on the globe")}">
<meta property="og:description" content="${t("La ha hecho un visitante con Orbe. Orbe no ha comprobado su contenido.", "A visitor made it with Orbe. Orbe has not checked what it says.")}">
<meta property="og:url" content="${site}${t("historia", "historia-en")}.html">
<meta property="og:image" content="${site}studio/historia.jpg">
<meta name="twitter:card" content="summary_large_image">
<script>location.replace("${home}" + (/^#[\\w-]+$/.test(location.hash) ? "#historia/" + location.hash.slice(1) : "#crear"))</script>
</head>
<body style="background:#050914;color:#fcf4e2;font-family:sans-serif">
<p><a style="color:#efca91" href="${home}#crear">${t("Abrir Orbe", "Open Orbe")}</a></p>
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
      this.emitFile({ type: "asset", fileName: "historia.html", source: talePage(false) })
      this.emitFile({ type: "asset", fileName: "historia-en.html", source: talePage(true) })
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
