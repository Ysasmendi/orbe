import { same } from "../i18n.ts"

/** Tells states from peoples and cultural regions.
 *
 * The world maps up to 1815 put both side by side and their own precision
 * field does not separate them. This is a reading of the names, wide enough
 * to never draw a people as if it were a state with a border. */
const words =
  /^(Pueblos?|Culturas?|Comunidades|Complejo|Tradici|Pastores|Clanes|Jefaturas|Cazadores|Agricultores)\b/

const peoples = new Set(
  same(`Khoisan; Samis; Ainu; Escitas; Celtas; Árabes; Tungus; Malayos; Thule; Dorset; Tupis; Baltos; Eslavos;
Protoeslavos; Kushitas; Samoyedos; Permians; Athabaskan; Anasazi; Mogollon; Paleo-Inuit; Innu; Thai; Mon-Khmer;
Papúes; Nórdicos; Maan; Ilirios; Blemios; Boyos; Curonios; Guanches; Samnitas; Sabini; Sabinos; Yayoi; Chorrera;
El Paraíso; Chinchoros; Wankarani; Point Peninsula; Porter; Copena; Miller; Sármatas; Saces; Dacios; Alanos;
Alanos del Cáucaso; Suecos; Gautas; Gépidos; Akatziri; Alamanes; Skirii; Hérulos; Kurykans; Sajones; Turingios;
Vascones; Vazimba; Frisones; Daneses; Guta; Magiares; Kryvichs; Mauri; Polanes; Severians; Checos; Moravos; Godos;
Getas occidentales; Getas orientales; Hunos; Sabirs; Malgaches; Baskires; Fineses; Ciboney; Carelios; Mordvinos;
Veps; Beothuk; Boethuk; Mari; Estonios; Pictos; Galeses; Escotos; Arawaks; Tuaregs; Turcos oguz; Mandes; Beduinos;
Amaziges; Azandes; Kitanes; Chuds; Pechenegos; Peshemegs; Polyanians; Banas; Prusianos; Taínos; Guanahatabeyes;
Kurs; Suomi; Mongoles; Oghuz; Karakalpaks; Leks; Khundzi; Durdzuks; Maoríes; Shuar; Kalinago; Mapuche; Chukchi;
Koryaks; Itelmen; Nenets; Nganasan; Khanty; Xhosa; Sotho; Meru; Mayas; Oromo; Nguni; Shona; Lago Vygozero;
Lago Segózero; Boihaenum; Hövsgöl Nuur; Pequeños estados; Finnmark; Guana; Inuit; Athabascan; Innu; Zande`)
    .split(";")
    .map((name) => name.trim()),
)

/** Colonies and states in the regions where nearly every other name of the
 * maps between 1492 and 1815 is that of an indigenous people. */
const states =
  /virreinato|provincia|colonia|nueva|florida|carolina|virginia|luisiana|quebec|canad|rupert|acadia|estados unidos|hait|domingue|domingo|m[eé]xic|tahuantinsuyo|guayana|guiana|brasil|paraguay|asentamientos|cayenne|surinam|essequibo|jamaica|bahamas|belice|barbados|trinidad|antillas|purhépecha|p’urhépecha|^san |^santa |antigua|dominica|montserrat|anguila|granada|martinica|guadalupe|ciudades|señor|bermud|cuba|puerto|reino|espa[ñn]|portug|franc|territorio/i

const between = (x: number, low: number, high: number) => x >= low && x <= high

export function isRegion(name: string, first = 0, last = first, lon = 0, lat = 0) {
  if (words.test(name) || peoples.has(name)) return true
  if (first < 1492 || last > 1815) return false
  // The map of 1492 alone lists the peoples of America one by one.
  if (states.test(name) && (last > 1492 || /^mexicas|^p’urhépecha/i.test(name))) return false
  const north = (lon < -52 && lat > 7) || (lon > 165 && lat > 50)
  const south = between(lon, -82, -34) && lat <= 13
  const australia = between(lon, 112, 154) && between(lat, -44, -10)
  return north || south || australia
}
