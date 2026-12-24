/** Collect notices for the software distributed in the production bundle. */
import { mkdir, readFile, writeFile } from "node:fs/promises"

const packages = [
  "react",
  "react-dom",
  "scheduler",
  "three",
  "lucide-react",
  "@fontsource-variable/cinzel",
  "@fontsource-variable/manrope",
  "@fontsource-variable/source-serif-4",
]
const base = new URL("../", import.meta.url)
const read = (path) => readFile(new URL(path, base), "utf8")
const illustrations = JSON.parse(await read("src/stories/art.json"))
const credits = [(await read("tools/credits.txt")).trim()]
const english = [(await read("tools/en/credits.txt")).trim()]
const works = Object.values(illustrations).map(
  ({ title, author, url }) => title + " · " + author + "\n" + url + "\n",
)
credits.push(
  [
    "ILUSTRACIONES DE LOS RELATOS HISTÓRICOS",
    "Obras de dominio público. Reproducciones procedentes de Wikimedia Commons.",
    "El visor adapta el encuadre. Las fichas de las obras detallan sus atribuciones.",
    "Archivos originales y sumas SHA-256 en stories/sources.json.",
    "",
    ...works,
  ]
    .join("\n")
    .trim(),
)
english.push(
  [
    "ILLUSTRATIONS IN THE HISTORICAL STORIES",
    "Works in the public domain. Reproductions from Wikimedia Commons.",
    "The viewer adapts the framing. The panel for each work gives its full attribution.",
    "Original files and SHA-256 checksums in stories/sources.json.",
    "",
    ...works,
  ]
    .join("\n")
    .trim(),
)
const notices = []
for (const name of packages) {
  const root = "node_modules/" + name + "/"
  const { version } = JSON.parse(await read(root + "package.json"))
  notices.push(name + " " + version + "\n\n" + (await read(root + "LICENSE")).trim())
}
// Astronomy Engine publishes its licence in the header of the source.
{
  const root = "node_modules/astronomy-engine/"
  const { version } = JSON.parse(await read(root + "package.json"))
  const header = (await read(root + "esm/astronomy.js")).split("*/")[0]
  const licence = header.slice(header.indexOf("MIT License")).replaceAll(/^ {4}/gm, "").trim()
  notices.push("astronomy-engine " + version + "\n\n" + licence)
}
for (const [path, texts] of [
  ["public/creditos.txt", credits],
  ["public/en/creditos.txt", english],
]) {
  const target = new URL(path, base)
  await mkdir(new URL(".", target), { recursive: true })
  await writeFile(
    target,
    [...texts, ...notices].join("\n\n----------------------------------------\n\n") + "\n",
  )
}
