import test from "node:test"
import assert from "node:assert/strict"
import { existsSync, globSync, readFileSync } from "node:fs"
import { pathToFileURL } from "node:url"
import { parseSync } from "vite"
import { englishPage } from "../tools/languages.ts"

/** Older files still waiting for their English. Take a file off the list
 * once it is translated. Never add one. */
const pending = new Set<string>([
  "src/App.tsx",
  "src/atlas.ts",
  "src/epochs.ts",
  "src/explore.ts",
  "src/globe/camera.ts",
  "src/globe/engine.ts",
  "src/globe/reliefDecoder.ts",
  "src/layers.ts",
  "src/postcard.ts",
  "src/score.ts",
  "src/stories/america.ts",
  "src/stories/antiquity.ts",
  "src/stories/empires.ts",
  "src/stories/index.ts",
  "src/stories/sources.ts",
  "src/trace.ts",
  "src/ui/CameraControls.tsx",
  "src/ui/Details.tsx",
  "src/ui/Explore.tsx",
  "src/ui/Flight.tsx",
  "src/ui/Help.tsx",
  "src/ui/Layers.tsx",
  "src/ui/MapControls.tsx",
  "src/ui/Music.tsx",
  "src/ui/Records.tsx",
  "src/ui/Stories.tsx",
  "src/ui/Timeline.tsx",
  "src/ui/Trace.tsx",
  "src/ui/Worlds.tsx",
  "src/ui/common.tsx",
  "src/ui/useLayers.ts",
  "src/worlds/plan.ts",
])

type Node = { type: string; start: number; [key: string]: unknown }
const isNode = (value: unknown): value is Node =>
  !!value && typeof value === "object" && typeof (value as Node).type === "string"

const spanish =
  /[áéíóúüñ¿¡«»]|\s(?:de|del|la|el|los|las|un|una|en|con|por|para|que|y|o|sin|al|se|su)\s|^(?:El|La|Los|Las|Un|Una|En|No|Sin|Con)\s/i
const capital = /^[A-ZÁÉÍÓÚÑ][a-záéíóúüñ]{2,}/
const spoken = new Set(
  "aria-label aria-description aria-roledescription aria-valuetext label title placeholder alt hint".split(
    " ",
  ),
)
// Keys, events and other words that nobody reads on the screen.
const technical =
  /^(?:Escape|Enter|Arrow\w*|Home|End|Page\w+|Backspace|Delete|Tab|Shift|Control|Content-Type)$/

/** Every readable text of a source file that is not written with t() or same(). */
export function untranslated(file: string, code: string) {
  const { program, errors } = parseSync(file, code)
  assert.equal(errors.length, 0, file)
  const found: string[] = []
  const report = (node: Node, text: string) =>
    found.push(file + ":" + code.slice(0, node.start).split("\n").length + "  " + text.trim().slice(0, 90))
  const check = (node: Node, text: string, attribute: boolean) => {
    if (technical.test(text)) return
    if (attribute ? /\p{L}{2}/u.test(text) : spanish.test(text) || capital.test(text)) report(node, text)
  }
  const visit = (node: Node, attribute = false) => {
    switch (node.type) {
      case "ImportDeclaration":
      case "ExportAllDeclaration":
      case "TSLiteralType":
      case "ThrowStatement":
        return
      case "CallExpression": {
        const callee = node.callee as Node
        if (callee.type === "Identifier" && (callee.name === "t" || callee.name === "same")) return
        attribute = false
        break
      }
      case "ConditionalExpression":
        if ((node.test as Node).name === "english") return
        visit(node.test as Node)
        visit(node.consequent as Node, attribute)
        visit(node.alternate as Node, attribute)
        return
      case "BinaryExpression":
        if (/^[=!]==?$/.test(node.operator as string)) return
        break
      case "SwitchCase":
        for (const child of node.consequent as Node[]) visit(child)
        return
      case "JSXAttribute": {
        const name = (node.name as Node).name as string
        if (isNode(node.value) && name !== "className") visit(node.value, spoken.has(name))
        return
      }
      case "JSXText":
        if (/\p{L}{2}/u.test(node.value as string)) report(node, node.value as string)
        return
      case "Literal":
        if (typeof node.value === "string") check(node, node.value, attribute)
        return
      case "TemplateLiteral":
        for (const part of node.quasis as Node[])
          check(part, (part.value as { cooked: string }).cooked, attribute)
        for (const part of node.expressions as Node[]) visit(part)
        return
      case "Property":
        if (node.computed) visit(node.key as Node)
        visit(node.value as Node)
        return
    }
    for (const value of Object.values(node)) {
      if (Array.isArray(value)) {
        for (const child of value) if (isNode(child)) visit(child, attribute)
      } else if (isNode(value)) visit(value, attribute)
    }
  }
  visit(program as unknown as Node)
  return found
}

test("Every text on the screen exists in Spanish and in English", () => {
  const found = globSync("src/**/*.{ts,tsx}")
    .map((file) => file.replaceAll("\\", "/"))
    .filter((file) => !pending.has(file) && !/\.(?:es|en)\.ts$/.test(file))
    .flatMap((file) => untranslated(file, readFileSync(file, "utf8")))
  assert.deepEqual(
    found,
    [],
    '\nWrite these with t("español", "English"), or with same("…") when both languages agree:\n' +
      found.join("\n"),
  )
})

test("The check notices a text that was left in one language", () => {
  const at = (code: string) => untranslated("example.tsx", code).length
  assert.equal(at("const a = <p>Hola</p>"), 1)
  assert.equal(at('const a = <button aria-label="cerrar" />'), 1)
  assert.equal(at('const a = b ? "Abrir" : "Cerrar"'), 2)
  assert.equal(at("const a = `el mapa de ${year}`"), 1)
  assert.equal(at('const a = <p className="Panel">{t("Hola", "Hello")}</p>'), 0)
  assert.equal(at('if (e.key === "Escape") go("viajes")'), 0)
})

/** Numbers survive a translation. "Siglo XIX" may become "19th century". */
const figures = (text: string) =>
  (text.replace(/\d+(?:st|nd|rd|th)\b/g, "").match(/\d[\d.,]*/g) ?? [])
    .map((n) => n.replace(/[.,]/g, ""))
    .sort()
    .join(" ")

function compare(es: unknown, en: unknown, where: string) {
  if (typeof es === "string" && typeof en === "string") {
    assert.equal(!en.trim(), !es.trim(), where + " is empty")
    if (!/^https?:/.test(es)) assert.equal(figures(en), figures(es), where + ": " + en)
  } else if (es && en && typeof es === "object" && typeof en === "object") {
    assert.deepEqual(Object.keys(en), Object.keys(es), where)
    for (const key of Object.keys(es))
      compare((es as Record<string, unknown>)[key], (en as Record<string, unknown>)[key], where + "/" + key)
  } else assert.deepEqual(en, es, where)
}

test("Long texts have the same structure and figures in both languages", async () => {
  for (const file of globSync("src/**/*.es.ts")) {
    const twin = file.replace(/\.es\.ts$/, ".en.ts")
    assert.ok(existsSync(twin), "Missing " + twin)
    const [es, en] = await Promise.all([file, twin].map((name) => import(pathToFileURL(name).href)))
    compare({ ...es }, { ...en }, twin)
  }
  for (const file of globSync("public/*/en/*.json")) {
    const source = file.replace(/([\\/])en[\\/]/, "$1")
    if (!existsSync(source)) continue
    const [es, en] = [source, file].map((name) => JSON.parse(readFileSync(name, "utf8")))
    compare(es, en, file)
  }
})

test("The English page translates every text of index.html", () => {
  const page = englishPage(readFileSync("index.html", "utf8"))
  assert.match(page, /<html lang="en">/)
  const read = page.replace(/<(style|script)[\s\S]*?<\/\1>/g, "").replaceAll("https://", "")
  assert.doesNotMatch(read, /[áéíóúñ¿¡]| (?:de|del|la|el|los|las|una|en|con|para) /)
})
