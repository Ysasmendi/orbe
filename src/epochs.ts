import { t } from "./i18n.ts"
import { prose } from "./prose.ts"

/** Negative numbers are civil years before Christ. Zero is reserved for the live atlas. */
export type Epoch = { year: number; name: string; story: string; regional?: true }

export const yearLabel = (year: number) =>
  year === 0
    ? t("Hoy", "Today")
    : year < 0
      ? -year + t(" a. C.", " BC")
      : year < 1000
        ? t(year + " d. C.", "AD " + year)
        : String(year)
export const mapId = (e: Epoch) => (e.regional ? "eeuu-" : "") + (e.year || "hoy")

function translated(epoch: Epoch): Epoch {
  const text = prose?.epochs[mapId(epoch)]
  return text ? { ...epoch, name: text[0], story: text[1] } : epoch
}

const world: Epoch[] = [
  {
    year: -500,
    name: "Grecia frente a Persia",
    story:
      "El Egeo separa y comunica a las polis griegas. En la costa de Asia Menor, ciudades que hablan griego pagan tributo a los reyes persas. En pocos años comenzará la revuelta jonia.",
  },
  {
    year: -400,
    name: "Tras la caída de Atenas",
    story:
      "Esparta ha vencido en la guerra del Peloponeso. Las polis conservan sus propios gobiernos aunque el mapa las agrupe en un mismo territorio. Al oeste, Cartago compite por los puertos de Sicilia.",
  },
  {
    year: -323,
    name: "El imperio de Alejandro",
    story:
      "Cuando Alejandro muere en Babilonia, sus ejércitos han llegado del Egeo al valle del Indo. Busca las montañas que separan Mesopotamia de la meseta iraní. Sus pasos unen dos mitades de este inmenso dominio.",
  },
  {
    year: -300,
    name: "Los herederos de Alejandro",
    story:
      "Tras la batalla de Ipso, las alianzas entre los generales vuelven a cambiar. El Nilo sostiene a los Ptolomeos, Seleuco gobierna desde Mesopotamia y en la India se afianza el imperio maurya.",
  },
  {
    year: -200,
    name: "Roma y Cartago",
    story:
      "Dos años después de la derrota de Aníbal en Zama, Roma ocupa los antiguos dominios cartagineses en Hispania. En el este de Asia, la dinastía Han se ha impuesto tras la caída de los Qin.",
  },
  {
    year: -100,
    name: "El mar de la República",
    story:
      "Desde Hispania hasta Asia Menor, las provincias de Roma rodean buena parte del Mediterráneo. El Egipto de los Ptolomeos aún conserva su independencia al otro lado del mar.",
  },
  {
    year: -1,
    name: "El mundo de Augusto",
    story:
      "Egipto ya está bajo el poder de Augusto. Siguiendo el Éufrates hacia el norte se llega a las tierras que se disputan Roma y los reyes partos. El siguiente siglo comienza en el año 1 d. C.",
  },
  {
    year: 100,
    name: "Los ríos de Trajano",
    story:
      "El Rin y el Danubio articulan la defensa de Roma en Europa. Al norte del bajo Danubio está Dacia, donde Trajano iniciará una campaña al año siguiente.",
  },
  {
    year: 200,
    name: "De Britania a Mesopotamia",
    story:
      "Las tropas de Septimio Severo han cruzado el Éufrates y ocupado ciudades del norte de Mesopotamia. Al otro extremo del imperio, un muro atraviesa el norte de Britania.",
  },
  {
    year: 300,
    name: "Cuatro gobernantes para Roma",
    story:
      "Diocleciano comparte el gobierno con otro augusto y dos césares. La tetrarquía distribuye ejércitos y tareas entre cuatro cortes para responder antes a las crisis fronterizas.",
  },
  {
    year: 400,
    name: "Dos cortes romanas",
    story:
      "Tras la muerte de Teodosio, sus hijos gobiernan desde cortes distintas. A orillas del Bósforo, Constantinopla controla el paso entre el mar Negro y el Mediterráneo.",
  },
  {
    year: 500,
    name: "Los reinos de Occidente",
    story:
      "En las antiguas provincias romanas de Occidente gobiernan francos, visigodos, ostrogodos y vándalos. En el sur de Asia, el poder de los Gupta se debilita.",
  },
  {
    year: 600,
    name: "Entre dos imperios",
    story:
      "Desde el Cáucaso hasta Mesopotamia, Bizancio y la Persia sasánida compiten por fortalezas y rutas comerciales. Más al este, los Sui han reunificado China.",
  },
  {
    year: 700,
    name: "El califato de Damasco",
    story:
      "Los omeyas han llevado su poder desde Siria hasta el Magreb y Asia central. En los Andes, Huari y Tiahuanaco crecen en torno a valles situados a gran altitud.",
  },
  {
    year: 800,
    name: "La Europa de Carlomagno",
    story:
      "Carlomagno atraviesa los Alpes para recibir la corona imperial en Roma. Al sur de los Pirineos gobierna el emir de Córdoba. Bagdad es la capital del califato abasí.",
  },
  {
    year: 900,
    name: "La herencia carolingia",
    story:
      "Los nietos de Carlomagno se repartieron el imperio en Verdún en 843. En los antiguos dominios francos, las sucesivas particiones han vuelto a cambiar la posición de las fronteras.",
  },
  {
    year: 1000,
    name: "De Córdoba al mar del Norte",
    story:
      "El califato de Córdoba domina gran parte de la península ibérica. En el Atlántico, navegantes nórdicos conectan Islandia con Groenlandia y alcanzan las costas de América.",
  },
  {
    year: 1100,
    name: "Rutas hacia Jerusalén",
    story:
      "Tras la toma de Jerusalén por la primera cruzada, el abastecimiento de los nuevos dominios latinos depende de los puertos del Levante. En China, los Song gobiernan desde Kaifeng.",
  },
  {
    year: 1200,
    name: "Del Níger al Mekong",
    story:
      "Las caravanas unen el Magreb con las cuencas del Senegal y el Níger. En el sudeste asiático, el imperio jemer organiza el agua y el cultivo del arroz alrededor de Angkor.",
  },
  {
    year: 1279,
    name: "El mundo de Kublai Kan",
    story:
      "La derrota de los últimos Song entrega el sur de China a la dinastía Yuan. Desde el mar Negro hasta el Pacífico, varios kanatos comparten una herencia mongola y rivalizan por las rutas terrestres.",
  },
  {
    year: 1300,
    name: "Las rutas de la estepa",
    story:
      "La Horda de Oro controla el bajo Volga. Al sur del Cáucaso, el Ilkanato gobierna Persia. Los mercaderes cruzan entre sus dominios para comunicar los puertos del mar Negro con Asia.",
  },
  {
    year: 1400,
    name: "Samarcanda y los timúridas",
    story:
      "Las campañas de Timur han convertido Samarcanda en el centro de un vasto dominio. En el Mediterráneo oriental, los otomanos rodean cada vez más los restos del Imperio bizantino.",
  },
  {
    year: 1492,
    name: "Granada y el Atlántico",
    story:
      "En enero los Reyes Católicos reciben las llaves de Granada. En octubre la expedición de Colón llega a las Bahamas. En América se superponen territorios de pueblos con historias y lenguas propias.",
  },
  {
    year: 1500,
    name: "Dos rutas hacia las Indias",
    story:
      "Vasco da Gama ya ha unido por mar Portugal con la India. La flota de Cabral toca las costas de Brasil. Castilla y Portugal se atribuyen derechos sobre territorios cuyos habitantes no participaron en el reparto.",
  },
  {
    year: 1530,
    name: "Los dominios de Carlos V",
    story:
      "Carlos reúne coronas ibéricas, la herencia borgoñona y el título de emperador. Los príncipes del Sacro Imperio mantienen sus propios poderes. Al otro lado del Atlántico, los españoles aún no han llegado a Cuzco.",
  },
  {
    year: 1600,
    name: "La Monarquía Hispánica",
    story:
      "Felipe III gobierna las coronas de Castilla, Aragón y Portugal, cada una con sus leyes. Las rutas marítimas conectan Sevilla, Veracruz, Acapulco y Manila. En Londres se funda la East India Company.",
  },
  {
    year: 1650,
    name: "Después de Westfalia",
    story:
      "La Monarquía Hispánica ha reconocido la independencia de las Provincias Unidas. Sigue en guerra con Francia y con Portugal, que en 1640 proclamó rey al duque de Braganza.",
  },
  {
    year: 1700,
    name: "Una corona en disputa",
    story:
      "Carlos II muere sin descendencia y deja la Monarquía Hispánica a Felipe de Anjou. La posibilidad de que los Borbones reúnan un poder tan amplio desencadenará una guerra en Europa.",
  },
  {
    year: 1715,
    name: "El reparto de Utrecht",
    story:
      "Felipe V conserva la Corona española, pero los tratados de Utrecht y Rastatt han transferido antiguas posesiones europeas a Austria y Saboya. Gran Bretaña ha obtenido Gibraltar y Menorca.",
  },
  {
    year: 1783,
    name: "La paz de París",
    story:
      "Gran Bretaña reconoce la independencia de Estados Unidos. En el golfo de Bengala, una compañía comercial británica ya tiene autoridad para recaudar impuestos en extensas regiones.",
  },
  {
    year: 1800,
    name: "Revoluciones atlánticas",
    story:
      "Francia es una república. En la colonia de Saint-Domingue la población esclavizada se ha rebelado y Toussaint Louverture ha consolidado su poder. La independencia de Haití llegará en 1804.",
  },
  {
    year: 1815,
    name: "El mundo de Viena",
    story:
      "Tras las guerras napoleónicas, Austria vuelve al norte de Italia. En América se disputan las antiguas jurisdicciones de la monarquía española.",
  },
  {
    year: 1871,
    name: "Nuevas uniones",
    story:
      "Italia acaba de incorporar Roma y se proclama el Imperio alemán. En África conviven reinos, confederaciones y enclaves coloniales.",
  },
  {
    year: 1900,
    name: "Imperios y colonias",
    story:
      "El reparto colonial ha transformado África. En el océano Índico, el Raj británico todavía reúne territorios de las actuales India, Pakistán y Bangladés.",
  },
  {
    year: 1914,
    name: "Antes de la Gran Guerra",
    story:
      "El 1 de junio aún existen los imperios austrohúngaro, ruso y otomano. Sigue el Danubio y busca Bosnia para situar el comienzo de la crisis.",
  },
  {
    year: 1919,
    name: "Después del armisticio",
    story:
      "Austria y Hungría aparecen separadas y surge Checoslovaquia. Varias fronteras de Europa oriental siguen en negociación o en disputa.",
  },
  {
    year: 1938,
    name: "La Europa de Múnich",
    story:
      "Alemania se ha anexionado Austria y los Sudetes. Compara los contornos de Checoslovaquia y Polonia con el siguiente mapa.",
  },
  {
    year: 1945,
    name: "Un continente dividido",
    story:
      "Polonia se desplaza al oeste y Alemania queda bajo ocupación. En Asia, Corea ha salido del dominio japonés. Los ajustes continuarán durante años.",
  },
  {
    year: 1960,
    name: "El año de África",
    story:
      "Diecisiete países africanos alcanzan la independencia en un solo año. Muchos conservan los antiguos límites administrativos de las colonias.",
  },
  {
    year: 1975,
    name: "El fin del imperio portugués",
    story:
      "Angola y Mozambique se independizan. En el sur de Asia, el antiguo Pakistán Oriental ya aparece como Bangladés.",
  },
  {
    year: 1989,
    name: "Cae el Muro",
    story:
      "El Muro de Berlín se ha abierto. Aún hay dos Alemanias y la Unión Soviética se extiende hasta el Pacífico.",
  },
  {
    year: 1991,
    name: "La disolución soviética",
    story:
      "Quince repúblicas sustituyen a la Unión Soviética. En los Balcanes comienza la desintegración de Yugoslavia y su reconocimiento internacional llegará por etapas.",
  },
  {
    year: 2000,
    name: "El cambio de milenio",
    story:
      "Chequia y Eslovaquia llevan siete años separadas. Al sur del mar Rojo, Eritrea ya es independiente y Etiopía ha perdido su salida al mar.",
  },
  {
    year: 2012,
    name: "Dos Sudanes",
    story:
      "Sudán del Sur ha accedido a la independencia. En el archipiélago malayo, Timor Oriental lleva una década como Estado soberano.",
  },
  {
    year: 2019,
    name: "Último corte de CShapes",
    story:
      "Este mapa recoge la situación que codifica CShapes hasta el 31 de diciembre de 2019. Algunas diferencias con el atlas actual se deben a la escala y a los criterios cartográficos.",
  },
  {
    year: 0,
    name: "Fronteras actuales",
    story: "Vuelve al atlas de trazados y orígenes para explorar las historias de cada frontera.",
  },
]
export const epochs = world.map(translated)
const states = (year: number, name: string, story: string) =>
  translated({ year, name, story, regional: true })

// This is an independent regional series. Never substitute it for a world
// map, even in 1783, which is present in both collections.
export const usEpochs = [
  states(
    1783,
    "Los trece estados",
    "El tratado de París reconoce la independencia de los trece estados. Massachusetts incluye el futuro Maine y Virginia llega hasta el Misisipi. Vermont se gobierna por separado y las reclamaciones occidentales se solapan.",
  ),
  states(
    1787,
    "El Territorio del Noroeste",
    "La Ordenanza del Noroeste organiza las tierras entre el Ohio, el Misisipi y los Grandes Lagos. Las naciones indígenas de la región disputan la ocupación estadounidense.",
  ),
  states(
    1790,
    "Al sur del Ohio",
    "Carolina del Norte cede sus tierras occidentales al gobierno federal. Allí se crea el Territorio del Suroeste, que terminará convirtiéndose en Tennessee.",
  ),
  states(
    1803,
    "La compra de Luisiana",
    "Francia transfiere a Estados Unidos sus derechos sobre una enorme extensión al oeste del Misisipi. Las cabeceras de los ríos aún están mal cartografiadas por los firmantes y el alcance de la compra es incierto.",
  ),
  states(
    1812,
    "Un estado junto al golfo",
    "Luisiana se convierte en estado. El resto del territorio adquirido a Francia se administra en gran parte como Territorio de Misuri. La soberanía sobre Oregón sigue en disputa.",
  ),
  states(
    1820,
    "El compromiso de Misuri",
    "Maine entra en la Unión como estado libre. Al oeste del Misisipi, una ley prohíbe la esclavitud en gran parte de las tierras de la compra de Luisiana al norte del paralelo 36° 30′, con la excepción de Misuri.",
  ),
  states(
    1830,
    "La expulsión indígena",
    "La Ley de Traslado de los Indios da al presidente instrumentos para impulsar la expulsión de pueblos del sudeste hacia tierras al oeste del Misisipi. Los límites administrativos ocultan los territorios de esas naciones.",
  ),
  states(
    1838,
    "El Sendero de las Lágrimas",
    "El ejército obliga a miles de cheroquis a abandonar sus hogares y marchar al Territorio Indio. Al sur, Texas se ha declarado independiente de México, que rechaza esa separación.",
  ),
  states(
    1845,
    "La anexión de Texas",
    "Texas se incorpora a la Unión en diciembre. La representación recoge la reclamación estadounidense hasta el río Bravo. México nunca aceptó ese límite para Texas.",
  ),
  states(
    1846,
    "El paralelo 49",
    "Estados Unidos y Gran Bretaña acuerdan la frontera de Oregón, con una excepción para la isla de Vancouver. Al sur ya ha comenzado la guerra entre Estados Unidos y México.",
  ),
  states(
    1848,
    "La cesión mexicana",
    "El Tratado de Guadalupe Hidalgo pone fin a la guerra. Estados Unidos adquiere Alta California y Nuevo México. Al norte, Oregón ya tiene gobierno territorial.",
  ),
  states(
    1850,
    "California entra en la Unión",
    "La fiebre del oro acelera el ingreso de California como estado libre. El compromiso de 1850 crea los territorios de Utah y Nuevo México y reduce las pretensiones de Texas.",
  ),
  states(
    1854,
    "Kansas y Nebraska",
    "La ley de Kansas y Nebraska permite decidir localmente sobre la esclavitud en esos territorios. Al sur, la compra de La Mesilla modifica el límite con México.",
  ),
  states(
    1861,
    "En vísperas del ferrocarril",
    "Kansas ya es un estado. Se han creado los territorios de Colorado, Nevada y Dakota. Esta serie sigue la división administrativa federal y omite la secesión de los estados confederados durante la guerra civil.",
  ),
  states(
    1869,
    "El ferrocarril transcontinental",
    "Las vías procedentes de California y Nebraska se unen en el territorio de Utah. La expansión ferroviaria acelera la colonización de las Grandes Llanuras y la desposesión de sus pueblos.",
  ),
]
export const epochByYear = new Map(epochs.map((e) => [e.year, e]))
export const epochById = new Map([...epochs, ...usEpochs].map((e) => [mapId(e), e]))
// The last year before 1 CE is 1 BCE. There is no civil year zero.
const serial = (year: number) => (year < 0 ? year + 1 : year)
export function closestEpoch(year: number) {
  if (!Number.isInteger(year) || !year || year < epochs[0].year) return
  const gap = (e: Epoch) => Math.abs(serial(e.year) - serial(year))
  return epochs.slice(0, -1).reduce((a, b) => (gap(b) < gap(a) ? b : a))
}
