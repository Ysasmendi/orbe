import { useState } from "react"
import {
  ExternalLink,
  Hand,
  Layers,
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
  ["+ / −", "Zoom"],
  ["Mayús + ← →", "Girar"],
  ["Mayús + ↑ ↓", "Inclinar"],
  ["R", "Vista inicial"],
  ["F", "Pantalla completa"],
  ["Esc", "Cerrar"],
]
const sources = [
  [
    "Natural Earth · escala 1:10 millones",
    "https://www.naturalearthdata.com/",
    "Países, territorios, límites terrestres y lugares naturales. Las coordenadas de los paisajes son centros visuales aproximados. Datos de dominio público.",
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
              El relieve está exagerado para facilitar su lectura. Los colores combinan vegetación, altura y
              profundidad. La superficie local tiene una resolución de unos 1,9 km en el ecuador. Al ampliar,
              se usa un modelo adicional si está disponible.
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
              Las nubes y la cobertura del suelo están sujetas a la licencia{" "}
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
