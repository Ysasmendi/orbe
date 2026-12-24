import { same, t } from "../i18n.ts"
import type { Film } from "./model.ts"
import { cam, fact, line, mark } from "./model.ts"

export const pieces: Film = {
  id: "un-pais-dentro-de-otro",
  title: t("Un país dentro de otro", "One country inside another"),
  subtitle: t(
    "Villas rodeadas, puertas que deciden y peñascos partidos",
    "Surrounded towns, doors that decide and divided rocks",
  ),
  intro: t(
    "Una palabra salvó una villa, una puerta elige los impuestos y un faro obligó a torcer la frontera.",
    "One word saved a town, a door chooses the taxes and a lighthouse forced a border to bend.",
  ),
  pairs: ["ESP-FRA", "BEL-NLD", "BGD-IND", "FIN-SWE", "CAN-GRL"],
  chapters: [
    {
      id: "llivia",
      title: t("La palabra que salvó una villa", "The word that saved a town"),
      place: same("Llívia"),
      shots: [
        {
          from: cam(41, 0, 4200, 26),
          to: cam(42.2, 1.6, 900, 42, 5),
          borders: ["ESP-FRA"],
          lines: [
            line(
              t(
                "En los mapas del colegio, un país es una sola mancha de color.",
                "On school maps, a country is a single patch of colour.",
              ),
              "orbe",
            ),
            line(
              t(
                "De cerca, algunos tienen trozos sueltos dentro del vecino.",
                "Up close, some have loose pieces inside their neighbour.",
              ),
              "orbe",
            ),
          ],
        },
        {
          from: cam(42.44, 1.96, 38, 52, 350),
          to: cam(42.46, 1.98, 20, 60, 30),
          borders: ["ESP-FRA"],
          marks: [mark(same("Llívia"), 42.4645, 1.9806)],
          lines: [
            line(
              t(
                "Esto es España, pero todo lo que la rodea es Francia.",
                "This is Spain, but everything around it is France.",
              ),
              "llivia",
            ),
            line(
              t(
                "En 1660, España tuvo que entregar 33 pueblos de la Cerdaña.",
                "In 1660, Spain had to hand over 33 villages in Cerdanya.",
              ),
              "llivia",
            ),
            line(
              t(
                "Los negociadores españoles tenían una carta guardada. Carlos I había dado a Llívia el título de villa en 1528.",
                "The Spanish negotiators had a card up their sleeve. Charles I had given Llívia the title of town in 1528.",
              ),
              "llivia",
            ),
            line(
              t(
                "Una villa no es un pueblo, dijeron. Y Llívia se quedó.",
                "A town is not a village, they said. And Llívia stayed.",
              ),
              "llivia",
            ),
          ],
          fact: fact(
            t("33 pueblos", "33 villages"),
            t("pasaron a Francia. Una villa, no", "went to France. One town did not"),
            "llivia",
          ),
        },
      ],
    },
    {
      id: "baarle",
      title: t("La puerta que decide el país", "The door that decides the country"),
      place: t("Baarle, Bélgica y Países Bajos", "Baarle, Belgium and the Netherlands"),
      shots: [
        {
          from: cam(51.35, 4.8, 120, 44, 20),
          to: cam(51.43, 4.92, 34, 48, 10),
          borders: ["BEL-NLD"],
          marks: [mark(same("Baarle"), 51.4425, 4.929)],
          lines: [
            line(
              t(
                "Este es el pueblo de Baarle. Bélgica tiene aquí 22 trozos rodeados por los Países Bajos.",
                "This is the village of Baarle. Belgium has 22 pieces here surrounded by the Netherlands.",
              ),
              "baarle",
            ),
            line(
              t(
                "Y dentro de los trozos belgas hay otros siete, neerlandeses.",
                "And inside the Belgian pieces there are another seven, which are Dutch.",
              ),
              "baarle",
            ),
            line(
              t(
                "La culpa es de los señores medievales, que repartieron el campo parcela a parcela.",
                "Blame the medieval lords, who shared out the land plot by plot.",
              ),
              "baarleOrigin",
            ),
          ],
          fact: fact(same("22 + 8"), t("trozos belgas y neerlandeses", "Belgian and Dutch pieces"), "baarle"),
        },
        {
          from: cam(51.44, 4.925, 14, 40, 0),
          to: cam(51.443, 4.932, 10, 48, 40),
          borders: ["BEL-NLD"],
          marks: [mark(same("Baarle"), 51.4425, 4.929)],
          lines: [
            line(
              t(
                "Si la línea cruza una casa, cuenta la puerta principal. Los impuestos se pagan donde está la puerta.",
                "If the line crosses a house, the front door counts. Taxes are paid where the door is.",
              ),
              "baarleParcels",
            ),
            line(
              t(
                "Por eso alguna familia cambió la puerta de sitio, en lugar de cambiar de país.",
                "So some families moved the door instead of moving to another country.",
              ),
              "baarleParcels",
            ),
            line(
              t(
                "Las parcelas se repartieron una a una, y eran 5732. La última duda, un prado con una vaca, se cerró en 1995.",
                "The plots were shared out one by one, and there were 5,732. The last doubt, a meadow with a cow, was settled in 1995.",
              ),
              "baarleParcels",
            ),
          ],
          fact: fact(
            t("5732", "5,732"),
            t("parcelas repartidas una a una", "plots shared out one by one"),
            "baarleParcels",
          ),
        },
      ],
    },
    {
      id: "cooch",
      title: t(
        "India dentro de Bangladés dentro de India dentro de Bangladés",
        "India inside Bangladesh inside India inside Bangladesh",
      ),
      place: same("Cooch Behar"),
      shots: [
        {
          from: cam(25.6, 89, 700, 42, 0),
          to: cam(26.2, 88.9, 230, 48, 10),
          borders: ["BGD-IND"],
          marks: [mark(same("Cooch Behar"), 26.324, 89.451)],
          lines: [
            line(
              t(
                "Aquí había más de 150 enclaves repartidos a los dos lados. Uno de los mayores rompecabezas del mundo.",
                "There were more than 150 enclaves here, spread over both sides. One of the greatest puzzles in the world.",
              ),
              "chitmahals",
            ),
            line(
              t(
                "La leyenda dice que un rajá y un maharajá se los jugaron a las cartas o al ajedrez.",
                "Legend says that a raja and a maharaja staked them on games of cards or chess.",
              ),
              "chitmahals",
            ),
            line(
              t(
                "Lo más probable es menos divertido. Vendrían de un tratado confuso de 1713.",
                "The likeliest story is less fun. They probably come from a confused treaty of 1713.",
              ),
              "chitmahals",
            ),
          ],
        },
        {
          from: cam(26.27, 88.76, 45, 50, 0),
          to: cam(26.3, 88.75, 24, 56, 30),
          borders: ["BGD-IND"],
          marks: [mark(t("Zona de Dahala Khagrabari", "Dahala Khagrabari area"), 26.29, 88.76)],
          lines: [
            line(
              t(
                "Por esta zona había un campo de yute de India, dentro de Bangladés, dentro de India, dentro de Bangladés.",
                "Around here was a jute field of India, inside Bangladesh, inside India, inside Bangladesh.",
              ),
              "chitmahals",
            ),
            line(
              t(
                "Para la gente no era un juego. Muchos vivían sin escuela, sin policía y sin papeles.",
                "For the people it was no game. Many lived without schools, police or papers.",
              ),
              "enclaveLife",
            ),
            line(
              t(
                "En la medianoche del 31 de julio de 2015, los dos países se cambiaron 162 enclaves.",
                "At midnight on 31 July 2015, the two countries exchanged 162 enclaves.",
              ),
              "chitmahals",
            ),
            line(
              t(
                "Vivían allí unas 53.000 personas. Pudieron elegir nacionalidad, y casi todas se quedaron en su casa.",
                "About 53,000 people lived there. They could choose their nationality, and almost all stayed in their homes.",
              ),
              "enclaveLife",
            ),
          ],
          fact: fact(
            same("162"),
            t("enclaves canjeados en una noche", "enclaves exchanged in one night"),
            "enclaveLife",
          ),
        },
      ],
    },
    {
      id: "market",
      title: t("El faro en el lado equivocado", "The lighthouse on the wrong side"),
      place: t("Märket, mar Báltico", "Märket, Baltic Sea"),
      shots: [
        {
          from: cam(60, 19.4, 260, 44, 340),
          to: cam(60.25, 19.35, 120, 54, 335),
          marks: [mark(same("Märket"), 60.3009, 19.1314), mark(same("Åland"), 60.2, 19.95, true)],
          lines: [
            line(
              t(
                "En este islote del Báltico caben dos países. Mide unos 350 metros de largo.",
                "Two countries fit on this Baltic islet. It is about 350 metres long.",
              ),
              "market",
            ),
            line(
              t(
                "Es tan pequeño que este mapa no llega a dibujarlo. Por eso solo ves un punto.",
                "It is so small that this map cannot draw it. That is why you only see a dot.",
              ),
              "orbe",
            ),
            line(
              t(
                "En 1809 la frontera entre Suecia y Finlandia lo cortó por la mitad.",
                "In 1809 the border between Sweden and Finland cut it in half.",
              ),
              "market",
            ),
          ],
        },
        {
          from: cam(60.24, 19.4, 125, 52, 330),
          to: cam(60.27, 19.25, 80, 60, 300),
          marks: [mark(same("Märket"), 60.3009, 19.1314), mark(same("Åland"), 60.2, 19.95, true)],
          lines: [
            line(
              t(
                "En 1885 los finlandeses levantaron un faro en el punto más alto. Era la mitad sueca.",
                "In 1885 the Finns built a lighthouse on the highest point. It was the Swedish half.",
              ),
              "market",
            ),
            line(
              t(
                "Un siglo después, en 1985, los dos países torcieron la línea en forma de ese para rodear el faro.",
                "A century later, in 1985, the two countries bent the line into an S to go around the lighthouse.",
              ),
              "market",
            ),
            line(
              t(
                "Nadie ganó ni perdió terreno. Tampoco cambió la costa de cada uno, por los derechos de pesca.",
                "Nobody gained or lost land. Each one's share of the coast stayed the same too, because of fishing rights.",
              ),
              "market",
            ),
          ],
          fact: fact(
            t("100 años", "100 years"),
            t("del faro a la frontera corregida", "from the lighthouse to the corrected border"),
            "market",
          ),
        },
      ],
    },
    {
      id: "hans",
      title: t("La guerra del whisky", "The whisky war"),
      place: t("Tartupaluk o isla Hans", "Tartupaluk or Hans Island"),
      shots: [
        {
          from: cam(79.5, -62, 1500, 34, 0),
          to: cam(80.6, -66, 190, 48, 10),
          borders: ["CAN-GRL"],
          marks: [
            mark(t("Isla Hans", "Hans Island"), 80.828, -66.46),
            mark(t("Groenlandia", "Greenland"), 80.4, -61.5),
            mark(t("Canadá", "Canada"), 80.6, -72),
          ],
          lines: [
            line(
              t(
                "Entre Canadá y Groenlandia hay una roca vacía de 1,2 kilómetros cuadrados.",
                "Between Canada and Greenland there is an empty rock of 1.2 square kilometres.",
              ),
              "hans",
            ),
            line(
              t(
                "En 1984 un ministro danés plantó allí su bandera. Desde entonces, cada visita cambiaba la bandera.",
                "In 1984 a Danish minister planted his flag there. From then on, each visit changed the flag.",
              ),
              "hans",
            ),
            line(
              t(
                "Los canadienses dejaban whisky. Los daneses, aguardiente.",
                "The Canadians left whisky. The Danes, schnapps.",
              ),
              "hans",
            ),
          ],
        },
        {
          from: cam(80.8, -66.4, 70, 52, 345),
          to: cam(80.82, -66.45, 34, 60, 20),
          borders: ["CAN-GRL"],
          marks: [mark(t("Isla Hans", "Hans Island"), 80.828, -66.46)],
          lines: [
            line(
              t(
                "El 14 de junio de 2022 la partieron en dos, siguiendo una grieta natural de la roca.",
                "On 14 June 2022 they split it in two, along a natural crack in the rock.",
              ),
              "hans",
            ),
            line(
              t(
                "El acuerdo mantiene la libertad de los inuit de la zona para moverse por toda la isla.",
                "The agreement keeps the freedom of the local Inuit to move across the whole island.",
              ),
              "hansAgreement",
            ),
            line(
              t(
                "Desde ese día, Canadá tiene frontera terrestre con un país europeo.",
                "Since that day, Canada has had a land border with a European country.",
              ),
              "hans",
            ),
          ],
          fact: fact(
            same("60 / 40"),
            t("el reparto aproximado, a favor de Dinamarca", "the rough split, in Denmark's favour"),
            "hans",
          ),
        },
      ],
    },
    {
      id: "diomedes",
      title: t("Las islas de ayer y de mañana", "The islands of yesterday and tomorrow"),
      place: t("Estrecho de Bering", "Bering Strait"),
      shots: [
        {
          from: cam(64.5, -168, 1200, 38, 0),
          to: cam(65.7, -168.9, 110, 50, 350),
          tracks: [
            [
              [-168.98, 64.9],
              [-168.98, 65.4],
              [-168.98, 65.78],
              [-168.98, 66.2],
              [-168.98, 66.8],
            ],
          ],
          marks: [
            mark(t("Rusia", "Russia"), 66.1, -170.3),
            mark(t("Estados Unidos", "United States"), 65.62, -168.0),
          ],
          lines: [
            line(t("Última parada, el estrecho de Bering.", "Last stop, the Bering Strait."), "orbe"),
            line(
              t(
                "En 1867 Rusia vendió Alaska. El tratado puso el límite a medio camino entre dos islas.",
                "In 1867 Russia sold Alaska. The treaty put the boundary halfway between two islands.",
              ),
              "alaska",
            ),
          ],
        },
        {
          from: cam(65.76, -168.95, 32, 52, 330),
          to: cam(65.775, -168.99, 20, 60, 10),
          tracks: [
            [
              [-168.98, 65.6],
              [-168.98, 65.78],
              [-168.98, 65.95],
            ],
          ],
          marks: [
            mark(t("Diómedes Mayor", "Big Diomede"), 65.785, -169.06),
            mark(t("Diómedes Menor", "Little Diomede"), 65.756, -168.92, true),
          ],
          lines: [
            line(
              t(
                "Diómedes Mayor es rusa. Diómedes Menor, estadounidense. Las separan 3,8 kilómetros.",
                "Big Diomede is Russian. Little Diomede, American. They are 3.8 kilometres apart.",
              ),
              "diomede",
            ),
            line(
              t(
                "Entre ellas pasa también la línea internacional de cambio de fecha.",
                "The International Date Line also passes between them.",
              ),
              "diomede",
            ),
            line(
              t(
                "Desde la isla de ayer se ve la isla de mañana.",
                "From the island of yesterday you can see the island of tomorrow.",
              ),
              "diomede",
            ),
          ],
          fact: fact(
            t("3,8 km", "3.8 km"),
            t("entre Rusia y Estados Unidos", "between Russia and the United States"),
            "diomede",
          ),
        },
        {
          from: cam(62, -165, 4000, 26),
          to: cam(45, -140, 15000),
          lines: [
            line(
              t(
                "Villas, puertas, faros y botellas. Las fronteras también se hacen con cosas pequeñas.",
                "Towns, doors, lighthouses and bottles. Borders are also made of small things.",
              ),
              "orbe",
            ),
            line(
              t(
                "Y casi todas estas historias acabaron igual, con dos vecinos firmando un papel.",
                "And almost all of these stories ended the same way, with two neighbours signing a piece of paper.",
              ),
              "orbe",
            ),
          ],
        },
      ],
    },
  ],
}
