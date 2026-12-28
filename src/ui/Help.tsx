import { localized, same, t } from "../i18n"
import { useState } from "react"
import {
  ArrowRight,
  ExternalLink,
  Sparkles,
  BookOpen,
  Clock3,
  Earth,
  Music,
  PencilLine,
  PenTool,
  Plane,
  Sun,
  Sunrise,
  Mountain,
  Hand,
  Layers,
  LayoutGrid,
  Maximize,
  Menu,
  MousePointer2,
  Move3d,
  Radar,
  Search,
  Touchpad,
} from "lucide-react"
import { Close, Dialog, Stroke } from "./common"
import { categories, types } from "../atlas"

const gestures = [
  {
    icon: Hand,
    title: t("Moverte y hacer zoom", "Move and zoom"),
    body: t(
      "Arrastra el globo para desplazarte. Usa la rueda, un doble clic o un doble toque para acercarte a un punto. Los botones + y − acercan y alejan la vista.",
      "Drag the globe to move around. Scroll, double-click or double-tap to close in on a point. The + and − buttons zoom in and out.",
    ),
  },
  {
    icon: Menu,
    title: t("Herramientas en el móvil", "Tools on your phone"),
    body: t(
      "Toca las tres rayas para mostrar la brújula, el zoom, las capas y los ajustes. La cruz del menú vuelve a la vista compacta. Orbe recuerda tu elección. Para dejar solo el mapa, toca el ojo tachado. Toca el ojo de nuevo para volver.",
      "Tap the three lines to show the compass, zoom, layers and settings. Close the menu to return to the compact view. Orbe remembers your choice. Tap the crossed-out eye for just the map, then the eye to return.",
    ),
  },
  {
    icon: Touchpad,
    title: same("Trackpad"),
    body: t(
      "Desliza dos dedos en horizontal para girar. Deslízalos en vertical o pellizca para cambiar el zoom. Mantén Mayús y desliza en vertical para inclinar. También puedes pulsar Mayús y arrastrar en cualquier dirección.",
      "Swipe sideways with two fingers to rotate. Swipe up and down, or pinch, to zoom. Hold Shift and swipe up and down to tilt. You can also hold Shift and drag in any direction.",
    ),
  },
  {
    icon: Move3d,
    title: t("Girar e inclinar la cámara", "Rotate and tilt the camera"),
    body: t(
      "Usa los botones a los lados de la brújula para girar y los de arriba y abajo para inclinar. Mantenlos pulsados para continuar. También puedes arrastrar el centro de la brújula o usar el botón derecho del ratón sobre el mapa.",
      "The buttons on either side of the compass rotate the view, and the ones above and below tilt it. Hold them down to keep going. You can also drag the middle of the compass, or drag the map with the right mouse button.",
    ),
  },
  {
    icon: Hand,
    title: t("Pantalla táctil", "Touchscreen"),
    body: t(
      "Separa o junta dos dedos para cambiar el zoom. Gíralos para cambiar de rumbo o deslízalos juntos hacia arriba o hacia abajo para inclinar la vista. Con un solo dedo, toca dos veces, deja el dedo puesto y deslízalo para acercarte o alejarte. Un toque con dos dedos aleja. Tira de la parte de arriba de una ficha para agrandarla, plegarla o cerrarla.",
      "Spread or pinch two fingers to zoom. Twist them to change heading, or slide them up or down together to tilt the view. With one finger, tap twice, keep it down and slide to zoom in or out. A tap with two fingers zooms out. Pull the top of a panel to enlarge it, fold it or close it.",
    ),
  },
  {
    icon: MousePointer2,
    title: t("Leer una frontera", "Read a border"),
    body: t(
      "Pulsa una línea o un país. En la vista compacta, toca el nombre para abrir la ficha. En la ficha del país, pulsa un color para filtrar los límites y la lista de vecinos a la vez.",
      "Select a line or a country. In compact view, tap the name to open the panel. In a country’s panel, select a colour to filter both its borders and its list of neighbours.",
    ),
  },
  {
    icon: BookOpen,
    title: t("Cómo se trazó la frontera", "How a border was drawn"),
    body: t(
      "Abre «Historia de la frontera» en una ficha o busca «Llívia 1660» o «Paz de los Pirineos» para ir directo al episodio. Las fechas enlazadas llevan al mapa disponible más próximo. Pulsa el nombre de un lugar para volar al tramo asociado con ese episodio.",
      "Open “History of the border” in any border’s panel, or search for “Llívia 1660” or “Peace of the Pyrenees” to go straight to an episode. Linked dates take you to the closest map available. Select a place name to fly to the stretch of border where it happened.",
    ),
  },
  {
    icon: Plane,
    title: t("Volar sobre la línea", "Fly along the line"),
    body: t(
      "Pulsa «Recorrer frontera». Arrastra el perfil para cambiar de posición o pulsa un punto azul para visitar un lugar histórico. Pulsa la fecha para leer la cronología. Con «Volver» retomas ese punto del vuelo en pausa. Ajusta la altura, la velocidad y el sentido. Al mover la cámara se pausa el vuelo. Reanúdalo con el botón de reproducción o con la barra espaciadora.",
      "Select “Fly the border”. Drag along the profile to change position, or select a blue dot to visit a historic place. Select the date to read the timeline. “Back” returns you to the same point, with the flight paused. You can set the height, speed and direction. Moving the camera pauses the flight. Resume it with the play button or the space bar.",
    ),
  },
  {
    icon: Plane,
    title: t("Pilotar a ras de suelo", "Flying close to the ground"),
    body: t(
      "Abre «Pilota tú» en Explorar y elige uno de los nueve vuelos. El avión sabe el camino: arrastra el paisaje o usa las flechas para tomar los mandos, y pulsa «Piloto automático» para devolverlos. Con C cambias de vista, con L la luz y con Esc sales.",
      "Open “Take the controls” in Explore and choose one of the nine flights. The aircraft knows the way: drag the landscape or use the arrow keys to take the controls, and select “Autopilot” to hand them back. C changes the view, L changes the light and Esc leaves.",
    ),
  },
  {
    icon: PencilLine,
    title: t("Trazar tu propia frontera", "Draw your own border"),
    body: t(
      "Abre «Trazar» o pulsa «Trázala tú» en una ficha. Arrastra desde un punto dorado hasta el otro, o toca el mapa para avanzar en línea recta. Con «Mover» el arrastre desplaza el mapa. Dos dedos lo mueven siempre. Con el teclado, lleva el centro del mapa con las flechas y pulsa Intro para añadir un punto. Al comparar verás la línea real, la tierra que cambiaría de país y el motivo del trazado.",
      "Open “Draw”, or select “Draw it yourself” in a border’s panel. Drag from one gold dot to the other, or tap the map to go in straight lines. With “Move”, dragging moves the map instead. Two fingers always move it. On a keyboard, steer the centre of the map with the arrow keys and press Enter to add a point. When you compare, you will see the real line, the land that would change hands and why the border runs where it does.",
    ),
  },
  {
    icon: LayoutGrid,
    title: t("Leer una lámina", "Read a plate"),
    body: t(
      "En «Láminas» hay seis mapas que cuentan una historia con datos y fuentes. Toca un lugar para abrir su ficha y pasa de uno a otro con las flechas. «Ver en el globo» te lleva hasta allí y «Volver a la lámina» te trae de vuelta. El botón de descarga guarda la lámina entera como póster.",
      "“Plates” holds six maps that tell a story with data and sources. Select a place to open its card, and use the arrows to go from one to the next. “See it on the globe” takes you there and “Back to the plate” brings you back. The download button saves the whole plate as a poster.",
    ),
  },
  {
    icon: Earth,
    title: t("Crear mundos posibles", "Create possible worlds"),
    body: t(
      "Abre «Mundos» y los países crecerán desde sus capitales sobre el relieve real. Cambia lo que cuesta cruzar montañas, ríos y mares. Toca un país para ver sus vecinos o quitarlo. Con «Fundar», toca tierra firme para poner una capital nueva. «Comparar» dibuja las fronteras de hoy, con trazo grueso donde reaparecen y con puntos donde no. La barra espaciadora reproduce y detiene el avance.",
      "Open “Worlds” and countries grow outwards from their capitals over the real terrain. Change how hard it is to cross mountains, rivers and seas. Select a country to see its neighbours or remove it. With “Found”, select a spot on dry land to place a new capital. “Compare” draws today’s borders, thick where they reappear and dotted where they do not. The space bar plays and pauses.",
    ),
  },
  {
    icon: PenTool,
    title: t("Crear tu propia historia", "Create your own story"),
    body: t(
      "En «Explorar», abre «Crea tu historia» y escribe una lista de lugares, copia un ejemplo o empieza de cero. En cada escena pones paradas, rutas, dibujos y textos, y eliges la época y la luz. La vista se guarda al mover el mapa. «Presentar» la muestra a pantalla completa y se maneja con las flechas. «Compartir» la mete entera en un enlace o en un archivo. Se guarda solo en este navegador.",
      "In “Explore”, open “Create your own story” and write a list of places, copy an example or start from scratch. In each scene you add stops, routes, drawings and words, and choose the period and the light. The view is saved as you move the map. “Present” shows it full screen, and the arrow keys move through it. “Share” puts the whole story in a link or in a file. It is saved only in this browser.",
    ),
  },
  {
    icon: Clock3,
    title: t("Comparar épocas", "Compare eras"),
    body: t(
      "Abre «Historia» y pulsa el año para elegir entre 45 mapas mundiales desde 500 a. C., 15 de Estados Unidos y el atlas de hoy. Toca un territorio para leer su nombre. «Comparar» superpone las fronteras actuales en azul discontinuo. El enlace conserva la fecha, el encuadre, la comparación y el punto elegido. «Película» recorre los siglos, «Este lugar» dice qué estados tuvo un punto, «Vidas» sigue a un país y «Dos fechas» compara dos mapas con una línea que se arrastra.",
      "Open “History” and select the year to choose from 45 world maps going back to 500 BC, 15 maps of the United States and today’s atlas. Select a territory to read its name. “Compare” overlays today’s borders as a dashed blue line. The link keeps the date, the view, the comparison and the point you chose. “Film” travels through the centuries, “This place” tells you which states held a point, “Lives” follows one country and “Two dates” compares two maps with a line you can drag.",
    ),
  },
  {
    icon: BookOpen,
    title: t("Seguir un relato", "Follow a story"),
    body: t(
      "En «Relatos» hay diez historias con cien paradas. Pulsa los números en el mapa o elige un lugar en la ficha. «Ruta» muestra el conjunto y la mira vuelve a la parada. «Reproducir» avanza cada 30 segundos y se pausa al mover el mapa. Desplaza el texto para consultar las fuentes y saltar a relatos relacionados.",
      "“Stories” holds ten tales with a hundred stops. Select the numbers on the map or pick a place in the panel. “Route” shows the whole journey, and the crosshair returns to the current stop. “Play” moves on every 30 seconds and pauses when you move the map. Scroll down the text for sources and links to related stories.",
    ),
  },
  {
    icon: Mountain,
    title: t("Mirar las cordilleras de perfil", "See mountain ranges side-on"),
    body: t(
      "En Explorar, abre Europa, los Andes o el Himalaya en relieve. Pulsa el ojo o H para recuperar los controles y las capas. En Ajustes del mapa, Atlas e Intenso amplían la altura al alejarte. El número junto a Relieve 3D indica cuánto. Real conserva las proporciones. Las cotas y las curvas de nivel siempre usan la altitud original.",
      "In Explore, open the relief view of Europe, the Andes or the Himalayas. Select the eye, or press H, to bring back the controls and layers. In Map settings, Atlas and Dramatic stretch the heights as you zoom out. The number beside 3D relief tells you by how much. True keeps the real proportions. Heights and contour lines always use the original elevation.",
    ),
  },
  {
    icon: Layers,
    title: t("Distinguir las líneas", "Tell the lines apart"),
    body: t(
      "Las líneas marrones unen lugares con la misma altitud. Puedes ocultarlas en «Ajustes del mapa» con «Curvas de nivel». En los relatos, el dorado destaca territorios y las líneas blancas discontinuas señalan recorridos aproximados. La ficha fecha el episodio y la barra inferior fecha el mapa que lo acompaña.",
      "Brown lines join places at the same elevation. You can hide them under “Contour lines” in “Map settings”. In the stories, gold picks out territories and dashed white lines mark approximate routes. The panel gives the date of the episode, and the bar at the bottom gives the date of the map behind it.",
    ),
  },
  {
    icon: Mountain,
    title: t("Explorar por capas", "Explore by layer"),
    body: t(
      "En Capas puedes combinar batallas, volcanes activos y extintos, fallas, impactos y terremotos. Abre una lista para buscar un lugar, o pulsa un símbolo sobre el mapa para consultar la ficha.",
      "In Layers you can combine battles, active and extinct volcanoes, faults, impacts and earthquakes. Open a list to look for a place, or select a symbol on the map to read about it.",
    ),
  },
  {
    icon: Sun,
    title: t("La Tierra ahora mismo", "The Earth right now"),
    body: t(
      "Pulsa el sol de la esquina para ver qué parte del planeta tiene luz en este instante. Puedes adelantar el reloj, cambiar el día del año o viajar a los próximos eclipses. Toca un lugar para saber a qué hora sale y se pone el Sol.",
      "Select the sun in the corner to see which part of the planet is in daylight at this moment. You can move the clock forward, change the day of the year or travel to the next eclipses. Select a place to find out when the Sun rises and sets there.",
    ),
  },
  {
    icon: Sunrise,
    title: t("Seguir al sol", "Follow the sun"),
    body: t(
      "En Ajustes, elige una hora o deja avanzar el día. La hora solar se refiere al centro del mapa y simula un equinoccio. Pulsa «Volar al amanecer» o «Volar al atardecer» para acercarte y mirar hacia el sol. Al hacerlo desde el centro de un viaje, el enlace también conserva ese momento del día.",
      "In Settings, choose a time or let the day run. Solar time refers to the centre of the map and simulates an equinox. Select “Fly to sunrise” or “Fly to sunset” to close in and look towards the sun. If you do this at the centre of a journey, the link keeps that time of day too.",
    ),
  },
  {
    icon: Music,
    title: t("Escuchar el paisaje", "Listen to the landscape"),
    body: t(
      "Música inicia la Partitura viva, que se compone mientras viajas. La melodía dibuja el relieve de tu pantalla, la longitud elige el tono, la luz y la altura lo aclaran o lo oscurecen, y en los mapas históricos solo tocan los instrumentos que ya existían, según fechas aproximadas. Ambiente añade viento, olas, ríos, lluvia o grillos según el lugar. Con Grabar mi viaje te llevas lo que has oído. Pulsa el título para escuchar una de las seis piezas de Orbe.",
      "Music starts the Living score, which is composed as you travel. The melody traces the terrain on your screen, longitude picks the key, light and height brighten or darken it, and on historical maps you hear only the instruments that already existed, by approximate dates. Ambience adds wind, waves, rivers, rain or crickets to suit the place. Record my journey lets you keep what you have heard. Select the title to hear one of Orbe’s six pieces.",
    ),
  },
  {
    icon: Layers,
    title: t("Dejar solo la Tierra", "Leave only the Earth"),
    body: t(
      "Apaga Fronteras para ocultar el trazado. El filtro separa las naturales de las políticas y trazadas. Pulsa una categoría para aislarla y vuelve a pulsarla para verlas todas.",
      "Turn off Borders to hide the lines. The filter separates natural borders from political and drawn ones. Select a category to see it alone, and select it again to bring them all back.",
    ),
  },
  {
    icon: Search,
    title: t("Viajar a otro lugar", "Travel somewhere else"),
    body: t(
      "Busca un país, dos países juntos o un paisaje. En Explorar, elige un viaje y pulsa «Iniciar recorrido» para cambiar de vista cada 30 segundos. Si mueves el globo, el recorrido se detiene.",
      "Search for a country, two countries together or a landscape. In Explore, choose a journey and select “Start tour” to change view every 30 seconds. The tour stops if you move the globe.",
    ),
  },
  {
    icon: Radar,
    title: t("Volver a orientarte", "Get your bearings"),
    body: t(
      "Pulsa la brújula para colocar el norte arriba y el globo para regresar a la vista inicial. Al acercarte, la montaña alterna entre la vista cenital y la inclinada. El sol te lleva al horizonte.",
      "Select the compass to put north at the top, or the globe to return to the opening view. When you are close in, the mountain switches between the overhead and the tilted view. The sun takes you to the horizon.",
    ),
  },
]
const shortcuts = [
  ["/", t("Buscar", "Search")],
  ["E", t("Abrir el índice", "Open the index")],
  [t("Flechas", "Arrows"), t("Mover el globo", "Move the globe")],
  [t("Intro", "Enter"), t("Elegir lo que hay en el centro", "Select what is at the centre")],
  ["F6", t("Pasar de una zona a otra", "Go from one area to the next")],
  ["B", t("Fronteras", "Borders")],
  ["H", t("Ocultar controles", "Hide controls")],
  ["M", t("Música", "Music")],
  [t("Espacio", "Space"), t("Pausar o reanudar el vuelo", "Pause or resume the flight")],
  ["+ / −", same("Zoom")],
  [t("Mayús + ← →", "Shift + ← →"), t("Girar", "Rotate")],
  [t("Mayús + ↑ ↓", "Shift + ↑ ↓"), t("Inclinar", "Tilt")],
  ["R", t("Vista inicial", "Opening view")],
  ["F", t("Pantalla completa", "Full screen")],
  ["?", t("Esta ayuda", "This help")],
  [same("Esc"), t("Cerrar", "Close")],
]
const sources = [
  [
    t("Capas del atlas · fuentes y licencias", "Atlas layers · sources and licences"),
    localized("./layers/sources/sources.txt"),
    t(
      "Fechas, criterios de selección, versiones y derechos de cada colección. Las fichas de fronteras y batallas incluyen lecturas complementarias.",
      "Dates, selection criteria, versions and rights for each collection. Border and battle panels include further reading.",
    ),
  ],
  [
    t("Historical Basemaps · 500 a. C. a 1871", "Historical Basemaps · 500 BC to 1871"),
    "https://github.com/aourednik/historical-basemaps",
    t(
      "André Ourednik y colaboradores. Reconstrucciones históricas aproximadas. Adaptación bajo GPL 3.0.",
      "André Ourednik and contributors. Approximate historical reconstructions. Adapted under GPL 3.0.",
    ),
  ],
  [
    t("Newberry Library · EE. UU. de 1783 a 1869", "Newberry Library · United States, 1783 to 1869"),
    "https://digital.newberry.org/ahcb/downloads/united_states.html",
    t(
      "Atlas of Historical County Boundaries. Estados, territorios y reclamaciones a 31 de diciembre. Las divisiones administrativas omiten la geografía política de los pueblos indígenas.",
      "Atlas of Historical County Boundaries. States, territories and claims as of 31 December. The administrative divisions leave out the political geography of Indigenous peoples.",
    ),
  ],
  [
    "CShapes 2.0 · 1900 a 2019",
    "https://icr.ethz.ch/data/cshapes/",
    t(
      "Schvitz, Rüegger, Girardin, Cederman, Weidmann y Gleditsch, ETH Zürich. Adaptación bajo CC BY-NC-SA 4.0, solo para uso no comercial.",
      "Schvitz, Rüegger, Girardin, Cederman, Weidmann and Gleditsch, ETH Zürich. Adapted under CC BY-NC-SA 4.0, for non-commercial use only.",
    ),
  ],
  [
    same("Smithsonian · Global Volcanism Program"),
    "https://doi.org/10.5479/si.GVP.VOTW5-2026.5.4",
    t(
      "Volcanoes of the World, versión 5.4.1. La capa de activos reúne volcanes con erupciones observadas o datadas en el Holoceno.",
      "Volcanoes of the World, version 5.4.1. The active layer gathers volcanoes with eruptions observed or dated within the Holocene.",
    ),
  ],
  [
    "USGS · ComCat",
    "https://earthquake.usgs.gov/data/comcat/",
    t(
      "Terremotos de magnitud 7,8 o superior, 1900–2025. Fechas en UTC.",
      "Earthquakes of magnitude 7.8 or above, 1900–2025. Dates in UTC.",
    ),
  ],
  [
    "GEM · Global Active Faults Database",
    "https://github.com/GEMScienceTools/gem-global-active-faults",
    t(
      "Styron y Pagani, 2020. Se adaptan las trazas de las fallas activas cartografiadas, bajo CC BY-SA 4.0.",
      "Styron and Pagani, 2020. Traces of mapped active faults, adapted under CC BY-SA 4.0.",
    ),
  ],
  [
    t("Grandes estructuras de impacto", "Large impact structures"),
    "https://en.wikipedia.org/wiki/List_of_impact_structures_on_Earth",
    t(
      "Selección adaptada de la lista de los colaboradores de Wikipedia, bajo CC BY-SA 4.0. Edades y diámetros aproximados.",
      "Selection adapted from the list by Wikipedia contributors, under CC BY-SA 4.0. Ages and diameters are approximate.",
    ),
  ],
  [
    t("Copernicus Sentinel-2 · Detalle de cumbres", "Copernicus Sentinel-2 · Summit detail"),
    localized("./layers/sources/sources.txt"),
    t(
      "Contains modified Copernicus Sentinel data (2023, 2024, 2025). Recortes de quince paisajes a partir de las bandas de 10 m, ajustados para conservar el detalle en la nieve. Consulta las fechas en el enlace.",
      "Contains modified Copernicus Sentinel data (2023, 2024, 2025). Crops of fifteen landscapes from the 10 m bands, adjusted to keep detail in the snow. See the link for dates.",
    ),
  ],
  [
    "EOxCloudless · Sentinel-2 · CC BY 4.0",
    "https://cloudless.eox.at/",
    t(
      "EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016). Mosaico de 2016 combinado con relieve y cobertura natural.",
      "EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016). 2016 mosaic combined with relief and natural land cover.",
    ),
  ],
  [
    t("Natural Earth · escala 1:10 millones", "Natural Earth · 1:10 million scale"),
    "https://www.naturalearthdata.com/",
    t(
      "Países, territorios, límites terrestres, capitales, ríos y lugares naturales. Las coordenadas de los paisajes son centros visuales aproximados. Datos de dominio público.",
      "Countries, territories, land borders, capitals, rivers and natural features. Landscape coordinates are approximate visual centres. Public domain data.",
    ),
  ],
  [
    same("World Data Bank II · GSHHG 2.3.7"),
    "https://www.soest.hawaii.edu/pwessel/gshhg/",
    t(
      "Red de ríos permanentes utilizada para contrastar la proximidad de los cauces. Paul Wessel y Walter H. F. Smith, Universidad de Hawái y NOAA.",
      "Network of permanent rivers, used to check how close borders run to watercourses. Paul Wessel and Walter H. F. Smith, University of Hawaii and NOAA.",
    ),
  ],
  [
    t("MITECO · Red hidrográfica de España", "MITECO · Spanish river network"),
    "https://www.miteco.gob.es/es/cartografia-y-sig/ide/descargas/agua/red-hidrografica.html",
    t(
      "Se contrastaron tramos fluviales de La Raya con el mapa de ríos completos clasificados según Pfafstetter modificado.",
      "River stretches of La Raya, the border between Spain and Portugal, were checked against the map of complete rivers classified by the modified Pfafstetter system.",
    ),
  ],
  [
    same("Large Scale International Boundaries · 11.4"),
    "https://catalog.data.gov/dataset/large-scale-international-boundaries",
    t(
      "U.S. Department of State, Office of the Geographer and Global Issues. Geometría más detallada en tramos coincidentes, adaptada de la edición del 24 de febrero de 2025.",
      "U.S. Department of State, Office of the Geographer and Global Issues. More detailed geometry where the lines coincide, adapted from the edition of 24 February 2025.",
    ),
  ],
  [
    t("geoBoundaries · Ciudad del Vaticano", "geoBoundaries · Vatican City"),
    "https://www.geoboundaries.org/api/current/gbOpen/VAT/ADM0/",
    t(
      "Contorno del enclave a mayor detalle, de geoBoundaries y Wikimedia Commons (2017). Dominio público.",
      "A more detailed outline of the enclave, from geoBoundaries and Wikimedia Commons (2017). Public domain.",
    ),
  ],
  [
    "NOAA · ETOPO 2022",
    "https://www.ncei.noaa.gov/products/etopo-global-relief-model",
    t(
      "Modelo de elevación global y batimetría de 60 segundos de arco.",
      "Global model of elevation and sea-floor depth at 60 arc-seconds.",
    ),
  ],
  [
    "NASA · Blue Marble Next Generation",
    "https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/",
    t(
      "Colores de la superficie derivados de observaciones MODIS de julio de 2004.",
      "Surface colours derived from MODIS observations in July 2004.",
    ),
  ],
  [
    same("Mapzen Terrain Tiles · AWS Open Data"),
    "https://github.com/tilezen/joerd/blob/master/docs/attribution.md",
    t(
      "Elevación de detalle bajo demanda. Fuentes regionales, resoluciones y atribuciones en el enlace.",
      "Detailed elevation loaded on demand. See the link for regional sources, resolutions and attributions.",
    ),
  ],
  [
    "ESA WorldCover 2021 · CC BY 4.0",
    "https://esa-worldcover.org/en/data-access",
    t(
      "Cobertura natural reinterpretada con colores propios a partir de los datos de Terrascope. © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium.",
      "Natural land cover from Terrascope data, reinterpreted in our own colours. © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium.",
    ),
  ],
  [
    same("International Boundary Studies"),
    "https://library.law.fsu.edu/Digital-Collections/LimitsinSeas/numericalibs.html",
    t(
      "Archivo histórico del Departamento de Estado de EE. UU. alojado por Florida State University. Algunos estudios son anteriores a las fronteras actuales.",
      "Historical archive of the US Department of State, hosted by Florida State University. Some studies predate today’s borders.",
    ),
  ],
  [
    t("Canadá y el Reino de Dinamarca · 2022", "Canada and the Kingdom of Denmark · 2022"),
    "https://www.canada.ca/en/global-affairs/news/2022/06/canada-and-the-kingdom-of-denmark-together-with-greenland-reach-historic-agreement-on-long-standing-boundary-disputes.html",
    t(
      "Acuerdo sobre la isla de Hans, también llamada Tartupaluk.",
      "Agreement on Hans Island, also known as Tartupaluk.",
    ),
  ],
  [
    same("Solar System Scope · CC BY 4.0"),
    "https://www.solarsystemscope.com/textures/",
    t(
      "Textura de nubes adaptada para la animación. Las nubes no son datos meteorológicos en directo.",
      "Cloud texture adapted for the animation. The clouds are not live weather data.",
    ),
  ],
  [
    t("Banco Mundial · Light Every Night · CC BY 4.0", "World Bank · Light Every Night · CC BY 4.0"),
    "https://registry.opendata.aws/wb-light-every-night/",
    t(
      "Luces de las ciudades medidas por el sensor VIIRS entre 2024 y 2025 y compuestas por Earth Observation Group.",
      "City lights measured by the VIIRS sensor between 2024 and 2025 and composited by the Earth Observation Group.",
    ),
  ],
  [
    t("Astronomy Engine y d3-celestial", "Astronomy Engine and d3-celestial"),
    "https://github.com/cosinekitty/astronomy",
    t(
      "Cálculo del Sol, la Luna y los eclipses, y catálogo de estrellas con el contorno de la Vía Láctea.",
      "Calculation of the Sun, the Moon and eclipses, and a star catalogue with the outline of the Milky Way.",
    ),
  ],
  [
    "VS Chamber Orchestra · Community Edition",
    "https://github.com/sgossner/VSCO-2-CE",
    t(
      "Muestras instrumentales CC0 de Sam Gossner y Simon Dalzell para la música original de Orbe.",
      "CC0 instrument samples by Sam Gossner and Simon Dalzell, used in Orbe’s original music.",
    ),
  ],
  [
    same("Uncharted Territories · Tomás Pueyo"),
    "https://unchartedterritories.tomaspueyo.com/",
    t(
      "Su mapa sobre el origen de las fronteras inspiró este atlas.",
      "The map of where borders come from that inspired this atlas.",
    ),
  ],
]

export function Help({ method, close, learn }: { method: boolean; close: () => void; learn: () => void }) {
  const [tab, setTab] = useState(method ? 1 : 0)
  return (
    <Dialog title={t("Acerca de Orbe", "About Orbe")} onClose={close} className="help-dialog">
      <div className="dialog-heading">
        <h2>{same("Orbe")}</h2>
        <Close onClick={close} />
      </div>
      <div className="tabs" role="group" aria-label={t("Acerca de", "About")}>
        {[t("Navegación", "Getting around"), t("Método", "Method"), t("Fuentes", "Sources")].map((t, i) => (
          <button key={i} onClick={() => setTab(i)} aria-pressed={tab === i}>
            {t}
          </button>
        ))}
      </div>
      <div className="help-body" key={tab}>
        {tab === 0 && (
          <>
            <button className="help-learn" onClick={learn}>
              <Sparkles size={22} />
              <span>
                <strong>{t("El mapa en un minuto", "The map in a minute")}</strong>
                {t("Aprende probando, en cinco pasos.", "Learn by trying, in five steps.")}
              </span>
              <ArrowRight size={18} />
            </button>
            {gestures.map(({ icon: Icon, title, body }) => (
              <section key={title}>
                <Icon size={18} />
                <div>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </div>
              </section>
            ))}
            <h3 className="eyebrow">
              <Maximize size={14} /> {t("Atajos de teclado", "Keyboard shortcuts")}
            </h3>
            <div className="shortcuts">
              {shortcuts.map(([key, item]) => (
                <p key={key}>
                  <kbd>{key}</kbd>
                  {item}
                </p>
              ))}
            </div>
          </>
        )}
        {tab === 1 && (
          <>
            <h3>{t("Cómo se leen los colores", "How to read the colours")}</h3>
            <p>
              {t(
                "Una frontera puede seguir un río y tener origen colonial. Elige «Trazado» para dar prioridad al accidente natural o a la recta. En los demás tramos se muestra el contexto histórico predominante. «Origen» colorea la frontera completa por el contexto elegido para la pareja de países.",
                "A border can follow a river and still be colonial in origin. Choose “Line” to give priority to the natural feature or the straight line. Elsewhere, it shows the main historical context. “Origin” colours the whole border by the context chosen for that pair of countries.",
              )}
            </p>
            <div className="key-explanations">
              {types.map((t) => (
                <section key={t}>
                  <Stroke type={t} />
                  <div>
                    <h3>{categories[t].label}</h3>
                    <p>{categories[t].explanation}</p>
                  </div>
                </section>
              ))}
            </div>
            <h3>{t("Una interpretación de conjunto", "A broad interpretation")}</h3>
            <p>
              {t(
                "Los porcentajes de las fichas miden la longitud de los trazos de este mapa. Cada tramo cuenta una sola vez. Son cifras aproximadas y redondeadas, sensibles a la escala, a la simplificación de curvas y al criterio con que se representan los límites en disputa.",
                "The percentages in the panels measure the length of the lines on this map. Each stretch counts once. The figures are approximate and rounded, and they depend on scale, on how curves are simplified and on how disputed borders are shown.",
              )}
            </p>
            <p>
              {t(
                "La clasificación combina notas editoriales con proximidad a la red hidrográfica, altura, pendiente y forma de la línea. Es una estimación a escala mundial. Los segmentos cortos y los meandros pueden aparecer simplificados o desplazados.",
                "The classification combines editorial notes with distance to rivers, height, slope and the shape of the line. It is an estimate at world scale. Short segments and meanders may be simplified or displaced.",
              )}
            </p>
            <p>
              {t(
                "La selección de fronteras parte de Natural Earth e incluye territorios, límites especiales y líneas de control. En tramos coincidentes se usa el detalle de LSIB, una fuente que refleja la posición de Estados Unidos. La línea de la isla de Hans es esquemática.",
                "The selection of borders starts from Natural Earth and includes territories, special boundaries and lines of control. Where the lines coincide, the detail comes from LSIB, a source that reflects the position of the United States. The line on Hans Island is schematic.",
              )}
            </p>
            <p>
              {t(
                "Orbe es un atlas divulgativo. La representación no expresa una posición sobre soberanía ni sigue cambios militares en tiempo real. Puedes consultar la fuente cartográfica de cada tramo en su ficha.",
                "Orbe is an atlas for the curious. What it shows is not a position on sovereignty, nor does it track military changes in real time. Each stretch of border names its map source in its panel.",
              )}
            </p>
            <p>
              {t(
                "Los mapas históricos reflejan fechas concretas. Hasta 1871, los mapas mundiales son reconstrucciones aproximadas que incluyen pueblos y regiones culturales. Desde 1900 se usa el cierre de cada año, salvo el 1 de junio de 1914. Las diferencias también pueden deberse a la escala, al criterio de la fuente o a la ausencia de territorios pequeños. La geografía física que hay debajo es la misma en todas las épocas.",
                "The historical maps show specific dates. Up to 1871, the world maps are approximate reconstructions that include peoples and cultural regions. From 1900 they show the end of each year, except for 1 June 1914. Differences may also come from scale, from the source’s criteria or from missing small territories. The physical geography underneath is the same in every era.",
              )}
            </p>
            <p>
              {t(
                "La fecha de un episodio puede quedar entre dos mapas. La barra inferior identifica la reconstrucción elegida. Los recorridos son esquemáticos y los puntos indican lugares de referencia. Las ilustraciones reflejan la época y la mirada de quienes las crearon.",
                "An episode may fall between two maps. The bar at the bottom says which reconstruction is shown. Routes are schematic and dots mark reference points. The illustrations reflect the times and the outlook of the people who made them.",
              )}
            </p>
            <p>
              {t(
                "El perfil de vuelo se calcula con el modelo global ETOPO. Una cima estrecha puede quedar por debajo de su cota real. En fronteras discontinuas, los traslados entre sectores no suman distancia. Las historias acompañan al viaje sin situar cada suceso bajo la cámara.",
                "The flight profile is calculated from the global ETOPO model. A narrow peak may come out lower than its true height. On broken borders, the hops between sectors add no distance. The stories accompany the journey without placing every event directly below the camera.",
              )}
            </p>
            <p>
              {t(
                "El relieve está exagerado para facilitar su lectura. Los colores combinan vegetación, altura y profundidad. La superficie local tiene una resolución de unos 1,9 km en el ecuador. Al ampliar, se usa un modelo adicional si está disponible. Las texturas de satélite se aplican con una máscara de cobertura natural. Pueden quedar huellas humanas donde la clasificación del terreno es incompleta.",
                "The relief is exaggerated to make it easier to read. Colours combine vegetation, height and depth. The local surface has a resolution of about 1.9 km at the equator. Closer in, a second model is used where available. Satellite textures are applied through a mask of natural land cover. Human traces may remain where the land classification is incomplete.",
              )}
            </p>
            <button className="text-link" onClick={() => setTab(2)}>
              {t("Consultar fuentes", "See the sources")} <ExternalLink size={14} />
            </button>
          </>
        )}
        {tab === 2 && (
          <>
            {sources.map(([name, url, body]) => (
              <section key={name}>
                <div>
                  <a href={url} target="_blank" rel="noopener noreferrer">
                    {name} <ExternalLink size={13} />
                  </a>
                  <p>{body}</p>
                </div>
              </section>
            ))}
            <p>
              {t(
                "Las nubes, el mosaico de 2016 y la cobertura del suelo están sujetos a la licencia",
                "The clouds, the 2016 mosaic and the land cover are licensed under",
              )}{" "}
              <a
                href="https://creativecommons.org/licenses/by/4.0/"
                target="_blank"
                rel="noopener noreferrer"
              >
                {t("Creative Commons Atribución 4.0", "Creative Commons Attribution 4.0")}
              </a>
              .
            </p>
            <a href={localized("./creditos.txt")} target="_blank" rel="noopener noreferrer">
              {t("Créditos y licencias completos", "Full credits and licences")} <ExternalLink size={13} />
            </a>
          </>
        )}
      </div>
    </Dialog>
  )
}
