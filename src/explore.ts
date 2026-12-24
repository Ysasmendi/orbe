import type { Atlas, Border, Category, Landscape, Selection } from "./atlas.ts"
import { categories } from "./atlas.ts"
import type { Place } from "./geo.ts"
import { t } from "./i18n.ts"
import { landformName, regionName } from "./names.ts"
import { prose } from "./prose.ts"
import { angular, clamp, distanceToPath, R } from "./geo.ts"

export type Chapter = Place & {
  id: string
  title: string
  region: string
  bearing: number
  tilt: number
  pair?: string
  type?: Category
  text: string
}
export type Destination = Selection | { kind: "chapter"; id: string } | { kind: "landscape"; id: string }
export type Result = { target: Destination; title: string; subtitle: string; type?: Category }

// Each flight has its own approach angle, viewing footprint and focal point.
function stop(
  id: string,
  title: string,
  region: string,
  lon: number,
  lat: number,
  span: number,
  tilt: number,
  bearing: number,
  text: string,
  pair?: string,
  type?: Category,
): Chapter {
  const english = prose?.chapters[id]
  if (english) [title, text] = english
  return { id, title, region: regionName(region), lon, lat, span, bearing, tilt, text, pair, type }
}
export const chapters: Chapter[] = [
  stop(
    "pirineos",
    "Los Pirineos",
    "Europa",
    0.47,
    42.71,
    188,
    51,
    13,
    "Sigue las crestas entre el Atlántico y el Mediterráneo. El agua de la cara norte busca el Garona y la de la vertiente sur alimenta, en su mayor parte, al Ebro.",
    "ESP-FRA",
    "ridge",
  ),
  stop(
    "nilo",
    "El valle del Nilo",
    "África",
    31.15,
    27.5,
    930,
    26,
    2,
    "Una estrecha cinta verde atraviesa las arenas de Egipto. Hacia el norte, el río pierde pendiente y se abre en un abanico de tierras fértiles junto al Mediterráneo.",
  ),
  stop(
    "paralelo-49",
    "El paralelo 49",
    "América del Norte",
    -112.8,
    49,
    900,
    23,
    -6,
    "Acércate a la divisoria de las Rocosas. La raya que viene de las llanuras del este atraviesa glaciares y montañas sin desviarse para seguir sus cumbres.",
    "CAN-USA",
    "straight",
  ),
  stop(
    "everest",
    "El techo del mundo",
    "Asia",
    86.925,
    27.9881,
    10.5,
    72,
    8,
    "La cumbre del Everest está sobre la propia frontera. Al norte se extiende la meseta tibetana. Al sur, el glaciar del Khumbu desciende entre paredes de hielo y roca.",
    "CHN-NPL",
    "ridge",
  ),
  stop(
    "iguazu",
    "Las aguas del Iguazú",
    "América del Sur",
    -54.43,
    -25.62,
    65,
    41,
    -48,
    "El Iguazú cae por un escalón de basalto antes de unirse al Paraná. En pocos kilómetros se encuentran tres países y dos grandes cauces.",
    "ARG-BRA",
    "water",
  ),
  stop(
    "sahara",
    "Rectas en el Sáhara",
    "África",
    19.8,
    21.9,
    1050,
    22,
    -12,
    "La línea oblicua que atraviesa el Tibesti corta llanuras y macizos volcánicos. Una larga banda de tierra al sur de esa línea fue el centro de la disputa por Aouzou.",
    "LBY-TCD",
    "straight",
  ),
  stop(
    "andes",
    "La espina de los Andes",
    "América del Sur",
    -70.07,
    -32.654,
    22,
    63,
    -8,
    "El Aconcagua se eleva en el lado argentino de la cordillera. Busca cómo se aparta la frontera de la cima más alta de América en su camino entre los valles.",
    "ARG-CHL",
    "ridge",
  ),
  stop(
    "coreas",
    "La línea de armisticio",
    "Asia",
    127.47,
    38.2,
    245,
    30,
    7,
    "Desde el estuario del Han hasta el mar del Japón, la línea militar atraviesa valles y crestas. A diferencia del antiguo paralelo 38, este trazo recuerda las posiciones del frente.",
    "KOR-PRK",
    "conflict",
  ),
  stop(
    "zambeze",
    "El salto del Zambeze",
    "África",
    25.856,
    -17.925,
    47,
    45,
    -8,
    "Antes de las cataratas Victoria, el Zambeze parece una lámina ancha y tranquila. Al caer en una fractura del basalto, gira bruscamente y se encaja entre gargantas.",
    "ZMB-ZWE",
    "water",
  ),
  stop(
    "alpes",
    "Hielo en los Alpes",
    "Europa",
    7.66,
    45.97,
    49,
    56,
    28,
    "Entre el Cervino y el macizo del Monte Rosa, la línea recorre un laberinto de roca y hielo. El agua de una vertiente viaja al Ródano y la de la otra al Po.",
    "CHE-ITA",
    "ridge",
  ),
  stop(
    "gambia",
    "Un país alrededor de un río",
    "África",
    -15.28,
    13.54,
    413,
    19,
    0,
    "Una franja estrecha se interna en Senegal, siguiendo los giros del Gambia. Fíjate en la distancia entre las dos líneas y en cómo se ensanchan cerca del Atlántico.",
    "GMB-SEN",
    "colonial",
  ),
  stop(
    "rio-bravo",
    "Las curvas del río Bravo",
    "América del Norte",
    -103.24,
    29.28,
    250,
    42,
    6,
    "En el gran recodo de Texas, el río dibuja una U entre sierras del desierto de Chihuahua. En México recibe el nombre de Bravo y en Estados Unidos, Grande.",
    "MEX-USA",
    "water",
  ),
  stop(
    "llivia",
    "La isla terrestre de Llívia",
    "Europa",
    1.979,
    42.465,
    20,
    36,
    0,
    "Una pequeña parte de España está rodeada por Francia en el valle de la Cerdaña. El acuerdo de 1660 enumeraba pueblos cedidos y Llívia ostentaba el título de villa.",
    "ESP-FRA",
    "history",
  ),
  stop(
    "okavango",
    "El delta sin mar",
    "África",
    22.81,
    -19.34,
    303,
    30,
    34,
    "El Okavango se abre en canales al entrar en el Kalahari. En vez de alcanzar el océano, sus aguas inundan las llanuras, se evaporan y se filtran en la arena.",
  ),
  stop(
    "mekong",
    "Los giros del Mekong",
    "Asia",
    103.63,
    18.19,
    400,
    40,
    -23,
    "Entre Laos y Tailandia, el Mekong describe grandes curvas alrededor de la meseta de Khorat. En el sur, la frontera deja atrás el curso del río.",
    "LAO-THA",
    "water",
  ),
  stop(
    "nueva-guinea",
    "El desvío del meridiano",
    "Oceanía",
    141.01,
    -6.8,
    473,
    25,
    5,
    "Una recta atraviesa de norte a sur la isla de Nueva Guinea. A media altura, el río Fly desvía el trazado hacia el oeste antes de devolverlo al meridiano.",
    "IDN-PNG",
    "straight",
  ),
  stop(
    "lesoto",
    "El reino de las alturas",
    "África",
    28.48,
    -29.47,
    363,
    39,
    -17,
    "Lesoto no tiene costa y todo su territorio supera los mil metros de altitud. En las montañas del este nacen ríos que terminarán muy lejos de aquí, en el Atlántico.",
    "LSO-ZAF",
    "ridge",
  ),
  stop(
    "danubio",
    "Las Puertas de Hierro",
    "Europa",
    22.22,
    44.65,
    129,
    43,
    12,
    "El Danubio se abre paso entre los Cárpatos y los Balcanes. Sus aguas marcan la frontera mientras pasan de una llanura a otra a través del desfiladero.",
    "ROU-SRB",
    "water",
  ),
  stop(
    "tierra-del-fuego",
    "Una isla partida en dos",
    "América del Sur",
    -68.63,
    -53.6,
    435,
    30,
    6,
    "Un meridiano atraviesa la Isla Grande de Tierra del Fuego desde el estrecho de Magallanes hasta las tierras que caen hacia el canal Beagle.",
    "ARG-CHL",
    "straight",
  ),
  stop(
    "tanganica",
    "El lago del Rift",
    "África",
    29.52,
    -6.62,
    730,
    33,
    1,
    "El Tanganica llena una fractura de la corteza africana. Un límite lacustre recorre este corredor de agua dulce, flanqueado por dos cadenas de montañas.",
    "COD-TZA",
    "water",
  ),
  stop(
    "emiratos",
    "Un enclave dentro de otro",
    "Asia",
    56.27,
    25.283,
    26,
    40,
    9,
    "En las montañas de Al Hajar, Madha es una isla de territorio omaní rodeada por los Emiratos. Dentro de ella, Nahwa vuelve a pertenecer a los Emiratos.",
    "ARE-OMN",
    "history",
  ),
  stop(
    "ganges",
    "El delta de Bengala",
    "Asia",
    89.8,
    22.64,
    424,
    29,
    0,
    "Los brazos del Ganges y el Brahmaputra forman un inmenso delta que se mueve con cada crecida. La frontera atraviesa los canales de los manglares de Sundarbans.",
    "BGD-IND",
    "colonial",
  ),
  stop(
    "namibia",
    "El corredor de Caprivi",
    "África",
    23.37,
    -17.94,
    557,
    24,
    0,
    "Este brazo de Namibia avanza hacia el este para alcanzar el Zambeze. La sucesión de ríos, ángulos y rectas encaja cuatro territorios junto a Kazungula.",
    "BWA-NAM",
    "colonial",
  ),
  stop(
    "raya",
    "La Raya del Duero",
    "Europa",
    -6.7,
    41.28,
    151,
    46,
    15,
    "En los Arribes el Duero se hunde en la meseta y se convierte en frontera. Más al oeste sigue su camino por Portugal hasta desembocar en el Atlántico.",
    "ESP-PRT",
    "water",
  ),
  stop(
    "islandia",
    "Tierra de fuego y hielo",
    "Europa",
    -18.28,
    64.99,
    580,
    40,
    -25,
    "La dorsal del Atlántico emerge aquí sobre el océano. En la isla coinciden volcanes, llanuras de lava y los grandes glaciares que alimentan sus ríos.",
  ),
  stop(
    "aral",
    "Las orillas perdidas",
    "Asia",
    59.82,
    45.47,
    466,
    22,
    10,
    "El mapa conserva la huella de un mar que se ha ido fragmentando. El desvío del Amu Daria y el Sir Daria para regar cultivos redujo drásticamente la superficie de agua.",
    "KAZ-UZB",
    "pact",
  ),
  stop(
    "caucaso",
    "Las crestas del Cáucaso",
    "Asia",
    43.68,
    42.88,
    352,
    51,
    5,
    "El Gran Cáucaso divide las cuencas de la región entre el mar Negro y el Caspio. En sus alturas se esconde una larga sucesión de glaciares de montaña.",
    "GEO-RUS",
    "ridge",
  ),
  stop(
    "kalahari",
    "El giro del Kalahari",
    "África",
    21,
    -22.02,
    726,
    20,
    0,
    "El trazado de Botsuana y Namibia sube por un meridiano, se aparta hacia el este y vuelve a subir por otro. Las dunas continúan al otro lado.",
    "BWA-NAM",
    "straight",
  ),
  stop(
    "baltico",
    "El istmo de Curlandia",
    "Europa",
    20.96,
    55.29,
    153,
    36,
    8,
    "Una estrecha lengua de arena separa la laguna de Curlandia del mar Báltico. La línea entre Lituania y el enclave ruso de Kaliningrado corta el istmo en dos.",
    "LTU-RUS",
    "conflict",
  ),
  stop(
    "fiordos",
    "Los fiordos de Noruega",
    "Europa",
    6.86,
    61.2,
    200,
    53,
    24,
    "Los glaciares excavaron profundos valles en la costa. Al retirarse el hielo, el Atlántico inundó los surcos y penetró cientos de kilómetros en el continente.",
  ),
  stop(
    "kilimanjaro",
    "La cumbre del Kilimanjaro",
    "África",
    37.355,
    -3.07,
    24,
    65,
    -32,
    "Tres grandes conos volcánicos se alzan sobre la sabana. Cerca de la cumbre de Kibo, el relieve se acerca a los seis mil metros sobre el nivel del mar.",
  ),
  stop(
    "patagonia",
    "El hielo patagónico",
    "América del Sur",
    -73.22,
    -49.67,
    214,
    51,
    -17,
    "El campo de hielo Patagónico Sur alimenta glaciares que descienden hacia fiordos del Pacífico y lagos de la vertiente atlántica.",
    "ARG-CHL",
    "ridge",
  ),
  stop(
    "alaska",
    "El meridiano de Alaska",
    "América del Norte",
    -141.0,
    63.5,
    950,
    25,
    13,
    "La longitud 141 oeste separa Alaska de Yukón. El límite se mantiene recto cuando el río Yukón pasa de Canadá a Estados Unidos.",
    "CAN-USA",
    "straight",
  ),
  stop(
    "borneo",
    "La selva de Borneo",
    "Asia",
    115.71,
    3.35,
    377,
    43,
    -30,
    "En el centro de la isla la divisoria de aguas serpentea a través de montañas cubiertas de selva. Hacia el norte se abren las cuencas de Sarawak.",
    "IDN-MYS",
    "ridge",
  ),
  stop(
    "bosforo",
    "El paso del Bósforo",
    "Europa",
    29.04,
    41.15,
    104,
    37,
    -4,
    "Un estrecho canal natural conecta el mar Negro con el mar de Mármara. A cada lado se extienden las tierras de Europa y Asia, dentro de un mismo país.",
  ),
  stop(
    "baarle",
    "El rompecabezas de Baarle",
    "Europa",
    4.933,
    51.439,
    6.6,
    12,
    0,
    "Sigue el contorno de las parcelas belgas rodeadas por los Países Bajos. Algunas contienen otras parcelas neerlandesas. La frontera conserva el rastro de un reparto de tierras medieval.",
    "BEL-NLD",
    "history",
  ),
  stop(
    "galapagos",
    "Volcanes del ecuador",
    "América del Sur",
    -91.05,
    -0.55,
    278,
    41,
    20,
    "Los conos volcánicos han crecido desde el fondo del Pacífico. Al oeste de las Galápagos, las lavas de varios volcanes vecinos se han unido para formar la silueta de la isla Isabela.",
  ),
  stop(
    "kazungula",
    "Cuatro países junto al río",
    "África",
    25.2624,
    -17.7909,
    12,
    26,
    0,
    "En el Zambeze, dos puntos triples están tan cerca que parecen uno solo. Entre ambos hay un breve tramo de frontera entre Botsuana y Zambia. Namibia queda al oeste y Zimbabue al este.",
    "BWA-ZMB",
    "water",
  ),
  stop(
    "teide",
    "La cumbre de Tenerife",
    "África",
    -16.6423,
    28.2724,
    20,
    64,
    -24,
    "Desde la caldera de Las Cañadas, el Teide se levanta por encima de las vertientes de Tenerife. La mayor parte de este edificio volcánico se esconde bajo el Atlántico, junto a la costa africana.",
  ),
  stop(
    "antartida",
    "Al sur del planeta",
    "Antártida",
    166.5,
    -77.46,
    562,
    51,
    16,
    "Junto al mar de Ross, las montañas Transantárticas se asoman al hielo. Explora la transición entre el manto continental y las plataformas que flotan sobre el océano.",
  ),
]
export const byChapter = new Map(chapters.map((c) => [c.id, c]))
export const chapterName = (c: Chapter) =>
  (c.pair ? t("Frontera · ", "Border · ") : t("Paisaje · ", "Landscape · ")) + c.region

export function forMap(target?: Destination): Selection | undefined {
  if (target?.kind === "landscape") return undefined
  if (target?.kind !== "chapter") return target
  const pair = byChapter.get(target.id)?.pair
  return pair ? { kind: "border", id: pair } : undefined
}

export function linkOf(item: Destination) {
  if (item.kind === "landscape") return "#paisaje/" + item.id
  if (item.kind === "chapter") return "#viaje/" + item.id
  if (item.kind === "country") return "#pais/" + item.id
  if (item.event) return "#frontera/" + item.id + "/historia/" + item.event
  return "#frontera/" + item.id + (item.section === undefined ? "" : "/" + item.section)
}

export function fromLink(hash: string, atlas: Atlas): Destination | undefined {
  const [kind, id, part, event] = hash.replace(/^#/, "").split("/")
  if (kind === "paisaje" && Object.hasOwn(atlas.landscapes, id)) return { kind: "landscape", id }
  if (kind === "viaje" && byChapter.has(id)) return { kind: "chapter", id }
  if (kind === "pais" && Object.hasOwn(atlas.countries, id)) return { kind: "country", id }
  if (kind === "frontera" && Object.hasOwn(atlas.borders, id)) {
    if (part === "historia" && /^\d{3,4}$/.test(event) && Number(event) > 0 && Number(event) <= 2026)
      return { kind: "border", id, event: Number(event) }
    const section = Number(part)
    if (Number.isInteger(section) && section >= 0 && section < atlas.borders[id].sections.length)
      return { kind: "border", id, section }
    return { kind: "border", id }
  }
}

export function describe(atlas: Atlas, target: Destination): Result {
  switch (target.kind) {
    case "landscape": {
      const { name, region, ...place } = atlas.landscapes[target.id]
      const landform = landformName(place.landform)
      return { title: name, subtitle: region ? landform + " · " + region : landform, target }
    }
    case "chapter": {
      const c = byChapter.get(target.id)!
      return { title: c.title, subtitle: chapterName(c), target, type: c.type }
    }
    case "border": {
      const b = atlas.borders[target.id]
      if (target.event)
        return {
          title: b.title,
          subtitle: t("Historia de la frontera · ", "Border history · ") + target.event,
          target,
        }
      const type = b.sections[target.section ?? 0].type
      return {
        title: b.title,
        subtitle: t("Frontera · ", "Border · ") + categories[type].label,
        target,
        type,
      }
    }
    case "country": {
      const c = atlas.countries[target.id]
      return { title: c.name, subtitle: c.region, target }
    }
  }
}

export const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()

const aliases = t<Record<string, string[]>>(
  {
    USA: ["EEUU", "EE UU", "Estados Unidos de América"],
    GBR: ["UK", "Inglaterra", "Gran Bretaña", "Irlanda del Norte"],
    CHN: ["Tíbet"],
    COD: ["República Democrática del Congo", "RDC"],
    ARE: ["EAU"],
    FRA: ["Guayana Francesa"],
    GRL: ["Dinamarca Groenlandia"],
    PSX: ["Palestina"],
    PRK: ["Corea Norte"],
    KOR: ["Corea Sur"],
    RUS: ["Federación Rusa"],
    KAZ: ["Kazajstán"],
    TLS: ["Timor Leste"],
    CZE: ["República Checa"],
    NLD: ["Holanda"],
    MMR: ["Birmania"],
    SWZ: ["Suazilandia"],
    SAU: ["Arabia Saudita"],
  },
  {
    USA: ["US", "America", "United States of America"],
    GBR: ["UK", "Britain", "Great Britain", "England", "Scotland", "Wales", "Northern Ireland"],
    CHN: ["Tibet"],
    COD: ["DRC", "Democratic Republic of the Congo", "Zaire"],
    COG: ["Republic of the Congo"],
    ARE: ["UAE", "Emirates"],
    FRA: ["French Guiana"],
    PSX: ["Palestine"],
    PRK: ["DPRK"],
    KOR: ["Republic of Korea"],
    RUS: ["Russian Federation"],
    TLS: ["Timor Leste"],
    CZE: ["Czech Republic"],
    NLD: ["Holland"],
    MMR: ["Burma"],
    SWZ: ["Swaziland"],
    CIV: ["Côte d’Ivoire"],
    CPV: ["Cabo Verde"],
    TUR: ["Türkiye"],
    MKD: ["Macedonia"],
    VAT: ["Holy See"],
  },
)
function searchBorder(border: Border) {
  return [
    border.title,
    border.a.code,
    border.b.code,
    aliases[border.a.code],
    aliases[border.b.code],
    border.a.aliases.join(" "),
    border.b.aliases.join(" "),
    border.note,
    categories[border.origin].label,
    ...border.types.map((k) => categories[k].label),
  ].join(" ")
}

// "Border of France and Spain" and "frontera entre Francia y España".
export const borderWord = t(/^fronteras?\b\s*/, /^(?:borders?|boundary|boundaries|fronteras?)\b\s*/)
const joiner = t(/^(?:de|entre)\s+/, /^(?:(?:of|between|with|de|entre)\s+)?(?:the\s+)?/)
const and = new Set(t(["y"], ["and", "y", "the"]))

export function buildIndex(atlas: Atlas) {
  const lookup = new Map<string, Set<string>>()
  for (const c of atlas.names)
    for (const alias of [c.code, c.name, ...c.aliases, ...(aliases[c.code] ?? [])]) {
      const key = normalize(alias)
      if (!lookup.has(key)) lookup.set(key, new Set())
      lookup.get(key)!.add(c.code)
    }
  const list = [
    ...atlas.names.map((c) => ({
      result: describe(atlas, { kind: "country", id: c.code }),
      aliases: [c.code, aliases[c.code], ...c.aliases].join(" "),
      weight: 1,
    })),
    ...chapters.map((c) => ({
      result: describe(atlas, { kind: "chapter", id: c.id }),
      aliases: [c.id, c.region, c.text, c.pair ? atlas.borders[c.pair].title : ""].join(" "),
      weight: 2,
    })),
    ...Object.values(atlas.borders).map((b) => ({
      result: describe(atlas, { kind: "border", id: b.pair }),
      aliases: searchBorder(b),
      weight: 3,
    })),
    ...Object.values(atlas.landscapes).map((p) => ({
      result: describe(atlas, { kind: "landscape", id: p.id }),
      aliases: [p.alias, landformName(p.landform), p.region, atlas.countries[p.centerCode]?.name].join(" "),
      weight: 4,
    })),
  ]
  const index = list.map((row) => ({
    ...row,
    plain: normalize(row.result.title),
    all: normalize(row.result.title + " " + row.aliases),
    form:
      row.result.target.kind === "landscape"
        ? normalize(landformName(atlas.landscapes[row.result.target.id].landform))
        : undefined,
  }))
  return (input: string, limit = 35): Result[] => {
    const raw = normalize(input)
    const pairOnly = borderWord.test(raw)
    const term = raw.replace(borderWord, "").replace(joiner, "")
    if (!term) return []
    const full = term.split(" ")
    // Match whole country pairs before place descriptions and historical
    // notes. Keep the conjunction inside country names like Trinidad y Tobago.
    for (let i = 1; i < full.length; i++) {
      const left = lookup.get(full.slice(0, i).join(" "))
      const right = lookup.get(full.slice(and.has(full[i]) ? i + 1 : i).join(" "))
      if (!left || !right) continue
      const direct = []
      for (const a of left)
        for (const b of right) {
          const id = [a, b].sort().join("-")
          if (atlas.borders[id]) direct.push(describe(atlas, { kind: "border", id }))
        }
      if (direct.length) return direct.slice(0, limit)
    }
    const words = full.filter((w) => !and.has(w))
    if (!words.length) return []
    const exact = lookup.get(term)
    const rows = []
    for (const { result, weight, plain, all, form } of index) {
      if (pairOnly && result.target.kind !== "border") continue
      if (pairOnly && exact && !result.target.id.split("-").some((code) => exact.has(code))) continue
      if (!words.every((w) => all.includes(w))) continue
      const match = result.target.kind === "country" && exact?.has(result.target.id)
      const namedChapter =
        result.target.kind === "chapter" &&
        (result.target.id === term || plain.replace(/^(?:el|la|las|los|the) /, "") === term)
      const feature = form && (form + " " + plain === term || plain + " " + form === term)
      const score =
        plain === term || namedChapter || feature
          ? 0
          : match
            ? 1
            : plain.startsWith(term)
              ? 2
              : words.every((w) => plain.includes(w))
                ? 4
                : all.split(" ").includes(term)
                  ? 7
                  : 10
      rows.push({ result, score: score + weight * 0.4 })
    }
    return rows
      .sort((a, b) => a.score - b.score)
      .slice(0, limit)
      .map((r) => r.result)
  }
}

export type Origin = Border["origin"]
export type BorderFilter = Category | "natural" | "political" | "all" | `origin-${Origin}`
export function filterBorders(atlas: Atlas, query: BorderFilter) {
  const list = Object.values(atlas.borders)
  if (query === "all") return list
  if (query.startsWith("origin-")) return list.filter((b) => "origin-" + b.origin === query)
  return list.filter((b) => b.types.some((k) => matchesTrace(k, query)))
}

export function matchesTrace(type: Category, query: BorderFilter) {
  if (query === "all") return true
  const natural = type === "water" || type === "ridge"
  return query === "natural" ? natural : query === "political" ? !natural : query === type
}

// The radius is an aid to exploration, not a territorial measurement.
export function surroundings(atlas: Atlas, place: Landscape) {
  const radius = clamp(place.span * 0.72, 125, 510)
  const candidates = new Map<Border, number>()
  for (const part of atlas.sections) {
    if (angular(part.frame, place) * R > radius + part.frame.span) continue
    const border = atlas.borders[part.pair]
    const best = Math.min(candidates.get(border) ?? radius, distanceToPath(place, part.points))
    if (best < radius) candidates.set(border, best)
  }
  const borders = [...candidates]
    .sort((a, b) => a[1] - b[1])
    .slice(0, 3)
    .map(([b]) => b)
  const journeys = chapters
    .map((chapter) => ({ chapter, distance: angular(chapter, place) * R }))
    .sort((a, b) => a.distance - b.distance)
  const visits = journeys
    .filter((j) => j.distance < 750)
    .slice(0, 2)
    .map((j) => j.chapter)
  return { borders, visits }
}
