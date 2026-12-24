import { same, t } from "../i18n.ts"
import type { Film } from "./model.ts"
import { at, cam, fact, line, mark } from "./model.ts"

export const himalaya: Film = {
  id: "el-techo-partido",
  title: t("El techo partido", "The divided roof"),
  subtitle: t(
    "Del Everest al Wakhan por las fronteras más altas",
    "From Everest to the Wakhan along the highest borders",
  ),
  intro: t(
    "Una cumbre compartida, una línea que un país no reconoce, un glaciar con soldados y un pasillo inventado entre dos imperios.",
    "A shared summit, a line that one country does not recognise, a glacier with soldiers and a corridor invented between two empires.",
  ),
  pairs: ["CHN-NPL", "CHN-IND", "CHN-PAK", "IND-PAK", "AFG-CHN", "AFG-TJK"],
  chapters: [
    {
      id: "everest",
      title: t("La cumbre de los dos", "The summit that belongs to both"),
      place: same("Everest"),
      shots: [
        {
          from: cam(24, 80, 9000, 14),
          to: cam(27.5, 86, 3000, 38),
          borders: ["CHN-NPL"],
          lines: [
            line(
              t(
                "Las montañas más altas del planeta también tienen dueño. A veces, más de uno.",
                "The highest mountains on the planet have owners too. Sometimes, more than one.",
              ),
              "orbe",
            ),
            line(
              t(
                "Vamos a recorrerlas de este a oeste, con una parada antes en la más famosa.",
                "We will travel along them from east to west, with a stop first at the most famous.",
              ),
              "orbe",
            ),
          ],
        },
        {
          from: cam(27.95, 86.92, 42, 62, 15),
          to: cam(27.985, 86.925, 20, 72, 50),
          borders: ["CHN-NPL"],
          marks: [
            mark(t("Everest · 8848,86 m", "Everest · 8,848.86 m"), 27.9881, 86.925),
            mark(same("Lhotse"), 27.9617, 86.933, true),
          ],
          lines: [
            line(
              t(
                "En 1961, China y Nepal firmaron un tratado que lleva la línea por el Everest.",
                "In 1961, China and Nepal signed a treaty that takes the line over Everest.",
              ),
              "everestTreaty",
            ),
            line(
              t(
                "Si estás en la cumbre, tienes un país a cada lado.",
                "If you stand on the summit, you have a country on each side.",
              ),
              "orbe",
            ),
            line(
              t(
                "En 2020 anunciaron juntos una altura nueva, 8848,86 metros. Hasta la medida se comparte.",
                "In 2020 they announced a new height together, 8,848.86 metres. Even the measurement is shared.",
              ),
              "everestHeight",
            ),
          ],
          fact: fact(
            t("8848,86 m", "8,848.86 m"),
            t("La altura anunciada por los dos países", "The height announced by both countries"),
            "everestHeight",
          ),
        },
      ],
    },
    {
      id: "mcmahon",
      title: t("Una línea roja de 1914", "A red line from 1914"),
      place: t("Himalaya oriental", "Eastern Himalaya"),
      shots: [
        {
          from: cam(26, 92.5, 1300, 40, 0),
          to: cam(27.2, 94.2, 900, 48, 10),
          reveal: { pair: "CHN-IND", from: at(27.76, 91.7), to: at(28.3, 97.3) },
          marks: [mark(same("Tawang"), 27.586, 91.859, true)],
          lines: [
            line(
              t(
                "Al este, la frontera entre India y China nació en un mapa de 1914.",
                "In the east, the border between India and China was born on a map from 1914.",
              ),
              "mcmahon",
            ),
            line(
              t(
                "Británicos y tibetanos se cruzaron en Delhi mapas y notas con una línea roja de unos 890 kilómetros.",
                "In Delhi, the British and the Tibetans exchanged maps and notes with a red line some 890 kilometres long.",
              ),
              "mcmahon",
            ),
            line(
              t(
                "Seguía sobre todo la cresta del Himalaya. Se la conoce como línea McMahon.",
                "It mostly followed the crest of the Himalaya. It is known as the McMahon Line.",
              ),
              "mcmahon",
            ),
          ],
          fact: fact(same("890 km"), t("de línea roja sobre un mapa", "of red line on a map"), "mcmahon"),
        },
        {
          from: cam(27.65, 91.95, 85, 56, 350),
          to: cam(27.655, 91.9, 50, 62, 20),
          borders: ["CHN-IND"],
          marks: [mark(same("Tawang"), 27.586, 91.859, true)],
          lines: [
            line(
              t(
                "Parte del terreno estaba sin explorar. Un mapa anterior avisa de un tramo «dudoso» que nadie había visto.",
                "Part of the land was unexplored. An earlier map warns of a “doubtful” stretch that nobody had seen.",
              ),
              "mcmahonMaps",
            ),
            line(
              t(
                "China nunca la aceptó. Dice que Tíbet no podía firmar tratados por su cuenta.",
                "China never accepted it. It says that Tibet could not sign treaties on its own.",
              ),
              "mcmahon",
            ),
            line(
              t(
                "En octubre de 1962 su ejército la cruzó, avanzó y después se retiró.",
                "In October 1962 its army crossed the line, advanced and then withdrew.",
              ),
              "mcmahon",
            ),
            line(
              t(
                "Hoy India administra la zona como Arunachal Pradesh. China la reclama como Tíbet del Sur.",
                "Today India administers the area as Arunachal Pradesh. China claims it as South Tibet.",
              ),
              "mcmahon",
            ),
          ],
        },
      ],
    },
    {
      id: "control",
      title: t("Patrullar sin frontera", "Patrolling without a border"),
      place: same("Ladakh"),
      shots: [
        {
          from: cam(33.2, 79.5, 700, 44, 330),
          to: cam(34.5, 78.4, 330, 52, 340),
          borders: ["CHN-IND"],
          marks: [
            mark(t("Valle de Galwan", "Galwan Valley"), 34.76, 78.22),
            mark(same("Aksai Chin"), 35.1, 79.6),
          ],
          lines: [
            line(
              t(
                "En el extremo oeste, India y China ni siquiera tienen una frontera acordada.",
                "At the western end, India and China do not even have an agreed border.",
              ),
              "lac",
            ),
            line(
              t(
                "Tienen una línea de control de unos 3488 kilómetros. China cree que es bastante más corta.",
                "They have a line of control about 3,488 kilometres long. China believes it is a good deal shorter.",
              ),
              "lac",
            ),
            line(
              t(
                "En 2020 un choque en Ladakh mató al menos a 20 soldados indios y 4 chinos.",
                "In 2020 a clash in Ladakh killed at least 20 Indian and 4 Chinese soldiers.",
              ),
              "lac",
            ),
            line(
              t(
                "En octubre de 2024 se pusieron de acuerdo sobre las patrullas. No sobre la línea.",
                "In October 2024 they agreed on the patrols. Not on the line.",
              ),
              "lac",
            ),
          ],
          fact: fact(
            t("3488 km", "3,488 km"),
            t("de línea de control, según India", "of line of control, according to India"),
            "lac",
          ),
        },
      ],
    },
    {
      id: "k2",
      title: t("Provisional desde 1963", "Provisional since 1963"),
      place: t("K2, Karakórum", "K2, Karakoram"),
      shots: [
        {
          from: cam(35.8, 76.4, 60, 60, 20),
          to: cam(35.87, 76.5, 26, 70, 45),
          borders: ["CHN-PAK"],
          marks: [mark(same("K2"), 35.8808, 76.5133), mark(same("Gasherbrum I"), 35.7244, 76.6964, true)],
          lines: [
            line(
              t(
                "Este es el K2, la segunda montaña más alta. En 1963 China y Pakistán llevaron la línea hasta su cumbre.",
                "This is K2, the second highest mountain. In 1963 China and Pakistan took the line up to its summit.",
              ),
              "k2",
            ),
            line(
              t(
                "El propio acuerdo dice que habrá que negociar otro cuando se resuelva la disputa por Cachemira.",
                "The agreement itself says another one must be negotiated once the Kashmir dispute is settled.",
              ),
              "k2",
            ),
            line(
              t(
                "India protestó ante Naciones Unidas dieciséis días después. Considera suya esa tierra.",
                "India protested to the United Nations sixteen days later. It considers that land its own.",
              ),
              "k2Protest",
            ),
            line(
              t(
                "Lo provisional sigue en vigor más de sesenta años después.",
                "The provisional line is still in force more than sixty years later.",
              ),
              "orbe",
            ),
          ],
          fact: fact(
            t("2 mar. 1963", "2 Mar 1963"),
            t("Un acuerdo pendiente de otro acuerdo", "An agreement waiting for another agreement"),
            "k2",
          ),
        },
      ],
    },
    {
      id: "siachen",
      title: t("Hacia el norte, hasta los glaciares", "Thence north to the glaciers"),
      place: t("Glaciar de Siachen", "Siachen Glacier"),
      shots: [
        {
          from: cam(34.9, 76.9, 150, 48, 5),
          to: cam(35.2, 76.95, 95, 56, 0),
          borders: ["IND-PAK"],
          tracks: [
            [
              [77.0083, 35.0083],
              [77.0083, 35.25],
              [77.0083, 35.5],
            ],
          ],
          marks: [
            mark(t("Punto NJ9842", "Point NJ9842"), 35.0083, 77.0083, true),
            mark(t("Glaciar de Siachen", "Siachen Glacier"), 35.45, 77.08),
          ],
          lines: [
            line(
              t(
                "En 1949, India y Pakistán dibujaron su línea de alto el fuego hasta un punto llamado NJ9842.",
                "In 1949, India and Pakistan drew their ceasefire line as far as a point called NJ9842.",
              ),
              "siachen",
            ),
            line(
              t(
                "Desde ahí, el texto solo decía que seguía «hacia el norte, hasta los glaciares».",
                "From there, the text only said that it went on “thence north to the glaciers”.",
              ),
              "siachen",
            ),
            line(
              t(
                "¿Qué norte? ¿Qué glaciares? Nadie lo aclaró.",
                "Which north? Which glaciers? Nobody made it clear.",
              ),
              "siachen",
            ),
          ],
          fact: fact(
            same("NJ9842"),
            t("El punto donde se acabó el dibujo", "The point where the drawing stopped"),
            "siachen",
          ),
        },
        {
          from: cam(35.4, 77.0, 62, 58, 330),
          to: cam(35.45, 77.03, 42, 64, 300),
          marks: [mark(t("Glaciar de Siachen", "Siachen Glacier"), 35.45, 77.08)],
          lines: [
            line(
              t(
                "En abril de 1984 India ocupó los pasos que dominan el glaciar. Pakistán respondió.",
                "In April 1984 India occupied the passes that overlook the glacier. Pakistan responded.",
              ),
              "siachen",
            ),
            line(
              t(
                "Hay puestos militares por encima de los seis mil metros.",
                "There are military posts more than six thousand metres up.",
              ),
              "siachen",
            ),
            line(
              t(
                "Las cifras de muertos no coinciden, pero la mayoría murió por el frío, la altura y las avalanchas.",
                "The death tolls do not agree, but most died from the cold, the altitude and avalanches.",
              ),
              "siachen",
            ),
            line(
              t(
                "En 2012, una sola avalancha mató a 129 soldados y 11 civiles pakistaníes.",
                "In 2012, a single avalanche killed 129 Pakistani soldiers and 11 civilians.",
              ),
              "siachenWar",
            ),
            line(
              t(
                "Desde 2003 hay un alto el fuego. Ningún ejército se ha ido.",
                "There has been a ceasefire since 2003. Neither army has left.",
              ),
              "siachenWar",
            ),
          ],
          fact: fact(
            t("> 6000 m", "> 6,000 m"),
            t("la altura de algunos puestos", "the height of some posts"),
            "siachen",
          ),
        },
      ],
    },
    {
      id: "wakhan",
      title: t("El pasillo entre dos imperios", "The corridor between two empires"),
      place: t("Corredor de Wakhan", "Wakhan Corridor"),
      shots: [
        {
          from: cam(36.6, 71.2, 560, 46, 70),
          to: cam(37, 73.2, 330, 54, 75),
          borders: ["AFG-TJK", "AFG-PAK", "AFG-CHN"],
          marks: [mark(t("Corredor de Wakhan", "Wakhan Corridor"), 37, 73.2)],
          lines: [
            line(
              t(
                "Mira esta forma tan rara. Es Afganistán estirando un dedo hacia China.",
                "Look at this strange shape. It is Afghanistan stretching out a finger towards China.",
              ),
              "orbe",
            ),
            line(
              t(
                "Mide unos 350 kilómetros de largo. En algunas partes, solo 13 de ancho.",
                "It is about 350 kilometres long. In some places, only 13 wide.",
              ),
              "wakhan",
            ),
            line(
              t(
                "Lo perfilaron acuerdos de 1893 y 1895, para que el Imperio ruso y el británico no se tocaran.",
                "Agreements in 1893 and 1895 shaped it, so that the Russian and British empires would not touch.",
              ),
              "wakhan",
            ),
          ],
          fact: fact(
            same("13 km"),
            t("de ancho en su parte más estrecha", "wide at its narrowest"),
            "wakhan",
          ),
        },
        {
          from: cam(37.05, 74.3, 60, 58, 80),
          to: cam(37.08, 74.45, 30, 66, 95),
          borders: ["AFG-CHN"],
          marks: [mark(t("Paso de Wakhjir · 4923 m", "Wakhjir Pass · 4,923 m"), 37.0869, 74.4847)],
          lines: [
            line(
              t(
                "Al final hay un paso a 4923 metros, el de Wakhjir. Al otro lado está China.",
                "At the end there is a pass at 4,923 metres, Wakhjir. On the other side is China.",
              ),
              "wakhjir",
            ),
            line(
              t(
                "Quien lo cruce hacia el este debe adelantar el reloj tres horas y media de golpe.",
                "Anyone who crosses it heading east must put their watch forward three and a half hours at once.",
              ),
              "wakhjir",
            ),
          ],
          fact: fact(
            same("+3 h 30 min"),
            t("al cruzar de Afganistán a China", "when crossing from Afghanistan to China"),
            "wakhjir",
          ),
        },
        {
          from: cam(35, 78, 3400, 40, 20),
          to: cam(30, 82, 9000, 14),
          borders: ["CHN-NPL", "CHN-IND", "CHN-PAK", "AFG-CHN"],
          lines: [
            line(
              t(
                "Los dos imperios ya no existen. El pasillo sigue ahí.",
                "The two empires no longer exist. The corridor is still there.",
              ),
              "orbe",
            ),
            line(
              t(
                "Las montañas parecen eternas. Las razones para partirlas casi nunca lo son.",
                "Mountains seem eternal. The reasons for dividing them hardly ever are.",
              ),
              "orbe",
            ),
          ],
        },
      ],
    },
  ],
}
