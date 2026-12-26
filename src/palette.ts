/** Every colour that tells borders and territories apart. Paint them from
 * here, on the globe and in the interface, so that they always match.
 *
 * They are pastels. What keeps them readable over snow, sand and sea is the
 * dark casing under each line, never a glow or a brighter tone. The seven
 * kinds also differ in lightness, for people who see fewer hues.
 * tests/palette.test.ts measures both things. */

/** The seven kinds of border. */
export const borderColors = {
  water: "#92ddf7",
  ridge: "#a4cd9b",
  straight: "#f2e398",
  colonial: "#de8e69",
  history: "#8a89be",
  pact: "#d19fc5",
  conflict: "#cc6678",
} as const

/** Drawn under a line, a little wider than it. */
export const casing = "#0b1829"

/** The outline and the fill of the chosen country. */
export const chosen = { line: "#f3e4c3", fill: "#f3dfb226" } as const

/** Maps of other years, and today's borders on top of them. */
export const past = {
  line: "#ead2a0",
  casing: "#251b0dce",
  /** Outer edges of the areas, where nobody else is known. */
  edge: "#ead9b48a",
  /** The territories a story talks about. */
  focus: { line: "#ebbd85", casing: "#5d3a1d8a", fill: "#e5a96740" },
  chosen: { line: "#faf3e0", fill: "#ecd3a035" },
} as const
export const present = { line: "#a5d6e4", casing: "#0b1829c0" } as const

/** "Traza tu frontera": the land each country would gain, the visitor's
 * line and the line of whoever sent the challenge. */
export const gainColors = ["#dc9c62", "#8aabe0"] as const
export const drawnLine = "#fbf5e8"
export const rivalLine = "#cdb9e2"

/** Seven soft hues for whole territories. They only tell neighbours apart,
 * so every country also needs a name and an outline. */
export const territories = [
  "#e2b282",
  "#8db7dc",
  "#d6938b",
  "#a2c69c",
  "#b8a3d4",
  "#e1d394",
  "#8dc2bb",
] as const

/** The states of every century. More hues than for one map, because a state
 * keeps its own while its neighbours change around it. The best known have
 * theirs in src/time/lineages.ts. */
export const centuries = [
  "#eea999",
  "#99c7eb",
  "#eacb8f",
  "#a3d3ab",
  "#d0aee6",
  "#ecaec7",
  "#90d3cd",
  "#e4b68c",
  "#aeb9f4",
  "#c8d394",
  "#e7a09b",
  "#9ec1bc",
] as const
/** Peoples and cultural regions. They are not states, so they stay plain. */
export const plain = "#a9adb0"

/** "Mundos posibles": real borders that the simulation repeats, or not. */
export const repeated = "#f8efcf"
export const missed = "#0c1424"

/** "Grandes campañas": the land and the roads of each side, what a stage
 * adds to the map, and everybody else. */
export const campaign = {
  land: { own: "#eea999", foe: "#99c7eb", third: "#a3d3ab", fresh: "#eacb8f", rest: "#d8d2c2" },
  line: { own: "#f3b19d", foe: "#a9cdf0", third: "#b4dcb4" },
} as const

/** The same colours for the style sheets, as var(--border-water) and so on. */
export const paletteVariables: Record<string, string> = {
  ...Object.fromEntries(Object.entries(borderColors).map(([kind, color]) => ["--border-" + kind, color])),
  "--past-focus": past.focus.line,
  "--past-focus-fill": past.focus.fill,
  "--present": present.line,
  "--repeated": repeated,
  ...Object.fromEntries(Object.entries(campaign.land).map(([side, color]) => ["--land-" + side, color])),
  ...Object.fromEntries(Object.entries(campaign.line).map(([side, color]) => ["--march-" + side, color])),
}
