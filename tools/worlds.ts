// Calibrate the simulated worlds. Each country gets the head start that
// makes it end up about as large as it is today, for every set of rules.
// Run tools/worlds.py first. Takes a few minutes and four processor cores.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads"
import { chromium } from "@playwright/test"
import { calibrate, areasOf, evenTwins, grow, halve, rasterise, survey } from "../src/worlds/simulate.ts"
import type { Ground, Seed } from "../src/worlds/simulate.ts"
import { everyChoice, judge, keyOf, rulesOf } from "../src/worlds/rules.ts"
import type { Choice, Origins } from "../src/worlds/rules.ts"
import { unpack } from "../src/atlas.ts"

const W = 2048,
  H = 1024,
  ROUNDS = 70,
  FINE_ROUNDS = 16,
  COLOURS = 7,
  SMALLEST = 700
const read = (path: string) => JSON.parse(readFileSync(path, "utf8"))

type Task = { ground: Ground; seeds: Seed[]; target: Float64Array; choices: Choice[] }

/** Decode an image exactly as the page will. */
async function pixels(paths: string[]) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  const page = await browser.newPage()
  const images = []
  for (const path of paths) {
    const url = `data:image/${path.split(".").at(-1)};base64,` + readFileSync(path).toString("base64")
    const text = await page.evaluate(async (src) => {
      const bitmap = await createImageBitmap(await (await fetch(src)).blob(), {
        premultiplyAlpha: "none",
        colorSpaceConversion: "none",
      })
      const canvas = document.createElement("canvas")
      canvas.width = bitmap.width
      canvas.height = bitmap.height
      const ctx = canvas.getContext("2d")!
      ctx.drawImage(bitmap, 0, 0)
      const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)
      let red = ""
      for (let i = 0; i < data.length; i += 4) red += String.fromCharCode(data[i])
      return btoa(red)
    }, url)
    images.push(Uint8Array.from(Buffer.from(text, "base64")))
  }
  await browser.close()
  return images
}

if (!isMainThread) {
  const { ground, seeds, target, choices } = workerData as Task
  const small = halve(ground)
  for (const choice of choices) {
    const draft = calibrate(small, seeds, target, rulesOf(choice), ROUNDS).seeds
    // Straits and passes change with the resolution, so finish at full size.
    const { seeds: tuned, error } = calibrate(ground, draft, target, rulesOf(choice), FINE_ROUNDS, 0.35)
    const ready = evenTwins(ground, tuned, target, rulesOf(choice))
    const least = Math.min(...ready.map((s) => s.lead))
    const leads = ready.map((s) => Math.round(s.lead - least))
    const { owner } = grow(
      ground,
      seeds.map((s, i) => ({ ...s, lead: leads[i] })),
      rulesOf(choice),
    )
    parentPort!.postMessage({ key: keyOf(choice), leads, error, owner })
  }
} else {
  const capitals: Record<string, [string, number, number]> = read("tools/capitals.json")
  const areas = read("public/atlas/areas.json")
  const atlas = unpack(read("public/atlas/countries.json"), read("public/atlas/borders.json"))
  const codes = Object.keys(areas).filter((code) => capitals[code])
  const land = rasterise(areas, (code) => codes.indexOf(code) + 1 || (code === "ATA" ? 0 : 999), W, H)
  const present: Ground = { w: W, h: H, height: new Float32Array(), river: new Uint8Array(), land }
  const all = areasOf(present, land, 999)
  const used = codes.filter((_, i) => all[i] > SMALLEST)
  const target = Float64Array.from(used, (code) => all[codes.indexOf(code)])
  const seeds = used.map((code) => ({ lon: capitals[code][1], lat: capitals[code][2], lead: 0 }))
  const [red, river] = await pixels(["public/earth/height.webp", "public/worlds/rivers.png"])
  const ground = { ...present, height: Float32Array.from(red, (v) => 9 * (v / 255) ** 2), river }

  const leads: Record<string, number[]> = {}
  const touching = used.map(() => new Set<number>())
  for (const { a, b } of Object.values(atlas.borders)) {
    const [i, k] = [used.indexOf(a.code), used.indexOf(b.code)]
    if (i < 0 || k < 0) continue
    touching[i].add(k)
    touching[k].add(i)
  }
  const cores = 4
  await Promise.all(
    Array.from({ length: cores }, (_, n) => {
      const choices = everyChoice.filter((_, i) => i % cores === n)
      const worker = new Worker(new URL(import.meta.url), { workerData: { ground, seeds, target, choices } })
      return new Promise<void>((resolve, reject) => {
        worker.on("error", reject)
        worker.on("exit", () => resolve())
        worker.on("message", ({ key, leads: list, error, owner }) => {
          leads[key] = list
          survey(ground, owner, used.length).forEach((t, i) =>
            t.neighbours.forEach((k) => touching[i].add(k)),
          )
          const { share, types } = judge(atlas, ground, owner, used)
          console.log(
            key,
            "error",
            error.toFixed(3),
            "borders repeated",
            share.toFixed(3),
            [...types].map(([type, v]) => type + " " + v.share.toFixed(2)).join(", "),
          )
        })
      })
    }),
  )
  // The most connected countries choose their colour first. Among the free
  // ones each takes the least used, so that no colour dominates the globe.
  const colours = used.map(() => -1),
    count = Array.from({ length: COLOURS }, () => 0)
  for (const i of used.map((_, i) => i).sort((a, b) => touching[b].size - touching[a].size)) {
    const clashes = count.map((_, c) => [...touching[i]].filter((k) => colours[k] === c).length)
    const best = count.map((_, c) => c).sort((a, b) => clashes[a] - clashes[b] || count[a] - count[b])[0]
    colours[i] = best
    count[best]++
  }
  const result: Origins = {
    seeds: used.map((code, i) => {
      const [name, lon, lat] = capitals[code]
      return [code, name, lon, lat, colours[i], Math.round(target[i])]
    }),
    leads: Object.fromEntries(everyChoice.map((c) => [keyOf(c), leads[keyOf(c)]])),
  }
  mkdirSync("public/worlds", { recursive: true })
  writeFileSync("public/worlds/origins.json", JSON.stringify(result) + "\n")
  console.log(used.length, "countries")
}
