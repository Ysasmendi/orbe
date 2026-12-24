import { english, same, t } from "../i18n.ts"

/** Dated wars, treaties and collapses that explain a change between maps.
 *
 * id | year | kind | lat, lon | names on the maps | source
 * Several names are separated by semicolons. A tilde after the year marks a
 * conventional or debated date. Dates and texts live in events.es.ts and
 * events.en.ts, so that a phone downloads one language only. */
const rows = same(`
salamina-frena-a-persia|-480|war|37.95, 23.55|Polis griegas; Imperio persa aqueménida|Battle_of_Salamis
atenas-se-rinde-ante-esparta|-404|fall|37.97, 23.73|Polis griegas|Peloponnesian_War
queronea|-338|war|38.5, 22.84|Polis griegas; Imperio de Alejandro Magno|Battle_of_Chaeronea_(338_BC)
gaugamela|-331|fall|36.56, 43.44|Imperio de Alejandro Magno; Imperio persa aqueménida|Battle_of_Gaugamela
chandragupta-funda-el-imperio-maurya|-321~|union|25.61, 85.14|Imperio maurya; Magadha|Maurya_Empire
ipso-reparte-la-herencia-de-alejandro|-301|war|38.75, 30.55|Reino seléucida; Reino de Lisímaco; Reino de Casandro; Reino ptolemaico; Antiguos dominios de Antígono|Battle_of_Ipsus
cartago-entrega-sicilia|-241|treaty|37.98, 12.2|República romana; Cartago; Dominios de Cartago|Treaty_of_Lutatius
qin-une-china|-221|union|34.33, 108.71|Qin; Estados del período Zhou; Imperio han|Qin_dynasty
zama|-202|war|36.1, 9.2|República romana; Cartago; Dominios de Cartago|Battle_of_Zama
se-acaba-la-dinastia-maurya|-185~|fall|25.61, 85.14|Imperio maurya; Antiguos territorios mauryas|Shunga_Empire
roma-destruye-cartago|-146|fall|36.85, 10.32|República romana; Cartago|Third_Punic_War
los-partos-entran-en-mesopotamia|-141|war|33.09, 44.52|Reino seléucida; Partia; Imperio parto|Mithridates_I_of_Parthia
pompeyo-reorganiza-oriente|-63|war|31.78, 35.23|República romana; Imperio romano; Reino seléucida; Judea|Siege_of_Jerusalem_(63_BC)
alesia|-52|war|47.54, 4.5|República romana; Imperio romano; Celtas|Battle_of_Alesia
egipto-pasa-a-roma|-30|fall|31.2, 29.9|Imperio romano; Reino ptolemaico|Roman_Egypt
el-bosque-de-teutoburgo|9|war|52.41, 8.13|Imperio romano|Battle_of_the_Teutoburg_Forest
roma-desembarca-en-britania|43|war|51.28, 1.33|Imperio romano|Roman_conquest_of_Britain
trajano-conquista-dacia|106|war|45.62, 23.31|Imperio romano; Dacia|Dacian_Wars
cae-la-dinastia-han|220|fall|34.03, 113.85|China de los Han; Jin|End_of_the_Han_dynasty
los-sasanidas-sustituyen-a-los-partos|224|fall|31.3, 49.6|Imperio parto; Persia sasánida; Persia|Battle_of_Hormozdgan
roma-abandona-dacia|271~|fall|44.77, 22.6|Imperio romano; Dacia|Aurelian
los-gupta-crecen-desde-el-ganges|320~|union|25.61, 85.14|Imperio gupta; Norte de la India|Gupta_Empire
adrianopolis|378|war|41.68, 26.56|Imperio romano de Oriente; Visigodos; Ostrogodos|Battle_of_Adrianople
dos-emperadores-para-roma|395|fall|45.46, 9.19|Imperio romano de Occidente; Imperio romano de Oriente|Theodosius_I
los-vandalos-toman-cartago|439|war|36.85, 10.32|Vándalos; Imperio romano de Occidente|Vandal_Kingdom
el-ultimo-emperador-de-occidente|476|fall|44.42, 12.2|Imperio romano de Occidente; Ostrogodos; Visigodos; Francos|Fall_of_the_Western_Roman_Empire
constantinopla-recupera-africa|534|war|36.85, 10.32|Imperio romano de Oriente; Vándalos|Vandalic_War
los-gokturks-dominan-la-estepa|552|union|47.2, 102.8|Göktürks; Ruanruan|First_Turkic_Khaganate
los-lombardos-entran-en-italia|568|war|46.09, 13.43|Principados lombardos; Ostrogodos; Imperio romano de Oriente|Kingdom_of_the_Lombards
los-sui-reunifican-china|589|union|32.06, 118.8|Imperio Sui; Dinastías del sur de China|Sui_dynasty
yarmuk|636|war|32.81, 35.95|Califato omeya; Imperio romano de Oriente|Battle_of_the_Yarmuk
muere-el-ultimo-rey-sasanida|651|fall|37.66, 62.19|Imperio sasánida; Califato omeya; Antiguo núcleo de la Persia sasánida|Muslim_conquest_of_Persia
un-ejercito-cruza-el-estrecho|711|war|36.14, -5.35|Reino visigodo; Califato omeya; Emirato de Córdoba|Muslim_conquest_of_the_Iberian_Peninsula
los-abasies-derrocan-a-los-omeyas|750|fall|36.27, 43.65|Califato omeya; Califato abasí|Abbasid_Revolution
talas|751|war|42.52, 72.23|Califato abasí; Imperio Tang|Battle_of_Talas
nace-el-imperio-jemer|802~|union|13.57, 104.11|Imperio jemer; Chen-La|Khmer_Empire
verdun-parte-el-imperio-de-carlomagno|843|treaty|49.16, 5.38|Imperio carolingio; Francia Occidental; Francia Oriental; Territorios de la herencia carolingia|Treaty_of_Verdun
se-derrumba-la-dinastia-tang|907|fall|34.76, 113.65|Imperio Tang; Imperio Song; Liao|Tang_dynasty
cordoba-se-proclama-califato|929|union|37.88, -4.77|Emirato de Córdoba; Califato de Córdoba|Abd_al-Rahman_III
oton-i-emperador|962|union|41.9, 12.45|Sacro Imperio Romano Germánico; Francia Oriental|Holy_Roman_Empire
los-fatimies-conquistan-egipto|969|war|30.05, 31.26|Califato fatimí; Califato abasí|Fatimid_conquest_of_Egypt
el-califato-de-cordoba-se-rompe|1031|fall|37.88, -4.77|Califato de Córdoba; Castilla; León; Almorávides|Fitna_of_al-Andalus
hastings|1066|war|50.91, 0.49|Inglaterra|Battle_of_Hastings
manzikert|1071|war|39.15, 42.54|Imperio bizantino; Imperio selyúcida|Battle_of_Manzikert
la-primera-cruzada-toma-jerusalen|1099|war|31.78, 35.23|Califato fatimí|Siege_of_Jerusalem_(1099)
los-song-pierden-el-norte-de-china|1127|fall|34.79, 114.35|Imperio Song; Liao|Jingkang_incident
zamora-y-el-reino-de-portugal|1143|treaty|41.5, -5.75|Portugal; Castilla; León|Treaty_of_Zamora
saladino-recupera-jerusalen|1187|war|32.8, 35.44|Califato fatimí; Sultanato mameluco|Battle_of_Hattin
los-cruzados-saquean-constantinopla|1204|fall|41.01, 28.98|Imperio bizantino; Venecia; Trebisonda|Sack_of_Constantinople
gengis-kan-reune-a-los-mongoles|1206|union|48.8, 110.2|Imperio mongol; Gran Kanato|Mongol_Empire
las-navas-de-tolosa|1212|war|38.29, -3.58|Califato almohade; Castilla; Aragón; Navarra; Granada|Battle_of_Las_Navas_de_Tolosa
sundiata-funda-mali|1235~|union|12.65, -8.0|Malí; Imperio de Ghana|Battle_of_Kirina
los-mongoles-arrasan-bagdad|1258|fall|33.34, 44.39|Califato abasí; Ilkanato|Siege_of_Baghdad
el-final-de-los-song|1279|fall|22.2, 113.1|Imperio Song; Gran Kanato|Battle_of_Yamen
cae-acre|1291|fall|32.93, 35.08|Sultanato mameluco|Siege_of_Acre_(1291)
la-dinastia-ming-expulsa-a-los-yuan|1368|fall|32.06, 118.8|Gran Kanato; China de los Ming|Ming_dynasty
timur-se-instala-en-samarcanda|1370|union|39.65, 66.96|Imperio timúrida; Kanato de Chagatai; Ilkanato|Timurid_Empire
polonia-y-lituania-comparten-rey|1386|union|50.05, 19.94|Polonia y Lituania; Polonia; Lituania|Union_of_Krewo
la-union-de-kalmar|1397|union|56.66, 16.36|Unión de Kalmar; Dinamarca; Noruega; Suecia|Kalmar_Union
cuzco-empieza-a-crecer|1438~|union|-13.52, -71.97|Tahuantinsuyo · Imperio inca; Estados y señoríos andinos|Pachacuti
los-otomanos-toman-constantinopla|1453|fall|41.01, 28.98|Imperio otomano; Imperio bizantino|Fall_of_Constantinople
castilla-y-aragon-un-matrimonio|1479|union|41.65, -0.89|Corona de Castilla; Corona de Aragón; España|Catholic_Monarchs
el-gran-encuentro-del-rio-ugra|1480|fall|54.6, 36.1|Gran Principado de Moscú; Horda de Oro|Great_Stand_on_the_Ugra_River
granada-se-rinde|1492|fall|37.18, -3.59|Granada; Corona de Castilla|Granada_War
tordesillas-divide-el-oceano|1494|treaty|41.5, -5.0|Corona de Castilla; Portugal; Brasil portugués|Treaty_of_Tordesillas
ismail-funda-la-persia-safavida|1501|union|38.08, 46.29|Imperio safávida; Confederación turcomana de la Oveja Blanca; Emiratos timúridas|Safavid_Iran
el-cairo-pasa-a-los-otomanos|1517|fall|30.05, 31.26|Imperio otomano; Sultanato mameluco|Ottoman–Mamluk_War_(1516–1517)
cae-tenochtitlan|1521|fall|19.43, -99.13|Mexicas · Triple Alianza; Nueva España; España|Fall_of_Tenochtitlan
panipat-abre-la-india-a-los-mogoles|1526|war|29.39, 76.97|Imperio mogol; Sultanato de Delhi|First_Battle_of_Panipat
mohacs-parte-hungria|1526|fall|45.94, 18.65|Imperio otomano; Reino de Hungría; Hungría; Monarquía de los Habsburgo de Austria|Battle_of_Mohács
cajamarca|1532|fall|-7.16, -78.51|Tahuantinsuyo · Imperio inca; Virreinato del Perú; España|Battle_of_Cajamarca
ivan-el-terrible-conquista-kazan|1552|war|55.8, 49.11|Zarato de Moscovia; Kanato de Kazán|Siege_of_Kazan
la-union-de-lublin|1569|treaty|51.25, 22.57|Mancomunidad de Polonia y Lituania; Polonia y Lituania|Union_of_Lublin
felipe-ii-hereda-portugal|1580|union|38.71, -9.14|Portugal; España; Brasil portugués|Iberian_Union
tondibi-hunde-el-imperio-songhai|1591|fall|16.5, -0.2|Songhai|Battle_of_Tondibi
zuhab-entre-otomanos-y-persas|1639|treaty|34.5, 45.6|Imperio otomano; Imperio safávida|Treaty_of_Zuhab
portugal-recupera-su-propio-rey|1640|independence|38.71, -9.14|Portugal; España|Portuguese_Restoration_War
los-manchues-entran-en-pekin|1644|fall|39.92, 116.39|China de los Ming; Imperio Qing; Señoríos tras la caída de los Ming|Transition_from_Ming_to_Qing
la-paz-de-westfalia|1648|treaty|51.96, 7.63|Sacro Imperio Romano Germánico; Provincias Unidas; Confederación Suiza; España|Peace_of_Westphalia
la-paz-de-los-pirineos|1659|treaty|43.34, -1.76|España; Francia|Treaty_of_the_Pyrenees
viena-resiste-a-los-otomanos|1683|war|48.21, 16.37|Imperio otomano; Monarquía de los Habsburgo de Austria; Mancomunidad de Polonia y Lituania|Battle_of_Vienna
nerchinsk-entre-rusia-y-china|1689|treaty|51.98, 116.58|Zarato de Moscovia; Imperio Qing|Treaty_of_Nerchinsk
karlowitz|1699|treaty|45.2, 19.93|Imperio otomano; Monarquía de los Habsburgo de Austria|Treaty_of_Karlowitz
inglaterra-y-escocia-se-unen|1707|union|51.5, -0.12|Gran Bretaña; Inglaterra e Irlanda; Escocia|Acts_of_Union_1707
utrecht-reparte-la-herencia-espanola|1713|treaty|52.09, 5.12|España; Países Bajos austríacos; Gran Bretaña; Francia|Peace_of_Utrecht
nystad-convierte-a-rusia-en-potencia-baltica|1721|treaty|60.8, 21.41|Suecia; Imperio ruso; Zarato de Moscovia|Treaty_of_Nystad
nader-sah-saquea-delhi|1739|war|28.66, 77.24|Imperio mogol; Persia; Confederación maratha|Battle_of_Karnal
plassey|1757|war|23.8, 88.25|Bengala · Compañía de las Indias Orientales; Imperio mogol|Battle_of_Plassey
francia-pierde-norteamerica|1763|treaty|48.86, 2.35|Quebec; Luisiana; Gran Bretaña; Francia; Florida española|Treaty_of_Paris_(1763)
primer-reparto-de-polonia|1772|treaty|52.23, 21.01|Polonia; Mancomunidad de Polonia y Lituania; Imperio ruso; Prusia|First_Partition_of_Poland
gran-bretana-reconoce-a-estados-unidos|1783|independence|48.86, 2.35|Estados Unidos; Colonias británicas en América; Gran Bretaña|Treaty_of_Paris_(1783)
polonia-desaparece-del-mapa|1795|fall|52.23, 21.01|Polonia; Imperio ruso; Prusia; Monarquía de los Habsburgo de Austria|Third_Partition_of_Poland
la-compra-de-luisiana|1803|treaty|29.95, -90.07|Estados Unidos; Luisiana|Louisiana_Purchase
haiti|1804|independence|19.45, -72.69|Haití; Saint-Domingue|Haitian_Declaration_of_Independence
se-disuelve-el-sacro-imperio|1806|fall|48.21, 16.37|Sacro Imperio Romano Germánico; Imperio austríaco|Dissolution_of_the_Holy_Roman_Empire
el-congreso-de-viena|1815|treaty|48.21, 16.37|Imperio austríaco; Prusia; Imperio ruso; Suecia y Noruega; Francia|Congress_of_Vienna
mexico-se-independiza|1821|independence|19.43, -99.13|México; Virreinato de Nueva España; España|Mexican_War_of_Independence
brasil-se-separa-de-portugal|1822|independence|-23.59, -46.61|Imperio del Brasil; Brasil portugués; Portugal|Independence_of_Brazil
ayacucho|1824|independence|-13.04, -74.13|Perú; Virreinato del Perú; España; Bolivia; Colombia|Battle_of_Ayacucho
grecia-reconocida-como-estado|1830|independence|51.5, -0.12|Grecia; Imperio otomano|London_Protocol_(1830)
mexico-pierde-medio-pais|1848|treaty|19.48, -99.12|México; Estados Unidos|Treaty_of_Guadalupe_Hidalgo
la-corona-britanica-gobierna-la-india|1858|union|28.66, 77.24|Raj británico; Compañía Británica de las Indias Orientales|Government_of_India_Act_1858
el-reino-de-italia|1861|union|45.07, 7.69|Italia; Reino de Cerdeña; Reino de las Dos Sicilias; Estados Pontificios|Unification_of_Italy
rusia-vende-alaska|1867|treaty|57.05, -135.33|Alaska; Estados Unidos; Imperio ruso|Alaska_Purchase
el-imperio-aleman|1871|union|48.8, 2.12|Imperio alemán; Confederación Alemana del Norte; Baviera; Francia|Proclamation_of_the_German_Empire
el-congreso-de-berlin|1878|treaty|52.51, 13.38|Imperio otomano; Serbia; Rumanía; Montenegro; Bulgaria; Austria-Hungría|Treaty_of_Berlin_(1878)
las-potencias-reparten-africa|1885|treaty|52.51, 13.38|Estado Libre del Congo; África Occidental Francesa; África Oriental Alemana; Camerún alemán|Berlin_Conference
japon-obtiene-taiwan|1895|treaty|33.96, 130.94|Taiwán; Japón; Imperio Qing; China; Corea|Treaty_of_Shimonoseki
adua|1896|war|14.17, 38.9|Etiopía; Italia; Eritrea|Battle_of_Adwa
espana-pierde-sus-ultimas-islas|1898|treaty|48.86, 2.35|España; Cuba; Puerto Rico; Filipinas; Estados Unidos|Treaty_of_Paris_(1898)
noruega-y-suecia-se-separan|1905|independence|59.91, 10.75|Noruega; Suecia; Suecia y Noruega|Dissolution_of_the_union_between_Norway_and_Sweden
japon-se-anexiona-corea|1910|war|37.57, 126.98|Corea; Japón|Japan–Korea_Treaty_of_1910
abdica-el-ultimo-emperador-de-china|1912|fall|39.92, 116.39|China; Tíbet; Mongolia|1911_Revolution
las-guerras-de-los-balcanes|1913|war|41.33, 19.82|Imperio otomano; Albania; Serbia; Grecia; Bulgaria; Montenegro|Balkan_Wars
empieza-la-gran-guerra|1914|war|43.86, 18.43|Austria-Hungría; Serbia; Imperio ruso; Imperio alemán; Imperio otomano|World_War_I
brest-litovsk|1918|treaty|52.08, 23.66|Rusia soviética; Imperio ruso; Finlandia; Polonia; Estonia; Letonia; Lituania|Treaty_of_Brest-Litovsk
austria-hungria-se-deshace|1918|fall|48.21, 16.37|Austria-Hungría; Austria; Hungría; Checoslovaquia; Polonia|Dissolution_of_Austria-Hungary
versalles|1919|treaty|48.8, 2.12|Imperio alemán; Alemania; Francia; Polonia; Camerún; Tanganica|Treaty_of_Versailles
trianon|1920|treaty|48.81, 2.11|Hungría; Rumanía; Checoslovaquia; Yugoslavia|Treaty_of_Trianon
riga-traza-la-frontera-oriental-de-polonia|1921|treaty|56.95, 24.11|Polonia; Rusia soviética; Unión Soviética|Peace_of_Riga
nace-la-union-sovietica|1922|union|55.75, 37.62|Unión Soviética; Rusia soviética|Treaty_on_the_Creation_of_the_Union_of_Soviet_Socialist_Republics
el-estado-libre-irlandes|1922|independence|53.35, -6.26|Irlanda; Reino Unido|Irish_Free_State
lausana-reconoce-a-turquia|1923|treaty|46.52, 6.63|Turquía; Imperio otomano; Siria; Irak; Palestina|Treaty_of_Lausanne
manchukuo|1932|war|43.88, 125.32|China; Japón|Manchukuo
italia-ocupa-etiopia|1936|war|9.03, 38.74|Etiopía; Italia; Eritrea|Second_Italo-Ethiopian_War
munich-entrega-los-sudetes|1938|treaty|48.14, 11.57|Checoslovaquia; Alemania|Munich_Agreement
el-pacto-germano-sovietico|1939|treaty|55.75, 37.62|Polonia; Unión Soviética; Alemania; Estonia; Letonia; Lituania|Molotov–Ribbentrop_Pact
potsdam-desplaza-polonia-hacia-el-oeste|1945|treaty|52.42, 13.07|Polonia; Unión Soviética; Zona soviética de Alemania; Zonas occidentales de Alemania; Alemania|Potsdam_Agreement
la-india-se-independiza-y-se-divide|1947|independence|28.61, 77.21|India; Pakistán; India británica|Partition_of_India
se-proclama-el-estado-de-israel|1948|war|32.07, 34.77|Israel; Palestina; Cisjordania; Gaza|1948_Arab–Israeli_War
dos-alemanias-y-una-china-comunista|1949|fall|50.73, 7.1|Alemania Occidental; Alemania Oriental; China; Taiwán|History_of_Germany_(1945–1990)
un-armisticio-parte-corea|1953|treaty|37.96, 126.68|Corea del Norte; Corea del Sur|Korean_Armistice_Agreement
ginebra-divide-vietnam|1954|treaty|46.2, 6.14|Vietnam del Norte; Vietnam del Sur; Vietnam; Laos; Camboya|1954_Geneva_Conference
el-ano-de-africa|1960|independence|6.45, 3.39|Nigeria; Malí; Níger; Chad; Senegal; República Democrática del Congo; Somalia; Madagascar|Year_of_Africa
argelia|1962|independence|36.75, 3.06|Argelia; Francia|Algerian_War
la-guerra-de-los-seis-dias|1967|war|31.78, 35.23|Israel; Egipto; Cisjordania; Gaza; Siria; Jordania|Six-Day_War
banglades|1971|independence|23.73, 90.4|Bangladés; Pakistán; India|Bangladesh_Liberation_War
portugal-deja-africa|1975|independence|-8.84, 13.23|Angola; Mozambique; Portugal; Cabo Verde|Portuguese_Colonial_War
vietnam-se-reunifica|1976|union|10.78, 106.7|Vietnam; Vietnam del Norte; Vietnam del Sur|Reunification_of_Vietnam
zimbabue|1980|independence|-17.83, 31.05|Zimbabue; Rodesia|Zimbabwe
se-abre-el-muro-de-berlin|1989|fall|52.52, 13.38|Alemania Oriental; Alemania Occidental|Fall_of_the_Berlin_Wall
alemania-vuelve-a-ser-una|1990|union|52.52, 13.38|Alemania; Alemania Oriental; Alemania Occidental; Yemen; Namibia|German_reunification
se-disuelve-la-union-sovietica|1991|fall|55.75, 37.62|Unión Soviética; Rusia; Ucrania; Kazajistán; Bielorrusia; Uzbekistán|Dissolution_of_the_Soviet_Union
yugoslavia-se-rompe|1992|war|43.86, 18.43|Yugoslavia; Bosnia y Herzegovina; Croacia; Eslovenia; Macedonia|Breakup_of_Yugoslavia
chequia-y-eslovaquia-se-separan|1993|independence|50.09, 14.42|Checoslovaquia; Chequia; Eslovaquia|Dissolution_of_Czechoslovakia
eritrea|1993|independence|15.34, 38.93|Eritrea; Etiopía|1993_Eritrean_independence_referendum
timor-oriental|2002|independence|-8.56, 125.57|Timor Oriental; Indonesia|East_Timor
kosovo-se-declara-independiente|2008|independence|42.67, 21.17|Kosovo; Serbia|2008_Kosovo_declaration_of_independence
sudan-del-sur|2011|independence|4.85, 31.6|Sudán del Sur; Sudán|2011_South_Sudanese_independence_referendum
rusia-se-anexiona-crimea|2014|war|44.95, 34.1|Ucrania; Rusia|Annexation_of_Crimea_by_the_Russian_Federation
macedonia-cambia-de-nombre|2019|treaty|40.77, 21.08|Macedonia del Norte; Macedonia; Grecia|Prespa_Agreement
`)
const { prose } = english ? await import("./events.en.ts") : await import("./events.es.ts")
const words = new Map(prose.map((line) => [line.slice(0, line.indexOf("|")), line.split("|")]))

export const kinds = {
  war: { label: t("Guerra", "War"), color: "#f6b0a1" },
  treaty: { label: t("Tratado", "Treaty"), color: "#abdaf8" },
  fall: { label: t("Derrumbe", "Collapse"), color: "#dabff9" },
  union: { label: t("Unión o fundación", "Union or foundation"), color: "#f5daa0" },
  independence: { label: t("Independencia", "Independence"), color: "#aee2ba" },
} as const
export type Kind = keyof typeof kinds
export type Happening = {
  id: string
  year: number
  date: string
  /** The date is conventional or debated. */
  about: boolean
  kind: Kind
  title: string
  text: string
  lat: number
  lon: number
  states: string[]
  url: string
}

export const happenings: Happening[] = rows
  .trim()
  .split("\n")
  .map((row) => {
    const [id, year, kind, place, states, page] = row.split("|")
    const [, date, title, text] = words.get(id)!
    const [lat, lon] = place.split(",").map(Number)
    return {
      id,
      year: parseInt(year),
      date,
      about: year.endsWith("~"),
      kind: kind as Kind,
      title,
      text,
      lat,
      lon,
      states: states.split("; "),
      url: "https://en.wikipedia.org/wiki/" + encodeURI(page).replace(/'/g, "%27"),
    }
  })
export const happeningById = new Map(happenings.map((h) => [h.id, h]))
