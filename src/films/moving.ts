import { same, t } from "../i18n.ts"
import type { Film } from "./model.ts"
import { at, cam, fact, line, mark } from "./model.ts"

export const moving: Film = {
  id: "la-frontera-que-se-mueve",
  title: t("La frontera que se mueve", "The border that moves"),
  subtitle: t(
    "Ríos y glaciares que cambian los países de sitio",
    "Rivers and glaciers that shift whole countries",
  ),
  intro: t(
    "Un río que se lleva un barrio, una isla con dos dueños por turnos y un refugio que cambió de país sin moverse.",
    "A river that carried off a neighbourhood, an island whose two owners take turns, and a mountain hut that changed country without moving.",
  ),
  pairs: ["MEX-USA", "ESP-FRA", "BEL-NLD", "CHE-ITA", "AUT-ITA"],
  chapters: [
    {
      id: "vivo",
      title: t("Una línea sobre algo vivo", "A line on something alive"),
      place: t("La Tierra", "The Earth"),
      shots: [
        {
          from: cam(30, -20, 19500),
          to: cam(36, -4, 14500),
          lines: [
            line(
              t(
                "Dibujamos las fronteras como si fueran a quedarse quietas.",
                "We draw borders as if they were going to stay still.",
              ),
              "orbe",
            ),
            line(
              t(
                "Pero muchas siguen un río o la cresta de un glaciar. Y los ríos y los glaciares se mueven.",
                "But many follow a river or the crest of a glacier. And rivers and glaciers move.",
              ),
              "orbe",
            ),
          ],
        },
        {
          from: cam(43, 3, 5200, 28),
          to: cam(46, 7, 3000, 40, 12),
          lines: [
            line(
              t(
                "Vamos a visitar cinco lugares donde la naturaleza movió la línea.",
                "We are going to visit five places where nature moved the line.",
              ),
              "orbe",
            ),
            line(
              t(
                "O donde los países tuvieron que inventar una línea capaz de moverse.",
                "Or where countries had to invent a line that is able to move.",
              ),
              "orbe",
            ),
          ],
        },
      ],
    },
    {
      id: "chamizal",
      title: t("El río que se llevó un barrio", "The river that took a neighbourhood"),
      place: t("El Paso y Ciudad Juárez", "El Paso and Ciudad Juárez"),
      shots: [
        {
          from: cam(28.2, -102, 2600, 30, -12),
          to: cam(30.2, -104.8, 1300, 42, -25),
          reveal: { pair: "MEX-USA", from: at(25.95, -97.15), to: at(31.76, -106.45) },
          marks: [mark(same("El Paso"), 31.78, -106.45)],
          lines: [
            line(
              t(
                "En 1848, México y Estados Unidos pusieron parte de su frontera en el río Bravo, por el centro de su canal más profundo.",
                "In 1848, Mexico and the United States laid part of their border along the Rio Grande, down the middle of its deepest channel.",
              ),
              "chamizalHistory",
            ),
            line(
              t(
                "Parecía una idea estupenda. Todo el mundo sabe dónde está un río.",
                "It seemed a splendid idea. Everyone knows where a river is.",
              ),
              "orbe",
            ),
          ],
        },
        {
          from: cam(31.752, -106.49, 26, 50, 60),
          to: cam(31.764, -106.44, 17, 56, 95),
          borders: ["MEX-USA"],
          marks: [
            mark(same("El Paso"), 31.785, -106.475),
            mark(same("Ciudad Juárez"), 31.725, -106.465, true),
          ],
          lines: [
            line(
              t(
                "Este no se estuvo quieto. La erosión y las crecidas lo fueron empujando hacia el sur.",
                "This one did not stay put. Erosion and floods kept pushing it south.",
              ),
              "chamizal",
            ),
            line(
              t(
                "La crecida de 1864 fue la más famosa. Un trozo de tierra mexicana acabó al norte del agua.",
                "The flood of 1864 was the most famous. A piece of Mexican land ended up north of the water.",
              ),
              "chamizal",
            ),
            line(
              t(
                "Lo llamaban El Chamizal. ¿De quién era ahora?",
                "They called it El Chamizal. Whose was it now?",
              ),
              "chamizal",
            ),
          ],
          fact: fact(
            same("1864"),
            t("La crecida que abrió el pleito", "The flood that started the dispute"),
            "chamizalHistory",
          ),
        },
        {
          from: cam(31.763, -106.455, 15, 45, 95),
          to: cam(31.763, -106.45, 11, 52, 150),
          borders: ["MEX-USA"],
          marks: [
            mark(same("El Chamizal"), 31.7575, -106.452, true),
            mark(t("Isla de Córdova", "Cordova Island"), 31.769, -106.462),
          ],
          lines: [
            line(
              t(
                "En 1899 los dos países cavaron un canal para cortar un meandro. El límite se quedó en el cauce viejo.",
                "In 1899 the two countries dug a channel to cut off a bend. The boundary stayed in the old riverbed.",
              ),
              "chamizal",
            ),
            line(
              t(
                "Así nació la isla de Córdova, un pedazo de México al norte del río.",
                "That is how Cordova Island was born, a piece of Mexico north of the river.",
              ),
              "chamizal",
            ),
            line(
              t(
                "En 1911 un tribunal dio a México, por mayoría, la tierra que estaba al sur del río antes de 1864. Estados Unidos no lo aceptó.",
                "In 1911 a tribunal gave Mexico, by majority, the land that lay south of the river before 1864. The United States did not accept it.",
              ),
              "chamizal",
            ),
          ],
        },
        {
          from: cam(31.76, -106.45, 13, 58, -60),
          to: cam(31.765, -106.46, 24, 48, -20),
          borders: ["MEX-USA"],
          marks: [mark(same("El Chamizal"), 31.7575, -106.452, true)],
          lines: [
            line(
              t(
                "La solución llegó en 1963. Los dos gobiernos acordaron cambiar el río de sitio.",
                "The solution came in 1963. The two governments agreed to move the river.",
              ),
              "chamizalTreaty",
            ),
            line(
              t(
                "México recibió 630 acres, unas 255 hectáreas. Estados Unidos, 193 acres.",
                "Mexico received 630 acres, about 255 hectares. The United States received 193 acres.",
              ),
              "chamizalMove",
            ),
            line(
              t(
                "Casi 5600 vecinos de El Paso tuvieron que mudarse. La frontera se movió, y ellos también.",
                "Almost 5,600 residents of El Paso had to move out. The border moved, and so did they.",
              ),
              "chamizalMove",
            ),
          ],
          fact: fact(
            t("5600", "5,600"),
            t("vecinos de El Paso obligados a mudarse", "El Paso residents forced to move"),
            "chamizalMove",
          ),
        },
      ],
    },
    {
      id: "faisanes",
      title: t("Seis meses tuya, seis meses mía", "Six months yours, six months mine"),
      place: t("Isla de los Faisanes", "Pheasant Island"),
      shots: [
        {
          from: cam(43.3, -1.9, 60, 52, 40),
          to: cam(43.335, -1.79, 20, 60, 60),
          borders: ["ESP-FRA"],
          marks: [mark(same("Hondarribia"), 43.363, -1.791), mark(same("Irún"), 43.338, -1.789, true)],
          lines: [
            line(
              t(
                "Entre Irún y Hendaya, el Bidasoa separa España de Francia.",
                "Between Irún and Hendaye, the River Bidasoa separates Spain from France.",
              ),
              "pheasantsHandover",
            ),
            line(
              t(
                "En medio del río hay una isla que cambia de país dos veces al año.",
                "In the middle of the river is an island that changes country twice a year.",
              ),
              "pheasantsHandover",
            ),
          ],
        },
        {
          from: cam(43.3425, -1.766, 13, 48, 60),
          to: cam(43.3427, -1.7655, 10, 58, 110),
          borders: ["ESP-FRA"],
          marks: [mark(t("Isla de los Faisanes", "Pheasant Island"), 43.3427, -1.7655)],
          lines: [
            line(
              t(
                "Es la isla de los Faisanes. En 1659 se firmó aquí la Paz de los Pirineos.",
                "It is Pheasant Island. In 1659 the Peace of the Pyrenees was signed here.",
              ),
              "pheasantsHandover",
            ),
            line(
              t(
                "Del 1 de febrero al 31 de julio se ocupa España. Del 1 de agosto al 31 de enero, Francia.",
                "From 1 February to 31 July, Spain looks after it. From 1 August to 31 January, France does.",
              ),
              "pheasants",
            ),
            line(
              t(
                "Mide unos doscientos metros de largo y cuarenta de ancho. Y el río se la va comiendo.",
                "It is about two hundred metres long and forty wide. And the river keeps eating it away.",
              ),
              "pheasants",
            ),
          ],
          fact: fact(
            t("6 meses", "6 months"),
            t("dura cada turno en la isla", "is the length of each turn on the island"),
            "pheasants",
          ),
        },
      ],
    },
    {
      id: "mosa",
      title: t("El cadáver que nadie podía recoger", "The body nobody could collect"),
      place: t("El Mosa, entre Bélgica y Países Bajos", "The Meuse, between Belgium and the Netherlands"),
      shots: [
        {
          from: cam(50.95, 5.75, 190, 38, 175),
          to: cam(50.8, 5.69, 48, 52, 190),
          borders: ["BEL-NLD"],
          marks: [mark(same("Maastricht"), 50.85, 5.69), mark(t("Lieja", "Liège"), 50.633, 5.567)],
          lines: [
            line(
              t(
                "Bélgica y los Países Bajos describieron esta frontera del Mosa en un tratado de 1843.",
                "Belgium and the Netherlands described this border along the Meuse in a treaty of 1843.",
              ),
              "meuseLaw",
            ),
            line(
              t(
                "En el siglo XX enderezaron el río para que pasaran mejor los barcos.",
                "In the 20th century they straightened the river so that boats could pass more easily.",
              ),
              "meuseLaw",
            ),
            line(t("El agua se movió. La frontera, no.", "The water moved. The border did not."), "ilal"),
          ],
        },
        {
          from: cam(50.783, 5.7, 17, 50, 200),
          to: cam(50.784, 5.695, 11, 58, 240),
          borders: ["BEL-NLD"],
          marks: [mark(same("Ilal"), 50.785, 5.696)],
          lines: [
            line(
              t(
                "Este recodo, Ilal, seguía siendo belga en la orilla neerlandesa. La policía belga solo podía llegar en barco.",
                "This bend, Ilal, was still Belgian on the Dutch bank. The Belgian police could only get there by boat.",
              ),
              "ilal",
            ),
            line(
              t(
                "En 2012 unos paseantes encontraron allí un cadáver. A los investigadores les costó mucho llegar.",
                "In 2012 some walkers found a body there. Investigators had great trouble reaching it.",
              ),
              "meuseBody",
            ),
            line(
              t(
                "En 2016 los dos países firmaron un canje. Bélgica cedió unas 16 hectáreas y recibió unas 3.",
                "In 2016 the two countries signed a swap. Belgium gave up about 16 hectares and received about 3.",
              ),
              "meuseLaw",
            ),
            line(
              t(
                "El cambio entró en vigor el 1 de enero de 2018.",
                "The change took effect on 1 January 2018.",
              ),
              "ilal",
            ),
          ],
          fact: fact(
            t("16,37 ha", "16.37 ha"),
            t("cedidas por Bélgica, a cambio de 3,09", "given up by Belgium, in exchange for 3.09"),
            "meuseLaw",
          ),
        },
      ],
    },
    {
      id: "theodul",
      title: t("El refugio que cambió de país", "The hut that changed country"),
      place: t("Testa Grigia, junto al Cervino", "Testa Grigia, beside the Matterhorn"),
      shots: [
        {
          from: cam(45.95, 7.7, 70, 58, 200),
          to: cam(45.96, 7.68, 34, 68, 235),
          borders: ["CHE-ITA"],
          marks: [
            mark(t("Cervino", "Matterhorn"), 45.9764, 7.6586),
            mark(same("Testa Grigia"), 45.934, 7.708, true),
          ],
          lines: [
            line(
              t(
                "En la alta montaña, parte del límite entre Suiza e Italia sigue la cresta de los glaciares y de la nieve perpetua.",
                "High in the mountains, part of the boundary between Switzerland and Italy follows the crest of the glaciers and the permanent snow.",
              ),
              "swisstopo",
            ),
            line(
              t(
                "Si el hielo se funde, la cresta se desplaza. Y la frontera va detrás.",
                "If the ice melts, the crest shifts. And the border goes with it.",
              ),
              "swisstopo",
            ),
          ],
        },
        {
          from: cam(45.936, 7.71, 20, 62, 150),
          to: cam(45.935, 7.708, 13, 70, 190),
          borders: ["CHE-ITA"],
          marks: [mark(t("Testa Grigia · 3480 m", "Testa Grigia · 3,480 m"), 45.934, 7.708)],
          lines: [
            line(
              t(
                "Junto a Testa Grigia, los italianos construyeron un refugio en 1984.",
                "Next to Testa Grigia, the Italians built a mountain hut in 1984.",
              ),
              "theodul",
            ),
            line(
              t(
                "Entre 1973 y 2010 el glaciar perdió casi una cuarta parte de su masa. En 2022, dos tercios del refugio estaban ya, técnicamente, en Suiza.",
                "Between 1973 and 2010 the glacier lost almost a quarter of its mass. By 2022, two thirds of the hut were, technically, in Switzerland.",
              ),
              "theodul",
            ),
            line(
              t(
                "En mayo de 2023, una comisión de los dos países acordó una línea nueva para esta zona.",
                "In May 2023, a commission from both countries agreed on a new line for this area.",
              ),
              "swisstopo",
            ),
            line(
              t(
                "Suiza aprobó firmarla en 2024. En la última nota oficial que hemos podido leer, el trámite italiano seguía abierto.",
                "Switzerland approved signing it in 2024. In the latest official note we could read, the Italian side was still pending.",
              ),
              "swisstopo",
            ),
          ],
          fact: fact(
            same("2/3"),
            t(
              "del refugio, en Suiza según la cresta de 2022",
              "of the hut, in Switzerland by the 2022 crest",
            ),
            "theodul",
          ),
        },
      ],
    },
    {
      id: "similaun",
      title: t("La línea que aprende a moverse", "The line that learns to move"),
      place: t("Similaun, Alpes de Ötztal", "Similaun, Ötztal Alps"),
      shots: [
        {
          from: cam(46.75, 10.87, 46, 58, 20),
          to: cam(46.765, 10.875, 22, 68, -15),
          borders: ["AUT-ITA"],
          marks: [
            mark(same("Similaun"), 46.7637, 10.8806),
            mark(t("Donde apareció Ötzi", "Where Ötzi was found"), 46.7789, 10.8397),
          ],
          lines: [
            line(
              t(
                "Aquí apareció en 1991 Ötzi, el hombre de los hielos.",
                "Ötzi, the Iceman, was found here in 1991.",
              ),
              "otzi",
            ),
            line(
              t(
                "Para saber de qué país era, hubo que volver a medir la frontera. Estaba en Italia, por unos noventa metros.",
                "To know which country he belonged to, the border had to be measured again. He was in Italy, by some ninety metres.",
              ),
              "otzi",
            ),
          ],
          fact: fact(
            same("≈ 90 m"),
            t("dentro de Italia, según la nueva medición", "inside Italy, by the new measurement"),
            "otzi",
          ),
        },
        {
          from: cam(46.78, 10.86, 26, 66, 70),
          to: cam(46.8, 10.9, 60, 58, 30),
          borders: ["AUT-ITA"],
          marks: [mark(same("Similaun"), 46.7637, 10.8806)],
          lines: [
            line(
              t(
                "En 2006, Italia y Austria hicieron algo muy raro. Acordaron una frontera móvil.",
                "In 2006, Italy and Austria did something very unusual. They agreed on a moving border.",
              ),
              "limes",
            ),
            line(
              t(
                "Cuando el hielo cambia, los técnicos miden otra vez y corrigen el mapa.",
                "When the ice changes, the surveyors measure again and correct the map.",
              ),
              "limes",
            ),
          ],
        },
        {
          from: cam(46, 8, 3400, 30),
          to: cam(38, -8, 15000),
          lines: [
            line(
              t(
                "Una frontera parece una cosa, como un muro o una zanja.",
                "A border looks like a thing, like a wall or a ditch.",
              ),
              "orbe",
            ),
            line(
              t(
                "Pero es más bien una promesa entre vecinos. Y a veces hay que volver a escribirla.",
                "But it is more of a promise between neighbours. And sometimes it has to be written again.",
              ),
              "orbe",
            ),
          ],
        },
      ],
    },
  ],
}
