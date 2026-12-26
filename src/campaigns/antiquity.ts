import type { Point } from "../geo.ts"
import { same, t } from "../i18n.ts"
import type { Campaign, Ground, Mark, Stage } from "./model.ts"
import { P, leg, mark } from "./places.ts"

/** Pages of the English Wikipedia. */
const wiki = (...pages: `en:${string}`[]) =>
  pages.map((page) => "https://en.wikipedia.org/wiki/" + page.slice(3))

/** Ships and home of each contingent in the Iliad, book 2. Many of these
 * towns are only known from the poem, so their points are approximate. */
const fleet: [lon: number, lat: number, ships: number, name?: string, chief?: string][] = [
  [23.32, 38.32, 50, t("Beocia", "Boeotia"), t("50 naves", "50 ships")],
  [22.97, 38.49, 30],
  [22.55, 38.5, 40],
  [23.0, 38.66, 40],
  [23.75, 38.55, 40, t("Eubea", "Euboea"), t("40 naves", "40 ships")],
  [23.73, 37.97, 50, t("Atenas", "Athens"), t("50 naves", "50 ships")],
  [23.49, 37.96, 12],
  [22.72, 37.63, 80, same("Argos"), same("Diomedes, 80")],
  [22.76, 37.8, 100, t("Micenas", "Mycenae"), t("Agamenón, 100", "Agamemnon, 100")],
  [22.43, 37.08, 60, t("Esparta", "Sparta"), t("Menelao, 60", "Menelaus, 60")],
  [21.69, 37.03, 90, t("Pilos", "Pylos"), t("Néstor, 90", "Nestor, 90")],
  [22.3, 37.6, 60],
  [21.4, 37.89, 40],
  [21.1, 38.4, 40],
  [20.7, 38.37, 12, t("Ítaca", "Ithaca"), t("Ulises, 12", "Odysseus, 12")],
  [21.6, 38.4, 40],
  [25.16, 35.3, 80, t("Creta", "Crete"), t("Idomeneo, 80", "Idomeneus, 80")],
  [28.1, 36.3, 9, t("Rodas", "Rhodes"), t("9 naves", "9 ships")],
  [27.84, 36.6, 3],
  [27.2, 36.85, 30],
  [22.45, 38.95, 50, t("Ftía", "Phthia"), t("Aquiles, 50", "Achilles, 50")],
  [22.75, 39.2, 40],
  [22.83, 39.38, 11],
  [23.3, 39.25, 7],
  [21.77, 39.55, 30],
  [22.35, 39.3, 40],
  [22.35, 39.75, 40],
  [21.8, 39.95, 22],
  [23.05, 39.6, 40],
]
/** The ships of the catalogue, all of them. */
export const armada = fleet.reduce((sum, [, , ships]) => sum + ships, 0)
const harbours: Mark[] = fleet.map(([lon, lat, size, name = "", note]) => ({
  at: [lon, lat],
  name,
  note,
  size,
  kind: "city",
  side: "own",
}))
const toAulis = fleet
  .filter(([, , ships]) => ships >= 50)
  .map(([lon, lat]) => {
    const start: Point = [lon, lat]
    const west = lon < 23 && lat < 38.2
    const south: Point[] = [
      [22.6, 36.25],
      [23.6, 36.9],
      [24.15, 37.6],
    ]
    const route: Point[] =
      lat < 36
        ? [start, [24.9, 36.2], [24.3, 37.5]]
        : west
          ? [start, ...(lat < 37.2 ? south : [[23.1, 37.3] as Point, [23.9, 37.4] as Point])]
          : lat > 38.7
            ? [start, [23.0, 38.87]]
            : [start]
    return leg("own", [...route, P.aulis], { loose: true })
  })

const troy: Campaign = {
  id: "troya",
  sides: { own: t("Naves griegas del poema", "Greek ships in the poem"), foe: t("Troya", "Troy") },
  circles: t("Naves según la Ilíada", "Ships according to the Iliad"),
  stages: [
    {
      id: "catalogo",
      when: -1194,
      marks: [...harbours, mark(P.troy, "city", undefined, { side: "foe" })],
      look: [
        [20.3, 38.5],
        [28.5, 36.2],
        [26.4, 40.2],
        [24, 35],
      ],
      trust: "legend",
      links: wiki("en:Catalogue_of_Ships", "en:Iliad"),
    },
    {
      id: "aulide",
      when: -1193.7,
      legs: toAulis,
      marks: [mark(P.aulis, "event", t("punto de reunión", "meeting point"), { side: "own" })],
      look: [
        [20.8, 37],
        [25.5, 35.2],
        [24.5, 39.5],
      ],
      trust: "legend",
      links: wiki("en:Aulis_(ancient_Greece)", "en:Catalogue_of_Ships"),
    },
    {
      id: "travesia",
      when: -1193.4,
      legs: [
        leg(
          "own",
          [P.aulis, [23.3, 38.75], [23.25, 39.03], [23.9, 39.25], [25.1, 39.75], [25.9, 39.85], P.troy],
          {
            loose: true,
          },
        ),
      ],
      marks: [
        mark(P.aulis, "city", undefined, { side: "own" }),
        mark({ at: [25.24, 39.9], name: same("Lemnos") }, "city"),
        mark(P.troy, "siege", t("diez años de asedio", "ten years of siege"), { side: "foe" }),
      ],
      trust: "legend",
      links: wiki("en:Trojan_War"),
    },
    {
      id: "caballo",
      when: -1184,
      marks: [mark(P.troy, "siege", t("caída de la ciudad", "fall of the city"), { side: "foe" })],
      look: [
        [25.6, 39.6],
        [27, 40.4],
      ],
      trust: "legend",
      links: wiki("en:Trojan_Horse", "en:Odyssey"),
    },
    {
      id: "ruinas",
      when: -1180,
      marks: [
        mark(P.troy, "siege", t("capa VIIa, quemada", "layer VIIa, burnt"), { side: "foe" }),
        mark(P.hattusa, "city", t("capital hitita", "Hittite capital")),
        mark(P.mycenae, "city", undefined, { side: "own" }),
      ],
      trust: "debated",
      links: wiki("en:Troy", "en:Historicity_of_the_Iliad"),
    },
    {
      id: "despues",
      when: -1150,
      marks: [
        mark(P.troy, "city", undefined, { side: "foe" }),
        mark(P.mycenae, "event", t("palacio destruido", "palace destroyed"), { side: "own" }),
        mark(P.pylos, "event", t("palacio destruido", "palace destroyed"), { side: "own" }),
        mark(P.hattusa, "event", t("abandonada", "abandoned")),
      ],
      trust: "debated",
      links: wiki("en:Late_Bronze_Age_collapse", "en:Troy"),
    },
  ],
}

const xerxes = { "Imperio persa aqueménida": 1 } as const
const poleis = { "Polis griegas": 1 } as const
const persianMap: Ground = { map: "-500", own: xerxes, foe: poleis }
const march480 = [P.doriskos, [25.0, 40.98], P.eion, P.athos, P.therme] as const
const thermopylae: Campaign = {
  id: "termopilas",
  before: persianMap,
  sides: { own: t("Persia de Jerjes", "Persia of Xerxes"), foe: t("Alianza griega", "Greek alliance") },
  stages: [
    {
      id: "canal",
      when: -483,
      ground: persianMap,
      marks: [
        mark(P.athos, "event", t("tres años de obras", "three years of work"), { side: "own" }),
        mark(P.sardis, "city", undefined, { side: "own" }),
      ],
      look: [
        [23.2, 40.7],
        [28.6, 38.2],
      ],
      trust: "known",
      links: wiki("en:Xerxes_Canal"),
    },
    {
      id: "puentes",
      when: -479.7,
      legs: [
        leg("own", [P.sardis, [27.2, 39.1], [26.9, 39.6], P.hellespont, [26.75, 40.55], P.doriskos], {
          loose: true,
        }),
      ],
      marks: [
        mark(P.sardis, "city", undefined, { side: "own" }),
        mark(P.hellespont, "pass", t("dos puentes de barcos", "two bridges of ships"), { side: "own" }),
        mark(P.doriskos, "event", t("recuento del ejército", "count of the army"), { side: "own" }),
      ],
      trust: "debated",
      links: wiki("en:Xerxes%27_pontoon_bridges", "en:Second_Persian_invasion_of_Greece"),
    },
    {
      id: "terma",
      when: -479.5,
      legs: [leg("own", [...march480], { loose: true })],
      marks: [
        mark(P.doriskos, "city", undefined, { side: "own" }),
        mark(P.eion, "city", undefined, { side: "own" }),
        mark(P.therme, "event", t("la flota se reúne", "the fleet joins"), { side: "own" }),
      ],
      trust: "debated",
      links: wiki("en:Second_Persian_invasion_of_Greece"),
    },
    {
      id: "paso",
      when: -479.4,
      legs: [
        leg("own", [P.therme, [22.55, 40.1], [22.45, 39.6], [22.4, 39.1], P.thermopylae], { loose: true }),
        leg("foe", [P.sparta, [22.45, 37.55], [22.95, 37.92], [23.2, 38.33], [22.75, 38.6], P.thermopylae], {
          loose: true,
        }),
        leg("own", [P.therme, [23.0, 40.2], [23.45, 39.55], [23.3, 39.15], P.artemisium], { loose: true }),
      ],
      marks: [
        mark(P.thermopylae, "battle", t("tres días", "three days"), { side: "foe" }),
        mark(P.artemisium, "battle", t("a la vez, en el mar", "at the same time, at sea"), { side: "foe" }),
        mark(P.sparta, "city", undefined, { side: "foe" }),
      ],
      trust: "debated",
      links: wiki("en:Battle_of_Thermopylae", "en:Battle_of_Artemisium"),
    },
    {
      id: "atenas",
      when: -479.3,
      legs: [
        leg("own", [P.thermopylae, [22.9, 38.55], [23.3, 38.33], P.athens], { loose: true }),
        leg("foe", [P.artemisium, [23.05, 38.87], [23.65, 38.4], [24.2, 37.9], [23.9, 37.62], P.salamis], {
          loose: true,
        }),
      ],
      marks: [
        mark(P.athens, "siege", t("evacuada e incendiada", "evacuated and burnt"), { side: "own" }),
        mark(P.salamis, "city", t("refugio", "refuge"), { side: "foe" }),
      ],
      trust: "known",
      links: wiki("en:Achaemenid_destruction_of_Athens", "en:Second_Persian_invasion_of_Greece"),
    },
    {
      id: "salamina",
      when: -479.25,
      marks: [
        mark(P.salamis, "battle", t("septiembre de 480 a. C.", "September 480 BC"), { side: "foe" }),
        mark(P.athens, "city", undefined, { side: "own" }),
      ],
      look: [
        [22.9, 37.6],
        [24.2, 38.3],
      ],
      trust: "debated",
      links: wiki("en:Battle_of_Salamis"),
    },
    {
      id: "platea",
      when: -478.4,
      legs: [
        leg("foe", [P.sparta, [22.45, 37.55], [22.95, 37.92], [23.45, 38.07], P.plataea], { loose: true }),
        leg("foe", [P.salamis, [24.1, 37.55], [25.3, 37.4], [26.6, 37.6], P.mycale], { loose: true }),
      ],
      marks: [
        mark(P.plataea, "battle", t("agosto de 479 a. C.", "August 479 BC"), { side: "foe" }),
        mark(P.mycale, "battle", t("agosto de 479 a. C.", "August 479 BC"), { side: "foe" }),
      ],
      trust: "debated",
      links: wiki("en:Battle_of_Plataea", "en:Battle_of_Mycale"),
    },
    {
      id: "despues",
      when: -477,
      ground: { map: "-400", own: xerxes, foe: poleis },
      marks: [
        mark(P.athens, "city", undefined, { side: "foe" }),
        mark(P.sardis, "city", undefined, { side: "own" }),
      ],
      look: [
        [20, 41.5],
        [31, 35],
      ],
      trust: "known",
      links: wiki("en:Delian_League"),
    },
  ],
}

const macedonia: Ground = {
  map: "-400",
  own: { ...poleis, "Colonias griegas": 1 },
  foe: xerxes,
}
const alexander: Campaign = {
  id: "alejandro",
  before: macedonia,
  sides: {
    own: t("Alejandro y sus aliados", "Alexander and his allies"),
    foe: t("Persia de Darío", "Persia of Darius"),
  },
  stages: [
    {
      id: "granico",
      when: -333.6,
      ground: macedonia,
      legs: [
        leg("own", [P.pella, [23.6, 40.75], [25.2, 40.95], [26.5, 40.65], P.hellespont, P.granicus], {}),
        leg("own", [P.granicus, [27.6, 39.5], P.sardis, [27.35, 37.95], P.halicarnassus], {}),
      ],
      marks: [
        mark(P.pella, "city", undefined, { side: "own" }),
        mark(P.granicus, "battle", t("mayo de 334 a. C.", "May 334 BC"), { side: "own" }),
        mark(P.halicarnassus, "siege", undefined, { side: "own" }),
      ],
      trust: "known",
      links: wiki("en:Battle_of_the_Granicus", "en:Wars_of_Alexander_the_Great"),
    },
    {
      id: "issos",
      when: -332.1,
      legs: [
        leg(
          "own",
          [
            P.halicarnassus,
            [29.6, 36.6],
            [30.9, 37.1],
            [30.6, 38.3],
            P.gordion,
            [32.9, 39.9],
            [34.7, 37.9],
            [34.9, 36.95],
            P.issus,
          ],
          {},
        ),
        leg("foe", [P.babylon, [42.5, 35], [40, 36], [37.6, 36.6], [36.5, 37.1], P.issus], { loose: true }),
      ],
      marks: [
        mark(P.gordion, "event", t("el nudo", "the knot"), { side: "own" }),
        mark(P.issus, "battle", t("5 nov 333 a. C.", "5 Nov 333 BC"), { side: "own" }),
      ],
      trust: "known",
      links: wiki("en:Battle_of_Issus"),
    },
    {
      id: "tiro",
      when: -331.5,
      legs: [
        leg("own", [P.issus, [36.15, 36.2], [35.9, 34.9], [35.5, 33.9], P.tyre, [34.9, 32.4], P.gaza], {}),
      ],
      marks: [
        mark(P.tyre, "siege", t("enero a julio de 332 a. C.", "January to July 332 BC"), { side: "own" }),
        mark(P.gaza, "siege", undefined, { side: "own" }),
      ],
      trust: "known",
      links: wiki("en:Siege_of_Tyre_(332_BC)"),
    },
    {
      id: "egipto",
      when: -331.1,
      legs: [
        leg("own", [P.gaza, [32.6, 31.0], [31.25, 29.85], [30.4, 30.7], P.alexandria], {}),
        leg("own", [P.alexandria, [28.4, 30.95], [27.2, 31.25], P.siwa], { loose: true }),
      ],
      marks: [
        mark(P.alexandria, "event", t("ciudad nueva", "a new city"), { side: "own" }),
        mark(P.siwa, "event", t("oráculo", "oracle"), { side: "own" }),
      ],
      trust: "known",
      links: wiki("en:Alexandria", "en:Alexander_the_Great"),
    },
    {
      id: "gaugamela",
      when: -330.25,
      legs: [
        leg(
          "own",
          [
            P.siwa,
            [28.6, 29.6],
            [31.25, 29.85],
            [32.6, 31.0],
            P.gaza,
            P.tyre,
            [36.3, 34.2],
            [37.1, 36.1],
            [38.2, 36.3],
            [40.2, 36.95],
            [42.2, 37.2],
            P.gaugamela,
          ],
          {},
        ),
        leg("foe", [P.babylon, [44.4, 34.2], [44.1, 35.6], P.gaugamela], { loose: true }),
      ],
      marks: [mark(P.gaugamela, "battle", t("1 oct 331 a. C.", "1 Oct 331 BC"), { side: "own" })],
      look: [P.tyre.at, P.gaugamela.at, P.babylon.at],
      trust: "debated",
      links: wiki("en:Battle_of_Gaugamela"),
    },
    {
      id: "persepolis",
      when: -329.7,
      legs: [
        leg(
          "own",
          [P.gaugamela, [44.3, 35], P.babylon, P.susa, [50.2, 31.2], [51.6, 30.5], P.persepolis],
          {},
        ),
      ],
      marks: [
        mark(P.babylon, "city", undefined, { side: "own" }),
        mark(P.susa, "city", undefined, { side: "own" }),
        mark(P.persepolis, "siege", t("palacio incendiado", "palace burnt"), { side: "own" }),
      ],
      trust: "debated",
      links: wiki("en:Persepolis", "en:Battle_of_the_Persian_Gate"),
    },
    {
      id: "sogdiana",
      when: -327.5,
      legs: [
        leg(
          "own",
          [
            P.persepolis,
            [51.6, 32.6],
            P.ecbatana,
            [51.4, 35.6],
            [55, 36.2],
            [59, 36.3],
            [62.2, 34.35],
            [61.5, 31.6],
            [65.7, 31.6],
            [69.2, 34.6],
            [69.0, 35.6],
            P.bactra,
            P.samarkand,
            P.jaxartes,
            P.sogdian,
          ],
          {},
        ),
      ],
      marks: [
        mark(P.bactra, "city", undefined, { side: "own" }),
        mark(P.samarkand, "city", undefined, { side: "own" }),
        mark(P.jaxartes, "event", t("la más lejana", "the furthest"), { side: "own" }),
        mark(P.sogdian, "siege", t("lugar aproximado", "approximate place"), { side: "own" }),
      ],
      trust: "debated",
      links: wiki("en:Sogdian_Rock", "en:Alexandria_Eschate"),
    },
    {
      id: "hidaspes",
      when: -325.6,
      legs: [
        leg(
          "own",
          [P.sogdian, P.bactra, [69.0, 35.4], [70.6, 34.5], P.aornos, [72.7, 33.75], P.hydaspes],
          {},
        ),
        leg("own", [P.hydaspes, [74.3, 32.3], P.hyphasis], {}),
      ],
      marks: [
        mark(P.aornos, "siege", undefined, { side: "own" }),
        mark(P.hydaspes, "battle", t("mayo de 326 a. C.", "May 326 BC"), { side: "own" }),
        mark(P.hyphasis, "event", t("el ejército dice basta", "the army says enough"), { side: "own" }),
      ],
      trust: "known",
      links: wiki("en:Battle_of_the_Hydaspes", "en:Indian_campaign_of_Alexander_the_Great"),
    },
    {
      id: "gedrosia",
      when: -324.3,
      legs: [
        leg(
          "own",
          [P.hyphasis, P.hydaspes, [72.4, 31.6], P.malli, [70.6, 28.9], [68.6, 27.3], P.pattala],
          {},
        ),
        leg(
          "own",
          [
            P.pattala,
            [66.6, 25.6],
            [64.5, 25.9],
            [62.3, 25.7],
            P.pura,
            [57.8, 28.6],
            [54.8, 29.6],
            P.persepolis,
            P.susa,
          ],
          {
            loose: true,
          },
        ),
        leg(
          "own",
          [
            P.pattala,
            [66.4, 24.7],
            [62, 25.0],
            [58.5, 25.4],
            [56.6, 26.7],
            [53, 26.9],
            [50.4, 29.3],
            [48.5, 30.3],
            P.susa,
          ],
          {
            loose: true,
          },
        ),
      ],
      marks: [
        mark(P.malli, "siege", t("Alejandro, herido", "Alexander wounded"), { side: "own" }),
        mark(
          { at: [63.4, 26.1], name: t("Desierto de Gedrosia", "Gedrosian desert") },
          "event",
          t("60 días", "60 days"),
          {
            side: "own",
          },
        ),
        mark(P.susa, "city", undefined, { side: "own" }),
      ],
      trust: "debated",
      links: wiki("en:Wars_of_Alexander_the_Great", "en:Nearchus"),
    },
    {
      id: "babilonia",
      when: -322.5,
      ground: { map: "-323", own: { "Imperio de Alejandro Magno": 1, ...poleis } },
      legs: [leg("own", [P.susa, P.ecbatana, [46.5, 34.2], P.babylon], {})],
      marks: [mark(P.babylon, "event", t("junio de 323 a. C.", "June 323 BC"), { side: "own" })],
      look: [P.pella.at, P.siwa.at, P.hyphasis.at, P.jaxartes.at],
      trust: "known",
      links: wiki("en:Death_of_Alexander_the_Great"),
    },
    {
      id: "despues",
      when: -300,
      ground: {
        map: "-300",
        own: { "Reino seléucida": 1 },
        foe: { "Reino ptolemaico": 1 },
        third: { "Reino de Casandro": 1 },
        fresh: { "Reino de Lisímaco": 1 },
        called: {
          own: t("Reino de Seleuco", "Kingdom of Seleucus"),
          foe: t("Reino de Ptolomeo", "Kingdom of Ptolemy"),
          third: t("Reino de Casandro", "Kingdom of Cassander"),
          fresh: t("Reino de Lisímaco", "Kingdom of Lysimachus"),
        },
      },
      marks: [mark(P.alexandria, "city"), mark(P.babylon, "city"), mark(P.pella, "city")],
      look: [P.pella.at, P.siwa.at, P.hyphasis.at, P.jaxartes.at],
      trust: "known",
      links: wiki("en:Diadochi", "en:Hellenistic_period"),
    },
  ],
}

const punicBefore: Ground = { map: "-300", own: { "Dominios de Cartago": 1 }, foe: { "República romana": 1 } }
const zamaAfter: Ground = {
  map: "-200",
  own: { Cartago: 1 },
  foe: { "República romana": 1 },
  third: { "Reino de Sífax": 1 },
  called: {
    own: t("Cartago", "Carthage"),
    foe: t("República romana", "Roman Republic"),
    third: t("Reino de Sífax", "Kingdom of Syphax"),
  },
}
const alps = {
  south: [[5.6, 44.55], [6.4, 44.7], P.traversette, [7.35, 44.75], P.turin] as const,
  middle: [[5.7, 45.2], [6.4, 45.25], P.clapier, [7.15, 45.12], P.turin] as const,
  north: [[5.7, 45.55], [6.5, 45.55], P.bernard, [7.35, 45.72], [7.8, 45.45], P.turin] as const,
}
const hannibal: Campaign = {
  id: "anibal",
  before: punicBefore,
  twin: "escipion",
  widest: 102,
  sides: {
    own: t("Aníbal y Cartago", "Hannibal and Carthage"),
    foe: t("Roma", "Rome"),
    third: t("Asdrúbal, su hermano", "Hasdrubal, his brother"),
  },
  stages: [
    {
      id: "sagunto",
      when: -218.6,
      ground: punicBefore,
      legs: [leg("own", [P.cartagena, [-0.75, 38.3], P.saguntum], { loose: true })],
      marks: [
        mark(P.cartagena, "city", undefined, { side: "own" }),
        mark(P.saguntum, "siege", t("ocho meses", "eight months"), { side: "own" }),
      ],
      trust: "known",
      links: wiki("en:Siege_of_Saguntum", "en:Second_Punic_War"),
    },
    {
      id: "rodano",
      when: -217.3,
      legs: [
        leg("own", [P.saguntum, P.ebro, [1.9, 41.75], [2.85, 42.45]], {
          force: [102, 100, 85, 59],
          loose: true,
        }),
        leg("own", [[2.85, 42.45], [3.4, 43.35], P.rhone], { force: [59, 52, 46], loose: true }),
      ],
      marks: [
        mark(P.ebro, "pass", t("102.000 en camino", "102,000 on the march"), { side: "own" }),
        mark({ at: [2.85, 42.45], name: t("Pirineos", "Pyrenees") }, "pass", t("59.000", "59,000"), {
          side: "own",
        }),
        mark(P.rhone, "pass", t("46.000", "46,000"), { side: "own" }),
      ],
      trust: "debated",
      links: wiki("en:Hannibal%27s_crossing_of_the_Alps", "en:Hannibal"),
    },
    {
      id: "alpes",
      when: -217.15,
      legs: [
        leg("own", [P.rhone, [4.9, 44.75], ...alps.north], { rival: true, loose: true }),
        leg("own", [P.rhone, [4.95, 44.7], ...alps.middle], { rival: true, loose: true }),
        leg("own", [P.rhone, [4.95, 44.65], ...alps.south], {
          force: [46, 45, 44, 38, 30, 27, 26],
          loose: true,
        }),
      ],
      marks: [
        mark(P.traversette, "pass", undefined, { side: "own" }),
        mark(P.clapier, "pass", undefined, { side: "own" }),
        mark(P.bernard, "pass", undefined, { side: "own" }),
        mark(P.turin, "event", t("26.000 llegan a Italia", "26,000 reach Italy"), { side: "own" }),
      ],
      trust: "debated",
      links: wiki("en:Hannibal%27s_crossing_of_the_Alps"),
    },
    {
      id: "trebia",
      when: -217.05,
      legs: [
        leg("own", [P.turin, P.ticinus, P.trebia], {}),
        leg("foe", [P.rome, [12.6, 43.9], [11.3, 44.5], P.trebia], { loose: true }),
      ],
      marks: [
        mark(P.ticinus, "battle", t("noviembre de 218 a. C.", "November 218 BC"), { side: "own" }),
        mark(P.trebia, "battle", t("diciembre de 218 a. C.", "December 218 BC"), { side: "own" }),
      ],
      look: [P.turin.at, [11.5, 44.3]],
      trust: "known",
      links: wiki("en:Battle_of_Ticinus", "en:Battle_of_the_Trebia"),
    },
    {
      id: "trasimeno",
      when: -216.5,
      legs: [
        leg("own", [P.trebia, [10.9, 44.6], [11.2, 43.95], [11.7, 43.4], P.trasimene], { loose: true }),
        leg("foe", [P.rome, [11.9, 43.0], [11.88, 43.4], P.trasimene], { loose: true }),
      ],
      marks: [mark(P.trasimene, "battle", t("21 jun 217 a. C.", "21 Jun 217 BC"), { side: "own" })],
      trust: "known",
      links: wiki("en:Battle_of_Lake_Trasimene"),
    },
    {
      id: "cannas",
      when: -215.4,
      legs: [
        leg("own", [P.trasimene, [13.3, 43.1], [14.2, 42.3], [15.0, 41.6], P.cannae], { loose: true }),
        leg("foe", [P.rome, [13.8, 41.45], [15.2, 41.2], P.cannae], { loose: true }),
      ],
      marks: [
        mark(P.cannae, "battle", t("2 ago 216 a. C.", "2 Aug 216 BC"), { side: "own" }),
        mark(P.rome, "city", undefined, { side: "foe" }),
      ],
      trust: "debated",
      links: wiki("en:Battle_of_Cannae"),
      plan: "cannae",
    },
    {
      id: "capua",
      when: -210.5,
      legs: [
        leg("own", [P.cannae, [15.0, 41.1], P.capua, [13.6, 41.75], P.rome], { loose: true }),
        leg("own", [P.rome, [13.4, 42.2], [14.9, 41.2], [16.2, 39.9], P.croton], { loose: true }),
      ],
      marks: [
        mark(P.capua, "siege", t("Roma la recupera", "Rome takes it back"), { side: "foe" }),
        mark(P.rome, "event", t("Aníbal ante las murallas", "Hannibal at the walls"), { side: "own" }),
      ],
      trust: "known",
      links: wiki("en:Siege_of_Capua_(211_BC)", "en:Hannibal"),
    },
    {
      id: "metauro",
      when: -206.5,
      legs: [
        leg(
          "third",
          [
            P.baecula,
            [-2, 41.5],
            [-1.5, 43.2],
            [2.5, 44],
            [4.8, 45],
            [7, 45.3],
            P.turin,
            [10.5, 44.8],
            P.metaurus,
          ],
          {
            loose: true,
          },
        ),
        leg("foe", [P.rome, [12.8, 42.9], P.metaurus], { loose: true }),
      ],
      marks: [
        mark(P.metaurus, "battle", t("207 a. C.", "207 BC"), { side: "foe" }),
        mark(P.croton, "city", t("Aníbal espera", "Hannibal waits"), { side: "own" }),
      ],
      trust: "known",
      links: wiki("en:Battle_of_the_Metaurus"),
    },
    {
      id: "zama",
      when: -201.2,
      ground: zamaAfter,
      legs: [
        leg("own", [P.croton, [17.0, 38.2], [15.5, 36.2], [12.5, 35.7], P.hadrumetum, P.zama], {
          loose: true,
        }),
      ],
      marks: [
        mark(P.zama, "battle", t("octubre de 202 a. C.", "October 202 BC"), { side: "foe" }),
        mark(P.carthage, "city", undefined, { side: "own" }),
      ],
      trust: "debated",
      links: wiki("en:Battle_of_Zama", "en:Hannibal"),
    },
    {
      id: "despues",
      when: -200,
      ground: zamaAfter,
      marks: [
        mark(P.rome, "city", undefined, { side: "foe" }),
        mark(P.carthage, "city", undefined, { side: "own" }),
        mark(P.cartagena, "city", undefined, { side: "foe" }),
      ],
      look: [P.gades.at, P.croton.at, P.trebia.at, P.hadrumetum.at],
      trust: "known",
      links: wiki("en:Second_Punic_War"),
    },
  ],
}

const iberia: Ground = { map: "-300", foe: { "Dominios de Cartago": 1 }, own: { "República romana": 1 } }
const romeAfter: Ground = {
  map: "-200",
  foe: { Cartago: 1 },
  own: { "República romana": 1 },
  third: { "Reino de Sífax": 1 },
  called: {
    own: t("República romana", "Roman Republic"),
    foe: t("Cartago", "Carthage"),
    third: t("Reino de Sífax", "Kingdom of Syphax"),
  },
}
const scipio: Campaign = {
  id: "escipion",
  before: iberia,
  twin: "anibal",
  sides: { own: t("Escipión y Roma", "Scipio and Rome"), foe: t("Cartago", "Carthage") },
  stages: [
    {
      id: "mando",
      when: -209.7,
      ground: iberia,
      legs: [
        leg("own", [P.rome, [10.6, 42.6], [8.6, 43.9], [5.5, 42.9], [3.4, 42.3], P.tarraco], { loose: true }),
      ],
      marks: [
        mark(P.rome, "city", undefined, { side: "own" }),
        mark(P.tarraco, "city", t("base romana", "Roman base"), { side: "own" }),
      ],
      trust: "known",
      links: wiki("en:Scipio_Africanus"),
    },
    {
      id: "cartagonova",
      when: -208.9,
      legs: [leg("own", [P.tarraco, P.ebro, P.saguntum, [-0.75, 38.3], P.cartagena], { loose: true })],
      marks: [
        mark(P.tarraco, "city", undefined, { side: "own" }),
        mark(P.cartagena, "siege", t("209 a. C.", "209 BC"), { side: "own" }),
      ],
      trust: "debated",
      links: wiki("en:Battle_of_Cartagena_(209_BC)"),
    },
    {
      id: "ilipa",
      when: -205.5,
      legs: [
        leg("own", [P.tarraco, P.saguntum, [-1.6, 38.8], P.baecula], { loose: true }),
        leg("own", [P.baecula, [-4.8, 37.9], P.ilipa, P.gades], { loose: true }),
      ],
      marks: [
        mark(P.baecula, "battle", t("208 a. C.", "208 BC"), { side: "own" }),
        mark(P.ilipa, "battle", t("206 a. C.", "206 BC"), { side: "own" }),
        mark(P.gades, "city", undefined, { side: "own" }),
      ],
      trust: "known",
      links: wiki("en:Battle_of_Ilipa", "en:Battle_of_Baecula"),
    },
    {
      id: "sicilia",
      when: -203.5,
      legs: [
        leg("own", [P.rome, [13.6, 40.9], [15.3, 39.3], [15.62, 38.2], P.syracuse], { loose: true }),
        leg("own", [P.lilybaeum, [11.4, 37.5], P.utica], { loose: true }),
      ],
      marks: [
        mark(P.syracuse, "city", t("entrenamiento", "training"), { side: "own" }),
        mark(P.lilybaeum, "city", t("salida de la flota", "the fleet sails"), { side: "own" }),
        mark(P.utica, "siege", undefined, { side: "own" }),
      ],
      trust: "known",
      links: wiki("en:Scipio_Africanus", "en:Siege_of_Utica_(204_BC)"),
    },
    {
      id: "llanuras",
      when: -202.5,
      legs: [leg("own", [P.utica, [9.4, 36.75], P.plains], { loose: true })],
      marks: [
        mark(P.utica, "event", t("campamentos quemados", "camps burnt"), { side: "own" }),
        mark(P.plains, "battle", t("203 a. C.", "203 BC"), { side: "own" }),
        mark(P.carthage, "city", undefined, { side: "foe" }),
      ],
      trust: "known",
      links: wiki("en:Battle_of_the_Great_Plains", "en:Battle_of_Utica_(203_BC)"),
    },
    {
      id: "zama",
      when: -201.2,
      ground: romeAfter,
      legs: [
        leg("own", [P.utica, [9.6, 36.7], P.zama], { loose: true }),
        leg("foe", [P.hadrumetum, [10.2, 36.0], P.zama], { loose: true }),
      ],
      marks: [
        mark(P.zama, "battle", t("octubre de 202 a. C.", "October 202 BC"), { side: "own" }),
        mark(P.carthage, "city", undefined, { side: "foe" }),
      ],
      trust: "debated",
      links: wiki("en:Battle_of_Zama"),
    },
    {
      id: "despues",
      when: -200,
      ground: romeAfter,
      marks: [
        mark(P.rome, "city", undefined, { side: "own" }),
        mark(P.carthage, "city", undefined, { side: "foe" }),
        mark(P.liternum, "event", t("retiro de Escipión", "Scipio’s retreat"), { side: "own" }),
      ],
      look: [P.gades.at, P.croton.at, P.trebia.at, P.hadrumetum.at],
      trust: "known",
      links: wiki("en:Scipio_Africanus", "en:Second_Punic_War"),
    },
  ],
}

const gaul: Ground = {
  map: "-100",
  own: { "República romana": 1 },
  foe: { Celtas: 1 },
  called: { own: t("República romana", "Roman Republic"), foe: t("Pueblos celtas", "Celtic peoples") },
}
const caesarStages: Stage[] = [
  {
    id: "bibracte",
    when: -57.5,
    ground: gaul,
    legs: [
      leg("own", [P.rome, [10.8, 43.6], [8, 44.2], P.massilia, [4.85, 45.75], P.geneva], { loose: true }),
      leg("own", [P.geneva, [4.8, 45.9], P.bibracte, [5.4, 47.3], P.vosges], { loose: true }),
    ],
    marks: [
      mark(P.geneva, "event", t("cierra el paso", "closes the way"), { side: "own" }),
      mark(P.bibracte, "battle", t("contra los helvecios", "against the Helvetii"), { side: "own" }),
      mark(P.vosges, "battle", t("58 a. C.", "58 BC"), { side: "own" }),
    ],
    look: [P.massilia.at, P.vosges.at, P.bibracte.at],
    trust: "debated",
    links: wiki("en:Battle_of_Bibracte", "en:Gallic_Wars"),
  },
  {
    id: "belgas",
    when: -56.5,
    legs: [
      leg("own", [P.vosges, [5.2, 48], [4.0, 49.4], P.sabis], { loose: true }),
      leg("own", [P.sabis, [1.5, 48.5], P.veneti], { loose: true }),
    ],
    marks: [
      mark(P.sabis, "battle", t("57 a. C.", "57 BC"), { side: "own" }),
      mark(P.veneti, "battle", t("en el mar, 56 a. C.", "at sea, 56 BC"), { side: "own" }),
    ],
    trust: "debated",
    links: wiki("en:Battle_of_the_Sabis", "en:Battle_of_Morbihan"),
  },
  {
    id: "britania",
    when: -54.4,
    legs: [
      leg("own", [P.sabis, [5.5, 50.3], P.rhine], { loose: true }),
      leg("own", [P.rhine, [4.5, 50.5], P.boulogne, P.dover, [0.6, 51.25], P.thames], { loose: true }),
    ],
    marks: [
      mark(P.rhine, "pass", t("construido en diez días", "built in ten days"), { side: "own" }),
      mark(P.dover, "event", t("55 y 54 a. C.", "55 and 54 BC"), { side: "own" }),
    ],
    trust: "known",
    links: wiki("en:Caesar%27s_Rhine_bridges", "en:Caesar%27s_invasions_of_Britain"),
  },
  {
    id: "gergovia",
    when: -51.5,
    legs: [leg("own", [[5.3, 48.2], [3.3, 47.95], P.avaricum, [3.2, 46.6], P.gergovia], { loose: true })],
    marks: [
      mark(P.avaricum, "siege", t("52 a. C.", "52 BC"), { side: "own" }),
      mark(P.gergovia, "battle", t("derrota de César", "Caesar defeated"), { side: "foe" }),
    ],
    trust: "known",
    links: wiki("en:Battle_of_Gergovia", "en:Siege_of_Avaricum"),
  },
  {
    id: "alesia",
    when: -51.3,
    legs: [
      leg("own", [P.gergovia, [3.3, 47.2], [4.2, 47.9], P.alesia], { loose: true }),
      leg("foe", [P.gergovia, [3.9, 46.6], P.bibracte, P.alesia], { loose: true }),
    ],
    marks: [mark(P.alesia, "siege", t("septiembre de 52 a. C.", "September 52 BC"), { side: "own" })],
    trust: "known",
    links: wiki("en:Battle_of_Alesia"),
  },
  {
    id: "rubicon",
    when: -48.97,
    legs: [
      leg("third", [P.ravenna, P.rubicon, [13.4, 43.6], P.corfinium, [15.6, 41.4], P.brundisium], {}),
      leg("foe", [P.rome, P.capua, [15.3, 41.1], P.brundisium, P.dyrrhachium], { loose: true }),
    ],
    marks: [
      mark(P.rubicon, "pass", t("enero de 49 a. C.", "January 49 BC"), { side: "third" }),
      mark(P.corfinium, "siege", undefined, { side: "third" }),
      mark(P.brundisium, "event", t("Pompeyo se escapa", "Pompey slips away"), { side: "foe" }),
    ],
    trust: "known",
    links: wiki("en:Crossing_the_Rubicon", "en:Caesar%27s_civil_war"),
  },
  {
    id: "ilerda",
    when: -48.4,
    legs: [
      leg(
        "third",
        [P.brundisium, P.rome, [10.8, 43.6], [8, 44.2], P.massilia, [3.3, 43.2], [2.85, 42.45], P.ilerda],
        {
          loose: true,
        },
      ),
    ],
    marks: [
      mark(P.massilia, "siege", undefined, { side: "third" }),
      mark(P.ilerda, "battle", t("verano de 49 a. C.", "summer of 49 BC"), { side: "third" }),
    ],
    trust: "known",
    links: wiki("en:Battle_of_Ilerda", "en:Siege_of_Massilia"),
  },
  {
    id: "farsalia",
    when: -47.4,
    legs: [
      leg("third", [P.brundisium, [19.2, 40.3], P.dyrrhachium, [20.3, 40.2], [21.3, 39.7], P.pharsalus], {
        loose: true,
      }),
    ],
    marks: [
      mark(P.dyrrhachium, "battle", t("César, casi derrotado", "Caesar nearly beaten"), { side: "foe" }),
      mark(P.pharsalus, "battle", t("9 ago 48 a. C.", "9 Aug 48 BC"), { side: "third" }),
    ],
    trust: "debated",
    links: wiki("en:Battle_of_Pharsalus", "en:Battle_of_Dyrrhachium_(48_BC)"),
  },
  {
    id: "vini",
    when: -46.4,
    legs: [
      leg("third", [P.pharsalus, [24.5, 38.6], [26.8, 37], [28.6, 35.9], P.alexandria], { loose: true }),
      leg("third", [P.alexandria, [34.6, 32.2], [36.1, 36.2], [35.2, 38.5], P.zela], { loose: true }),
    ],
    marks: [
      mark(P.alexandria, "siege", t("con Cleopatra", "with Cleopatra"), { side: "third" }),
      mark(P.zela, "battle", t("47 a. C.", "47 BC"), { side: "third" }),
    ],
    trust: "known",
    links: wiki("en:Battle_of_Zela_(47_BC)", "en:Siege_of_Alexandria_(47_BC)"),
  },
  {
    id: "munda",
    when: -44.8,
    legs: [
      leg("third", [P.rome, P.lilybaeum, [11.4, 36.8], P.thapsus], { loose: true }),
      leg("third", [P.rome, [10.6, 42.6], [8, 44.2], [3.3, 43.2], [1.2, 41.1], [-0.8, 38.9], P.munda], {
        loose: true,
      }),
    ],
    marks: [
      mark(P.thapsus, "battle", t("46 a. C.", "46 BC"), { side: "third" }),
      mark(P.munda, "battle", t("45 a. C.", "45 BC"), { side: "third" }),
    ],
    trust: "debated",
    links: wiki("en:Battle_of_Munda", "en:Battle_of_Thapsus"),
  },
  {
    id: "idus",
    when: -43.8,
    ground: {
      map: "-1",
      own: { "Imperio romano": 1 },
      called: { own: t("Imperio romano", "Roman Empire") },
    },
    marks: [mark(P.rome, "event", t("15 mar 44 a. C.", "15 Mar 44 BC"), { side: "third" })],
    look: [P.veneti.at, P.gades.at, P.alexandria.at, P.zela.at, P.boulogne.at],
    trust: "known",
    links: wiki("en:Assassination_of_Julius_Caesar"),
  },
]
const caesar: Campaign = {
  id: "cesar",
  before: gaul,
  sides: {
    own: t("César contra los galos", "Caesar against the Gauls"),
    third: t("César contra otros romanos", "Caesar against other Romans"),
    foe: t("Sus rivales", "His rivals"),
  },
  stages: caesarStages,
}

export const antiquity: Campaign[] = [troy, thermopylae, alexander, hannibal, scipio, caesar]
