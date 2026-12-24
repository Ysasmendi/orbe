import type { Point } from "../geo.ts"
import { english } from "../i18n.ts"
import type { Ground, LegendItem, Place, Plate, Words } from "./model.ts"

/** The places and figures of each plate. What it says is in words.es.ts and
 * words.en.ts, and only one of them is downloaded. */
const { words } = english ? await import("./words.en.ts") : await import("./words.es.ts")

const brief: Ground = {
  id: "suspiro",
  view: { west: -104, east: 152, south: -27, north: 63, shape: "world" },
  circle: { largest: 0.027, value: 961 },
  marks: [
    {
      id: "biafra",
      date: "1967",
      lat: 6.45,
      lon: 7.5,
      size: 961,
      side: "w",
      span: 700,
      sources: ["https://en.wikipedia.org/wiki/Biafra"],
      link: "#pais/NGA",
    },
    {
      id: "katanga",
      date: "1960",
      lat: -11.66,
      lon: 27.48,
      size: 924,
      side: "e",
      span: 1100,
      sources: ["https://en.wikipedia.org/wiki/State_of_Katanga"],
      link: "#pais/COD",
    },
    {
      id: "mahabad",
      date: "1946",
      lat: 36.763,
      lon: 45.722,
      size: 327,
      side: "e",
      span: 500,
      sources: ["https://en.wikipedia.org/wiki/Republic_of_Mahabad"],
      link: "#pais/IRN",
    },
    {
      id: "formosa",
      date: "1895",
      lat: 25.04,
      lon: 121.51,
      size: 151,
      side: "s",
      span: 500,
      sources: ["https://en.wikipedia.org/wiki/Republic_of_Formosa"],
      link: "#pais/TWN",
    },
    {
      id: "ezo",
      date: "1869",
      lat: 41.77,
      lon: 140.73,
      size: 151,
      side: "w",
      span: 600,
      sources: ["https://en.wikipedia.org/wiki/Republic_of_Ezo"],
      link: "#pais/JPN",
    },
    {
      id: "zanzibar",
      date: "1964",
      lat: -6.165,
      lon: 39.2,
      size: 105,
      side: "e",
      span: 400,
      sources: ["https://en.wikipedia.org/wiki/People%27s_Republic_of_Zanzibar"],
      link: "#pais/TZA",
    },
    {
      id: "azawad",
      date: "2012",
      lat: 16.27,
      lon: -0.045,
      size: 97,
      side: "n",
      span: 1300,
      sources: ["https://en.wikipedia.org/wiki/Azawad"],
      link: "#pais/MLI",
    },
    {
      id: "florida",
      date: "1810",
      lat: 30.78,
      lon: -91.376,
      size: 75,
      side: "e",
      span: 500,
      sources: ["https://en.wikipedia.org/wiki/Republic_of_West_Florida"],
      link: "#pais/USA",
    },
    {
      id: "transcaucasia",
      date: "1918",
      lat: 41.715,
      lon: 44.79,
      size: 36,
      side: "ne",
      span: 800,
      sources: ["https://en.wikipedia.org/wiki/Transcaucasian_Democratic_Federative_Republic"],
      link: "#pais/GEO",
    },
    {
      id: "somalilandia",
      date: "1960",
      lat: 9.56,
      lon: 44.065,
      size: 5,
      side: "e",
      span: 700,
      sources: ["https://en.wikipedia.org/wiki/State_of_Somaliland"],
      link: "#pais/SOL",
    },
    {
      id: "ucrania-carpatica",
      date: "1939",
      lat: 48.18,
      lon: 23.3,
      size: 1,
      side: "n",
      span: 500,
      sources: ["https://en.wikipedia.org/wiki/Carpatho-Ukraine"],
      link: "#pais/UKR",
    },
    {
      id: "benin",
      date: "1967",
      lat: 6.335,
      lon: 5.627,
      size: 1,
      side: "sw",
      span: 500,
      sources: ["https://en.wikipedia.org/wiki/Republic_of_Benin_(1967)"],
      link: "#pais/NGA",
    },
  ],
  seas: [
    [-48, 17],
    [78, -14],
  ],
  legend: [
    {
      kind: "circles",
      values: [30, 365, 961],
    },
  ],
  sources: ["https://en.wikipedia.org/wiki/List_of_short-lived_states_and_dependencies"],
}

const berm: Point[] = [
  [-8.75, 28.65],
  [-9.0, 27.6],
  [-9.9, 27.2],
  [-11.0, 26.9],
  [-11.4, 26.1],
  [-12.3, 25.2],
  [-13.2, 24.4],
  [-14.0, 23.5],
  [-14.4, 22.4],
  [-15.1, 21.7],
  [-16.4, 21.4],
  [-16.95, 21.4],
]
const walls: Ground = {
  id: "muros",
  view: { west: -121, east: 134, south: -24, north: 61, shape: "world" },
  marks: [
    {
      id: "bangladesh",
      date: "1986",
      lat: 24.6,
      lon: 91.9,
      side: "se",
      span: 1100,
      sources: [
        "https://scroll.in/latest/1078763/nearly-864-km-of-india-bangladesh-border-still-unfenced-says-union-government",
        "https://assamtribune.com/national/over-600-km-of-indo-bangla-border-unfenced-after-39-years-despite-poll-promises-1609720",
      ],
      link: "#frontera/BGD-IND",
    },
    {
      id: "sahara",
      date: "1980",
      lat: 25.2,
      lon: -12.3,
      side: "w",
      span: 1300,
      sources: ["https://en.wikipedia.org/wiki/Moroccan_Western_Sahara_Wall"],
      link: "#pais/SAH",
    },
    {
      id: "durand",
      date: "2017",
      lat: 33.2,
      lon: 69.9,
      side: "n",
      span: 1500,
      sources: ["https://en.wikipedia.org/wiki/Afghanistan%E2%80%93Pakistan_border_barrier"],
      link: "#frontera/AFG-PAK",
    },
    {
      id: "siria",
      date: "2014",
      lat: 36.8,
      lon: 38.9,
      side: "n",
      span: 1000,
      sources: ["https://en.wikipedia.org/wiki/Syria%E2%80%93Turkey_barrier"],
      link: "#frontera/SYR-TUR",
    },
    {
      id: "corea",
      date: "1953",
      lat: 38.3,
      lon: 127.5,
      side: "w",
      span: 400,
      sources: ["https://en.wikipedia.org/wiki/Korean_Demilitarized_Zone"],
      link: "#frontera/KOR-PRK",
    },
    {
      id: "mexico",
      date: "1994",
      lat: 31.4,
      lon: -108.2,
      side: "ne",
      span: 2300,
      sources: [
        "https://en.wikipedia.org/wiki/Mexico%E2%80%93United_States_border_wall",
        "https://en.wikipedia.org/wiki/Operation_Gatekeeper",
      ],
      link: "#frontera/MEX-USA",
    },
    {
      id: "hungria",
      date: "2015",
      lat: 46.15,
      lon: 20,
      side: "sw",
      span: 400,
      sources: ["https://en.wikipedia.org/wiki/Hungarian_border_barrier"],
      link: "#frontera/HUN-SRB",
    },
    {
      id: "polonia",
      date: "2022",
      lat: 53,
      lon: 23.8,
      side: "ne",
      span: 500,
      sources: ["https://en.wikipedia.org/wiki/Belarus%E2%80%93Poland_border_barrier"],
      link: "#frontera/BLR-POL",
    },
    {
      id: "melilla",
      date: "1998",
      lat: 35.29,
      lon: -2.95,
      side: "nw",
      span: 60,
      sources: [
        "https://en.wikipedia.org/wiki/Melilla_border_fence",
        "https://amp.cbc.ca/lite/story/1.4835930",
        "https://www.lamoncloa.gob.es/serviciosdeprensa/notasprensa/interior/paginas/2019/151119-ceutaymelilla.aspx",
      ],
      link: "#frontera/ESP-MAR",
    },
    {
      id: "cisjordania",
      date: "2002",
      lat: 31.9,
      lon: 35.05,
      side: "sw",
      span: 220,
      sources: [
        "https://www.ochaopt.org/content/west-bank-barrier",
        "https://en.wikipedia.org/wiki/Israeli_West_Bank_barrier",
      ],
      link: "#pais/PSX",
    },
  ],
  routes: [],
  seas: [
    [-46, 17],
    [72, -8],
    [-112, 4],
  ],
  legend: [
    { kind: "line", tone: "gold" },
    { kind: "line", tone: "coral" },
  ],
  sources: [
    "https://www.migrationpolicy.org/article/rapid-proliferation-number-border-walls",
    "https://en.wikipedia.org/wiki/Border_barrier",
  ],
}

const curtain: Ground = {
  id: "telon",
  view: { west: 4, east: 24, south: 44.9, north: 55.2, shape: "region" },
  marks: [
    {
      id: "berlin",
      date: "1961",
      lat: 52.516,
      lon: 13.377,
      side: "e",
      span: 60,
      sources: [
        "https://www.stiftung-berliner-mauer.de/en/node/235",
        "https://www.chronik-der-mauer.de/en/victims",
      ],
    },
    {
      id: "stettin",
      date: "1946",
      lat: 53.43,
      lon: 14.55,
      side: "e",
      span: 260,
      sources: ["https://en.wikipedia.org/wiki/Iron_Curtain"],
    },
    {
      id: "dassow",
      date: "1952",
      lat: 53.91,
      lon: 10.98,
      side: "w",
      span: 160,
      sources: ["https://en.wikipedia.org/wiki/Inner_German_border"],
    },
    {
      id: "marienborn",
      date: "1985",
      lat: 52.22,
      lon: 11.07,
      side: "w",
      span: 120,
      sources: ["https://en.wikipedia.org/wiki/Inner_German_border"],
    },
    {
      id: "alpha",
      date: "1965",
      lat: 50.7237,
      lon: 9.9323,
      side: "w",
      span: 90,
      sources: ["https://en.wikipedia.org/wiki/Point_Alpha"],
    },
    {
      id: "andau",
      date: "1956",
      lat: 47.71,
      lon: 17.08,
      side: "e",
      span: 90,
      sources: ["https://militaeraktuell.at/70-jahre-ungarn-volksaufstand-bruecke-andau/"],
      link: "#frontera/AUT-HUN",
    },
    {
      id: "sopron",
      date: "1989",
      lat: 47.755,
      lon: 16.62,
      side: "w",
      span: 90,
      sources: ["https://en.wikipedia.org/wiki/Pan-European_Picnic"],
      link: "#frontera/AUT-HUN",
    },
    {
      id: "gorizia",
      date: "2004",
      lat: 45.955,
      lon: 13.635,
      side: "e",
      span: 60,
      sources: ["https://en.wikipedia.org/wiki/Transalpina/Europe_Square"],
      link: "#frontera/ITA-SVN",
    },
  ],
  seas: [
    [17.2, 55],
    [6, 54.5],
    [14.2, 43.9],
  ],
  legend: [
    { kind: "line", tone: "gold" },
    { kind: "ring", tone: "gold" },
  ],
  sources: ["https://en.wikipedia.org/wiki/Iron_Curtain"],
}

const africa = (
  mark: Pick<Place, "id" | "date" | "lon" | "lat" | "side"> & {
    pair: string
    span?: number
  },
): Place => {
  const { pair, ...rest } = mark
  return {
    span: 1500,
    ...rest,
    link: "#frontera/" + pair,
    sources: [],
  }
}
const ruler: Ground = {
  id: "rectas",
  view: { west: -20, east: 53, south: -35.5, north: 38, shape: "world" },
  marks: [
    africa({
      id: "mali-mauritania",
      pair: "MLI-MRT",
      date: "1912",
      lat: 20.3,
      lon: -6,
      side: "w",
    }),
    africa({
      id: "egipto-sudan",
      pair: "EGY-SDN",
      date: "1899",
      lat: 22,
      lon: 31.4,
      side: "s",
    }),
    africa({
      id: "chad-libia",
      pair: "LBY-TCD",
      date: "1994",
      lat: 21.6,
      lon: 19.5,
      side: "n",
    }),
    africa({
      id: "argelia-niger",
      pair: "DZA-NER",
      date: "1905",
      lat: 21.2,
      lon: 8.4,
      side: "s",
    }),
    africa({
      id: "egipto-libia",
      pair: "EGY-LBY",
      date: "1925",
      lat: 26.5,
      lon: 25,
      side: "e",
    }),
    africa({
      id: "kenia-tanzania",
      pair: "KEN-TZA",
      date: "1886",
      lat: -2.9,
      lon: 37.2,
      side: "e",
      span: 900,
    }),
    africa({
      id: "kenia-somalia",
      pair: "KEN-SOM",
      date: "1924",
      lat: 1.5,
      lon: 41,
      side: "e",
      span: 1000,
    }),
    africa({
      id: "botsuana-namibia",
      pair: "BWA-NAM",
      date: "1890",
      lat: -22,
      lon: 20.6,
      side: "e",
    }),
    africa({
      id: "angola-namibia",
      pair: "AGO-NAM",
      date: "1886",
      lat: -17.4,
      lon: 16.2,
      side: "s",
    }),
  ],
  seas: [
    [-13, -10],
    [64, -9],
  ],
  legend: [
    { kind: "line", tone: "gold" },
    { kind: "line", tone: "blue" },
  ],
  sources: [
    "https://www.aehnetwork.org/blog/african-borders-neither-random-nor-decided-at-the-berlin-conference/",
  ],
}

const energy = (magnitude: number) => 10 ** (1.5 * (magnitude - 9.5))
const quake = (
  mark: Pick<Place, "id" | "date" | "lon" | "lat" | "side"> & {
    m: number
    record: string
    page: string
  },
): Place => {
  const { m, record, page, ...rest } = mark
  return {
    ...rest,
    size: energy(m),
    span: 1400,
    link: "#capa/quake/usgs-" + record,
    sources: [page],
  }
}
const shake: Ground = {
  id: "sacudida",
  view: { west: -326, east: -58, south: -52, north: 68, shape: "world" },
  circle: { largest: 0.052, value: 1 },
  marks: [
    quake({
      id: "valdivia",
      record: "official19600522191120-30",
      m: 9.5,
      date: "1960",
      lat: -38.143,
      lon: -73.407,
      side: "w",
      page: "https://en.wikipedia.org/wiki/1960_Valdivia_earthquake",
    }),
    quake({
      id: "alaska",
      record: "official19640328033616-30",
      m: 9.2,
      date: "1964",
      lat: 60.908,
      lon: -147.339,
      side: "e",
      page: "https://en.wikipedia.org/wiki/1964_Alaska_earthquake",
    }),
    quake({
      id: "sumatra",
      record: "official20041226005853450-30",
      m: 9.1,
      date: "2004",
      lat: 3.295,
      lon: 95.982,
      side: "w",
      page: "https://en.wikipedia.org/wiki/2004_Indian_Ocean_earthquake_and_tsunami",
    }),
    quake({
      id: "tohoku",
      record: "official20110311054624120-30",
      m: 9.1,
      date: "2011",
      lat: 38.297,
      lon: 142.373,
      side: "e",
      page: "https://en.wikipedia.org/wiki/2011_T%C5%8Dhoku_earthquake_and_tsunami",
    }),
    quake({
      id: "kamchatka",
      record: "official19521104165830-30",
      m: 9,
      date: "1952",
      lat: 52.623,
      lon: 159.779,
      side: "e",
      page: "https://en.wikipedia.org/wiki/1952_Severo-Kurilsk_earthquake",
    }),
    quake({
      id: "maule",
      record: "official20100227063411530-30",
      m: 8.8,
      date: "2010",
      lat: -36.122,
      lon: -72.898,
      side: "ne",
      page: "https://en.wikipedia.org/wiki/2010_Chile_earthquake",
    }),
    quake({
      id: "assam",
      record: "official19500815140934-30",
      m: 8.6,
      date: "1950",
      lat: 28.363,
      lon: 96.445,
      side: "nw",
      page: "https://en.wikipedia.org/wiki/1950_Assam%E2%80%93Tibet_earthquake",
    }),
    quake({
      id: "turquia",
      record: "us6000jllz",
      m: 7.8,
      date: "2023",
      lat: 37.2256,
      lon: 37.0143,
      side: "s",
      page: "https://en.wikipedia.org/wiki/2023_Turkey%E2%80%93Syria_earthquakes",
    }),
  ],
  seas: [
    [-150, 6],
    [78, -26],
  ],
  legend: [
    {
      kind: "circles",
      values: [energy(8), energy(8.5), energy(9)],
    },
    { kind: "dot", tone: "coral" },
  ],
  sources: ["https://www.usgs.gov/programs/earthquake-hazards/science/20-largest-earthquakes-world-1900"],
}

const havana: Point = [-82.36, 23.14]
const silver: Ground = {
  id: "plata",
  view: { west: -254, east: 8, south: -30, north: 52, shape: "world" },
  marks: [
    {
      id: "potosi",
      date: "1545",
      lat: -19.618,
      lon: -65.75,
      side: "e",
      span: 1190,
      sources: ["https://en.wikipedia.org/wiki/Potos%C3%AD"],
      link: "#relato/ruta-de-la-plata/potosi",
    },
    {
      id: "portobelo",
      date: "1597",
      lat: 9.55,
      lon: -79.65,
      side: "w",
      span: 720,
      sources: [],
      link: "#relato/ruta-de-la-plata/portobelo",
    },
    {
      id: "habana",
      date: "1561",
      lat: havana[1],
      lon: havana[0],
      side: "n",
      span: 1600,
      sources: ["https://www.ecured.cu/Sistema_de_Flotas"],
      link: "#relato/ruta-de-la-plata/havana",
    },
    {
      id: "sevilla",
      date: "1503",
      lat: 37.383,
      lon: -5.994,
      side: "n",
      span: 945,
      sources: [],
      link: "#relato/ruta-de-la-plata/sevilla",
    },
    {
      id: "acapulco",
      date: "1565",
      lat: 16.842,
      lon: -99.89,
      side: "s",
      span: 1480,
      sources: ["https://en.wikipedia.org/wiki/Manila_galleon"],
      link: "#relato/ruta-de-la-plata/acapulco",
    },
    {
      id: "manila",
      date: "1571",
      lat: 14.588,
      lon: 120.97,
      side: "se",
      span: 1690,
      sources: [
        "https://www.cambridge.org/core/product/C4111356C6752A471025A22181CB42B3/core-reader",
        "https://en.wikipedia.org/wiki/Manila_galleon",
      ],
      link: "#relato/ruta-de-la-plata/manila",
    },
    {
      id: "canton",
      date: "1700",
      lat: 23.13,
      lon: 113.26,
      side: "n",
      span: 1200,
      sources: ["https://en.wikipedia.org/wiki/Global_silver_trade_from_the_16th_to_19th_centuries"],
      link: "#pais/CHN",
    },
  ],
  routes: [
    {
      points: [
        [-65.75, -19.62],
        [-70.3, -18.5],
        [-77.4, -12.1],
        [-81.8, -4.6],
        [-79.9, 7.2],
        [-79.65, 9.55],
      ],
    },
    {
      points: [[-79.65, 9.55], [-76, 11], [-81.5, 16], [-85.2, 20.8], [-84.8, 22.6], havana],
    },
    {
      points: [[-99.89, 16.84], [-99.13, 19.43], [-96.13, 19.2], [-91, 23.2], [-86, 24], havana],
    },
    {
      at: 0.5,
      points: [
        havana,
        [-79.9, 25.4],
        [-78.5, 30],
        [-66, 35],
        [-45, 38],
        [-28, 38.7],
        [-12, 37],
        [-5.99, 37.38],
      ],
    },
    {
      at: 0.45,
      points: [
        [-99.89, 16.84],
        [-108, 13.5],
        [-130, 12.5],
        [-160, 13],
        [172, 13.3],
        [144.8, 13.4],
        [126, 12.9],
        [120.97, 14.59],
      ],
    },
    {
      at: 0.55,
      points: [
        [120.97, 14.59],
        [125.6, 13.2],
        [132, 18],
        [140, 28],
        [150, 36],
        [170, 38],
        [-170, 39],
        [-146, 39],
        [-129, 37],
        [-121, 33],
        [-115.5, 26.5],
        [-109, 21],
        [-105.1, 17.8],
        [-99.89, 16.84],
      ],
    },
    {
      points: [
        [120.97, 14.59],
        [118, 19],
        [113.26, 23.13],
      ],
    },
  ],
  seas: [
    [-150, -8],
    [-34, 18],
  ],
  legend: [
    { kind: "dash", tone: "gold" },
    { kind: "ring", tone: "gold" },
  ],
  sources: [
    "https://www.metmuseum.org/essays/the-manila-galleon-trade-1565-1815",
    "https://en.wikipedia.org/wiki/Manila_galleon",
  ],
}

/** Borders with a barrier that the plate marks without telling their story. */
export const fenced =
  "TKM-UZB IND-PAK IRQ-SAU IRQ-KWT KGZ-UZB EGY-ISR BLR-LTU GRC-TUR BWA-ZWE ZAF-ZWE IRN-PAK OMN-YEM ARE-OMN BGD-MMR CHN-PRK DZA-MAR".split(
    " ",
  )
export const featured = "BGD-IND AFG-PAK SYR-TUR KOR-PRK MEX-USA HUN-SRB BLR-POL ESP-MAR".split(" ")
export const sandWall = berm
export const quakeSize = energy

/** A figure and its unit never end up on different lines. */
const tied = (plate: Plate): Plate =>
  JSON.parse(
    JSON.stringify(plate)
      .replace(/(\d) (?=(?:%|km|m|t|millones|million)(?!\p{L}))/gu, "$1\u00a0")
      .replace(/\bM (?=\d)/g, "M\u00a0"),
  )
const link = (labels: string[], urls: string[]) => urls.map((url, i) => [labels[i], url] as const)
const compose = (ground: Ground, said: Words): Plate => ({
  ...ground,
  topic: said.topic,
  title: said.title,
  lead: said.lead,
  stats: said.stats,
  method: said.method,
  credit: said.credit,
  marks: ground.marks.map((mark) => {
    const own = said.marks[mark.id]
    return { ...mark, ...own, sources: link(own.sources, mark.sources) }
  }),
  routes: ground.routes?.map((route, i) => ({ ...route, label: said.routes[i] || undefined })),
  seas: ground.seas.map(([lon, lat], i) => ({ name: said.seas[i], lon, lat })),
  legend: ground.legend.map((item, i): LegendItem => {
    const [title, ...sizes] = said.legend[i]
    return item.kind === "circles"
      ? { kind: item.kind, title, values: item.values.map((value, j) => [value, sizes[j]]) }
      : { ...item, label: title }
  }),
  sources: link(said.sources, ground.sources),
})
export const plates = [brief, walls, curtain, ruler, shake, silver].map((g) => tied(compose(g, words[g.id])))
export const plateById = new Map(plates.map((p) => [p.id, p]))
