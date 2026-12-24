import { english, same } from "../i18n.ts"

/** Long lives that change name on the maps.
 *
 * Every line of `names` is a name as the maps write it. "@a..b" limits it to
 * the maps between two years, both included. Colonies, protectorates and
 * mandates follow a plus sign. They count as part of the life while they
 * depended on it, and the panel tells them apart. Whether Rome continues in
 * Byzantium or the caliphate in Baghdad is a reading, and it is told so. */
type Entry = { id: string; colour: string; names: string }
const { prose } = english ? await import("./lineages.en.ts") : await import("./lineages.es.ts")

const entries: Entry[] = [
  {
    id: "roma",
    colour: "#e39d95",
    names:
      same(`República romana; Imperio romano; Tetrarquía romana · Diocleciano; Tetrarquía romana · Maximiano;
      Tetrarquía romana · Constancio Cloro; Tetrarquía romana · Galerio; Imperio romano de Occidente;
      Imperio romano de Oriente; Imperio bizantino`),
  },
  {
    id: "mongoles",
    colour: "#99c7eb",
    names:
      same(`Mongoles@1100..1100; Imperio mongol; Gran Kanato; Kanato de Chagatai; Kanato de la Horda de Oro;
      Ilkanato; Horda Blanca; Horda Azul; Horda de Oro`),
  },
  {
    id: "china",
    colour: "#eacb8f",
    names:
      same(`Estados del período Zhou; Qin; Imperio han; China de los Han; Jin@300..400; Dinastías del sur de China;
      Toba Wei; Imperio Sui; China de Wu Zetian; Imperio Tang; Imperio Song; Gran Kanato@1279..1300;
      China de los Ming; Señoríos tras la caída de los Ming; Imperio Qing; China`),
  },
  {
    id: "persia",
    colour: "#d0aee6",
    names: same(`Imperio persa aqueménida; Partia; Imperio parto; Persia sasánida; Imperio sasánida;
      Dependencias sasánidas; Imperio safávida; Persia; Irán`),
  },
  {
    id: "califatos",
    colour: "#a3d3ab",
    names: same(`Califato omeya; Califato abasí`),
  },
  {
    id: "egipto",
    colour: "#e4b68c",
    names: same(`Reino ptolemaico; Califato fatimí; Sultanato mameluco; Egipto`),
  },
  {
    id: "otomano",
    colour: "#90d3cd",
    names: same(`Imperio otomano; Turquía`),
  },
  {
    id: "espana",
    colour: "#e8bd88",
    names: same(`León; Castilla; Aragón; Corona de Castilla; Corona de Aragón; España;
      +Cuba española; La Española bajo dominio español; Nueva España; Virreinato de Nueva España; Virreinato del Perú;
      Virreinato de Nueva Granada; Virreinato del Río de la Plata; Florida española; Florida@1650..1700; Luisiana@1783..1800;
      Santo Domingo español; Países Bajos españoles y Luxemburgo; Filipinas@1600..1871; Guinea española;
      Protectorado español en Marruecos; África Occidental Española; Sáhara español; Guinea Ecuatorial@1900..1960`),
  },
  {
    id: "portugal",
    colour: "#afd8a2",
    names: same(`Portugal;
      +Brasil portugués; Angola@1815..1960; Angola portuguesa; Mozambique@1871..1960; África Oriental Portuguesa;
      Bahía de Maputo; Guinea portuguesa; Guinea-Bisáu@1900..1960; Cabo Verde@1900..1960; Goa; Timor Oriental@1900..1960`),
  },
  {
    id: "gran-bretana",
    colour: "#ecaec7",
    names:
      same(`Inglaterra; Inglaterra e Irlanda; Gran Bretaña; Reino Unido de Gran Bretaña e Irlanda; Reino Unido;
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
      Palestina; Jordania@1938..1945; Aden; East Aden Protectorate; Catar@1919..1960; Emiratos Árabes Unidos@1900..1960`),
  },
  {
    id: "francia",
    colour: "#a4b6f0",
    names: same(`Francia Occidental; Reino de Francia; Francia;
      +Nueva Francia; Luisiana@1715..1715; Saint-Domingue; Cayenne; Guayana francesa; Inini; Martinica; Guadalupe; Reunión;
      Argelia@1871..1960; Túnez@1900..1945; Marruecos@1914..1945; África Occidental Francesa; Senegal@1815..1945;
      Costa de Marfil@1900..1945; Guinea@1900..1945; Malí@1914..1945; Níger@1914..1945; Mauritania@1914..1945; Alto Volta@1919..1945;
      Dahomey@1900..1945; Cotonou; Gabón@1871..1945; Congo@1900..1945; Chad@1900..1945; República Centroafricana@1914..1945;
      Togo@1938..1945; Camerún@1919..1945; Madagascar@1900..1945; Comoras@1960..1960; Yibuti@1900..1975;
      Indochina francesa; Vietnam@1900..1945; Laos@1900..1945; Camboya@1900..1945; Siria@1938..1938; Líbano@1938..1938;
      Nueva Caledonia y dependencias; Polinesia francesa`),
  },
  {
    id: "alemania",
    colour: "#d8d795",
    names:
      same(`Francia Oriental; Sacro Imperio Romano Germánico; Confederación Alemana del Norte; Imperio alemán; Alemania;
      Zonas occidentales de Alemania; Zona soviética de Alemania; Alemania Occidental; Alemania Oriental;
      +Togo alemán@1900..1914; Camerún alemán; África Oriental Alemana; África del Sudoeste@1900..1914; Nueva Guinea Alemana`),
  },
  {
    id: "austria",
    colour: "#dcba9f",
    names: same(`Monarquía de los Habsburgo de Austria; Imperio austríaco; Austria-Hungría; Austria;
      +Países Bajos austríacos; Milán austríaco; Lombardía@1715..1815; Véneto@1800..1815`),
  },
  {
    id: "rusia",
    colour: "#9dc0e4",
    names:
      same(`Gran Principado de Moscú; Zarato de Moscovia; Imperio ruso; Rusia soviética; Unión Soviética; Rusia;
      +Bujará; Khiva`),
  },
  {
    id: "polonia",
    colour: "#f3acb7",
    names: same(`Polonia; Polonia y Lituania; Mancomunidad de Polonia y Lituania`),
  },
  {
    id: "hungria",
    colour: "#b8d296",
    names: same(`Hungría; Reino de Hungría`),
  },
  {
    id: "italia",
    colour: "#95d6b8",
    names: same(`Cerdeña y Piamonte; Reino de Cerdeña; Italia@1871..2019;
      +Eritrea@1900..1938; Somalia italiana; Libia@1914..1938; Etiopía@1938..1938`),
  },
  {
    id: "paises-bajos",
    colour: "#f1ba8f",
    names: same(`Provincias Unidas; República Bátava; Países Bajos;
      +Nueva Ámsterdam; Brasil neerlandés; Essequibo; Guayana neerlandesa; Surinam@1650..1960; Antillas Neerlandesas;
      Formosa neerlandesa; Ceilán neerlandés; Asentamientos neerlandeses; Colonia del Cabo@1715..1800;
      Indias Orientales Neerlandesas; Nueva Guinea Occidental`),
  },
  {
    id: "belgica",
    colour: "#dec587",
    names: same(`Bélgica; +Estado Libre del Congo; Congo Belga; Ruanda-Urundi`),
  },
  {
    id: "estados-unidos",
    colour: "#9abceb",
    names: same(`Estados Unidos; +Alaska; Hawái; Puerto Rico; Filipinas@1900..1945`),
  },
  {
    id: "mexico",
    colour: "#8ecdab",
    names: same(`Mexicas · Triple Alianza; Imperio mexica; México`),
  },
  {
    id: "incas",
    colour: "#eea999",
    names: same(`Tahuantinsuyo · Imperio inca`),
  },
  {
    id: "india",
    colour: "#f3b594",
    names: same(
      `Magadha; Imperio maurya; Imperio gupta; Norte de la India; Sultanato de Delhi; Imperio mogol; India`,
    ),
  },
  {
    id: "japon",
    colour: "#eca6b7",
    names:
      same(`Yamato; Japón; Japón en época de los Fujiwara; Shogunato de Kamakura; Japón en el período Sengoku;
      Shogunato Tokugawa; Imperio del Japón; +Taiwán@1900..1938; Corea@1914..1938; Sajalín meridional`),
  },
  {
    id: "corea",
    colour: "#9fd3e5",
    names: same(`Silla; Goryeo; Corea; Corea del Norte; Corea del Sur`),
  },
  {
    id: "vietnam",
    colour: "#b2d7a0",
    names: same(`Đại Việt; Annam; Cochinchina; Vietnam; Vietnam del Norte; Vietnam del Sur`),
  },
  {
    id: "jemeres",
    colour: "#d8ade0",
    names: same(`Funan; Chen-La; Imperio jemer; Camboya`),
  },
  {
    id: "niger",
    colour: "#e7c48a",
    names: same(`Imperio de Ghana; Malí@1000..1715; Songhai`),
  },
  {
    id: "etiopia",
    colour: "#b6cb8e",
    names: same(`Axum; Etiopía`),
  },
  {
    id: "armenia",
    colour: "#eaa49d",
    names: same(`Armenia`),
  },
  {
    id: "yugoslavia",
    colour: "#a1cfc8",
    names: same(`Reino de los Serbios, Croatas y Eslovenos; Yugoslavia`),
  },
]

export type Span = { name: string; from: number; to: number; colony: boolean }
export type Lineage = Omit<Entry, "names"> & { title: string; intro: string; names: Span[] }

export const lineages: Lineage[] = entries.map(({ names, ...rest }) => {
  let colony = false
  const [title, intro] = prose[rest.id]
  return {
    ...rest,
    title,
    intro,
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
