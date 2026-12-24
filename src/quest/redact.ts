import { same } from "../i18n.ts"
import type { Atlas, Border } from "../atlas.ts"

/** Old empires say something about a border without naming its neighbours. */
const powers = new Set(["FRA", "GBR", "ESP", "PRT", "DEU", "ITA", "NLD", "BEL", "RUS", "TUR", "USA", "JPN"])
// The papers may be in Spanish or in English, so both are here.
const powerNames: Record<string, string[]> = {
  FRA: same("Francia|France").split("|"),
  GBR: same(
    "Gran Bretaña|Reino Unido|Londres|Imperio Británico|Great Britain|Britain|United Kingdom|London",
  ).split("|"),
  ESP: same("España|Monarquía Hispánica|Spain").split("|"),
  PRT: same("Portugal").split("|"),
  DEU: same("Alemania|Imperio Alemán|Germany").split("|"),
  ITA: same("Italia|Italy").split("|"),
  NLD: same("Países Bajos|Netherlands").split("|"),
  BEL: same("Bélgica|Belgium").split("|"),
  RUS: same("Unión Soviética|URSS|Imperio Ruso|Soviet Union|USSR").split("|"),
  TUR: same("Imperio Otomano|Ottoman Empire").split("|"),
  USA: same("Estados Unidos|United States").split("|"),
  JPN: same("Japón|Japan").split("|"),
}
const common = same(
  "Naciones Unidas|ONU|Unión Europea|Tribunal Internacional de Justicia|Corte Internacional de Justicia|" +
    "Primera Guerra Mundial|Segunda Guerra Mundial|Guerra Fría|Congreso de Viena|Conferencia de Berlín|" +
    "Sociedad de Naciones|Europa|África|Asia|América|" +
    "United Nations|UN|European Union|International Court of Justice|First World War|Second World War|" +
    "Cold War|Congress of Vienna|Berlin Conference|League of Nations|Europe|Africa|America",
).split("|")
// English writes these with a capital letter too.
const ordinary =
  /^(?:january|february|march|april|may|june|july|august|september|october|november|december|treaty|agreement|convention|protocol|commission|declaration|peace|war|king|queen|emperor|empire|crown|the|a|an)$/

// Beginnings of the words that name the people of each country.
const peoples: Record<string, RegExp> = {
  AFG: /^(?:afgan)/u,
  AGO: /^(?:angoleñ|angolan)/u,
  ALB: /^(?:alban|albanés)/u,
  AND: /^(?:andorran)/u,
  ARE: /^(?:emirat)/u,
  ARG: /^(?:argentin)/u,
  ARM: /^(?:armeni)/u,
  AUS: /^(?:australian)/u,
  AUT: /^(?:austríac|austriac|austrohúng)/u,
  AZE: /^(?:azerbaiyan|azerí)/u,
  BDI: /^(?:burund)/u,
  BEL: /^(?:belga|belgi)/u,
  BEN: /^(?:benin)/u,
  BFA: /^(?:burkin)/u,
  BGD: /^(?:bangladesí|bengalí)/u,
  BGR: /^(?:búlgar)/u,
  BIH: /^(?:bosni)/u,
  BLR: /^(?:bielorrus)/u,
  BLZ: /^(?:beliceñ)/u,
  BOL: /^(?:bolivian)/u,
  BRA: /^(?:brasileñ)/u,
  BTN: /^(?:butan)/u,
  BWA: /^(?:botsuan|tsuan)/u,
  CAF: /^(?:centroafrican)/u,
  CAN: /^(?:canadiens)/u,
  CHE: /^(?:suiz|helvétic)/u,
  CHL: /^(?:chilen)/u,
  CHN: /^(?:chin[oa]s?$)/u,
  CIV: /^(?:marfileñ)/u,
  CMR: /^(?:camerun)/u,
  COD: /^(?:congoleñ)/u,
  COG: /^(?:congoleñ)/u,
  COL: /^(?:colombian)/u,
  CRI: /^(?:costarricens)/u,
  CUB: /^(?:cuban)/u,
  CYP: /^(?:chipriot|grecochip|turcochip)/u,
  CZE: /^(?:chec[oa]s?$|checoslov)/u,
  DEU: /^(?:alem|german|prusian|prussian)/u,
  DJI: /^(?:yibutian)/u,
  DNK: /^(?:danes|danés)/u,
  DOM: /^(?:dominican)/u,
  DZA: /^(?:argelin)/u,
  ECU: /^(?:ecuatorian)/u,
  EGY: /^(?:egipci)/u,
  ERI: /^(?:eritre)/u,
  ESP: /^(?:español|castellan|catalan|catalán|hispan|spanish|spaniard)/u,
  EST: /^(?:estoni)/u,
  ETH: /^(?:etíop)/u,
  FIN: /^(?:finland|fines)/u,
  FRA: /^(?:franc[eé]s|franc[oa]s?$|french)/u,
  GAB: /^(?:gabon)/u,
  GBR: /^(?:británic|ingl[eé]s|british|english|anglo)/u,
  GEO: /^(?:georgian)/u,
  GHA: /^(?:ghan)/u,
  GIN: /^(?:guinean)/u,
  GMB: /^(?:gambian)/u,
  GNB: /^(?:guinean)/u,
  GNQ: /^(?:guinean|ecuatoguin)/u,
  GRC: /^(?:grieg|helen)/u,
  GRL: /^(?:groenland)/u,
  GTM: /^(?:guatemaltec)/u,
  GUY: /^(?:guyan)/u,
  HND: /^(?:hondureñ)/u,
  HRV: /^(?:croat)/u,
  HTI: /^(?:haitian)/u,
  HUN: /^(?:húngar|magiar)/u,
  IDN: /^(?:indonesi)/u,
  IND: /^(?:indi[oa]s?$)/u,
  IRL: /^(?:irland)/u,
  IRN: /^(?:iran[ií]|persa)/u,
  IRQ: /^(?:iraqu)/u,
  ISR: /^(?:israel)/u,
  ITA: /^(?:italian)/u,
  JOR: /^(?:jordan|transjordan)/u,
  JPN: /^(?:japon|japan)/u,
  KAZ: /^(?:kazaj)/u,
  KEN: /^(?:kenian)/u,
  KGZ: /^(?:kirgu)/u,
  KHM: /^(?:camboyan|jemer)/u,
  KOR: /^(?:corean|surcorean)/u,
  KOS: /^(?:kosovar)/u,
  KWT: /^(?:kuwait)/u,
  LAO: /^(?:laosian)/u,
  LBN: /^(?:liban)/u,
  LBR: /^(?:liberian)/u,
  LBY: /^(?:libi[oa]s?$)/u,
  LSO: /^(?:basot)/u,
  LTU: /^(?:lituan)/u,
  LUX: /^(?:luxemburgu)/u,
  LVA: /^(?:let[oó]n)/u,
  MAR: /^(?:marroqu)/u,
  MDA: /^(?:moldav)/u,
  MEX: /^(?:mexican)/u,
  MKD: /^(?:macedoni)/u,
  MLI: /^(?:malien)/u,
  MMR: /^(?:birman)/u,
  MNE: /^(?:montenegrin)/u,
  MNG: /^(?:mongol)/u,
  MOZ: /^(?:mozambiqueñ)/u,
  MRT: /^(?:mauritan)/u,
  MWI: /^(?:malau)/u,
  MYS: /^(?:malay|malasi)/u,
  NAM: /^(?:namibi)/u,
  NER: /^(?:nigerin)/u,
  NGA: /^(?:nigerian)/u,
  NIC: /^(?:nicaragüens)/u,
  NLD: /^(?:neerland|holand|dutch)/u,
  NOR: /^(?:norueg)/u,
  NPL: /^(?:nepal)/u,
  OMN: /^(?:oman)/u,
  PAK: /^(?:pakistan)/u,
  PAN: /^(?:panameñ)/u,
  PER: /^(?:peruan)/u,
  PNG: /^(?:papú)/u,
  POL: /^(?:polac)/u,
  PRK: /^(?:corean|norcorean)/u,
  PRT: /^(?:portugu)/u,
  PRY: /^(?:paraguay)/u,
  PSX: /^(?:palestin|gazat)/u,
  QAT: /^(?:catar)/u,
  ROU: /^(?:ruman)/u,
  RUS: /^(?:rus[oa]s?$|soviétic|zar|russian|russo|soviet|tsar)/u,
  RWA: /^(?:ruand)/u,
  SAH: /^(?:saharau)/u,
  SAU: /^(?:saud)/u,
  SDN: /^(?:sudan)/u,
  SDS: /^(?:sursudan|sudan)/u,
  SEN: /^(?:senegal)/u,
  SLE: /^(?:sierraleon)/u,
  SLV: /^(?:salvadoreñ)/u,
  SOL: /^(?:somal)/u,
  SOM: /^(?:somal)/u,
  SRB: /^(?:serbi[oa]s?$)/u,
  SUR: /^(?:surinam)/u,
  SVK: /^(?:eslovac|checoslov)/u,
  SVN: /^(?:esloven)/u,
  SWE: /^(?:suec)/u,
  SWZ: /^(?:suaz|esuatin)/u,
  SYR: /^(?:siri[oa]s?$)/u,
  TCD: /^(?:chadian)/u,
  TGO: /^(?:togol)/u,
  THA: /^(?:tailand|siam)/u,
  TJK: /^(?:tayik)/u,
  TKM: /^(?:turcoman|turkmen)/u,
  TLS: /^(?:timorens)/u,
  TUN: /^(?:tunecin)/u,
  TUR: /^(?:turc|otoman|turk|ottoman)/u,
  TZA: /^(?:tanzan)/u,
  UGA: /^(?:ugand)/u,
  UKR: /^(?:ucrani)/u,
  URY: /^(?:uruguay)/u,
  USA: /^(?:estadounidens|norteamerican|texan|americans?$)/u,
  UZB: /^(?:uzbek)/u,
  VEN: /^(?:venezolan)/u,
  VNM: /^(?:vietnamit)/u,
  YEM: /^(?:yemen)/u,
  ZAF: /^(?:sudafrican|bóer)/u,
  ZMB: /^(?:zambian)/u,
  ZWE: /^(?:zimbabu|rodesian)/u,
}
const matchers = Object.entries(peoples).map(([code, stem]) => ({ code, stem }))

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
    const parts = lower.split("-")
    const people = parts
      .map((part) => matchers.filter(({ stem }) => stem.test(part)).map(({ code }) => code))
      .filter((codes) => codes.length)
    if (people.length)
      return (
        people.some((codes) => codes.some((c) => own.has(c)) || !codes.some((c) => powers.has(c))) ||
        // «Franco-Libyan»: the half that is not a power is a neighbour.
        (w !== lower && people.length < parts.length)
      )
    if (w === lower || ordinary.test(lower)) return false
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
    if (last?.blot && /^ (?:(?:de|del|la|las|los|el|y|of|the|and) )*$/u.test(gap)) last.text += gap + w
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
