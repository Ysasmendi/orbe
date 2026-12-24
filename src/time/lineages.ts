/** Long lives that change name on the maps.
 *
 * Every line of `names` is a name as the maps write it. "@a..b" limits it to
 * the maps between two years, both included. Colonies, protectorates and
 * mandates follow a plus sign. They count as part of the life while they
 * depended on it, and the panel tells them apart. Whether Rome continues in
 * Byzantium or the caliphate in Baghdad is a reading, and it is told so. */
type Entry = { id: string; title: string; colour: string; intro: string; names: string }

const entries: Entry[] = [
  {
    id: "roma",
    title: "Roma y Bizancio",
    colour: "#e0635a",
    intro:
      "Una ciudad del Tíber rodea todo el Mediterráneo y después se encoge durante mil años. Los habitantes del Imperio bizantino se llamaban a sí mismos romanos. Aquí se siguen las dos mitades hasta 1453.",
    names: `República romana; Imperio romano; Tetrarquía romana · Diocleciano; Tetrarquía romana · Maximiano;
      Tetrarquía romana · Constancio Cloro; Tetrarquía romana · Galerio; Imperio romano de Occidente;
      Imperio romano de Oriente; Imperio bizantino`,
  },
  {
    id: "mongoles",
    title: "Los imperios mongoles",
    colour: "#6fb1e4",
    intro:
      "En setenta años, los descendientes de Gengis Kan reúnen el mayor territorio continuo de la historia. Después se reparte en kanatos que comercian entre sí y se hacen la guerra.",
    names: `Mongoles@1100..1100; Imperio mongol; Gran Kanato; Kanato de Chagatai; Kanato de la Horda de Oro;
      Ilkanato; Horda Blanca; Horda Azul; Horda de Oro`,
  },
  {
    id: "china",
    title: "China",
    colour: "#e9bd62",
    intro:
      "Se une, se parte y vuelve a unirse. Los nombres del mapa son los de sus dinastías. En 1279 y 1300 la gobiernan los mongoles, que también aparecen en su propia vida.",
    names: `Estados del período Zhou; Qin; Imperio han; China de los Han; Jin@300..400; Dinastías del sur de China;
      Toba Wei; Imperio Sui; China de Wu Zetian; Imperio Tang; Imperio Song; Gran Kanato@1279..1300;
      China de los Ming; Señoríos tras la caída de los Ming; Imperio Qing; China`,
  },
  {
    id: "persia",
    title: "Persia e Irán",
    colour: "#c08be0",
    intro:
      "El primer gran imperio de estos mapas cae ante Alejandro y renace dos veces antes de la conquista árabe. Vuelve a tener un estado propio con los safávidas y desde 1935 usa en el extranjero el nombre de Irán.",
    names: `Imperio persa aqueménida; Partia; Imperio parto; Persia sasánida; Imperio sasánida;
      Dependencias sasánidas; Imperio safávida; Persia; Irán`,
  },
  {
    id: "califatos",
    title: "Los califatos de Damasco y Bagdad",
    colour: "#7fc58c",
    intro:
      "En un siglo, un estado nacido en Arabia va del Atlántico al Indo. Los abasíes trasladan el centro a Irak. En estos mapas, las provincias que obedecían solo de nombre pueden tener su propio color.",
    names: `Califato omeya; Califato abasí`,
  },
  {
    id: "egipto",
    title: "Egipto",
    colour: "#d99a5b",
    intro:
      "Desde los faraones griegos hasta la república, el Nilo es casi siempre el centro de un estado o la provincia más rica de otro. Los huecos corresponden a los siglos en que lo gobernaron Roma, los califatos y los otomanos.",
    names: `Reino ptolemaico; Califato fatimí; Sultanato mameluco; Egipto`,
  },
  {
    id: "otomano",
    title: "Del Imperio otomano a Turquía",
    colour: "#5cc4bd",
    intro:
      "Empieza a ambos lados de los estrechos, hereda Constantinopla y llega a las puertas de Viena, a Argel y al Yemen. La república de 1923 conserva Anatolia y un pequeño trozo de Europa.",
    names: `Imperio otomano; Turquía`,
  },
  {
    id: "espana",
    title: "España y su imperio",
    colour: "#e9a23b",
    intro:
      "Dos coronas unidas por un matrimonio reclaman medio continente americano. Entre 1580 y 1640 comparte rey con Portugal, que aquí tiene su propia vida. Los mapas pintan como suyas tierras que nunca llegó a controlar.",
    names: `León; Castilla; Aragón; Corona de Castilla; Corona de Aragón; España;
      +Cuba española; La Española bajo dominio español; Nueva España; Virreinato de Nueva España; Virreinato del Perú;
      Virreinato de Nueva Granada; Virreinato del Río de la Plata; Florida española; Florida@1650..1700; Luisiana@1783..1800;
      Santo Domingo español; Países Bajos españoles y Luxemburgo; Filipinas@1600..1871; Guinea española;
      Protectorado español en Marruecos; África Occidental Española; Sáhara español; Guinea Ecuatorial@1900..1960`,
  },
  {
    id: "portugal",
    title: "Portugal y su imperio",
    colour: "#8fce7a",
    intro:
      "El primer imperio marítimo de Europa y también el último en marcharse de África. Su frontera con España casi no se ha movido desde el siglo XIII.",
    names: `Portugal;
      +Brasil portugués; Angola@1815..1960; Angola portuguesa; Mozambique@1871..1960; África Oriental Portuguesa;
      Bahía de Maputo; Guinea portuguesa; Guinea-Bisáu@1900..1960; Cabo Verde@1900..1960; Goa; Timor Oriental@1900..1960`,
  },
  {
    id: "gran-bretana",
    title: "Gran Bretaña y su imperio",
    colour: "#e58fb4",
    intro:
      "Un reino que perdió casi todas sus tierras de Francia construyó el imperio más extenso del siglo XX. Los dominios con gobierno propio, como Canadá o Australia, se cuentan aquí hasta 1919.",
    names: `Inglaterra; Inglaterra e Irlanda; Gran Bretaña; Reino Unido de Gran Bretaña e Irlanda; Reino Unido;
      +Territorio inglés; Reino de Irlanda; Virginia; Colonia de la bahía de Massachusetts; Colonias británicas en América; Carolina del Sur;
      Tierra de Rupert; Quebec; Península de Acadia; Canadá@1815..1919; Terranova; Jamaica@1715..1960; Bahamas@1715..1960;
      Barbados@1783..1960; Trinidad; Trinidad y Tobago@1900..1960; Belice@1815..1975; Guayana británica; Guiana; Guyana@1900..1960;
      Bengala · Compañía de las Indias Orientales; Madrás · Compañía de las Indias Orientales;
      Territorios de la Compañía de las Indias Orientales; Compañía Británica de las Indias Orientales;
      Raj británico; India británica; Birmania@1938..1945; Ceilán@1815..1945; Malaya@1871..1871; Estados malayos federados;
      Estados malayos no federados; Colonias del Estrecho; Borneo del Norte; Sarawak; Hong Kong; Brunéi@1900..1975;
      Maldivas@1900..1960; Nueva Gales del Sur; Victoria; Queensland; Australia Meridional; Australia Occidental;
      Territorio del Norte; Tasmania; Australia@1914..1919; Papua@1900..1900; Nueva Zelanda@1900..1919; Fiyi@1900..1960;
      Islas Salomón@1900..1975; Colonia del Cabo@1815..1900; Natal; Basutoland; Griqualand West; Transvaal@1900..1900;
      Estado Libre de Orange@1900..1900; Sudáfrica@1914..1919; Bechuanalandia; Suazilandia@1914..1960; Lesoto@1900..1960;
      Rodesia del Nordeste; Rodesia del Noroeste; Rodesia del Norte; Rodesia del Sur; Nyasalandia; Federación de Rodesia y Nyasalandia;
      Costa de Oro; Sierra Leona@1815..1960; Gambia@1871..1960; Lagos; Nigeria del Norte; Nigeria del Sur; Nigeria@1914..1945;
      Camerún británico; Togo británico; Kenia@1900..1960; Uganda@1900..1960; Zanzíbar@1900..1960; Tanganica;
      Somalilandia británica; Sudán@1900..1945; Egipto@1919..1919; Mauricio@1900..1960; Malta@1815..1960; Chipre@1919..1945;
      Palestina; Jordania@1938..1945; Aden; East Aden Protectorate; Catar@1919..1960; Emiratos Árabes Unidos@1900..1960`,
  },
  {
    id: "francia",
    title: "Francia y su imperio",
    colour: "#7d95ee",
    intro:
      "La parte occidental de la herencia de Carlomagno crece hacia el Rin y los Alpes. Tuvo dos imperios de ultramar. El americano se perdió casi entero entre 1763 y 1804. El africano y asiático se deshizo entre 1954 y 1977.",
    names: `Francia Occidental; Reino de Francia; Francia;
      +Nueva Francia; Luisiana@1715..1715; Saint-Domingue; Cayenne; Guayana francesa; Inini; Martinica; Guadalupe; Reunión;
      Argelia@1871..1960; Túnez@1900..1945; Marruecos@1914..1945; África Occidental Francesa; Senegal@1815..1945;
      Costa de Marfil@1900..1945; Guinea@1900..1945; Malí@1914..1945; Níger@1914..1945; Mauritania@1914..1945; Alto Volta@1919..1945;
      Dahomey@1900..1945; Cotonou; Gabón@1871..1945; Congo@1900..1945; Chad@1900..1945; República Centroafricana@1914..1945;
      Togo@1938..1945; Camerún@1919..1945; Madagascar@1900..1945; Comoras@1960..1960; Yibuti@1900..1975;
      Indochina francesa; Vietnam@1900..1945; Laos@1900..1945; Camboya@1900..1945; Siria@1938..1938; Líbano@1938..1938;
      Nueva Caledonia y dependencias; Polinesia francesa`,
  },
  {
    id: "alemania",
    title: "Del Sacro Imperio a Alemania",
    colour: "#d3cf66",
    intro:
      "Durante ocho siglos fue una red de cientos de territorios con un emperador elegido. Se unió en 1871, perdió dos guerras mundiales y se dividió. Es un país unido de nuevo desde 1990.",
    names: `Francia Oriental; Sacro Imperio Romano Germánico; Confederación Alemana del Norte; Imperio alemán; Alemania;
      Zonas occidentales de Alemania; Zona soviética de Alemania; Alemania Occidental; Alemania Oriental;
      +Togo alemán@1900..1914; Camerún alemán; África Oriental Alemana; África del Sudoeste@1900..1914; Nueva Guinea Alemana`,
  },
  {
    id: "austria",
    title: "Los Habsburgo y Austria",
    colour: "#cfa07a",
    intro:
      "Una familia reúne por herencias, bodas y guerras a media docena de pueblos junto al Danubio. En 1918 todo se deshace en pocas semanas y queda un país pequeño.",
    names: `Monarquía de los Habsburgo de Austria; Imperio austríaco; Austria-Hungría; Austria;
      +Países Bajos austríacos; Milán austríaco; Lombardía@1715..1815; Véneto@1800..1815`,
  },
  {
    id: "rusia",
    title: "Rusia y la Unión Soviética",
    colour: "#74a7d8",
    intro:
      "El principado de Moscú se libra de los kanes y no deja de crecer hasta el Pacífico. En 1991 sus fronteras vuelven, en el oeste, a líneas parecidas a las del siglo XVII.",
    names: `Gran Principado de Moscú; Zarato de Moscovia; Imperio ruso; Rusia soviética; Unión Soviética; Rusia;
      +Bujará; Khiva`,
  },
  {
    id: "polonia",
    title: "Polonia",
    colour: "#f08a9c",
    intro:
      "Fue uno de los mayores estados de Europa, desapareció del mapa durante 123 años y volvió en 1918. Después de 1945 todo el país se desplazó hacia el oeste.",
    names: `Polonia; Polonia y Lituania; Mancomunidad de Polonia y Lituania`,
  },
  {
    id: "hungria",
    title: "Hungría",
    colour: "#9fc46b",
    intro:
      "Un reino que ocupaba toda la llanura entre los Alpes y los Cárpatos. Los otomanos y los Habsburgo se lo repartieron, y el tratado de Trianón redujo su tamaño a menos de un tercio.",
    names: `Hungría; Reino de Hungría`,
  },
  {
    id: "italia",
    title: "Italia",
    colour: "#66c9a0",
    intro:
      "Durante trece siglos la península fue un mosaico de ciudades, ducados y dominios extranjeros. La casa de Saboya la une desde el Piamonte. Su imperio africano dura unos sesenta años.",
    names: `Cerdeña y Piamonte; Reino de Cerdeña; Italia@1871..2019;
      +Eritrea@1900..1938; Somalia italiana; Libia@1914..1938; Etiopía@1938..1938`,
  },
  {
    id: "paises-bajos",
    title: "Los Países Bajos y su imperio",
    colour: "#f0a05e",
    intro:
      "Siete provincias rebeldes se independizan de España y dominan el comercio marítimo del siglo XVII. Una compañía privada empezó la conquista de lo que hoy es Indonesia.",
    names: `Provincias Unidas; República Bátava; Países Bajos;
      +Nueva Ámsterdam; Brasil neerlandés; Essequibo; Guayana neerlandesa; Surinam@1650..1960; Antillas Neerlandesas;
      Formosa neerlandesa; Ceilán neerlandés; Asentamientos neerlandeses; Colonia del Cabo@1715..1800;
      Indias Orientales Neerlandesas; Nueva Guinea Occidental`,
  },
  {
    id: "belgica",
    title: "Bélgica y el Congo",
    colour: "#d6b14f",
    intro:
      "Un país pequeño nacido en 1830. Su rey Leopoldo II poseyó a título personal un territorio setenta y cinco veces mayor, donde murieron millones de personas según muchas estimaciones. Bélgica lo administró desde 1908 hasta 1960.",
    names: `Bélgica; +Estado Libre del Congo; Congo Belga; Ruanda-Urundi`,
  },
  {
    id: "estados-unidos",
    title: "Estados Unidos",
    colour: "#6f9fe0",
    intro:
      "Trece colonias de la costa atlántica llegan al Pacífico en 65 años mediante compras, tratados y guerras. Las naciones indígenas perdieron la tierra que el mapa va coloreando.",
    names: `Estados Unidos; +Alaska; Hawái; Puerto Rico; Filipinas@1900..1945`,
  },
  {
    id: "mexico",
    title: "México",
    colour: "#58b98a",
    intro:
      "La Triple Alianza mexica dominaba el centro del país actual. Tres siglos de gobierno español separan sus mapas de los del México independiente, que perdió la mitad norte en 1848.",
    names: `Mexicas · Triple Alianza; Imperio mexica; México`,
  },
  {
    id: "incas",
    title: "El Imperio inca",
    colour: "#e8836b",
    intro:
      "El Tahuantinsuyo unió los Andes con caminos y almacenes en menos de un siglo. No usaba escritura ni moneda, y se gobernaba con cuerdas de nudos.",
    names: `Tahuantinsuyo · Imperio inca`,
  },
  {
    id: "india",
    title: "Los grandes imperios de la India",
    colour: "#ef9a6a",
    intro:
      "Mauryas, guptas, sultanes de Delhi y mogoles reunieron buena parte del subcontinente, con siglos de muchos reinos entre medias. No forman un solo estado que continúa. La colonia británica cuenta en la vida de Gran Bretaña.",
    names: `Magadha; Imperio maurya; Imperio gupta; Norte de la India; Sultanato de Delhi; Imperio mogol; India`,
  },
  {
    id: "japon",
    title: "Japón",
    colour: "#e27f9a",
    intro:
      "Las islas principales comparten emperador desde hace unos quince siglos, aunque gobernaran otros. Su expansión por Asia dura medio siglo y acaba en 1945.",
    names: `Yamato; Japón; Japón en época de los Fujiwara; Shogunato de Kamakura; Japón en el período Sengoku;
      Shogunato Tokugawa; Imperio del Japón; +Taiwán@1900..1938; Corea@1914..1938; Sajalín meridional`,
  },
  {
    id: "corea",
    title: "Corea",
    colour: "#79c6e0",
    intro:
      "Una de las fronteras más antiguas del mundo es la del río Yalu. La península estuvo unida unos mil años, pasó a Japón en 1910 y se partió en dos en 1945.",
    names: `Silla; Goryeo; Corea; Corea del Norte; Corea del Sur`,
  },
  {
    id: "vietnam",
    title: "Vietnam",
    colour: "#8fd06a",
    intro:
      "Nació junto al río Rojo y tardó ocho siglos en bajar hasta el Mekong. Estuvo dividido de 1954 a 1976, con las dos mitades en guerra.",
    names: `Đại Việt; Annam; Cochinchina; Vietnam; Vietnam del Norte; Vietnam del Sur`,
  },
  {
    id: "jemeres",
    title: "Los jemeres y Camboya",
    colour: "#c98bd6",
    intro:
      "Angkor fue la capital de un imperio que ocupaba buena parte del sudeste asiático. Sus vecinos, Siam y Vietnam, lo fueron estrechando durante cinco siglos.",
    names: `Funan; Chen-La; Imperio jemer; Camboya`,
  },
  {
    id: "niger",
    title: "Los imperios del Níger",
    colour: "#e6b04c",
    intro:
      "Ghana, Malí y Songhai se suceden junto a los ríos Senegal y Níger, en el cruce del oro del sur y la sal del desierto. Los países actuales de Ghana y Malí tomaron de ellos el nombre.",
    names: `Imperio de Ghana; Malí@1000..1715; Songhai`,
  },
  {
    id: "etiopia",
    title: "De Axum a Etiopía",
    colour: "#9bb95a",
    intro:
      "El reino de Axum comerciaba con Roma y con la India. Su heredero en las montañas fue uno de los dos únicos países africanos que esquivaron el reparto colonial, salvo cinco años de ocupación italiana.",
    names: `Axum; Etiopía`,
  },
  {
    id: "armenia",
    title: "Armenia",
    colour: "#e07a72",
    intro:
      "Aparece en estos mapas en el año 323 a. C. y sigue en el de 2019. Entre medias pasa siglos sin un estado propio, repartida entre los imperios vecinos.",
    names: `Armenia`,
  },
  {
    id: "yugoslavia",
    title: "Yugoslavia",
    colour: "#7bbfb5",
    intro:
      "Nace en 1918 para reunir a los eslavos del sur y se rompe en guerras desde 1991. El estado que todavía lleva su nombre en el mapa de 2000 solo incluía Serbia y Montenegro.",
    names: `Reino de los Serbios, Croatas y Eslovenos; Yugoslavia`,
  },
]

export type Span = { name: string; from: number; to: number; colony: boolean }
export type Lineage = Omit<Entry, "names"> & { names: Span[] }

export const lineages: Lineage[] = entries.map(({ names, ...rest }) => {
  let colony = false
  return {
    ...rest,
    names: names.split(";").map((item) => {
      let text = item.trim().replace(/\s+/g, " ")
      if (text.startsWith("+")) {
        colony = true
        text = text.slice(1)
      }
      const [name, range] = text.split("@")
      const [from, to] = range ? range.split("..").map(Number) : [-Infinity, Infinity]
      return { name, from, to, colony }
    }),
  }
})
export const lineageById = new Map(lineages.map((l) => [l.id, l]))

const byName = new Map<string, { span: Span; lineage: Lineage }[]>()
for (const lineage of lineages)
  for (const span of lineage.names) {
    const list = byName.get(span.name)
    if (list) list.push({ span, lineage })
    else byName.set(span.name, [{ span, lineage }])
  }
/** The life that a name of a map belongs to. The first one listed wins. */
export const lineageOf = (name: string, year: number) =>
  byName.get(name)?.find(({ span }) => year >= span.from && year <= span.to)?.lineage
