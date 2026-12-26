import { same, t } from "../i18n.ts"
import type { Point } from "../geo.ts"
import type { Campaign, Ground, Stage } from "./model.ts"
import { P, leg, mark } from "./places.ts"
import { advance, retreat, wings } from "./minard.ts"

/** Pages of the English Wikipedia. */
const wiki = (...pages: `en:${string}`[]) =>
  pages.map((page) => "https://en.wikipedia.org/wiki/" + page.slice(3))

const anahuac: Ground = { map: "1500", foe: { "Imperio mexica": 1 }, third: { "Señoríos mixtecos": 1 } }
const mexico: Campaign = {
  id: "mexico",
  before: anahuac,
  related: "peru",
  sides: {
    own: same("Cortés"),
    foe: t("Mexicas", "Mexica"),
    third: t("Pueblos vecinos", "Neighbouring peoples"),
  },
  stages: [
    {
      id: "costa",
      when: 1519.2,
      ground: anahuac,
      legs: [
        leg(
          "own",
          [P.cuba, [-84.8, 22.2], P.cozumel, [-87.6, 21.9], [-90.4, 21.4], [-91.6, 19.4], P.potonchan],
          {},
        ),
      ],
      marks: [
        mark(P.cuba, "city", undefined, { side: "own" }),
        mark(P.potonchan, "battle", t("marzo de 1519", "March 1519"), { side: "own" }),
      ],
      trust: "known",
      links: wiki("en:Spanish_conquest_of_the_Aztec_Empire", "en:La_Malinche"),
    },
    {
      id: "veracruz",
      when: 1519.4,
      legs: [
        leg("own", [P.potonchan, [-93.6, 18.75], [-95, 18.95], P.veracruz], {}),
        leg("own", [P.veracruz, P.cempoala], {}),
      ],
      marks: [
        mark(P.veracruz, "event", t("abril de 1519", "April 1519"), { side: "own" }),
        mark(P.cempoala, "event", t("primeros aliados", "first allies"), { side: "third" }),
      ],
      look: [P.potonchan.at, P.tenochtitlan.at],
      trust: "known",
      links: wiki("en:Spanish_conquest_of_the_Aztec_Empire"),
    },
    {
      id: "tlaxcala",
      when: 1519.72,
      legs: [
        leg("own", [P.cempoala, [-96.92, 19.52], [-97.4, 19.55], [-97.75, 19.45], P.tlaxcala], {
          loose: true,
        }),
        leg("own", [P.tlaxcala, P.cholula], {}),
      ],
      marks: [
        mark(P.tlaxcala, "battle", t("de rivales a aliados", "from rivals to allies"), { side: "third" }),
        mark(P.cholula, "event", t("matanza de octubre", "October massacre"), { side: "own" }),
      ],
      trust: "debated",
      links: wiki("en:Tlaxcala_(Nahua_state)", "en:Cholula_massacre"),
    },
    {
      id: "encuentro",
      when: 1519.86,
      legs: [leg("own", [P.cholula, [-98.65, 19.09], [-98.9, 19.27], P.tenochtitlan], {})],
      marks: [
        mark(P.tenochtitlan, "event", t("8 nov 1519", "8 Nov 1519"), { side: "foe" }),
        mark(P.cholula, "city", undefined, { side: "own" }),
      ],
      trust: "known",
      links: wiki("en:Moctezuma_II", "en:Tenochtitlan"),
    },
    {
      id: "noche",
      when: 1520.5,
      legs: [
        leg("foe", [P.tenochtitlan, [-99.2, 19.6], [-99.0, 19.8], P.otumba], {}),
        leg("own", [P.tenochtitlan, [-99.22, 19.55], [-99.05, 19.77], P.otumba, [-98.4, 19.6], P.tlaxcala], {
          loose: true,
        }),
      ],
      marks: [
        mark(P.tenochtitlan, "battle", t("30 jun 1520", "30 Jun 1520"), { side: "foe" }),
        mark(P.otumba, "battle", t("julio de 1520", "July 1520"), { side: "own" }),
        mark(P.tlaxcala, "city", t("refugio", "refuge"), { side: "third" }),
      ],
      trust: "debated",
      links: wiki("en:La_Noche_Triste", "en:Battle_of_Otumba"),
    },
    {
      id: "viruela",
      when: 1520.85,
      marks: [
        mark(P.tenochtitlan, "event", t("muere Cuitláhuac", "Cuitláhuac dies"), { side: "foe" }),
        mark(P.tlaxcala, "city", t("se construyen barcos", "ships are built"), { side: "third" }),
        mark(P.texcoco, "city", undefined, { side: "third" }),
      ],
      trust: "debated",
      links: wiki("en:Cuitl%C3%A1huac", "en:Fall_of_Tenochtitlan"),
    },
    {
      id: "asedio",
      when: 1521.5,
      legs: [
        leg("third", [P.tlaxcala, [-98.55, 19.5], P.texcoco], { loose: true }),
        leg("own", [P.texcoco, [-99.0, 19.46], P.tenochtitlan], { loose: true }),
      ],
      marks: [
        mark(P.texcoco, "event", t("botan trece bergantines", "thirteen brigantines launched"), {
          side: "third",
        }),
        mark(P.tenochtitlan, "siege", t("cae el 13 ago 1521", "falls on 13 Aug 1521"), { side: "own" }),
      ],
      trust: "debated",
      links: wiki("en:Fall_of_Tenochtitlan"),
    },
    {
      id: "despues",
      when: 1530,
      ground: {
        map: "1530",
        own: { "Nueva España": 1, "Cuba española": 1, "La Española bajo dominio español": 1 },
      },
      marks: [
        mark(P.tenochtitlan, "city", undefined, { side: "own" }),
        mark(P.cuba, "city", undefined, { side: "own" }),
      ],
      look: [P.cuba.at, [-106, 23], [-92, 15]],
      trust: "known",
      links: wiki("en:New_Spain"),
    },
  ],
}

const inca: Ground = { map: "1530", foe: { "Tahuantinsuyo · Imperio inca": 1 } }
const peru: Campaign = {
  id: "peru",
  before: inca,
  related: "mexico",
  sides: { own: same("Pizarro"), foe: t("Incas", "Inca") },
  stages: [
    {
      id: "gallo",
      when: 1528,
      ground: inca,
      legs: [
        leg(
          "own",
          [
            P.panama,
            [-79.2, 7.4],
            [-78.3, 5.4],
            [-77.9, 3.7],
            P.gallo,
            [-80.6, 0.2],
            [-81.3, -2.2],
            P.tumbes,
          ],
          {
            loose: true,
          },
        ),
      ],
      marks: [
        mark(P.panama, "city", undefined, { side: "own" }),
        mark(P.gallo, "event", t("trece se quedan", "thirteen stay"), { side: "own" }),
        mark(P.tumbes, "event", t("primera ciudad inca", "first Inca city"), { side: "foe" }),
      ],
      trust: "debated",
      links: wiki("en:Francisco_Pizarro"),
    },
    {
      id: "guerra",
      when: 1532,
      legs: [
        leg(
          "foe",
          [[-78.5, -0.2], [-79, -2.9], [-79.2, -4.0], P.cajamarca, [-76.6, -9.9], P.jauja, P.cusco],
          {
            loose: true,
          },
        ),
      ],
      marks: [
        mark(
          { at: [-78.5, -0.2], name: same("Quito") },
          "city",
          t("ejércitos de Atahualpa", "armies of Atahualpa"),
          {
            side: "foe",
          },
        ),
        mark(P.cusco, "city", t("capital de Huáscar", "capital of Huáscar"), { side: "foe" }),
      ],
      trust: "debated",
      links: wiki("en:Inca_Civil_War", "en:Atahualpa"),
    },
    {
      id: "cajamarca",
      when: 1532.88,
      legs: [
        leg("own", [P.tumbes, [-80.9, -4.4], P.piura], { loose: true }),
        leg("own", [P.piura, [-80.0, -5.4], [-79.7, -6.4], [-79.0, -6.9], P.cajamarca], { loose: true }),
      ],
      marks: [
        mark(P.piura, "event", t("fundada en 1532", "founded in 1532"), { side: "own" }),
        mark(P.cajamarca, "battle", t("16 nov 1532", "16 Nov 1532"), { side: "own" }),
      ],
      trust: "known",
      links: wiki("en:Battle_of_Cajamarca"),
    },
    {
      id: "rescate",
      when: 1533.55,
      marks: [mark(P.cajamarca, "event", t("rescate y ejecución", "ransom and execution"), { side: "own" })],
      look: [P.piura.at, [-76.5, -9.5]],
      trust: "debated",
      links: wiki("en:Atahualpa", "en:Ransom_Room"),
    },
    {
      id: "cuzco",
      when: 1533.87,
      legs: [
        leg(
          "own",
          [P.cajamarca, [-77.6, -9.3], [-76.4, -10.8], P.jauja, [-74.2, -13.1], [-72.9, -13.6], P.cusco],
          {
            loose: true,
          },
        ),
      ],
      marks: [
        mark(P.cajamarca, "city", undefined, { side: "own" }),
        mark(P.jauja, "city", undefined, { side: "own" }),
        mark(P.cusco, "event", t("15 nov 1533", "15 Nov 1533"), { side: "own" }),
      ],
      trust: "known",
      links: wiki("en:Spanish_conquest_of_the_Inca_Empire", "en:Inca_road_system"),
    },
    {
      id: "manco",
      when: 1536.4,
      legs: [leg("own", [P.cusco, [-74.2, -13.1], [-75.7, -12.6], P.lima], { loose: true })],
      marks: [
        mark(P.lima, "event", t("nueva capital, 1535", "new capital, 1535"), { side: "own" }),
        mark(P.cusco, "siege", t("cerco de Manco Inca", "siege by Manco Inca"), { side: "foe" }),
      ],
      trust: "debated",
      links: wiki("en:Siege_of_Cusco", "en:Manco_Inca_Yupanqui"),
    },
    {
      id: "vilcabamba",
      when: 1572,
      legs: [leg("foe", [P.cusco, [-72.27, -13.26], P.vilcabamba], { loose: true })],
      marks: [
        mark(P.vilcabamba, "siege", t("último refugio, 1572", "last refuge, 1572"), { side: "foe" }),
        mark(P.cusco, "city", undefined, { side: "own" }),
      ],
      look: [
        [-73.9, -12.4],
        [-71.4, -13.9],
      ],
      trust: "debated",
      links: wiki("en:Neo-Inca_State", "en:T%C3%BApac_Amaru"),
    },
    {
      id: "despues",
      when: 1600,
      ground: { map: "1600", own: { "Virreinato del Perú": 1, "Virreinato de Nueva España": 1 } },
      marks: [
        mark(P.lima, "city", undefined, { side: "own" }),
        mark(P.cusco, "city", undefined, { side: "own" }),
      ],
      look: [
        [-79, 10],
        [-82, -5],
        [-70, -35],
        [-62, -18],
      ],
      trust: "known",
      links: wiki("en:Viceroyalty_of_Peru"),
    },
  ],
}

const league = {
  España: 1,
  Venecia: 1,
  "Estados Pontificios": 1,
  Nápoles: 1,
  Sicilia: 1,
  Cerdeña: 1,
  Génova: 1,
  Saboya: 1,
} as const
const middleSea: Ground = { map: "1600", own: league, foe: { "Imperio otomano": 1 } }
const lepanto: Campaign = {
  id: "lepanto",
  before: { map: "1530", own: league, foe: { "Imperio otomano": 1 } },
  sides: { own: t("Liga Santa", "Holy League"), foe: t("Flota otomana", "Ottoman fleet") },
  stages: [
    {
      id: "chipre",
      when: 1571.58,
      ground: middleSea,
      legs: [
        leg(
          "foe",
          [
            P.istanbul,
            [27.2, 40.6],
            [25.9, 39.9],
            [26, 38.3],
            [27.2, 36.6],
            [29.4, 35.9],
            [32.4, 34.4],
            P.famagusta,
          ],
          {
            loose: true,
          },
        ),
      ],
      marks: [
        mark(P.istanbul, "city", undefined, { side: "foe" }),
        mark(P.famagusta, "siege", t("1 ago 1571", "1 Aug 1571"), { side: "foe" }),
      ],
      trust: "known",
      links: wiki("en:Ottoman%E2%80%93Venetian_War_(1570%E2%80%931573)", "en:Siege_of_Famagusta"),
    },
    {
      id: "mesina",
      when: 1571.68,
      legs: [
        leg(
          "own",
          [
            P.barcelona,
            [5, 42.7],
            [7.6, 43.6],
            P.genoa,
            [9.9, 43.6],
            [11.2, 42],
            P.naples,
            [15.0, 39.2],
            P.messina,
          ],
          {
            loose: true,
          },
        ),
        leg(
          "own",
          [P.venice, [13.4, 44.6], [16.4, 42.7], [18.7, 40.6], [18.0, 39.0], [16.2, 37.8], P.messina],
          {
            loose: true,
          },
        ),
        leg("own", [P.civitavecchia, [12.9, 40.9], P.naples], { loose: true }),
      ],
      marks: [
        mark(P.barcelona, "city", undefined, { side: "own" }),
        mark(P.genoa, "city", undefined, { side: "own" }),
        mark(P.venice, "city", undefined, { side: "own" }),
        mark(P.naples, "event", t("recibe el estandarte", "receives the banner"), { side: "own" }),
        mark(P.messina, "event", t("punto de reunión", "meeting point"), { side: "own" }),
      ],
      trust: "known",
      links: wiki("en:Battle_of_Lepanto", "en:Holy_League_(1571)"),
    },
    {
      id: "encuentro",
      when: 1571.75,
      legs: [
        leg(
          "own",
          [
            P.messina,
            [16.4, 37.95],
            [17.6, 39.1],
            [18.9, 39.8],
            P.corfu,
            [20.4, 38.95],
            P.sami,
            [20.95, 38.3],
            P.lepanto,
          ],
          {
            loose: true,
          },
        ),
        leg(
          "foe",
          [
            P.famagusta,
            [31.5, 34.5],
            [27, 35],
            [23.2, 35.9],
            [21.2, 36.7],
            [19.6, 39.2],
            [20.5, 38.6],
            [21.1, 38.24],
            P.naupactus,
          ],
          {
            loose: true,
          },
        ),
        leg("foe", [P.naupactus, [21.6, 38.3], P.lepanto], {}),
      ],
      marks: [
        mark(P.messina, "city", undefined, { side: "own" }),
        mark(P.sami, "event", t("llega la noticia de Famagusta", "news of Famagusta arrives"), {
          side: "own",
        }),
        mark(P.naupactus, "city", undefined, { side: "foe" }),
      ],
      look: [P.messina.at, P.naupactus.at, [19, 40]],
      trust: "debated",
      links: wiki("en:Battle_of_Lepanto"),
    },
    {
      id: "batalla",
      when: 1571.77,
      marks: [
        mark(P.lepanto, "battle", t("7 oct 1571", "7 Oct 1571"), { side: "own" }),
        mark(P.naupactus, "city", undefined, { side: "foe" }),
      ],
      look: [
        [20.9, 38.0],
        [21.95, 38.6],
      ],
      trust: "known",
      links: wiki("en:Battle_of_Lepanto"),
      plan: "lepanto",
    },
    {
      id: "despues",
      when: 1573.2,
      ground: middleSea,
      marks: [
        mark(P.lepanto, "city", undefined, { side: "own" }),
        mark(
          { at: [33.3, 35.0], name: t("Chipre", "Cyprus") },
          "event",
          t("otomana desde 1573", "Ottoman from 1573"),
          {
            side: "foe",
          },
        ),
        mark(P.istanbul, "event", t("otra flota en seis meses", "another fleet in six months"), {
          side: "foe",
        }),
      ],
      look: [P.genoa.at, P.famagusta.at, P.istanbul.at, [11, 34]],
      trust: "known",
      links: wiki("en:Battle_of_Lepanto", "en:Ottoman%E2%80%93Venetian_War_(1570%E2%80%931573)"),
    },
  ],
}

const spanish1530: Ground = {
  map: "1530",
  own: { España: 1, "Países Bajos de los Habsburgo": 1, Milán: 1, Nápoles: 1, Sicilia: 1, Cerdeña: 1 },
}
const flanders1600: Ground = {
  map: "1600",
  own: { España: 1, "Países Bajos de los Habsburgo": 1, Milán: 1, Nápoles: 1, Sicilia: 1, Cerdeña: 1 },
}
const lowlands: Point[] = [
  [2.4, 50.4],
  [6.8, 53.3],
]
const flanders: Campaign = {
  id: "flandes",
  before: spanish1530,
  sides: {
    own: t("Monarquía Hispánica", "Spanish Monarchy"),
    foe: t("Rebeldes neerlandeses", "Dutch rebels"),
    third: t("Ducados que dejan pasar", "Duchies that let them through"),
  },
  stages: [
    {
      id: "iconoclasia",
      when: 1566.6,
      ground: spanish1530,
      legs: [leg("foe", [P.steenvoorde, [3.3, 51.0], P.antwerp, P.leiden], { loose: true })],
      marks: [
        mark(P.steenvoorde, "event", t("agosto de 1566", "August 1566"), { side: "foe" }),
        mark(P.antwerp, "event", undefined, { side: "foe" }),
        mark(P.brussels, "city", undefined, { side: "own" }),
      ],
      look: lowlands,
      trust: "known",
      links: wiki("en:Beeldenstorm", "en:Eighty_Years%27_War"),
    },
    {
      id: "camino",
      when: 1567.6,
      legs: [
        leg(
          "own",
          [
            P.milan,
            [7.7, 45.1],
            P.susaPass,
            P.chambery,
            [5.6, 46.4],
            P.besancon,
            [6.0, 48.0],
            P.nancy,
            P.luxembourg,
            [5.0, 50.3],
            P.brussels,
          ],
          {
            loose: true,
          },
        ),
      ],
      marks: [
        mark(P.milan, "city", t("salida", "start"), { side: "own" }),
        mark(P.chambery, "city", undefined, { side: "third" }),
        mark(P.besancon, "city", undefined, { side: "own" }),
        mark(P.nancy, "city", undefined, { side: "third" }),
        mark(P.brussels, "city", t("56 días después", "56 days later"), { side: "own" }),
      ],
      trust: "known",
      links: wiki("en:Spanish_Road"),
    },
    {
      id: "brielle",
      when: 1572.3,
      legs: [leg("foe", [[1.6, 51.2], [3.0, 51.8], P.brielle], { loose: true })],
      marks: [
        mark(P.brielle, "event", t("1 abr 1572", "1 Apr 1572"), { side: "foe" }),
        mark(P.haarlem, "siege", t("siete meses", "seven months"), { side: "own" }),
      ],
      look: lowlands,
      trust: "known",
      links: wiki("en:Capture_of_Brielle", "en:Siege_of_Haarlem"),
    },
    {
      id: "leiden",
      when: 1574.75,
      legs: [leg("foe", [[4.45, 51.92], [4.52, 52.04], P.leiden], { loose: true })],
      marks: [
        mark(P.leiden, "siege", t("liberada el 3 oct 1574", "relieved on 3 Oct 1574"), { side: "foe" }),
        mark(P.haarlem, "city", undefined, { side: "own" }),
      ],
      look: [
        [3.8, 51.8],
        [5.3, 52.5],
      ],
      trust: "known",
      links: wiki("en:Siege_of_Leiden"),
    },
    {
      id: "amberes",
      when: 1576.85,
      marks: [
        mark(P.antwerp, "siege", t("4 nov 1576", "4 Nov 1576"), { side: "own" }),
        mark(P.brussels, "city", undefined, { side: "own" }),
      ],
      look: lowlands,
      trust: "debated",
      links: wiki("en:Sack_of_Antwerp"),
    },
    {
      id: "utrecht",
      when: 1579.1,
      marks: [
        mark(P.utrecht, "event", t("23 ene 1579", "23 Jan 1579"), { side: "foe" }),
        mark(
          { at: [4.3, 52.08], name: t("La Haya", "The Hague") },
          "event",
          t("26 jul 1581", "26 Jul 1581"),
          {
            side: "foe",
          },
        ),
        mark(P.brussels, "city", undefined, { side: "own" }),
      ],
      look: lowlands,
      trust: "known",
      links: wiki("en:Union_of_Utrecht", "en:Act_of_Abjuration"),
    },
    {
      id: "farnesio",
      when: 1585.6,
      ground: flanders1600,
      marks: [
        mark(P.antwerp, "siege", t("17 ago 1585", "17 Aug 1585"), { side: "own" }),
        mark(
          { at: [4.9, 52.37], name: same("Amsterdam") },
          "city",
          t("recibe a los que huyen", "takes in those who leave"),
          {
            side: "foe",
          },
        ),
      ],
      look: lowlands,
      trust: "known",
      links: wiki("en:Fall_of_Antwerp"),
    },
    {
      id: "breda",
      when: 1625.4,
      marks: [
        mark(P.ostend, "siege", t("1601 a 1604", "1601 to 1604"), { side: "own" }),
        mark(P.breda, "siege", same("1625"), { side: "own" }),
      ],
      look: lowlands,
      trust: "known",
      links: wiki("en:Siege_of_Breda_(1624)", "en:Siege_of_Ostend"),
    },
    {
      id: "despues",
      when: 1648.1,
      ground: {
        map: "1650",
        own: {
          España: 1,
          "Países Bajos españoles y Luxemburgo": 1,
          "Franco Condado": 1,
          Milán: 1,
          Lombardía: 1,
          Nápoles: 1,
          Sicilia: 1,
        },
        foe: { "Provincias Unidas": 1 },
      },
      marks: [
        mark(P.munster, "event", t("30 ene 1648", "30 Jan 1648")),
        mark(P.brussels, "city", undefined, { side: "own" }),
      ],
      look: [
        [1.5, 49],
        [9, 53.8],
      ],
      trust: "known",
      links: wiki("en:Peace_of_M%C3%BCnster", "en:Eighty_Years%27_War"),
    },
  ],
}

const states: Point[] = [
  [-122, 47],
  [-117, 33],
  [-97, 26.5],
  [-81, 26],
  [-70, 44],
]
const america = (map: string, fresh: Ground["fresh"] = {}): Ground => ({
  map: "eeuu-" + map,
  rest: "own",
  fresh,
})
const destiny: Campaign = {
  id: "destino",
  before: america("1783"),
  sides: {
    own: t("Estados Unidos", "United States"),
    foe: t("Pueblos expulsados", "Peoples removed"),
    third: t("Texas y México", "Texas and Mexico"),
  },
  stages: [
    {
      id: "trece",
      when: 1783.7,
      ground: america("1783"),
      marks: [
        mark(P.washington, "city", t("aún no existe", "not built yet"), { side: "own" }),
        mark(P.stlouis, "city", t("al otro lado, España", "across the river, Spain"), { side: "third" }),
      ],
      look: [
        [-91, 30.5],
        [-69, 46],
      ],
      trust: "known",
      links: wiki("en:Territorial_evolution_of_the_United_States"),
    },
    {
      id: "luisiana",
      when: 1803.97,
      ground: america("1803", { "Compra de Luisiana": 1 }),
      marks: [
        mark(P.neworleans, "event", t("20 dic 1803", "20 Dec 1803"), { side: "own" }),
        mark(P.stlouis, "city"),
      ],
      look: [
        [-114, 48.5],
        [-90, 29],
        [-70, 44],
      ],
      trust: "debated",
      links: wiki("en:Louisiana_Purchase"),
    },
    {
      id: "clark",
      when: 1805.9,
      legs: [
        leg(
          "own",
          [
            P.stlouis,
            [-94.6, 39.1],
            [-96, 41.3],
            [-98.5, 43],
            [-100.4, 44.4],
            P.mandan,
            [-104, 48],
            [-108.5, 47.7],
            [-111.4, 47.5],
            [-113.4, 45],
            [-116, 46.4],
            [-119, 46.2],
            [-121.5, 45.65],
            P.clatsop,
          ],
          {},
        ),
      ],
      marks: [
        mark(P.stlouis, "city", same("1804"), { side: "own" }),
        mark(P.mandan, "event", t("primer invierno", "first winter"), { side: "own" }),
        mark(P.clatsop, "event", same("1805"), { side: "own" }),
      ],
      trust: "known",
      links: wiki("en:Lewis_and_Clark_Expedition", "en:Sacagawea"),
    },
    {
      id: "florida",
      when: 1821.15,
      ground: america("1820", { "Florida sin organizar": 1 }),
      marks: [
        mark(
          { at: [-81.31, 29.89], name: t("San Agustín", "St. Augustine") },
          "city",
          t("fundada en 1565", "founded in 1565"),
          {
            side: "third",
          },
        ),
        mark(P.washington, "city", undefined, { side: "own" }),
      ],
      look: [
        [-91, 25.5],
        [-75, 39],
      ],
      trust: "known",
      links: wiki("en:Adams%E2%80%93On%C3%ADs_Treaty"),
    },
    {
      id: "lagrimas",
      when: 1838.6,
      ground: america("1838", { "Territorio Indio": 1 }),
      legs: [
        leg(
          "foe",
          [
            P.echota,
            [-85.3, 35.05],
            [-86.8, 36.15],
            [-88.5, 37.1],
            [-89.5, 37.3],
            [-91.8, 37.4],
            [-93.3, 37.2],
            [-94.2, 36.5],
            P.tahlequah,
          ],
          {},
        ),
      ],
      marks: [
        mark(P.echota, "city", t("capital cheroqui", "Cherokee capital"), { side: "foe" }),
        mark(P.tahlequah, "event", same("1839"), { side: "foe" }),
      ],
      trust: "debated",
      links: wiki("en:Trail_of_Tears", "en:Cherokee_removal"),
    },
    {
      id: "texas",
      when: 1845.99,
      ground: america("1845", { Texas: 1 }),
      marks: [
        mark(P.alamo, "battle", same("1836"), { side: "third" }),
        mark(P.austin, "event", t("29 dic 1845", "29 Dec 1845"), { side: "own" }),
      ],
      look: [
        [-107, 32],
        [-97, 25.5],
        [-90, 38],
        [-105, 41],
      ],
      trust: "known",
      links: wiki("en:Texas_annexation", "en:Manifest_destiny"),
    },
    {
      id: "oregon",
      when: 1846.45,
      ground: america("1846", { "Oregón sin organizar": 1 }),
      legs: [
        leg(
          "own",
          [
            P.independence,
            [-96.6, 39.8],
            [-99, 40.65],
            [-104.55, 42.2],
            [-107.1, 42.5],
            P.southpass,
            [-110.4, 41.3],
            [-112.4, 43.0],
            [-115.3, 42.95],
            [-117, 43.78],
            [-118.4, 45.4],
            [-121.18, 45.6],
            P.oregoncity,
          ],
          {},
        ),
      ],
      marks: [
        mark(P.independence, "city", t("salida", "start"), { side: "own" }),
        mark(P.southpass, "pass", undefined, { side: "own" }),
        mark(P.oregoncity, "city", t("3490 km después", "3,490 km later"), { side: "own" }),
      ],
      trust: "known",
      links: wiki("en:Oregon_Trail", "en:Oregon_Treaty"),
    },
    {
      id: "mexico",
      when: 1848.4,
      ground: america("1848", { "Cesión mexicana": 1 }),
      legs: [
        leg("own", [P.neworleans, [-93, 26], [-96.5, 21.5], [-96.13, 19.2], [-97.5, 19.3], P.mexicocity], {
          loose: true,
        }),
      ],
      marks: [
        mark(P.mexicocity, "siege", t("septiembre de 1847", "September 1847"), { side: "own" }),
        mark(P.sutter, "event", t("oro, enero de 1848", "gold, January 1848"), { side: "own" }),
      ],
      look: [...states, P.mexicocity.at],
      trust: "known",
      links: wiki("en:Mexican_Cession", "en:Mexican%E2%80%93American_War"),
    },
    {
      id: "mesilla",
      when: 1854.5,
      ground: america("1854", { "Territorio de Kansas": 1, "Territorio de Nebraska": 1 }),
      marks: [
        mark(
          { at: [-110.9, 32.2], name: same("Tucson") },
          "event",
          t("compra de La Mesilla", "Gadsden Purchase"),
          {
            side: "own",
          },
        ),
        mark(P.sacramento, "city", undefined, { side: "own" }),
      ],
      look: states,
      trust: "known",
      links: wiki("en:Gadsden_Purchase", "en:Kansas%E2%80%93Nebraska_Act"),
    },
    {
      id: "alaska",
      when: 1867.8,
      ground: america("1869", { "Departamento de Alaska": 1 }),
      marks: [
        mark(P.sitka, "event", t("18 oct 1867", "18 Oct 1867"), { side: "own" }),
        mark(P.washington, "city", undefined, { side: "own" }),
      ],
      look: [
        [-160, 62],
        [-120, 33],
        [-80, 30],
      ],
      trust: "known",
      links: wiki("en:Alaska_Purchase"),
    },
    {
      id: "despues",
      when: 1869.4,
      ground: america("1869"),
      legs: [
        leg("own", [P.omaha, [-99, 40.8], [-104.8, 41.1], [-107.2, 41.8], [-111, 41.25], P.promontory], {}),
        leg(
          "own",
          [P.sacramento, [-120.3, 39.3], [-118, 40.6], [-115.8, 40.8], [-114, 41.3], P.promontory],
          {},
        ),
      ],
      marks: [
        mark(P.promontory, "event", t("10 may 1869", "10 May 1869"), { side: "own" }),
        mark(P.omaha, "city", undefined, { side: "own" }),
        mark(P.sacramento, "city", undefined, { side: "own" }),
      ],
      look: states,
      trust: "known",
      links: wiki("en:First_transcontinental_railroad"),
    },
  ],
}

const europe1800: Ground = {
  map: "1800",
  own: { Francia: 1 },
  foe: {
    "Monarquía de los Habsburgo de Austria": 1,
    "Gran Bretaña": 1,
    "Imperio ruso": 1,
    Prusia: 1,
  },
}
const europe1815: Ground = {
  map: "1815",
  own: { Francia: 1 },
  foe: { "Imperio austríaco": 1, "Reino Unido de Gran Bretaña e Irlanda": 1, "Imperio ruso": 1, Prusia: 1 },
}
const continent: Point[] = [P.madrid.at, P.paris.at, P.friedland.at, P.wagram.at, P.naples.at]
const napoleon: Campaign = {
  id: "napoleon",
  related: "rusia",
  before: europe1800,
  sides: {
    own: t("Napoleón", "Napoleon"),
    foe: t("Coaliciones contra Francia", "Coalitions against France"),
  },
  stages: [
    {
      id: "italia",
      when: 1796.9,
      ground: europe1800,
      legs: [
        leg(
          "own",
          [
            P.nice,
            [8.2, 44.3],
            P.milan,
            [10.2, 45.2],
            P.arcole,
            P.rivoli,
            [12.3, 45.9],
            [13.6, 46.5],
            P.leoben,
          ],
          {},
        ),
      ],
      marks: [
        mark(P.nice, "city", same("1796"), { side: "own" }),
        mark(P.arcole, "battle", t("noviembre de 1796", "November 1796"), { side: "own" }),
        mark(P.rivoli, "battle", t("enero de 1797", "January 1797"), { side: "own" }),
        mark(P.leoben, "event", t("paz, abril de 1797", "peace, April 1797"), { side: "own" }),
      ],
      trust: "known",
      links: wiki("en:Italian_campaign_of_1796%E2%80%931797", "en:Napoleon"),
    },
    {
      id: "egipto",
      when: 1798.6,
      legs: [
        leg(
          "own",
          [
            P.toulon,
            [8.9, 42.8],
            [10.6, 40.5],
            [12.0, 38.1],
            P.malta,
            [20, 34.4],
            [25.5, 33.2],
            P.alexandria,
          ],
          {
            loose: true,
          },
        ),
        leg("own", [P.alexandria, [30.6, 30.75], P.pyramids, [32.4, 31.0], P.gaza, P.acre], { loose: true }),
        leg("foe", [P.syracuse, [21, 35.6], [26, 33], P.aboukir], { loose: true }),
      ],
      marks: [
        mark(P.toulon, "city", t("19 may 1798", "19 May 1798"), { side: "own" }),
        mark(P.malta, "siege", undefined, { side: "own" }),
        mark(P.pyramids, "battle", t("21 jul 1798", "21 Jul 1798"), { side: "own" }),
        mark(P.aboukir, "battle", t("1 ago 1798", "1 Aug 1798"), { side: "foe" }),
        mark(P.acre, "siege", t("fracasa en 1799", "fails in 1799"), { side: "foe" }),
      ],
      trust: "known",
      links: wiki("en:French_invasion_of_Egypt_and_Syria", "en:Rosetta_Stone"),
    },
    {
      id: "marengo",
      when: 1800.45,
      legs: [
        leg("own", [P.paris, [4.9, 47.3], [6.6, 46.5], P.bernardGreat, [7.7, 45.6], P.milan, P.marengo], {}),
      ],
      marks: [
        mark(P.bernardGreat, "pass", undefined, { side: "own" }),
        mark(P.marengo, "battle", t("14 jun 1800", "14 Jun 1800"), { side: "own" }),
        mark(P.paris, "city", undefined, { side: "own" }),
      ],
      trust: "known",
      links: wiki("en:Battle_of_Marengo"),
    },
    {
      id: "trafalgar",
      when: 1805.8,
      legs: [
        leg("own", [P.gades, P.trafalgar], {}),
        leg("foe", [[-6.6, 38.2], [-7.4, 36.6], P.trafalgar], { loose: true }),
      ],
      marks: [mark(P.trafalgar, "battle", t("21 oct 1805", "21 Oct 1805"), { side: "foe" })],
      look: [
        [-9.5, 38.7],
        [-4.5, 35.4],
      ],
      trust: "known",
      links: wiki("en:Battle_of_Trafalgar", "en:Continental_System"),
    },
    {
      id: "austerlitz",
      when: 1805.92,
      legs: [
        leg(
          "own",
          [
            P.boulogne,
            [4.5, 49.8],
            [8.2, 49.2],
            [10.4, 48.9],
            P.ulm,
            [13.4, 48.2],
            [16.37, 48.2],
            P.austerlitz,
          ],
          {},
        ),
        leg("foe", [[24, 50.4], [19.9, 50.0], [17.3, 49.6], P.austerlitz], { loose: true }),
      ],
      marks: [
        mark(P.boulogne, "city", t("campamento contra Inglaterra", "camp against England"), { side: "own" }),
        mark(P.ulm, "siege", t("octubre de 1805", "October 1805"), { side: "own" }),
        mark(P.austerlitz, "battle", t("2 dic 1805", "2 Dec 1805"), { side: "own" }),
      ],
      trust: "known",
      links: wiki("en:Battle_of_Austerlitz", "en:Ulm_campaign"),
      plan: "austerlitz",
    },
    {
      id: "tilsit",
      when: 1807.5,
      legs: [
        leg(
          "own",
          [P.austerlitz, [11.4, 48.8], P.jena, [13.4, 52.5], [17, 52.4], [21, 52.2], P.friedland, P.tilsit],
          { loose: true },
        ),
      ],
      marks: [
        mark(P.jena, "battle", t("14 oct 1806", "14 Oct 1806"), { side: "own" }),
        mark(P.friedland, "battle", t("14 jun 1807", "14 Jun 1807"), { side: "own" }),
        mark(P.tilsit, "event", t("paz sobre una balsa", "peace on a raft"), { side: "own" }),
      ],
      trust: "known",
      links: wiki("en:Battle_of_Jena%E2%80%93Auerstedt", "en:Treaties_of_Tilsit"),
    },
    {
      id: "espana",
      when: 1808.9,
      legs: [leg("own", [P.paris, [0.3, 46.6], [-1.5, 43.5], P.vitoria, [-3.7, 42.34], P.madrid], {})],
      marks: [
        mark(P.bailen, "battle", t("julio de 1808", "July 1808"), { side: "foe" }),
        mark(P.vitoria, "city", undefined, { side: "own" }),
        mark(P.madrid, "siege", t("4 dic 1808", "4 Dec 1808"), { side: "own" }),
      ],
      trust: "known",
      links: wiki("en:Peninsular_War", "en:Battle_of_Bail%C3%A9n"),
    },
    {
      id: "wagram",
      when: 1809.5,
      legs: [
        leg("own", [P.madrid, P.vitoria, P.paris, [8, 48.6], [11.6, 48.6], [16.37, 48.2], P.wagram], {
          loose: true,
        }),
      ],
      marks: [
        mark(P.wagram, "battle", t("5 y 6 jul 1809", "5 and 6 Jul 1809"), { side: "own" }),
        mark(P.paris, "city", undefined, { side: "own" }),
      ],
      trust: "known",
      links: wiki("en:Battle_of_Wagram"),
    },
    {
      id: "rusia",
      when: 1812.7,
      legs: [
        leg("own", [P.paris, [8.3, 50], [13.7, 51.05], [19, 52.6], P.kowno, P.vilna, P.smolensk, P.moscow], {
          loose: true,
        }),
      ],
      marks: [
        mark(P.kowno, "pass", t("24 jun 1812", "24 Jun 1812"), { side: "own" }),
        mark(P.moscow, "siege", t("14 sep 1812", "14 Sep 1812"), { side: "own" }),
      ],
      trust: "known",
      links: wiki("en:French_invasion_of_Russia"),
    },
    {
      id: "leipzig",
      when: 1813.8,
      legs: [
        leg("foe", [P.vilna, [21, 52.2], [16.9, 51.1], P.leipzig, [8.3, 50], P.paris], { loose: true }),
        leg("foe", [P.madrid, P.vitoria, [-1.5, 43.5], [1.44, 43.6]], { loose: true }),
      ],
      marks: [
        mark(P.leipzig, "battle", t("octubre de 1813", "October 1813"), { side: "foe" }),
        mark(P.paris, "siege", t("marzo de 1814", "March 1814"), { side: "foe" }),
      ],
      trust: "known",
      links: wiki("en:Battle_of_Leipzig", "en:Campaign_in_north-east_France_(1814)"),
    },
    {
      id: "waterloo",
      when: 1815.46,
      ground: europe1815,
      legs: [
        leg(
          "own",
          [
            P.elba,
            [8.8, 43.3],
            P.juan,
            [5.9, 44.55],
            [5.72, 45.19],
            [4.83, 45.76],
            [3.6, 47.8],
            P.paris,
            P.waterloo,
          ],
          {},
        ),
      ],
      marks: [
        mark(P.elba, "city", undefined, { side: "own" }),
        mark(P.juan, "event", t("1 mar 1815", "1 Mar 1815"), { side: "own" }),
        mark(P.waterloo, "battle", t("18 jun 1815", "18 Jun 1815"), { side: "foe" }),
      ],
      trust: "known",
      links: wiki("en:Battle_of_Waterloo", "en:Hundred_Days"),
    },
    {
      id: "despues",
      when: 1815.8,
      ground: europe1815,
      marks: [
        mark(P.paris, "city", undefined, { side: "own" }),
        mark(
          { at: [16.37, 48.2], name: t("Viena", "Vienna") },
          "event",
          t("congreso de 1815", "congress of 1815"),
          {
            side: "foe",
          },
        ),
      ],
      look: continent,
      trust: "known",
      links: wiki("en:Congress_of_Vienna", "en:Napoleon"),
    },
  ],
}

const tsar: Ground = { map: "1815", third: { "Imperio ruso": 1 } }
const front: Point[] = [
  [23.6, 56],
  [23.6, 53.6],
  [38, 56],
  [38, 53.9],
]
const russiaStages: Stage[] = [
  {
    id: "niemen",
    when: 1812.48,
    ground: tsar,
    legs: [advance(0, 4), ...wings("start")],
    marks: [
      mark(P.kowno, "pass", t("24 jun, 422.000 personas", "24 Jun, 422,000 people"), { side: "own" }),
      mark(P.vilna, "city", undefined, { side: "own" }),
    ],
    look: front,
    trust: "known",
    links: [
      ...wiki("en:French_invasion_of_Russia"),
      "https://friendly.github.io/HistData/reference/Minard.html",
    ],
  },
  {
    id: "smolensk",
    when: 1812.63,
    legs: [advance(4, 10)],
    marks: [
      mark(P.polotsk, "city", t("ala norte", "northern wing"), { side: "own" }),
      mark(P.smolensk, "battle", t("agosto, 145.000", "August, 145,000"), { side: "own" }),
    ],
    look: front,
    trust: "debated",
    links: wiki("en:Battle_of_Smolensk_(1812)"),
  },
  {
    id: "borodino",
    when: 1812.68,
    legs: [advance(10, 14)],
    marks: [
      mark(P.borodino, "battle", t("7 sep", "7 Sep"), { side: "own" }),
      mark(P.smolensk, "city", undefined, { side: "own" }),
    ],
    look: [
      [31.5, 56],
      [38, 54.2],
    ],
    trust: "debated",
    links: wiki("en:Battle_of_Borodino"),
  },
  {
    id: "moscu",
    when: 1812.72,
    legs: [advance(14, 15)],
    marks: [mark(P.moscow, "siege", t("14 sep, 100.000", "14 Sep, 100,000"), { side: "own" })],
    look: [
      [34.5, 56.3],
      [38.5, 54.5],
    ],
    trust: "known",
    links: wiki("en:French_occupation_of_Moscow", "en:Fire_of_Moscow_(1812)"),
  },
  {
    id: "retirada",
    when: 1812.82,
    legs: [retreat(0, 7)],
    marks: [
      mark(P.maloyaroslavets, "battle", t("24 oct", "24 Oct"), { side: "foe" }),
      mark(P.smolensk, "city", t("24.000", "24,000"), { side: "own" }),
    ],
    look: [
      [30.8, 56],
      [38, 53.9],
    ],
    trust: "known",
    links: wiki("en:Battle_of_Maloyaroslavets", "en:French_invasion_of_Russia"),
  },
  {
    id: "berezina",
    when: 1812.91,
    legs: [retreat(7, 12), ...wings("back")],
    marks: [mark(P.berezina, "pass", t("finales de noviembre", "late November"), { side: "foe" })],
    look: [
      [26, 55.7],
      [32.5, 53.8],
    ],
    trust: "debated",
    links: wiki("en:Battle_of_Berezina"),
  },
  {
    id: "despues",
    when: 1812.95,
    legs: [retreat(12, 18), ...wings("end")],
    marks: [
      mark(P.smorgon, "event", t("Napoleón se marcha, 5 dic", "Napoleon leaves, 5 Dec"), { side: "own" }),
      mark(P.kowno, "pass", t("salen 10.000", "10,000 leave"), { side: "own" }),
    ],
    look: front,
    trust: "known",
    links: [
      ...wiki("en:French_invasion_of_Russia", "en:Charles_Joseph_Minard"),
      "https://friendly.github.io/HistData/reference/Minard.html",
    ],
  },
]
const russia: Campaign = {
  id: "rusia",
  before: tsar,
  related: "napoleon",
  widest: 340,
  sides: {
    own: t("Grande Armée, a la ida", "Grande Armée, going in"),
    foe: t("Los que vuelven", "Those who come back"),
    third: t("Imperio ruso", "Russian Empire"),
  },
  stages: russiaStages,
}

export const modern: Campaign[] = [mexico, peru, lepanto, flanders, destiny, napoleon, russia]
