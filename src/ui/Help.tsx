import { t } from "../i18n"
import { useState } from "react"
import {
  ExternalLink,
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
    title: "Moverte y hacer zoom",
    body: "Arrastra el globo para desplazarte. Usa la rueda, un doble clic o un doble toque para acercarte a un punto. Los botones + y − acercan y alejan la vista.",
  },
  {
    icon: Touchpad,
    title: "Trackpad",
    body: "Desliza dos dedos en horizontal para girar. Deslízalos en vertical o pellizca para cambiar el zoom. Mantén Mayús y desliza en vertical para inclinar. También puedes pulsar Mayús y arrastrar en cualquier dirección.",
  },
  {
    icon: Move3d,
    title: "Girar e inclinar la cámara",
    body: "Usa los botones a los lados de la brújula para girar y los de arriba y abajo para inclinar. Mantenlos pulsados para continuar. También puedes arrastrar el centro de la brújula o usar el botón derecho del ratón sobre el mapa.",
  },
  {
    icon: Hand,
    title: "Pantalla táctil",
    body: "Separa o junta dos dedos para cambiar el zoom. Gíralos para cambiar de rumbo o deslízalos juntos hacia arriba o hacia abajo para inclinar la vista.",
  },
  {
    icon: MousePointer2,
    title: "Leer una frontera",
    body: "Pulsa una línea para abrir su ficha o un país para ver sus vecinos. En la ficha del país, pulsa un color para filtrar los límites y la lista de vecinos a la vez.",
  },
  {
    icon: BookOpen,
    title: "Cómo se trazó la frontera",
    body: "Abre «Historia de la frontera» en una ficha o busca «Llívia 1660» o «Paz de los Pirineos» para ir directo al episodio. Las fechas enlazadas llevan al mapa disponible más próximo. Pulsa el nombre de un lugar para volar al tramo asociado con ese episodio.",
  },
  {
    icon: Plane,
    title: "Volar sobre la línea",
    body: "Pulsa «Recorrer frontera». Arrastra el perfil para cambiar de posición o pulsa un punto azul para visitar un lugar histórico. Pulsa la fecha para leer la cronología. Con «Volver» retomas ese punto del vuelo en pausa. Ajusta la altura, la velocidad y el sentido. Al mover la cámara se pausa el vuelo. Reanúdalo con el botón de reproducción o con la barra espaciadora.",
  },
  {
    icon: PencilLine,
    title: "Trazar tu propia frontera",
    body: "Abre «Trazar» o pulsa «Trázala tú» en una ficha. Arrastra desde un punto dorado hasta el otro, o toca el mapa para avanzar en línea recta. Con «Mover» el arrastre desplaza el mapa. Dos dedos lo mueven siempre. Con el teclado, lleva el centro del mapa con las flechas y pulsa Intro para añadir un punto. Al comparar verás la línea real, la tierra que cambiaría de país y el motivo del trazado.",
  },
  {
    icon: LayoutGrid,
    title: "Leer una lámina",
    body: "En «Láminas» hay seis mapas que cuentan una historia con datos y fuentes. Toca un lugar para abrir su ficha y pasa de uno a otro con las flechas. «Ver en el globo» te lleva hasta allí y «Volver a la lámina» te trae de vuelta. El botón de descarga guarda la lámina entera como póster.",
  },
  {
    icon: Earth,
    title: "Crear mundos posibles",
    body: "Abre «Mundos» y los países crecerán desde sus capitales sobre el relieve real. Cambia lo que cuesta cruzar montañas, ríos y mares. Toca un país para ver sus vecinos o quitarlo. Con «Fundar», toca tierra firme para poner una capital nueva. «Comparar» dibuja las fronteras de hoy, con trazo grueso donde reaparecen y con puntos donde no. La barra espaciadora reproduce y detiene el avance.",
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
    title: "Comparar épocas",
    body: "Abre «Historia» y pulsa el año para elegir entre 45 mapas mundiales desde 500 a. C., 15 de Estados Unidos y el atlas de hoy. Toca un territorio para leer su nombre. «Comparar» superpone las fronteras actuales en azul discontinuo. El enlace conserva la fecha, el encuadre, la comparación y el punto elegido. «Película» recorre los siglos, «Este lugar» dice qué estados tuvo un punto, «Vidas» sigue a un país y «Dos fechas» compara dos mapas con una línea que se arrastra.",
  },
  {
    icon: BookOpen,
    title: "Seguir un relato",
    body: "En «Relatos» hay diez historias con cien paradas. Pulsa los números en el mapa o elige un lugar en la ficha. «Ruta» muestra el conjunto y la mira vuelve a la parada. «Reproducir» avanza cada 30 segundos y se pausa al mover el mapa. Desplaza el texto para consultar las fuentes y saltar a relatos relacionados.",
  },
  {
    icon: Mountain,
    title: "Mirar las cordilleras de perfil",
    body: "En Explorar, abre Europa, los Andes o el Himalaya en relieve. Pulsa el ojo o H para recuperar los controles y las capas. En Ajustes del mapa, Atlas e Intenso amplían la altura al alejarte. El número junto a Relieve 3D indica cuánto. Real conserva las proporciones. Las cotas y las curvas de nivel siempre usan la altitud original.",
  },
  {
    icon: Layers,
    title: "Distinguir las líneas",
    body: "Las líneas marrones unen lugares con la misma altitud. Puedes ocultarlas en «Ajustes del mapa» con «Curvas de nivel». En los relatos, el dorado destaca territorios y las líneas blancas discontinuas señalan recorridos aproximados. La ficha fecha el episodio y la barra inferior fecha el mapa que lo acompaña.",
  },
  {
    icon: Mountain,
    title: "Explorar por capas",
    body: "En Capas puedes combinar batallas, volcanes activos y extintos, fallas, impactos y terremotos. Abre una lista para buscar un lugar, o pulsa un símbolo sobre el mapa para consultar la ficha.",
  },
  {
    icon: Sun,
    title: "La Tierra ahora mismo",
    body: "Pulsa el sol de la esquina para ver qué parte del planeta tiene luz en este instante. Puedes adelantar el reloj, cambiar el día del año o viajar a los próximos eclipses. Toca un lugar para saber a qué hora sale y se pone el Sol.",
  },
  {
    icon: Sunrise,
    title: "Seguir al sol",
    body: "En Ajustes, elige una hora o deja avanzar el día. La hora solar se refiere al centro del mapa y simula un equinoccio. Pulsa «Volar al amanecer» o «Volar al atardecer» para acercarte y mirar hacia el sol. Al hacerlo desde el centro de un viaje, el enlace también conserva ese momento del día.",
  },
  {
    icon: Music,
    title: "Escuchar el paisaje",
    body: "Música inicia la Partitura viva, que se compone mientras viajas. La melodía dibuja el relieve de tu pantalla, la longitud elige el tono, la luz y la altura lo aclaran o lo oscurecen, y en los mapas históricos solo tocan los instrumentos que ya existían, según fechas aproximadas. Ambiente añade viento, olas, ríos, lluvia o grillos según el lugar. Con Grabar mi viaje te llevas lo que has oído. Pulsa el título para escuchar una de las seis piezas de Orbe.",
  },
  {
    icon: Layers,
    title: "Dejar solo la Tierra",
    body: "Apaga Fronteras para ocultar el trazado. El filtro separa las naturales de las políticas y trazadas. Pulsa una categoría para aislarla y vuelve a pulsarla para verlas todas.",
  },
  {
    icon: Search,
    title: "Viajar a otro lugar",
    body: "Busca un país, dos países juntos o un paisaje. En Explorar, elige un viaje y pulsa «Iniciar recorrido» para cambiar de vista cada 30 segundos. Si mueves el globo, el recorrido se detiene.",
  },
  {
    icon: Radar,
    title: "Volver a orientarte",
    body: "Pulsa la brújula para colocar el norte arriba y el globo para regresar a la vista inicial. Al acercarte, la montaña alterna entre la vista cenital y la inclinada. El sol te lleva al horizonte.",
  },
]
const shortcuts = [
  ["/", "Buscar"],
  ["B", "Fronteras"],
  ["H", "Ocultar controles"],
  ["M", "Música"],
  ["Espacio", "Pausar o reanudar el vuelo"],
  ["+ / −", "Zoom"],
  ["Mayús + ← →", "Girar"],
  ["Mayús + ↑ ↓", "Inclinar"],
  ["R", "Vista inicial"],
  ["F", "Pantalla completa"],
  ["Esc", "Cerrar"],
]
const sources = [
  [
    "Capas del atlas · fuentes y licencias",
    "./layers/sources/sources.txt",
    "Fechas, criterios de selección, versiones y derechos de cada colección. Las fichas de fronteras y batallas incluyen lecturas complementarias.",
  ],
  [
    "Historical Basemaps · 500 a. C. a 1871",
    "https://github.com/aourednik/historical-basemaps",
    "André Ourednik y colaboradores. Reconstrucciones históricas aproximadas. Adaptación bajo GPL 3.0.",
  ],
  [
    "Newberry Library · EE. UU. de 1783 a 1869",
    "https://digital.newberry.org/ahcb/downloads/united_states.html",
    "Atlas of Historical County Boundaries. Estados, territorios y reclamaciones a 31 de diciembre. Las divisiones administrativas omiten la geografía política de los pueblos indígenas.",
  ],
  [
    "CShapes 2.0 · 1900 a 2019",
    "https://icr.ethz.ch/data/cshapes/",
    "Schvitz, Rüegger, Girardin, Cederman, Weidmann y Gleditsch, ETH Zürich. Adaptación bajo CC BY-NC-SA 4.0, solo para uso no comercial.",
  ],
  [
    "Smithsonian · Global Volcanism Program",
    "https://doi.org/10.5479/si.GVP.VOTW5-2026.5.4",
    "Volcanoes of the World, versión 5.4.1. La capa de activos reúne volcanes con erupciones observadas o datadas en el Holoceno.",
  ],
  [
    "USGS · ComCat",
    "https://earthquake.usgs.gov/data/comcat/",
    "Terremotos de magnitud 7,8 o superior, 1900–2025. Fechas en UTC.",
  ],
  [
    "GEM · Global Active Faults Database",
    "https://github.com/GEMScienceTools/gem-global-active-faults",
    "Styron y Pagani, 2020. Se adaptan las trazas de las fallas activas cartografiadas, bajo CC BY-SA 4.0.",
  ],
  [
    "Grandes estructuras de impacto",
    "https://en.wikipedia.org/wiki/List_of_impact_structures_on_Earth",
    "Selección adaptada de la lista de los colaboradores de Wikipedia, bajo CC BY-SA 4.0. Edades y diámetros aproximados.",
  ],
  [
    "Copernicus Sentinel-2 · Detalle de cumbres",
    "./layers/sources/sources.txt",
    "Contains modified Copernicus Sentinel data (2024, 2025). Recortes de siete cumbres a partir de las bandas de 10 m, ajustados para conservar el detalle en la nieve. Consulta las fechas en el enlace.",
  ],
  [
    "EOxCloudless · Sentinel-2 · CC BY 4.0",
    "https://cloudless.eox.at/",
    "EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016). Mosaico de 2016 combinado con relieve y cobertura natural.",
  ],
  [
    "Natural Earth · escala 1:10 millones",
    "https://www.naturalearthdata.com/",
    "Países, territorios, límites terrestres, capitales, ríos y lugares naturales. Las coordenadas de los paisajes son centros visuales aproximados. Datos de dominio público.",
  ],
  [
    "World Data Bank II · GSHHG 2.3.7",
    "https://www.soest.hawaii.edu/pwessel/gshhg/",
    "Red de ríos permanentes utilizada para contrastar la proximidad de los cauces. Paul Wessel y Walter H. F. Smith, Universidad de Hawái y NOAA.",
  ],
  [
    "MITECO · Red hidrográfica de España",
    "https://www.miteco.gob.es/es/cartografia-y-sig/ide/descargas/agua/red-hidrografica.html",
    "Se contrastaron tramos fluviales de La Raya con el mapa de ríos completos clasificados según Pfafstetter modificado.",
  ],
  [
    "Large Scale International Boundaries · 11.4",
    "https://catalog.data.gov/dataset/large-scale-international-boundaries",
    "U.S. Department of State, Office of the Geographer and Global Issues. Geometría más detallada en tramos coincidentes, adaptada de la edición del 24 de febrero de 2025.",
  ],
  [
    "geoBoundaries · Ciudad del Vaticano",
    "https://www.geoboundaries.org/api/current/gbOpen/VAT/ADM0/",
    "Contorno del enclave a mayor detalle, de geoBoundaries y Wikimedia Commons (2017). Dominio público.",
  ],
  [
    "NOAA · ETOPO 2022",
    "https://www.ncei.noaa.gov/products/etopo-global-relief-model",
    "Modelo de elevación global y batimetría de 60 segundos de arco.",
  ],
  [
    "NASA · Blue Marble Next Generation",
    "https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/",
    "Colores de la superficie derivados de observaciones MODIS de julio de 2004.",
  ],
  [
    "Mapzen Terrain Tiles · AWS Open Data",
    "https://github.com/tilezen/joerd/blob/master/docs/attribution.md",
    "Elevación de detalle bajo demanda. Fuentes regionales, resoluciones y atribuciones en el enlace.",
  ],
  [
    "ESA WorldCover 2021 · CC BY 4.0",
    "https://esa-worldcover.org/en/data-access",
    "Cobertura natural reinterpretada con colores propios a partir de los datos de Terrascope. © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium.",
  ],
  [
    "International Boundary Studies",
    "https://library.law.fsu.edu/Digital-Collections/LimitsinSeas/numericalibs.html",
    "Archivo histórico del Departamento de Estado de EE. UU. alojado por Florida State University. Algunos estudios son anteriores a las fronteras actuales.",
  ],
  [
    "Canadá y el Reino de Dinamarca · 2022",
    "https://www.canada.ca/en/global-affairs/news/2022/06/canada-and-the-kingdom-of-denmark-together-with-greenland-reach-historic-agreement-on-long-standing-boundary-disputes.html",
    "Acuerdo sobre la isla de Hans, también llamada Tartupaluk.",
  ],
  [
    "Solar System Scope · CC BY 4.0",
    "https://www.solarsystemscope.com/textures/",
    "Textura de nubes adaptada para la animación. Las nubes no son datos meteorológicos en directo.",
  ],
  [
    "Banco Mundial · Light Every Night · CC BY 4.0",
    "https://registry.opendata.aws/wb-light-every-night/",
    "Luces de las ciudades medidas por el sensor VIIRS entre 2024 y 2025 y compuestas por Earth Observation Group.",
  ],
  [
    "Astronomy Engine y d3-celestial",
    "https://github.com/cosinekitty/astronomy",
    "Cálculo del Sol, la Luna y los eclipses, y catálogo de estrellas con el contorno de la Vía Láctea.",
  ],
  [
    "VS Chamber Orchestra · Community Edition",
    "https://github.com/sgossner/VSCO-2-CE",
    "Muestras instrumentales CC0 de Sam Gossner y Simon Dalzell para la música original de Orbe.",
  ],
  [
    "Uncharted Territories · Tomás Pueyo",
    "https://unchartedterritories.tomaspueyo.com/",
    "Su mapa sobre el origen de las fronteras inspiró este atlas.",
  ],
]

export function Help({ method, close }: { method: boolean; close: () => void }) {
  const [tab, setTab] = useState(method ? 1 : 0)
  return (
    <Dialog title="Acerca de Orbe" onClose={close} className="help-dialog">
      <div className="dialog-heading">
        <h2>Orbe</h2>
        <Close onClick={close} />
      </div>
      <div className="tabs" role="group" aria-label="Acerca de">
        {["Navegación", "Método", "Fuentes"].map((t, i) => (
          <button key={i} onClick={() => setTab(i)} aria-pressed={tab === i}>
            {t}
          </button>
        ))}
      </div>
      <div className="help-body" key={tab}>
        {tab === 0 && (
          <>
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
              <Maximize size={14} /> Atajos de teclado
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
            <h3>Cómo se leen los colores</h3>
            <p>
              Una frontera puede seguir un río y tener origen colonial. Elige «Trazado» para dar prioridad al
              accidente natural o a la recta. En los demás tramos se muestra el contexto histórico
              predominante. «Origen» colorea la frontera completa por el contexto elegido para la pareja de
              países.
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
            <h3>Una interpretación de conjunto</h3>
            <p>
              Los porcentajes de las fichas miden la longitud de los trazos de este mapa. Cada tramo cuenta
              una sola vez. Son cifras aproximadas y redondeadas, sensibles a la escala, a la simplificación
              de curvas y al criterio con que se representan los límites en disputa.
            </p>
            <p>
              La clasificación combina notas editoriales con proximidad a la red hidrográfica, altura,
              pendiente y forma de la línea. Es una estimación a escala mundial. Los segmentos cortos y los
              meandros pueden aparecer simplificados o desplazados.
            </p>
            <p>
              La selección de fronteras parte de Natural Earth e incluye territorios, límites especiales y
              líneas de control. En tramos coincidentes se usa el detalle de LSIB, una fuente que refleja la
              posición de Estados Unidos. La línea de la isla de Hans es esquemática.
            </p>
            <p>
              Orbe es un atlas divulgativo. La representación no expresa una posición sobre soberanía ni sigue
              cambios militares en tiempo real. Puedes consultar la fuente cartográfica de cada tramo en su
              ficha.
            </p>
            <p>
              Los mapas históricos reflejan fechas concretas. Hasta 1871, los mapas mundiales son
              reconstrucciones aproximadas que incluyen pueblos y regiones culturales. Desde 1900 se usa el
              cierre de cada año, salvo el 1 de junio de 1914. Las diferencias también pueden deberse a la
              escala, al criterio de la fuente o a la ausencia de territorios pequeños. La geografía física
              que hay debajo es la misma en todas las épocas.
            </p>
            <p>
              La fecha de un episodio puede quedar entre dos mapas. La barra inferior identifica la
              reconstrucción elegida. Los recorridos son esquemáticos y los puntos indican lugares de
              referencia. Las ilustraciones reflejan la época y la mirada de quienes las crearon.
            </p>
            <p>
              El perfil de vuelo se calcula con el modelo global ETOPO. Una cima estrecha puede quedar por
              debajo de su cota real. En fronteras discontinuas, los traslados entre sectores no suman
              distancia. Las historias acompañan al viaje sin situar cada suceso bajo la cámara.
            </p>
            <p>
              El relieve está exagerado para facilitar su lectura. Los colores combinan vegetación, altura y
              profundidad. La superficie local tiene una resolución de unos 1,9 km en el ecuador. Al ampliar,
              se usa un modelo adicional si está disponible. Las texturas de satélite se aplican con una
              máscara de cobertura natural. Pueden quedar huellas humanas donde la clasificación del terreno
              es incompleta.
            </p>
            <button className="text-link" onClick={() => setTab(2)}>
              Consultar fuentes <ExternalLink size={14} />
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
              Las nubes, el mosaico de 2016 y la cobertura del suelo están sujetos a la licencia{" "}
              <a
                href="https://creativecommons.org/licenses/by/4.0/"
                target="_blank"
                rel="noopener noreferrer"
              >
                Creative Commons Atribución 4.0
              </a>
              .
            </p>
            <a href="./creditos.txt" target="_blank" rel="noopener noreferrer">
              Créditos y licencias completos <ExternalLink size={13} />
            </a>
          </>
        )}
      </div>
    </Dialog>
  )
}
