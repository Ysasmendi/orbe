/** Collect notices for the software distributed in the production bundle. */
import { readFile, writeFile } from "node:fs/promises"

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
const notices = [(await read("tools/credits.txt")).trim()]
const illustrations = JSON.parse(await read("src/stories/art.json"))
notices.push(
  [
    "ILUSTRACIONES DE LOS RELATOS HISTÓRICOS",
    "Obras de dominio público. Reproducciones procedentes de Wikimedia Commons.",
    "El visor adapta el encuadre. Las fichas de las obras detallan sus atribuciones.",
    "Archivos originales y sumas SHA-256 en stories/sources.json.",
    "",
    ...Object.values(illustrations).map(
      ({ title, author, url }) => title + " · " + author + "\n" + url + "\n",
    ),
  ]
    .join("\n")
    .trim(),
)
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
await writeFile(
  new URL("public/creditos.txt", base),
  notices.join("\n\n----------------------------------------\n\n") + "\n",
)
