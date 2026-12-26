import { createHash } from "node:crypto"
import { readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import type { Plugin } from "vite"

export type FileList = Record<string, [hash: string, bytes: number]>

function listFiles(root: string, folder = ""): string[] {
  return readdirSync(join(root, folder), { withFileTypes: true }).flatMap((entry) => {
    const path = folder ? folder + "/" + entry.name : entry.name
    return entry.isDirectory() ? listFiles(root, path) : [path]
  })
}

const pages = ["index.html", "en.html"]
// Previews for other sites, and files that only make sense with a network.
const outside = /^(?:sw\.js|offline\.json|creditos\.txt|mundo\.html|[\w-]+\.jpg|traza\/.*)$|\/sources\//
const versionMark = /\n\s*<meta name="orbe-version"[^>]*>/
const otherAlphabets = /-(?:cyrillic|greek|vietnamese)(?:-ext)?-/

/** Writes sw.js and offline.json, the list of everything that can be kept on
 * the device. The version is a hash of the whole site, so publishing the same
 * files again does not make anyone download them twice. */
export function writeOffline(root: string) {
  const source = readFileSync("src/offline/sw.js", "utf8")
  const files: FileList = {}
  const shell: string[] = [...pages, "offline.json"]
  const html = new Map(
    pages.map((page) => [page, readFileSync(join(root, page), "utf8").replace(versionMark, "")]),
  )
  const all = createHash("sha256").update(source)
  for (const text of html.values()) all.update(text)
  for (const path of listFiles(root).sort()) {
    if (outside.test(path) || pages.includes(path)) continue
    const data = readFileSync(join(root, path))
    const hash = createHash("sha256").update(data).digest("hex").slice(0, 10)
    all.update(path + hash)
    if (path.startsWith("assets/")) {
      if (!otherAlphabets.test(path)) shell.push(path)
    } else if (path === "atlas/en/names.json" || path === "orbe.svg" || path.startsWith("app/")) {
      // Both entry pages must open the saved atlas. The English page needs
      // its dictionary even if the first visit was in Spanish.
      shell.push(path)
    } else files[path] = [hash, data.length]
  }
  // Moving a file between the shell and a pack also changes the worker.
  all.update(JSON.stringify(shell))
  const version = all.digest("hex").slice(0, 12)
  for (const [page, text] of html) {
    if (!text.includes("</title>")) throw new Error(page + " has no title")
    const mark = `\n    <meta name="orbe-version" content="${version}" />`
    writeFileSync(join(root, page), text.replace("</title>", "</title>" + mark))
  }
  writeFileSync(join(root, "offline.json"), JSON.stringify({ version, files }))
  const hashes = Object.fromEntries(Object.entries(files).map(([path, [hash]]) => [path, hash]))
  const worker = source
    .replace("__VERSION__", version)
    .replace("__SHELL__", () => JSON.stringify(shell))
    .replace("__FILES__", () => JSON.stringify(hashes))
  writeFileSync(join(root, "sw.js"), worker)
  return version
}

export function offline(): Plugin {
  let root = "dist"
  return {
    name: "orbe-offline",
    apply: "build",
    configResolved(config) {
      root = config.build.outDir
    },
    writeBundle: { order: "post", sequential: true, handler: () => void writeOffline(root) },
  }
}
