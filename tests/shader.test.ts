import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"

const read = (file: string) => readFileSync(new URL("../src/globe/" + file, import.meta.url), "utf8")

test("The planet asks for no more pictures than every device promises", () => {
  // WebGL 2 only guarantees sixteen in one fragment shader. Many Macs and
  // phones stop there, and the globe would not be drawn at all.
  const renderer = read("renderer.ts")
  const files = [...renderer.matchAll(/from "\.\/([\w.]+\.glsl)\?raw"/g)]
    .map(([, file]) => file)
    .filter((file) => !/vert|atmosphere|dome|aurora/.test(file))
  assert.ok(files.includes("terrain.frag.glsl") && files.includes("orbit.glsl"))
  const names = files.flatMap((file) =>
    [...read(file).matchAll(/^\s*uniform\s+(?:\w+\s+)?sampler\w+\s+(\w+)/gm)].map(([, name]) => name),
  )
  assert.equal(new Set(names).size, names.length, "a picture is declared twice")
  assert.ok(names.length <= 16, names.length + ": " + names.join(", "))
})
