import { test } from "node:test"
import assert from "node:assert/strict"
import { types } from "../src/atlas.ts"
import { lineages } from "../src/time/lineages.ts"
import {
  borderColors,
  campaign,
  casing,
  centuries,
  gainColors,
  past,
  present,
  territories,
} from "../src/palette.ts"

type Triple = [number, number, number]
const times = (m: Triple[], v: Triple) => m.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]) as Triple
const linear = (hex: string) =>
  [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }) as Triple

/** OKLab, where equal distances look about equally different. */
function lab(color: Triple): Triple {
  const cones = times(
    [
      [0.4122214708, 0.5363325363, 0.0514459929],
      [0.2119034982, 0.6806995451, 0.1073969566],
      [0.0883024619, 0.2817188376, 0.6299787005],
    ],
    color.map((c) => Math.min(1, Math.max(0, c))) as Triple,
  ).map(Math.cbrt) as Triple
  return times(
    [
      [0.2104542553, 0.793617785, -0.0040720468],
      [1.9779984951, -2.428592205, 0.4505937099],
      [0.0259040371, 0.7827717662, -0.808675766],
    ],
    cones,
  )
}
const chroma = (hex: string) => Math.hypot(...lab(linear(hex)).slice(1))
const luminance = (hex: string) => times([[0.2126, 0.7152, 0.0722]], linear(hex))[0]
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

/** Machado, Oliveira and Fernandes (2009), complete absence of one cone. */
const sight: Record<string, Triple[]> = {
  usual: [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ],
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
}
const distance = (a: string, b: string, eye: Triple[]) => {
  const [p, q] = [a, b].map((c) => lab(times(eye, linear(c))))
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])
}

test("each kind of border keeps its own colour, also with colour blindness", () => {
  assert.deepEqual(Object.keys(borderColors), types)
  for (const [name, eye] of Object.entries(sight))
    for (const [i, a] of types.entries())
      for (const b of types.slice(i + 1)) {
        const d = distance(borderColors[a], borderColors[b], eye)
        assert.ok(d > 0.08, `${a} and ${b} look alike with ${name}: ${d.toFixed(3)}`)
      }
})

test("borders and territories stay pastel, and every line stands out from its casing", () => {
  const lines = [
    ...Object.values(borderColors),
    past.line,
    present.line,
    past.focus.line,
    ...Object.values(campaign.line),
  ]
  const states = lineages.map((l) => l.colour)
  for (const color of [
    ...lines,
    ...gainColors,
    ...territories,
    ...centuries,
    ...states,
    ...Object.values(campaign.land),
  ])
    assert.ok(chroma(color) < 0.135, color + " is too vivid: " + chroma(color).toFixed(3))
  for (const color of lines) assert.ok(contrast(color, casing) > 4.5, color + " is too dark")
})
