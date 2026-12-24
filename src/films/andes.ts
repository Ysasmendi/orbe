import { same, t } from "../i18n.ts"
import type { Film } from "./model.ts"
import { at, cam, fact, line, mark } from "./model.ts"

export const andes: Film = {
  id: "la-linea-de-las-cumbres",
  title: t("La línea de las cumbres", "The line of the summits"),
  subtitle: t(
    "Chile y Argentina, una frase de 1881 y un siglo de discusiones",
    "Chile and Argentina, one sentence from 1881 and a century of arguments",
  ),
  intro: t(
    "Una frase quiso resolver más de 5000 kilómetros de cordillera. Funcionó hasta que las montañas y los ríos dejaron de estar de acuerdo.",
    "One sentence tried to settle more than 5,000 kilometres of mountains. It worked until the mountains and the rivers stopped agreeing.",
  ),
  pairs: ["ARG-CHL"],
  chapters: [
    {
      id: "frase",
      title: t("Una frase para una cordillera", "One sentence for a mountain range"),
      place: t("Los Andes", "The Andes"),
      shots: [
        {
          from: cam(-30, -66, 11500, 8),
          to: cam(-33, -69, 7600, 24),
          borders: ["ARG-CHL"],
          lines: [
            line(
              t(
                "Chile y Argentina comparten la tercera frontera más larga del mundo, unos 5300 kilómetros.",
                "Chile and Argentina share the third longest border in the world, about 5,300 kilometres.",
              ),
              "andesLength",
            ),
            line(
              t(
                "Empieza en la Puna, a más de cuatro mil metros, y termina entre canales e islas.",
                "It starts in the Puna, more than four thousand metres up, and ends among channels and islands.",
              ),
              "orbe",
            ),
          ],
          fact: fact(
            t("5308 km", "5,308 km"),
            t("de frontera, según el recuento más citado", "of border, by the most quoted count"),
            "andesLength",
          ),
        },
        {
          from: cam(-24, -69.5, 2400, 44, 170),
          to: cam(-31, -71, 2100, 48, 175),
          reveal: { pair: "ARG-CHL", from: at(-22.82, -67.18), to: at(-36, -70.4) },
          lines: [
            line(
              t("En 1881 la resumieron en una frase.", "In 1881 they summed it up in one sentence."),
              "treaty1881",
            ),
            line(
              t(
                "La línea iría por las cumbres más elevadas que dividen las aguas.",
                "The line would follow the highest summits that divide the waters.",
              ),
              "treaty1881",
            ),
            line(
              t(
                "Quien escribió eso imaginaba una sola cresta, con un país a cada lado, como un tejado.",
                "Whoever wrote that pictured a single ridge, with a country on each side, like a roof.",
              ),
              "orbe",
            ),
          ],
        },
      ],
    },
    {
      id: "tejado",
      title: t("Donde el tejado existe", "Where the roof exists"),
      place: t("Ojos del Salado y Aconcagua", "Ojos del Salado and Aconcagua"),
      shots: [
        {
          from: cam(-27.2, -68.45, 95, 60, 300),
          to: cam(-27.12, -68.54, 38, 68, 335),
          borders: ["ARG-CHL"],
          marks: [mark(t("Ojos del Salado · 6893 m", "Ojos del Salado · 6,893 m"), -27.1092, -68.5414)],
          lines: [
            line(
              t(
                "Aquí la frase funciona. Este es Ojos del Salado, el volcán más alto del mundo.",
                "Here the sentence works. This is Ojos del Salado, the highest volcano in the world.",
              ),
              "ojos",
            ),
            line(
              t(
                "La frontera pasa por la misma cumbre, a 6893 metros.",
                "The border runs over the very summit, at 6,893 metres.",
              ),
              "ojos",
            ),
          ],
          fact: fact(
            t("6893 m", "6,893 m"),
            t("La línea cruza la cumbre", "The line crosses the summit"),
            "ojos",
          ),
        },
        {
          from: cam(-32.72, -69.95, 80, 60, 330),
          to: cam(-32.68, -70.05, 46, 67, 300),
          borders: ["ARG-CHL"],
          marks: [mark(same("Aconcagua"), -32.6532, -70.0109)],
          lines: [
            line(
              t(
                "Pero el techo de América, el Aconcagua, se queda fuera. Está en la provincia argentina de Mendoza.",
                "But the roof of the Americas, Aconcagua, is left out. It stands in the Argentine province of Mendoza.",
              ),
              "aconcagua",
            ),
            line(
              t(
                "Mira la línea. Pasa al oeste de la montaña, por una cresta más baja.",
                "Look at the line. It passes west of the mountain, along a lower ridge.",
              ),
              "orbe",
            ),
            line(
              t(
                "La cumbre más alta y la que reparte el agua no siempre son la misma. Ahí empieza el problema.",
                "The highest summit and the one that parts the waters are not always the same. That is where the trouble starts.",
              ),
              "orbe",
            ),
          ],
        },
      ],
    },
    {
      id: "patagonia",
      title: t("Los ríos que atraviesan la montaña", "The rivers that cut through the mountains"),
      place: same("Patagonia"),
      shots: [
        {
          from: cam(-41, -70.5, 900, 42, 200),
          to: cam(-44.5, -71.6, 620, 50, 190),
          borders: ["ARG-CHL"],
          marks: [
            mark(same("Trevelin"), -43.09, -71.46),
            mark(t("Río Palena", "River Palena"), -43.7, -72.4, true),
          ],
          lines: [
            line(t("En la Patagonia el tejado se rompe.", "In Patagonia the roof breaks."), "orbe"),
            line(
              t(
                "Ríos como el Futaleufú o el Palena nacen al este, cruzan la cordillera y acaban en el lado chileno.",
                "Rivers such as the Futaleufú and the Palena rise in the east, cross the mountains and end up on the Chilean side.",
              ),
              "award1902",
            ),
            line(
              t(
                "Argentina se fijaba en las cumbres nevadas. Chile, en la divisoria de las aguas.",
                "Argentina looked to the snowy summits. Chile, to the line that parts the waters.",
              ),
              "andes1902",
            ),
            line(
              t(
                "Entre una lectura y otra cabían valles enteros.",
                "Whole valleys lay between one reading and the other.",
              ),
              "andes1902",
            ),
          ],
        },
        {
          from: cam(-43.15, -71.45, 60, 55, 270),
          to: cam(-43.1, -71.55, 34, 62, 300),
          borders: ["ARG-CHL"],
          marks: [mark(same("Trevelin"), -43.09, -71.46)],
          lines: [
            line(
              t(
                "Pidieron ayuda al rey del Reino Unido. Su comisionado, Thomas Holdich, vino a ver los valles.",
                "They asked the King of the United Kingdom for help. His commissioner, Thomas Holdich, came to see the valleys.",
              ),
              "andes1902",
            ),
            line(
              t(
                "El 30 de abril de 1902 escuchó a los vecinos de este, el valle 16 de Octubre.",
                "On 30 April 1902 he listened to the people of this one, the 16 de Octubre valley.",
              ),
              "andes1902",
            ),
            line(
              t(
                "Hoy se recuerda como un plebiscito. La crónica que hemos leído habla de escuchar opiniones, no de contar votos.",
                "Today it is remembered as a plebiscite. The account we have read speaks of hearing opinions, not of counting votes.",
              ),
              "trevelin",
            ),
          ],
          fact: fact(
            same("1902"),
            t("Un árbitro visita los valles", "An arbitrator visits the valleys"),
            "andes1902",
          ),
        },
        {
          from: cam(-46.2, -71.2, 420, 48, 215),
          to: cam(-48.3, -72.2, 300, 54, 205),
          borders: ["ARG-CHL"],
          marks: [
            mark(t("Lago Buenos Aires / General Carrera", "Lake Buenos Aires / General Carrera"), -46.5, -72),
            mark(t("Lago San Martín / O’Higgins", "Lake San Martín / O’Higgins"), -48.85, -72.55),
          ],
          lines: [
            line(
              t(
                "El laudo llegó el 20 de noviembre de 1902. No dio la razón completa a nadie.",
                "The award came on 20 November 1902. It did not fully side with anyone.",
              ),
              "award1902",
            ),
            line(
              t(
                "El valle quedó en Argentina. Y la línea partió cuatro lagos, desde el General Paz hasta el San Martín.",
                "The valley stayed in Argentina. And the line split four lakes, from General Paz to San Martín.",
              ),
              "award1902",
            ),
            line(
              t(
                "Por eso algunos lagos tienen dos nombres, uno en cada orilla.",
                "That is why some lakes have two names, one on each shore.",
              ),
              "andes1902",
            ),
          ],
          fact: fact(t("4 lagos", "4 lakes"), t("partidos por el laudo", "split by the award"), "award1902"),
        },
      ],
    },
    {
      id: "cristo",
      title: t("Siete metros de bronce", "Seven metres of bronze"),
      place: t("Paso de Uspallata", "Uspallata Pass"),
      shots: [
        {
          from: cam(-32.86, -70.03, 48, 60, 300),
          to: cam(-32.826, -70.07, 16, 70, 340),
          borders: ["ARG-CHL"],
          marks: [mark(t("Cristo Redentor · 3832 m", "Christ the Redeemer · 3,832 m"), -32.8249, -70.0709)],
          lines: [
            line(
              t(
                "Volvamos al norte. El 13 de marzo de 1904 se inauguró aquí una estatua para celebrar la paz.",
                "Back to the north. On 13 March 1904 a statue was unveiled here to celebrate peace.",
              ),
              "christ",
            ),
            line(
              t(
                "Un Cristo de bronce de siete metros, justo en la frontera, a 3832 metros de altura.",
                "A bronze Christ seven metres tall, right on the border, 3,832 metres up.",
              ),
              "christ",
            ),
            line(
              t(
                "Suele contarse que se fundió con cañones. Algunos historiadores lo dudan.",
                "It is often said to have been cast from cannons. Some historians doubt it.",
              ),
              "christ",
            ),
            line(
              t(
                "La paz era de verdad. Pero en el sur quedaban huecos en el mapa.",
                "The peace was real. But in the south there were still gaps in the map.",
              ),
              "orbe",
            ),
          ],
          fact: fact(
            t("3832 m", "3,832 m"),
            t("Una estatua sobre la línea", "A statue on the line"),
            "christ",
          ),
        },
      ],
    },
    {
      id: "hielo",
      title: t("El hueco en el hielo", "The gap in the ice"),
      place: t("Fitz Roy y Campo de Hielo Sur", "Fitz Roy and the Southern Patagonian Ice Field"),
      shots: [
        {
          from: cam(-49.1, -72.7, 95, 58, 230),
          to: cam(-49.12, -72.93, 60, 62, 215),
          borders: ["ARG-CHL"],
          marks: [
            mark(same("Lago del Desierto"), -49.04, -72.88),
            mark(same("Fitz Roy"), -49.2713, -73.0432),
          ],
          lines: [
            line(
              t(
                "Junto al lago del Desierto se discutían 481 kilómetros cuadrados. En 1965 un tiroteo mató a un teniente chileno.",
                "By Lago del Desierto, 481 square kilometres were in dispute. In 1965 a shooting killed a Chilean lieutenant.",
              ),
              "desierto",
            ),
            line(
              t(
                "En 1994 un tribunal internacional dio la zona a Argentina.",
                "In 1994 an international tribunal gave the area to Argentina.",
              ),
              "desierto",
            ),
          ],
          fact: fact(
            same("481 km²"),
            t("resueltos por un tribunal en 1994", "settled by a tribunal in 1994"),
            "desierto",
          ),
        },
        {
          from: cam(-49.4, -73.2, 120, 55, 200),
          to: cam(-49.65, -73.4, 90, 60, 180),
          marks: [
            mark(same("Fitz Roy"), -49.2713, -73.0432),
            mark(same("Cerro Murallón"), -49.79, -73.43, true),
          ],
          lines: [
            line(
              t(
                "Más al sur, la cordillera desaparece bajo el hielo. Y aquí falta la línea.",
                "Further south, the mountains vanish under the ice. And here the line is missing.",
              ),
              "orbe",
            ),
            line(
              t(
                "En 1998 acordaron hacer un mapa detallado entre el Fitz Roy y el cerro Murallón, antes de marcar el límite en el terreno.",
                "In 1998 they agreed to make a detailed map between Fitz Roy and Cerro Murallón, before marking the boundary on the ground.",
              ),
              "ice1998",
            ),
            line(
              t(
                "En diciembre de 2026 ese tramo seguía pendiente.",
                "In December 2026 that stretch was still pending.",
              ),
              "ice2026",
            ),
            line(
              t(
                "La línea que dibuja Orbe en este hielo es solo orientativa.",
                "The line that Orbe draws on this ice is only a rough guide.",
              ),
              "orbe",
            ),
          ],
          fact: fact(
            same("1998"),
            t("El acuerdo que sigue sin cerrar el mapa", "The agreement that has still not closed the map"),
            "ice2026",
          ),
        },
      ],
    },
    {
      id: "beagle",
      title: t("Tres islas y una guerra que no fue", "Three islands and a war that never was"),
      place: t("Canal Beagle", "Beagle Channel"),
      shots: [
        {
          from: cam(-54.4, -68.8, 420, 42, 160),
          to: cam(-54.95, -67.4, 190, 52, 130),
          borders: ["ARG-CHL"],
          marks: [
            mark(same("Picton"), -55.03, -66.95),
            mark(same("Nueva"), -55.23, -66.55, true),
            mark(same("Lennox"), -55.29, -66.9, true),
            mark(same("Ushuaia"), -54.8, -68.3),
          ],
          lines: [
            line(
              t(
                "Donde se acaba la cordillera hay tres islas pequeñas, Picton, Nueva y Lennox.",
                "Where the mountains end there are three small islands, Picton, Nueva and Lennox.",
              ),
              "beagle",
            ),
            line(
              t(
                "En 1977 un laudo se las dio a Chile. Argentina lo declaró nulo.",
                "In 1977 an award gave them to Chile. Argentina declared it void.",
              ),
              "beagle",
            ),
            line(
              t(
                "En diciembre de 1978 las dos flotas salieron hacia el sur. Los dos países se preparaban para la guerra.",
                "In December 1978 the two fleets sailed south. Both countries were preparing for war.",
              ),
              "beagle",
            ),
          ],
          fact: fact(
            same("1978"),
            t("Dos países a punto de combatir", "Two countries on the brink of fighting"),
            "beagle",
          ),
        },
        {
          from: cam(-55.1, -66.9, 130, 55, 100),
          to: cam(-55.15, -66.7, 100, 60, 60),
          borders: ["ARG-CHL"],
          marks: [
            mark(same("Picton"), -55.03, -66.95),
            mark(same("Nueva"), -55.23, -66.55, true),
            mark(same("Lennox"), -55.29, -66.9, true),
          ],
          lines: [
            line(
              t(
                "Entonces el papa Juan Pablo II se ofreció a mediar. Su enviado llegó a Buenos Aires antes de acabar el año.",
                "Then Pope John Paul II offered to mediate. His envoy reached Buenos Aires before the year was out.",
              ),
              "mediation",
            ),
            line(
              t(
                "El tratado se firmó en el Vaticano el 29 de noviembre de 1984.",
                "The treaty was signed in the Vatican on 29 November 1984.",
              ),
              "peace1984",
            ),
            line(
              t(
                "Las islas quedaron para Chile y la mayor parte de los derechos sobre el mar, para Argentina.",
                "The islands went to Chile, and most of the rights over the sea to Argentina.",
              ),
              "beagle",
            ),
          ],
          fact: fact(
            t("29 nov. 1984", "29 Nov 1984"),
            t("Tratado de Paz y Amistad", "Treaty of Peace and Friendship"),
            "peace1984",
          ),
        },
        {
          from: cam(-50, -71, 2600, 44, 0),
          to: cam(-34, -69, 9500, 10, 0),
          borders: ["ARG-CHL"],
          lines: [
            line(
              t(
                "Una frase corta costó un siglo de mapas, jueces, viajes y sustos.",
                "One short sentence cost a century of maps, judges, journeys and scares.",
              ),
              "orbe",
            ),
            line(
              t(
                "Las montañas estaban ahí. Lo difícil era ponerse de acuerdo en cómo leerlas.",
                "The mountains were there. The hard part was agreeing on how to read them.",
              ),
              "orbe",
            ),
          ],
        },
      ],
    },
  ],
}
