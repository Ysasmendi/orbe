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
for (const name of packages) {
  const root = "node_modules/" + name + "/"
  const { version } = JSON.parse(await read(root + "package.json"))
  notices.push(name + " " + version + "\n\n" + (await read(root + "LICENSE")).trim())
}
await writeFile(
  new URL("public/creditos.txt", base),
  notices.join("\n\n----------------------------------------\n\n") + "\n",
)
