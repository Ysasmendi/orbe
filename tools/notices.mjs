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
await writeFile(
  new URL("public/creditos.txt", base),
  notices.join("\n\n----------------------------------------\n\n") + "\n",
)
