/** Print a performance of the score to disk, without changing the app.
 * node tools/record.mjs [1..6 | --all] [output-directory]
 */
import { chromium } from "@playwright/test"
import { createServer } from "vite"
import { existsSync } from "node:fs"
import { mkdir } from "node:fs/promises"
import { join } from "node:path"
import { execFileSync } from "node:child_process"

const [, , selection = "1", folder = "tools/data/recordings"] = process.argv
const server = await createServer({ server: { host: "127.0.0.1", open: false, hmr: false } })
await server.listen()
let browser
try {
  browser = await chromium.launch({
    executablePath:
      process.env.CHROMIUM_PATH || (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
  })
  const page = await browser.newPage()
  await page.route("**/orchestra.html", (r) =>
    r.fulfill({ contentType: "text/html", body: '<html lang="es"></html>' }),
  )
  await page.goto(server.resolvedUrls.local[0] + "orchestra.html")
  const titles = await page.evaluate(async () => {
    const { themes, recording } = await import("/src/score.ts")
    return themes.map((theme) => ({ title: theme.name, file: recording(theme) }))
  })
  if (selection !== "--all" && !titles[Number(selection) - 1])
    throw new Error("Indica el número de pieza o --all")
  await mkdir(folder, { recursive: true })
  const rate = 44100
  for (const [index, { title, file }] of titles.entries()) {
    if (selection !== "--all" && index + 1 !== Number(selection)) continue
    const dest = join(folder, file)
    console.log("Grabando", title)
    const peak = await page.evaluate(
      async ({ index, rate }) => {
        const { mastering } = await import("/src/audio.ts")
        const { Soundstage } = await import("/src/soundstage.ts")
        const { Ambience } = await import("/src/ambience.ts")
        const { arrange, barSeconds, themes, duration, atRest } = await import("/src/score.ts")
        const score = themes[index]
        const ctx = new OfflineAudioContext(2, Math.ceil(rate * (duration(score) + 4)), rate)
        const master = mastering(ctx)
        const stage = new Soundstage(ctx, master)
        await stage.load()
        stage.mix.gain.value = 0.7 * 1.32
        // One scene per eight-bar section. Each recording takes a different
        // route, just like six listeners moving around the interactive globe.
        const sea = { lat: 43.32, range: 59, height: 0, moving: true, hour: 7, surface: "water" }
        const river = { lat: 24.48, range: 12, height: 0.21, moving: false, hour: 14, surface: "water" }
        const foothills = { lat: 42.6, range: 30, height: 1.75, moving: false, hour: 12, surface: "land" }
        const snow = { lat: 42.58, range: 19, height: 3.35, moving: true, hour: 17, surface: "snow" }
        const ice = { lat: 77.5, range: 39, height: 0.2, moving: false, hour: 6, surface: "snow" }
        const coast = { lat: -18, range: 25, height: 0.075, moving: true, hour: 16, surface: "land" }
        const night = { lat: 60, range: 840, height: 1.5, moving: false, hour: 22, surface: "land" }
        const views = [
          [atRest, atRest, sea, sea, foothills, foothills, snow, atRest],
          [foothills, river, sea, coast, river, sea, river, night],
          [night, foothills, snow, snow, foothills, coast, snow, foothills],
          [ice, ice, sea, snow, night, sea, ice, night],
          [atRest, coast, foothills, snow, river, foothills, snow, atRest],
          [night, coast, sea, foothills, ice, sea, snow, atRest],
        ][index]
        if (views.length !== score.form.length) throw new Error("Falta una escena")
        const ambience = new Ambience(ctx, master)
        ambience.mix.gain.value = 0.1
        ambience.mix.gain.setTargetAtTime(0, duration(score) - 3, 1)
        // Keep only a few measures ahead, as in the actual player. Scheduling
        // an entire piece up front makes the engine process hundreds of
        // silent voices. Suspensions advance offline audio time without gaps.
        const chunk = 4
        const writeBars = (first) => {
          const scene = views[Math.floor(first / 8)]
          ambience.update(scene)
          for (let i = first; i < first + chunk; i++)
            stage.bar(arrange(score, i, scene), barSeconds(score) * i + 0.03)
        }
        writeBars(0)
        const next = []
        for (let i = chunk; i < score.form.length * 8; i += chunk) {
          next.push([i, ctx.suspend(barSeconds(score) * i - 0.09)])
        }
        const render = ctx.startRendering()
        for (const [first, stop] of next) {
          await stop
          writeBars(first)
          await ctx.resume()
        }
        const audio = await render
        const left = audio.getChannelData(0),
          right = audio.getChannelData(1)
        let peak = 0
        const samples = new Int16Array(left.length * 2)
        for (let i = 0; i < left.length; i++) {
          peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]))
          samples[2 * i] = left[i] * 32767
          samples[2 * i + 1] = right[i] * 32767
        }
        if (!(peak > 0 && peak < 1)) throw new Error("Revisa el nivel antes de exportar")
        const link = document.createElement("a")
        link.download = "orbe.pcm"
        link.href = URL.createObjectURL(new Blob([samples]))
        document.body.replaceChildren(link)
        return peak
      },
      { index, rate },
    )
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.evaluate(() => document.querySelector("a").click()),
    ])
    const path = await download.path()
    await page.evaluate(() => URL.revokeObjectURL(document.querySelector("a").href))
    execFileSync("ffmpeg", [
      "-v",
      "error",
      "-nostdin",
      "-y",
      "-f",
      "s16le",
      "-ar",
      String(rate),
      "-ac",
      "2",
      "-i",
      path,
      "-c:a",
      "libmp3lame",
      "-b:a",
      "160k",
      "-metadata",
      "title=" + title,
      "-metadata",
      "album=Orbe · Atlas de fronteras",
      "-metadata",
      "artist=Orbe",
      "-metadata",
      "track=" + (index + 1) + "/" + titles.length,
      dest,
    ])
    await download.delete()
    console.log(dest, (20 * Math.log10(peak)).toFixed(2), "dBFS")
  }
} finally {
  await browser?.close()
  await server.close()
}
