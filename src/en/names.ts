/** The atlas files name regions and landforms in Spanish. */
export const regions: Record<string, string> = {
  África: "Africa",
  "América del Norte": "North America",
  "América del Sur": "South America",
  Antártida: "Antarctica",
  Asia: "Asia",
  Europa: "Europe",
  Oceanía: "Oceania",
  Océanos: "Oceans",
}
export const landforms: Record<string, string> = {
  Archipiélago: "Archipelago",
  Arrecife: "Reef",
  Bahía: "Bay",
  "Brazo de mar": "Inlet",
  Cabo: "Cape",
  Canal: "Channel",
  Catarata: "Waterfall",
  Cordillera: "Mountain range",
  Costa: "Coast",
  Cuenca: "Basin",
  Cumbre: "Summit",
  Delta: "Delta",
  Depresión: "Depression",
  Desierto: "Desert",
  Ensenada: "Cove",
  Estrecho: "Strait",
  Fiordo: "Fjord",
  Garganta: "Gorge",
  Golfo: "Gulf",
  Humedal: "Wetland",
  Isla: "Island",
  Istmo: "Isthmus",
  Lago: "Lake",
  Laguna: "Lagoon",
  Llanura: "Plain",
  Mar: "Sea",
  Meseta: "Plateau",
  Océano: "Ocean",
  "Paso de montaña": "Mountain pass",
  Península: "Peninsula",
  Río: "River",
  Sierra: "Mountain range",
  Tundra: "Tundra",
  Valle: "Valley",
}

const months: Record<string, string> = {
  enero: "January",
  febrero: "February",
  marzo: "March",
  abril: "April",
  mayo: "May",
  junio: "June",
  julio: "July",
  agosto: "August",
  septiembre: "September",
  octubre: "October",
  noviembre: "November",
  diciembre: "December",
}
/** "1 de octubre de 331 a. C." becomes "1 October 331 BC". */
export const englishDate = (date: string) =>
  date
    .replace(/(?:(\d+) de )?(\p{L}+) de (?=\d)/u, (all, day, month) => {
      const name = months[month.toLowerCase()]
      return name ? (day ? day + " " : "") + name + " " : all
    })
    .replace(" a. C.", " BC")
