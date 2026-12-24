import { t, same } from "../i18n.ts"
import type { Point } from "../geo.ts"
import { epochById, mapId } from "../epochs.ts"
import type { Story } from "../stories/model.ts"
import { references } from "../stories/sources.ts"
import { cleanText, emptyScene, limits, newMark } from "./format.ts"
import type { Mark, Scene, Tale, View } from "./format.ts"
import { viewAround } from "./shape.ts"

export type Example = { id: string; use: string; title: string; tale: () => Tale }

const shape = 1.35
const stop = (lon: number, lat: number, text: string, change: Partial<Mark> = {}) =>
  newMark("place", [[lon, lat]], { text, ...change })
const route = (points: Point[], change: Partial<Mark> = {}) => newMark("route", points, change)
const label = (lon: number, lat: number, text: string, change: Partial<Mark> = {}) =>
  newMark("text", [[lon, lat]], { text, ...change })
const around = (marks: Mark[], change: Partial<View> = {}, least?: number): View => ({
  ...viewAround(
    marks.flatMap((m) => m.points),
    shape,
    least,
  ),
  ...change,
})
const scene = (change: Partial<Scene>, least?: number) =>
  emptyScene({ view: around(change.marks ?? [], {}, least), ...change })

// The bends keep the line on the right side of each coast. They are not a log.
const voyage = (): Tale => {
  const map = "1530"
  return {
    title: t("La primera vuelta al mundo", "The first voyage around the world"),
    author: same("Orbe"),
    intro: t(
      "Cinco naves salen a buscar las islas de las especias por el oeste. Tres años después vuelve una, con dieciocho de sus hombres. El recorrido es orientativo.",
      "Five ships set out to reach the Spice Islands by sailing west. Three years later one returns, with eighteen of its men. The route is approximate.",
    ),
    sources: t(
      "Instituto Geográfico Nacional, exposición «La primera vuelta al mundo», 2019 (ign.es).\nWikipedia, «Timeline of the Magellan expedition».\nMapa de 1530: Historical Basemaps, de A. Ourednik.",
      "Instituto Geográfico Nacional, exhibition “La primera vuelta al mundo”, 2019 (ign.es).\nWikipedia, “Timeline of the Magellan expedition”.\nMap of 1530: Historical Basemaps, by A. Ourednik.",
    ),
    scenes: [
      scene(
        {
          title: t("Cinco naves en el Guadalquivir", "Five ships on the Guadalquivir"),
          date: t("20 de septiembre de 1519", "20 September 1519"),
          text: t(
            "La flota de Fernando de Magallanes deja Sanlúcar de Barrameda con unos 250 hombres. Lleva un encargo de la Corona de Castilla. Tiene que llegar a las Molucas, las islas del clavo, sin pasar por las aguas reservadas a Portugal.",
            "Ferdinand Magellan’s fleet leaves Sanlúcar de Barrameda with some 250 men. It sails for the Crown of Castile. It has to reach the Moluccas, the islands of cloves, without entering the waters reserved for Portugal.",
          ),
          map,
          marks: [stop(-6.35, 36.77, same("Sanlúcar de Barrameda"))],
        },
        1500,
      ),
      scene({
        title: t("Dos semanas en la bahía", "Two weeks in the bay"),
        date: t("13 de diciembre de 1519", "13 December 1519"),
        text: t(
          "Tras cruzar el Atlántico, las naves descansan cerca del actual Río de Janeiro. Después siguen la costa hacia el sur y entran en cada bahía por si fuera el paso al otro océano.",
          "After crossing the Atlantic, the ships rest near present-day Rio de Janeiro. Then they follow the coast south and enter every bay, in case it is the way through to the other ocean.",
        ),
        map,
        marks: [
          route([
            [-6.35, 36.77],
            [-16.5, 28.2],
            [-19.5, 14],
            [-20, 3],
            [-33, -8],
            [-37, -18],
            [-40.5, -23.6],
            [-43.2, -23],
          ]),
          stop(-43.2, -23, t("Bahía de Río de Janeiro", "Rio de Janeiro Bay")),
        ],
      }),
      scene({
        title: t("Un invierno y un motín", "A winter and a mutiny"),
        date: t("De abril a octubre de 1520", "April to October 1520"),
        text: t(
          "En la bahía de San Julián hace frío, la comida escasea y varios capitanes se rebelan. Magallanes sofoca el motín. La Santiago naufraga mientras explora la costa. Quedan cuatro naves.",
          "In the bay of San Julián it is cold, food is short and several captains rebel. Magellan puts down the mutiny. The Santiago is wrecked while exploring the coast. Four ships are left.",
        ),
        map,
        marks: [
          route([
            [-43.2, -23],
            [-47, -27.5],
            [-52.3, -34.3],
            [-56, -35.3],
            [-57, -38.7],
            [-62, -41.2],
            [-64.3, -44.5],
            [-65.6, -47.4],
            [-67.6, -49.3],
          ]),
          stop(-67.6, -49.3, same("San Julián"), { color: 1 }),
        ],
      }),
      scene({
        title: t("El paso", "The strait"),
        date: t("Del 21 de octubre al 27 de noviembre de 1520", "21 October to 27 November 1520"),
        text: t(
          "Encuentran una entrada entre acantilados y tardan más de un mes en recorrer un laberinto de canales. La San Antonio abandona la expedición y regresa a España. Las otras tres salen a un mar que hoy llamamos Pacífico.",
          "They find an opening between cliffs and take more than a month to thread a maze of channels. The San Antonio deserts the expedition and returns to Spain. The other three come out into a sea that we now call the Pacific.",
        ),
        map,
        view: { lat: -53, lon: -71.2, tilt: 34, bearing: 0, km: 780, shape },
        marks: [
          route([
            [-67.6, -49.3],
            [-67.7, -51],
            [-68.3, -52.45],
            [-69.6, -52.6],
            [-70.6, -52.95],
            [-70.85, -53.5],
            [-71.3, -53.85],
            [-72.3, -53.6],
            [-73.6, -53.1],
            [-74.9, -52.6],
          ]),
          label(-70.2, -54.7, same("Tierra del Fuego")),
        ],
      }),
      scene({
        title: t("Más de tres meses sin puerto", "More than three months without a port"),
        date: t("6 de marzo de 1521", "6 March 1521"),
        text: t(
          "Nadie a bordo sabía lo ancho que era este océano. Se acaba el agua buena y muchos enferman. Al fin ven las islas Marianas, donde pueden conseguir comida fresca.",
          "Nobody on board knew how wide this ocean was. The good water runs out and many fall ill. At last they sight the Mariana Islands, where they can get fresh food.",
        ),
        map,
        marks: [
          route([
            [-74.9, -52.6],
            [-76.5, -45],
            [-79, -34],
            [-100, -24],
            [-138.8, -14.8],
            [-160, -3],
            [179, 7],
            [160, 12.5],
            [144.8, 13.45],
          ]),
          stop(144.8, 13.45, t("Islas Marianas", "Mariana Islands")),
          label(-125, 8, t("Océano Pacífico", "Pacific Ocean"), { size: 2, color: 5 }),
        ],
      }),
      scene(
        {
          title: t("La muerte de Magallanes", "The death of Magellan"),
          date: t("27 de abril de 1521", "27 April 1521"),
          text: t(
            "En Cebú hacen tratos con el gobernante de la isla. Magallanes interviene en un conflicto con sus vecinos de Mactán y muere en el combate. Pocos días después, otros 26 hombres mueren en una emboscada en Cebú.",
            "In Cebu they make agreements with the ruler of the island. Magellan steps into a conflict with its neighbours on Mactan and dies in the fighting. A few days later, another 26 men are killed in an ambush in Cebu.",
          ),
          map,
          marks: [
            route([
              [144.8, 13.45],
              [135, 12],
              [126, 10.7],
              [125, 9.9],
              [123.95, 10.2],
            ]),
            stop(123.95, 10.2, t("Mactán y Cebú", "Mactan and Cebu"), { color: 2, size: 2 }),
          ],
        },
        1800,
      ),
      scene(
        {
          title: t("Las islas del clavo", "The islands of cloves"),
          date: t("8 de noviembre de 1521", "8 November 1521"),
          text: t(
            "Con dos naves llegan a Tidore y cargan especias. La Trinidad hace agua y tiene que quedarse. La Victoria parte el 21 de diciembre con Juan Sebastián Elcano al mando.",
            "With two ships they reach Tidore and load spices. The Trinidad springs a leak and has to stay. The Victoria leaves on 21 December under the command of Juan Sebastián Elcano.",
          ),
          map,
          marks: [
            route([
              [123.95, 10.2],
              [123.2, 8.9],
              [121.5, 8],
              [118.9, 8.1],
              [117.3, 7.4],
              [115.1, 5.4],
              [117, 7.4],
              [119.5, 6.6],
              [122, 6],
              [125, 5],
              [126.6, 2.6],
              [127.35, 0.7],
            ]),
            stop(127.35, 0.7, same("Tidore"), { color: 6, size: 2 }),
          ],
        },
        1400,
      ),
      scene({
        title: t("La vuelta por el sur", "Home by the south"),
        date: t("Mayo de 1522", "May 1522"),
        text: t(
          "Elcano decide volver por el oeste, lejos de los puertos portugueses. La Victoria atraviesa el Índico sin escalas y rodea África con la tripulación hambrienta.",
          "Elcano decides to return by sailing west, far from the Portuguese ports. The Victoria crosses the Indian Ocean without a stop and rounds Africa with a starving crew.",
        ),
        map,
        marks: [
          route([
            [127.35, 0.7],
            [126.9, -1.5],
            [126, -4.8],
            [124.7, -8.1],
            [123.2, -10.8],
            [110, -18],
            [90, -30],
            [70, -37],
            [40, -38],
            [18.4, -35.4],
          ]),
          stop(18.4, -34.6, t("Cabo de Buena Esperanza", "Cape of Good Hope")),
          label(78, -16, t("Océano Índico", "Indian Ocean"), { size: 2, color: 5 }),
        ],
      }),
      scene({
        title: t("Dieciocho", "Eighteen"),
        date: t("6 de septiembre de 1522", "6 September 1522"),
        text: t(
          "En Cabo Verde los portugueses descubren de dónde viene la nave y apresan a parte de la tripulación. La Victoria escapa y entra en Sanlúcar con dieciocho de los hombres que habían salido. Han dado la primera vuelta al mundo.",
          "In Cape Verde the Portuguese find out where the ship has come from and seize part of the crew. The Victoria escapes and enters Sanlúcar with eighteen of the men who had set out. They have made the first voyage around the world.",
        ),
        map,
        marks: [
          route([
            [18.4, -35.4],
            [9, -27],
            [-6, -9],
            [-17, 3],
            [-19.5, 12],
            [-23.6, 14.8],
          ]),
          stop(-23.6, 14.9, t("Santiago de Cabo Verde", "Santiago, Cape Verde"), { color: 1 }),
          route([
            [-23.6, 14.9],
            [-27, 22],
            [-30, 33],
            [-25, 38.6],
            [-12, 37.2],
            [-6.35, 36.77],
          ]),
          stop(-6.35, 36.77, same("Sanlúcar"), { size: 2 }),
        ],
      }),
    ],
  }
}

/** The river from Natural Earth, simplified. */
const danube = `
  8.5,47.95 8.61,47.92 8.76,47.94 8.89,48.04 8.93,48.03 8.91,48.01 8.94,48.02 9.05,48.09
  9.38,48.07 9.55,48.25 9.7,48.24 9.92,48.33 10.05,48.44 10.37,48.5 10.43,48.57 10.57,48.6
  10.81,48.72 11.65,48.78 11.75,48.83 11.79,48.9 12.02,48.93 12,48.96 12.04,48.99 12.03,49.03
  12.31,49.01 12.35,49 12.33,48.97 12.53,48.94 12.51,48.92 12.58,48.89 12.68,48.9 12.75,48.88
  12.77,48.84 12.95,48.84 13.03,48.77 13.01,48.72 13.08,48.72 13.12,48.67 13.24,48.62
  13.62,48.57 13.8,48.47 14,48.42 14.05,48.33 14.17,48.34 14.28,48.31 14.31,48.33 14.4,48.27
  14.58,48.24 14.68,48.18 14.82,48.21 14.88,48.24 14.94,48.24 15.09,48.18 15.16,48.22
  15.32,48.24 15.38,48.28 15.43,48.39 15.49,48.42 15.83,48.41 15.95,48.36 16.3,48.39 16.42,48.23
  16.55,48.16 16.75,48.13 16.86,48.14 16.99,48.18 17.06,48.14 17.13,48.14 17.16,48.09
  17.26,48.01 17.34,48 17.57,47.83 17.62,47.83 17.74,47.77 18.24,47.75 18.55,47.79 18.69,47.78
  18.79,47.83 18.9,47.82 18.93,47.8 19.06,47.83 19.11,47.8 19.13,47.74 19.05,47.54 19.06,47.47
  19.04,47.41 18.93,47.33 18.88,47.17 18.9,47.09 18.97,47.03 18.97,46.92 18.93,46.84 18.98,46.78
  19,46.71 18.95,46.66 18.86,46.61 18.92,46.5 18.89,46.38 18.91,46.2 18.9,46.17 18.87,46.18
  18.69,46.02 18.83,45.9 18.85,45.81 18.96,45.68 18.9,45.57 18.94,45.54 19.02,45.57 19.11,45.51
  19.08,45.49 19.01,45.5 19,45.46 19.04,45.42 18.98,45.4 18.99,45.38 19.09,45.35 19.16,45.29
  19.36,45.25 19.53,45.27 19.6,45.23 19.7,45.25 19.81,45.23 19.88,45.28 19.99,45.19 20.22,45.18
  20.35,45.07 20.36,45.03 20.29,44.98 20.32,44.93 20.46,44.84 20.64,44.85 20.63,44.77
  20.76,44.67 20.88,44.67 20.99,44.72 21.16,44.75 21.27,44.81 21.36,44.83 21.41,44.79
  21.58,44.78 21.66,44.69 21.76,44.68 21.85,44.7 21.99,44.66 22.09,44.52 22.15,44.5 22.3,44.68
  22.43,44.73 22.47,44.73 22.59,44.65 22.7,44.63 22.76,44.58 22.7,44.54 22.58,44.57 22.55,44.51
  22.48,44.5 22.52,44.38 22.58,44.33 22.68,44.31 22.69,44.23 22.91,44.12 23.03,44.09 23.02,44.03
  22.91,44 22.87,43.97 22.85,43.87 22.92,43.83 23.32,43.89 23.48,43.88 23.59,43.84 23.74,43.84
  24.16,43.75 24.36,43.76 24.47,43.8 24.71,43.74 24.96,43.75 25.21,43.71 25.36,43.65 25.56,43.67
  25.78,43.73 25.93,43.87 26.15,44.01 26.31,44.05 26.75,44.11 26.88,44.16 27.03,44.18
  27.23,44.12 27.29,44.15 27.44,44.13 27.57,44.2 27.73,44.21 27.97,44.28 28.11,44.46 28.09,44.5
  28.01,44.53 28.03,44.64 27.9,44.71 27.88,44.77 27.83,44.78 27.81,44.81 27.88,44.88 27.88,45
  27.95,45.13 27.94,45.22 28.07,45.42 28.19,45.42 28.24,45.45 28.35,45.31 28.58,45.25
  29.05,45.17 29.66,45.16`
  .trim()
  .split(/\s+/)
  .map((p) => p.split(",").map(Number) as Point)
/** The stretch of the river between two places near it. */
const reach = (from: Point, to: Point) => {
  const nearest = (at: Point) => {
    const gaps = danube.map((p) => Math.hypot(p[0] - at[0], p[1] - at[1]))
    return gaps.indexOf(Math.min(...gaps))
  }
  return danube.slice(nearest(from), nearest(to) + 1)
}

const river = (): Tale => {
  const water = { color: 5, size: 2 }
  return {
    title: t("El Danubio, un río y diez países", "The Danube, one river and ten countries"),
    author: same("Orbe"),
    intro: t(
      "Una clase de geografía en seis escenas. Cada una termina con una pregunta para mirar el mapa.",
      "A geography lesson in six scenes. Each one ends with a question to answer by looking at the map.",
    ),
    sources: t(
      "Comisión Internacional para la Protección del Danubio, «Facts & Figures» (icpdr.org).\nCámara de Industria y Comercio de Ulm, «Danube River Facts» (ihk.de/ulm).\nEl trazado del río es una simplificación de Natural Earth.",
      "International Commission for the Protection of the Danube River, “Facts & Figures” (icpdr.org).\nUlm Chamber of Industry and Commerce, “Danube River Facts” (ihk.de/ulm).\nThe line of the river is simplified from Natural Earth.",
    ),
    scenes: [
      scene({
        title: t("Nace en la Selva Negra", "It begins in the Black Forest"),
        date: t("Alemania", "Germany"),
        text: t(
          "En Donaueschingen se juntan dos arroyos y el río toma su nombre. Le quedan más de 2800 kilómetros hasta el mar Negro.\n\nPregunta: ¿por qué va hacia el este si el mar del Norte está más cerca?",
          "At Donaueschingen two streams meet and the river takes its name. It still has more than 2800 kilometres to go to the Black Sea.\n\nQuestion: why does it flow east if the North Sea is closer?",
        ),
        view: { lat: 47.9, lon: 9.1, tilt: 48, bearing: 20, km: 230, shape },
        marks: [
          newMark("pen", reach([8.5, 47.95], [12.1, 49.02]), { ...water, stay: true }),
          stop(8.5, 47.95, same("Donaueschingen")),
        ],
      }),
      scene({
        title: t("Dos capitales vecinas", "Two neighbouring capitals"),
        date: t("Austria y Eslovaquia", "Austria and Slovakia"),
        text: t(
          "Viena y Bratislava están a unos 55 kilómetros una de otra. Pocas capitales del mundo se encuentran tan cerca.\n\nPregunta: ¿qué cadena de montañas queda al sur del río antes de llegar a Viena?",
          "Vienna and Bratislava are about 55 kilometres apart. Few capitals in the world are so close.\n\nQuestion: which mountain range lies south of the river before it reaches Vienna?",
        ),
        view: { lat: 48.1, lon: 15.6, tilt: 42, bearing: 0, km: 380, shape },
        marks: [
          newMark("pen", reach([12.1, 49.02], [17.2, 48.06]), { ...water, stay: true }),
          stop(16.37, 48.21, t("Viena", "Vienna")),
          stop(17.11, 48.15, same("Bratislava")),
        ],
      }),
      scene({
        title: t("El río gira hacia el sur", "The river turns south"),
        date: t("Hungría", "Hungary"),
        text: t(
          "Al norte de Budapest, el Danubio tuerce y cruza la llanura húngara de norte a sur. Buda queda en una orilla y Pest en la otra.\n\nPregunta: ¿qué diferencia ves entre el relieve de la llanura y el de sus bordes?",
          "North of Budapest, the Danube bends and crosses the Hungarian plain from north to south. Buda lies on one bank and Pest on the other.\n\nQuestion: what difference can you see between the relief of the plain and that of its edges?",
        ),
        view: { lat: 47, lon: 19, tilt: 28, bearing: 0, km: 520, shape },
        marks: [
          newMark("pen", reach([17.2, 48.06], [18.75, 45.95]), { ...water, stay: true }),
          stop(19.05, 47.5, same("Budapest")),
          newMark(
            "area",
            [
              [19.3, 47.6],
              [20.6, 48],
              [21.8, 47.9],
              [21.3, 46.6],
              [20.3, 45.9],
              [19.2, 46],
            ],
            {
              text: t("Gran Llanura", "Great Plain"),
              color: 6,
            },
          ),
        ],
      }),
      scene({
        title: t("La cuarta capital", "The fourth capital"),
        date: same("Serbia"),
        text: t(
          "En Belgrado llega el Sava, uno de sus grandes afluentes. Viena, Bratislava, Budapest y Belgrado son las cuatro capitales que toca el Danubio.\n\nPregunta: ¿por qué crees que hay ciudades importantes donde se juntan dos ríos?",
          "At Belgrade it is joined by the Sava, one of its great tributaries. Vienna, Bratislava, Budapest and Belgrade are the four capitals on the Danube.\n\nQuestion: why do you think there are important cities where two rivers meet?",
        ),
        view: { lat: 44.9, lon: 20.2, tilt: 30, bearing: 0, km: 420, shape },
        marks: [
          newMark("pen", reach([18.75, 45.95], [20.46, 44.83]), { ...water, stay: true }),
          stop(20.46, 44.81, t("Belgrado", "Belgrade")),
        ],
      }),
      scene({
        title: t("Las Puertas de Hierro", "The Iron Gates"),
        date: t("Serbia y Rumanía", "Serbia and Romania"),
        text: t(
          "El río se estrecha para pasar entre los Cárpatos y los Balcanes. En esta garganta hace de frontera entre Serbia y Rumanía.\n\nPregunta: ¿qué ventaja tiene un desfiladero así para construir una presa?",
          "The river narrows to pass between the Carpathians and the Balkans. In this gorge it forms the border between Serbia and Romania.\n\nQuestion: what makes a gorge like this a good place to build a dam?",
        ),
        view: { lat: 44.62, lon: 22.2, tilt: 52, bearing: 20, km: 130, shape },
        marks: [
          newMark("pen", reach([20.46, 44.83], [22.9, 43.98]), { ...water, stay: true }),
          stop(22.45, 44.68, t("Puertas de Hierro", "Iron Gates"), { color: 1 }),
        ],
      }),
      scene({
        title: t("Un delta en el mar Negro", "A delta on the Black Sea"),
        date: t("Rumanía y Ucrania", "Romania and Ukraine"),
        text: t(
          "Al final, el Danubio se reparte en brazos y deja en el mar el barro que ha traído. Su cuenca abarca tierras de 19 países, y en ella viven más de 80 millones de personas.\n\nPregunta: ¿qué pasaría en el delta si alguien contaminase el río en Alemania?",
          "At the end, the Danube splits into branches and leaves in the sea the mud it has carried. Its basin takes in land in 19 countries, and more than 80 million people live there.\n\nQuestion: what would happen in the delta if somebody polluted the river in Germany?",
        ),
        view: { lat: 44.7, lon: 26.7, tilt: 30, bearing: 0, km: 520, shape },
        marks: [
          newMark("pen", reach([22.9, 43.98], [29.66, 45.16]), { ...water, stay: true }),
          newMark(
            "area",
            [
              [28.75, 45.25],
              [29.4, 45.5],
              [29.75, 45.3],
              [29.65, 44.85],
              [29.05, 44.75],
            ],
            {
              text: same("Delta"),
              color: 6,
            },
          ),
          label(31, 43.9, t("Mar Negro", "Black Sea"), { color: 5 }),
        ],
      }),
    ],
  }
}

const family = (): Tale => {
  const map = "1914"
  return {
    title: t("La maleta de la bisabuela", "Great-grandmother’s suitcase"),
    author: t("Una familia inventada", "An invented family"),
    intro: t(
      "Un viaje familiar para copiar y llenar con el vuestro. Las personas y los hechos son inventados.",
      "A family journey to copy and fill with your own. The people and the events are invented.",
    ),
    sources: t(
      "Historia inventada por Orbe como ejemplo. El mapa de 1914 es de CShapes 2.0.",
      "A story invented by Orbe as an example. The map of 1914 is from CShapes 2.0.",
    ),
    scenes: [
      scene(
        {
          title: t("La casa de Monforte", "The house in Monforte"),
          date: "1912",
          text: t(
            "Carmen tenía diecinueve años y un hermano en América que escribía cada Navidad. En la última carta venía un billete de barco.",
            "Carmen was nineteen and had a brother in America who wrote every Christmas. In his last letter there was a ticket for the ship.",
          ),
          map,
          marks: [stop(-7.51, 42.52, same("Monforte de Lemos"), { color: 3 })],
        },
        260,
      ),
      scene(
        {
          title: t("Un tren hasta el puerto", "A train to the port"),
          date: t("Marzo de 1912", "March 1912"),
          text: t(
            "Era la primera vez que veía el mar. En la maleta llevaba dos vestidos, un mantel y las cartas.",
            "It was the first time she had seen the sea. In her suitcase she had two dresses, a tablecloth and the letters.",
          ),
          map,
          marks: [
            route(
              [
                [-7.51, 42.52],
                [-7.86, 42.34],
                [-8.64, 42.05],
                [-8.72, 42.24],
              ],
              { color: 3 },
            ),
            stop(-8.72, 42.24, same("Vigo"), { color: 3 }),
          ],
        },
        230,
      ),
      scene({
        title: t("Tres semanas de océano", "Three weeks of ocean"),
        date: t("Abril de 1912", "April 1912"),
        text: t(
          "Compartió camarote con otras tres mujeres. Una de ellas, Rosa, sería su amiga toda la vida.",
          "She shared a cabin with three other women. One of them, Rosa, would be her friend for life.",
        ),
        map,
        marks: [
          route(
            [
              [-8.72, 42.24],
              [-16, 30],
              [-23, 15],
              [-32, -6],
              [-38, -18],
              [-46, -28],
              [-53, -35],
              [-58.38, -34.6],
            ],
            { color: 3 },
          ),
          stop(-58.38, -34.6, same("Buenos Aires"), { color: 3, size: 2 }),
          label(-28, 5, t("Océano Atlántico", "Atlantic Ocean"), { color: 5 }),
        ],
      }),
      scene(
        {
          title: t("La panadería de Rosario", "The bakery in Rosario"),
          date: "1924",
          text: t(
            "Allí nacieron sus tres hijos. El mantel de la maleta todavía se pone en los cumpleaños.",
            "Her three children were born there. The tablecloth from the suitcase still comes out for birthdays.",
          ),
          map,
          marks: [
            route(
              [
                [-58.38, -34.6],
                [-60.65, -32.95],
              ],
              { color: 3 },
            ),
            stop(-60.65, -32.95, same("Rosario"), { color: 3, size: 2 }),
          ],
        },
        520,
      ),
    ],
  }
}

export const examples: Example[] = [
  {
    id: "vuelta-al-mundo",
    use: t("Contar un viaje", "Tell a journey"),
    title: t("La primera vuelta al mundo", "The first voyage around the world"),
    tale: voyage,
  },
  {
    id: "danubio",
    use: t("Preparar una clase", "Prepare a lesson"),
    title: t("El Danubio, un río y diez países", "The Danube, one river and ten countries"),
    tale: river,
  },
  {
    id: "bisabuela",
    use: t("Recordar una vida", "Remember a life"),
    title: t("La maleta de la bisabuela", "Great-grandmother’s suitcase"),
    tale: family,
  },
]

/** Orbe's own stories, as a start for the visitor's version. */
export function taleOf(book: Story): Tale {
  const used = new Set(book.stops.flatMap((s) => [s.reference, s.document]).filter((k) => k !== undefined))
  const scenes = book.stops.slice(0, limits.scenes).map((s, i): Scene => {
    const here: Point = [s.lon, s.lat]
    const before = book.stops[i - 1]
    const line: Point[] | undefined = s.journey
      ? [here, ...s.journey]
      : s.via && before
        ? [[before.lon, before.lat], ...s.via, here]
        : undefined
    const marks = [
      ...(line ? [newMark("route", line, { color: 7, stay: !s.journey })] : []),
      newMark("place", [here], { text: s.place }),
    ]
    const id = mapId(s.map)
    const close = viewAround([here], shape, s.span)
    return emptyScene({
      title: s.title,
      date: s.date,
      text: s.text,
      map: epochById.has(id) ? id : "hoy",
      view: line ? around(marks) : close,
      marks,
    })
  })
  const sources = [...used].map((key) => references[key][0]).join("\n")
  return {
    title: book.title,
    author: "",
    intro: book.intro,
    sources: cleanText(
      t("A partir del relato «", "Based on the story “") +
        book.title +
        t("» de Orbe.\n", "” by Orbe.\n") +
        sources,
      limits.sources,
      true,
    ),
    scenes,
  }
}
