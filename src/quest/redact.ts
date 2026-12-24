import type { Atlas, Border } from "../atlas.ts"

/** Old empires say something about a border without naming its neighbours. */
const powers = new Set(["FRA", "GBR", "ESP", "PRT", "DEU", "ITA", "NLD", "BEL", "RUS", "TUR", "USA", "JPN"])
const powerNames: Record<string, string[]> = {
  FRA: ["Francia"],
  GBR: ["Gran Bretaña", "Reino Unido", "Londres", "Imperio Británico"],
  ESP: ["España", "Monarquía Hispánica"],
  PRT: ["Portugal"],
  DEU: ["Alemania", "Imperio Alemán"],
  ITA: ["Italia"],
  NLD: ["Países Bajos"],
  BEL: ["Bélgica"],
  RUS: ["Unión Soviética", "URSS", "Imperio Ruso"],
  TUR: ["Imperio Otomano"],
  USA: ["Estados Unidos"],
  JPN: ["Japón"],
}
const common = [
  "Naciones Unidas",
  "ONU",
  "Unión Europea",
  "Tribunal Internacional de Justicia",
  "Corte Internacional de Justicia",
  "Primera Guerra Mundial",
  "Segunda Guerra Mundial",
  "Guerra Fría",
  "Congreso de Viena",
  "Conferencia de Berlín",
  "Sociedad de Naciones",
  "Europa",
  "África",
  "Asia",
  "América",
]

// Beginnings of the words that name the people of each country.
const peoples: Record<string, string> = {
  AFG: "afgan",
  AGO: "angoleñ|angolan",
  ALB: "alban|albanés",
  AND: "andorran",
  ARE: "emirat",
  ARG: "argentin",
  ARM: "armeni",
  AUS: "australian",
  AUT: "austríac|austriac|austrohúng",
  AZE: "azerbaiyan|azerí",
  BDI: "burund",
  BEL: "belga",
  BEN: "benin",
  BFA: "burkin",
  BGD: "bangladesí|bengalí",
  BGR: "búlgar",
  BIH: "bosni",
  BLR: "bielorrus",
  BLZ: "beliceñ",
  BOL: "bolivian",
  BRA: "brasileñ",
  BTN: "butan",
  BWA: "botsuan|tsuan",
  CAF: "centroafrican",
  CAN: "canadiens",
  CHE: "suiz|helvétic",
  CHL: "chilen",
  CHN: "chin[oa]s?$",
  CIV: "marfileñ",
  CMR: "camerun",
  COD: "congoleñ",
  COG: "congoleñ",
  COL: "colombian",
  CRI: "costarricens",
  CUB: "cuban",
  CYP: "chipriot|grecochip|turcochip",
  CZE: "chec[oa]s?$|checoslov",
  DEU: "alem|german|prusian",
  DJI: "yibutian",
  DNK: "danes|danés",
  DOM: "dominican",
  DZA: "argelin",
  ECU: "ecuatorian",
  EGY: "egipci",
  ERI: "eritre",
  ESP: "español|castellan|catalan|catalán|hispan",
  EST: "estoni",
  ETH: "etíop",
  FIN: "finland|fines",
  FRA: "franc[eé]s|franc[oa]s?$",
  GAB: "gabon",
  GBR: "británic|ingl[eé]s",
  GEO: "georgian",
  GHA: "ghan",
  GIN: "guinean",
  GMB: "gambian",
  GNB: "guinean",
  GNQ: "guinean|ecuatoguin",
  GRC: "grieg|helen",
  GRL: "groenland",
  GTM: "guatemaltec",
  GUY: "guyan",
  HND: "hondureñ",
  HRV: "croat",
  HTI: "haitian",
  HUN: "húngar|magiar",
  IDN: "indonesi",
  IND: "indi[oa]s?$",
  IRL: "irland",
  IRN: "iran[ií]|persa",
  IRQ: "iraqu",
  ISR: "israel",
  ITA: "italian",
  JOR: "jordan|transjordan",
  JPN: "japon",
  KAZ: "kazaj",
  KEN: "kenian",
  KGZ: "kirgu",
  KHM: "camboyan|jemer",
  KOR: "corean|surcorean",
  KOS: "kosovar",
  KWT: "kuwait",
  LAO: "laosian",
  LBN: "liban",
  LBR: "liberian",
  LBY: "libi[oa]s?$",
  LSO: "basot",
  LTU: "lituan",
  LUX: "luxemburgu",
  LVA: "let[oó]n",
  MAR: "marroqu",
  MDA: "moldav",
  MEX: "mexican",
  MKD: "macedoni",
  MLI: "malien",
  MMR: "birman",
  MNE: "montenegrin",
  MNG: "mongol",
  MOZ: "mozambiqueñ",
  MRT: "mauritan",
  MWI: "malau",
  MYS: "malay|malasi",
  NAM: "namibi",
  NER: "nigerin",
  NGA: "nigerian",
  NIC: "nicaragüens",
  NLD: "neerland|holand",
  NOR: "norueg",
  NPL: "nepal",
  OMN: "oman",
  PAK: "pakistan",
  PAN: "panameñ",
  PER: "peruan",
  PNG: "papú",
  POL: "polac",
  PRK: "corean|norcorean",
  PRT: "portugu",
  PRY: "paraguay",
  PSX: "palestin|gazat",
  QAT: "catar",
  ROU: "ruman",
  RUS: "rus[oa]s?$|soviétic|zar",
  RWA: "ruand",
  SAH: "saharau",
  SAU: "saud",
  SDN: "sudan",
  SDS: "sursudan|sudan",
  SEN: "senegal",
  SLE: "sierraleon",
  SLV: "salvadoreñ",
  SOL: "somal",
  SOM: "somal",
  SRB: "serbi[oa]s?$",
  SUR: "surinam",
  SVK: "eslovac|checoslov",
  SVN: "esloven",
  SWE: "suec",
  SWZ: "suaz|esuatin",
  SYR: "siri[oa]s?$",
  TCD: "chadian",
  TGO: "togol",
  THA: "tailand|siam",
  TJK: "tayik",
  TKM: "turcoman|turkmen",
  TLS: "timorens",
  TUN: "tunecin",
  TUR: "turc|otoman",
  TZA: "tanzan",
  UGA: "ugand",
  UKR: "ucrani",
  URY: "uruguay",
  USA: "estadounidens|norteamerican|texan",
  UZB: "uzbek",
  VEN: "venezolan",
  VNM: "vietnamit",
  YEM: "yemen",
  ZAF: "sudafrican|bóer",
  ZMB: "zambian",
  ZWE: "zimbabu|rodesian",
}
const matchers = Object.entries(peoples).map(([code, stems]) => ({
  code,
  stem: new RegExp("^(?:" + stems + ")", "u"),
}))

const word = /[\p{L}\p{M}]+(?:[-’'][\p{L}\p{M}]+)*/gu
export const BLOT = "█"
export type Piece = { text: string; blot?: true }

/** Words that begin a sentence are capitalised too. Those that the texts
 * also use in lower case are ordinary words. */
export function vocabulary(texts: Iterable<string>) {
  const known = new Set<string>()
  for (const text of texts)
    for (const [w] of text.matchAll(word)) if (w === w.toLocaleLowerCase("es")) known.add(w)
  return known
}

/** Cross out whatever would give the place away: proper names, and the
 * words for the people on either side. Colonial powers stay legible. */
export function redact(text: string, { a, b }: Pick<Border, "a" | "b">, known: Set<string>): Piece[] {
  const own = new Set([a.code, b.code])
  const legible = [
    ...common,
    ...Object.entries(powerNames).flatMap(([code, names]) => (own.has(code) ? [] : names)),
  ].filter((name) => ![a, b].some((c) => c.name.includes(name) || name.includes(c.name)))
  const safe: [number, number][] = []
  for (const name of legible)
    for (let i = text.indexOf(name); i >= 0; i = text.indexOf(name, i + 1)) safe.push([i, i + name.length])
  const pieces: Piece[] = []
  let from = 0
  const secret = (w: string, i: number) => {
    if (safe.some(([start, end]) => i >= start && i < end)) return false
    const lower = w.toLocaleLowerCase("es")
    // «Franco-chino» names two peoples in one word.
    const people = lower
      .split("-")
      .map((part) => matchers.filter(({ stem }) => stem.test(part)).map(({ code }) => code))
      .filter((codes) => codes.length)
    if (people.length)
      return people.some((codes) => codes.some((c) => own.has(c)) || !codes.some((c) => powers.has(c)))
    if (w === lower) return false
    const begins = i === 0 || /[.?!:»]\s*[«¿¡]?$/u.test(text.slice(0, i))
    return !(begins && (known.has(lower) || w.length < 3))
  }
  for (const match of text.matchAll(word)) {
    const [w] = match,
      i = match.index
    if (!secret(w, i)) continue
    // Join neighbouring names, so that the length says less.
    const gap = text.slice(from, i)
    const last = pieces.at(-1)
    if (last?.blot && /^ (?:(?:de|del|la|las|los|el|y) )*$/u.test(gap)) last.text += gap + w
    else {
      if (gap) pieces.push({ text: gap })
      pieces.push({ text: w, blot: true })
    }
    from = i + w.length
  }
  if (from < text.length) pieces.push({ text: text.slice(from) })
  return pieces
}

/** How much of the text is still readable, from 0 to 1. */
export function legibility(pieces: Piece[]) {
  const size = (list: Piece[]) => list.reduce((sum, p) => sum + p.text.length, 0)
  return 1 - size(pieces.filter((p) => p.blot)) / Math.max(1, size(pieces))
}

export function atlasVocabulary(atlas: Atlas, events: Iterable<{ events: [string, string][] }>) {
  const texts = Object.values(atlas.borders).map((b) => b.note)
  for (const record of events) for (const [, text] of record.events) texts.push(text)
  return vocabulary(texts)
}
