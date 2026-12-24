import { readFileSync } from "node:fs"
import type { Plugin } from "vite"
import { unpack } from "../src/atlas.ts"
import type { Translation } from "../src/atlas.ts"
import { byChapter } from "../src/explore.ts"
import { words as english } from "../src/plates/words.en.ts"
import { words as spanish } from "../src/plates/words.es.ts"
import { challengeOf, routeOf } from "../src/trace.ts"

const site = "https://orbe.jaimedelatorre.com/"
const read = (name: string) => JSON.parse(readFileSync("public/atlas/" + name + ".json", "utf8"))
const escape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
const join = (a: string, b: string) => a + (/^h?i(?!e)/i.test(b.normalize("NFD")) ? " e " : " y ") + b

/** Countries that take an article in the middle of an English sentence. */
const article = /^(United|Central African|Dominican|Republic of|DR Congo|Netherlands|Philippines)/

type Page = {
  /** Where the page lives, such as traza/ESP-FRA.html. */
  file: string
  /** The address inside Orbe, with what the link carries after it. */
  hash: string
  title: string
  heading?: string
  text: string
  image: string
  open: string
  english?: boolean
}
const page = ({ file, hash, title, heading = title, text, image, open, english }: Page) => {
  const target =
    (file.replace(/[^/]+/g, "").replaceAll("/", "../") || "./") + (english ? "en.html" : "?lang=es") + hash
  return `<!doctype html>
<html lang="${english ? "en" : "es"}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(heading)} · Orbe</title>
<meta name="description" content="${escape(text)}">
<meta property="og:type" content="website">
<meta property="og:locale" content="${english ? "en_GB" : "es_ES"}">
<meta property="og:site_name" content="Orbe">
<meta property="og:title" content="${escape(title)}">
<meta property="og:description" content="${escape(text)}">
<meta property="og:url" content="${site + file}">
<meta property="og:image" content="${site + image}">
<meta name="twitter:card" content="summary_large_image">
<script>location.replace("${target}" + (location.hash ? "/" + location.hash.slice(1) : ""))</script>
</head>
<body style="background:#050914;color:#fcf4e2;font-family:sans-serif">
<p><a style="color:#efca91" href="${target}">${open}</a></p>
</body>
</html>
`
}

/** Whatever follows # never reaches a server, so every shared address had
 * the same preview. Write one small page per border and per plate that names
 * it and then sends the visitor on to Orbe, keeping the rest of the link. */
export function previewPages(): Plugin {
  return {
    name: "orbe-previews",
    apply: "build",
    generateBundle() {
      const emit = (item: Page) => this.emitFile({ type: "asset", fileName: item.file, source: page(item) })
      emit({
        file: "mundo.html",
        hash: "#mundo",
        title: "¿Y si las fronteras las decidiera el relieve?",
        heading: "Un mundo posible",
        text: "Los países crecen desde sus capitales sobre el relieve real. Donde dos se encuentran nace una frontera.",
        image: "mundo.jpg",
        open: "Abrir este mundo en Orbe",
      })
      emit({
        file: "en/mundo.html",
        hash: "#mundo",
        title: "What if the relief decided the borders?",
        heading: "A possible world",
        text: "Countries grow from their capitals over the real relief. Where two of them meet, a border appears.",
        image: "mundo.jpg",
        open: "Open this world in Orbe",
        english: true,
      })
      emit({
        file: "expedicion.html",
        hash: "#expedicion/reto",
        title: "¿Sabrías decir dónde estás?",
        text: "Te dejan junto a una frontera sin nombre. Averigua dónde estás y por qué la línea va por ahí.",
        image: "expedicion.jpg",
        open: "Abrir el reto en Orbe",
      })
      emit({
        file: "expedition.html",
        hash: "#expedicion/reto",
        title: "Could you tell where you are?",
        text: "You are left beside a border without a name. Work out where you are and why the line runs there.",
        image: "expedicion.jpg",
        open: "Open the challenge in Orbe",
        english: true,
      })
      // The story itself is in the link, where no server can read it. The
      // preview only says what it is, and that Orbe did not write it.
      emit({
        file: "historia.html",
        hash: "#historia",
        title: "Alguien te cuenta una historia sobre el globo",
        heading: "La historia de un visitante",
        text: "La ha hecho un visitante con Orbe. Orbe no ha comprobado su contenido.",
        image: "studio/historia.jpg",
        open: "Abrir la historia en Orbe",
      })
      emit({
        file: "historia-en.html",
        hash: "#historia",
        title: "Somebody has a story to tell you on the globe",
        heading: "A visitor’s story",
        text: "A visitor made it with Orbe. Orbe has not checked what it says.",
        image: "studio/historia.jpg",
        open: "Open the story in Orbe",
        english: true,
      })
      for (const [words, en] of [
        [spanish, ""],
        [english, "en/"],
      ] as const)
        for (const [id, { title, lead }] of Object.entries(words))
          emit({
            file: "lamina/" + en + id + ".html",
            hash: "#lamina/" + id,
            title: title.join(" "),
            text: lead,
            image: "plates/" + en + id + ".jpg",
            open: en ? "Open the plate in Orbe" : "Abrir la lámina en Orbe",
            english: !!en,
          })
      const atlas = unpack(read("countries"), read("borders"))
      const names: Translation["countries"] = read("en/names").countries
      const named = (code: string) => {
        const name = names[code]?.[0] ?? atlas.countries[code].name
        return article.test(name) ? "the " + name : name
      }
      for (const border of Object.values(atlas.borders)) {
        if (!routeOf(border)) continue
        const { pair, a, b } = border
        const cover = byChapter.get(challengeOf(pair)?.image ?? "")
        emit({
          file: "traza/" + pair + ".html",
          hash: "#traza/" + pair,
          title: `¿Por dónde pondrías la frontera entre ${join(a.name, b.name)}?`,
          text: "Orbe borra la línea y te deja el relieve. Dibújala tú y descubre por qué la real va por donde va.",
          image: cover ? "traza/" + pair + ".jpg" : "orbe.jpg",
          open: "Abrir el reto en Orbe",
        })
        emit({
          file: "traza/en/" + pair + ".html",
          hash: "#traza/" + pair,
          title: `Where would you put the border between ${named(a.code)} and ${named(b.code)}?`,
          text: "Orbe rubs out the line and leaves you the relief. Draw it yourself and find out why the real one runs where it does.",
          image: cover ? "traza/" + pair + ".jpg" : "orbe.jpg",
          open: "Open the challenge in Orbe",
          english: true,
        })
      }
    },
  }
}
