import { same, t } from "../i18n.ts"

/** Everything that a visitor reads in the sky panel. */
export const skyText = {
  title: t("Cielo", "Sky"),
  panel: t("Luz y cielo de la Tierra", "Light and sky of the Earth"),
  now: t("La Tierra, ahora mismo", "The Earth, right now"),
  intro: t(
    "Así reparte el Sol su luz en este instante. En la mitad oscura brillan las ciudades que ven los satélites.",
    "This is where the Sun is shining at this moment. On the dark side are the city lights that satellites see.",
  ),
  free: t("La Tierra en otro momento", "The Earth at another time"),
  live: t("En directo", "Live"),
  goLive: t("Ahora", "Now"),
  play: t("Reproducir", "Play"),
  pause: t("Pausar", "Pause"),
  pace: t("Velocidad", "Speed"),
  hour: t("Hora del día", "Time of day"),
  day: t("Día del año", "Day of the year"),
  share: t("Copiar enlace a este cielo", "Copy a link to this sky"),
  close: t("Volver al atlas", "Back to the atlas"),
  zenith: t("Sol en lo más alto", "Sun overhead"),
  sea: t("Mar abierto", "Open sea"),
  moon: t("Luna iluminada", "Moon lit"),
  daylight: t("Horas de luz", "Daylight"),
  here: t("En el centro del mapa", "At the centre of the map"),
  chosen: t("En el lugar marcado", "At the marked place"),
  touch: t(
    "Toca un lugar para ver a qué hora sale y se pone el Sol.",
    "Select a place to see when the Sun rises and sets.",
  ),
  rise: t("Sale el Sol", "Sunrise"),
  set: t("Se pone el Sol", "Sunset"),
  always: t("El Sol no se pone", "The Sun does not set"),
  never: t("El Sol no sale", "The Sun does not rise"),
  covered: t("Sol tapado", "Sun covered"),
  noCover: t("El eclipse no se ve desde aquí", "The eclipse cannot be seen from here"),
  clear: t("Quitar la marca", "Remove the marker"),
  eclipses: t("Próximos eclipses de Sol", "Coming eclipses of the Sun"),
  year: t("Las estaciones", "The seasons"),
  lamps: t("Luces de las ciudades", "City lights"),
  aurora: t("Auroras", "Auroras"),
  method: t(
    "La posición del Sol, la Luna y las estrellas se calcula para cada instante con Astronomy Engine. Las luces son la mediana de cinco meses medidos por satélite entre 2024 y 2025. Las nubes son un mapa fijo en movimiento, no el tiempo de hoy. Las auroras siguen la zona habitual alrededor de los polos magnéticos y no son un pronóstico. El aire se dibuja unas seis veces más grueso para que se vea.",
    "The positions of the Sun, the Moon and the stars are calculated for each moment with Astronomy Engine. The lights are the median of five months measured by satellite in 2024 and 2025. The clouds are a fixed map set in motion, not today’s weather. The auroras follow their usual zone around the magnetic poles and are not a forecast. The air is drawn about six times thicker so that it can be seen.",
  ),
  zone: t("Horas de tu dispositivo.", "Times are those of your device."),
  failed: t("No se pudo abrir el cielo.", "The sky could not be opened."),
  copied: t("Enlace a este cielo copiado", "Link to this sky copied"),
  quality: t("Calidad", "Quality"),
  qualities: [t("Ligera", "Light"), t("Normal", "Standard"), same("Ultra")],
  slow: t(
    "Calidad ligera activada para que el giro sea fluido",
    "Light quality is on, so that the globe turns smoothly",
  ),
  open: t("La Tierra ahora mismo", "The Earth right now"),
}

export const paces = [10, 60, 360] as const
export const paceNames: Record<number, string> = {
  10: same("10 min/s"),
  60: same("1 h/s"),
  360: same("6 h/s"),
}

export const seasonText: Record<string, { title: string; text: string }> = {
  marzo: {
    title: t("Equinoccio de marzo", "March equinox"),
    text: t(
      "El Sol cae a plomo sobre el ecuador. El día y la noche duran casi lo mismo en todas partes.",
      "The Sun is directly over the equator. Day and night last almost the same everywhere.",
    ),
  },
  junio: {
    title: t("Solsticio de junio", "June solstice"),
    text: t(
      "El polo norte se inclina hacia el Sol. Dentro del círculo polar ártico no anochece.",
      "The North Pole leans towards the Sun. Inside the Arctic Circle night does not fall.",
    ),
  },
  septiembre: {
    title: t("Equinoccio de septiembre", "September equinox"),
    text: t(
      "La luz vuelve a repartirse por igual. A partir de aquí la noche dura más que el día en el hemisferio norte.",
      "Light is shared evenly again. From here on, nights are longer than days in the northern hemisphere.",
    ),
  },
  diciembre: {
    title: t("Solsticio de diciembre", "December solstice"),
    text: t(
      "El Ártico pasa el día entero a oscuras y en la Antártida el Sol no se pone.",
      "The Arctic spends the whole day in the dark, and in Antarctica the Sun does not set.",
    ),
  },
}

export const eclipseText = {
  total: {
    title: t("Eclipse total", "Total eclipse"),
    text: t(
      "La Luna tapa el Sol por completo dentro de una franja estrecha. La línea dorada marca su centro.",
      "The Moon hides the whole Sun within a narrow strip. The golden line marks its centre.",
    ),
  },
  annular: {
    title: t("Eclipse anular", "Annular eclipse"),
    text: t(
      "La Luna está más lejos y no llega a cubrir el Sol. Desde la línea dorada se ve un anillo de luz.",
      "The Moon is farther away and does not quite cover the Sun. From the golden line you see a ring of light.",
    ),
  },
}
/** Places crossed by some of the coming eclipses, by date. */
export const eclipsePlaces: Record<string, string> = {
  "2027-02-06": t(
    "Chile, Argentina y el Atlántico hasta África occidental",
    "Chile, Argentina and across the Atlantic to West Africa",
  ),
  "2027-08-02": t(
    "Estrecho de Gibraltar, norte de África y Arabia",
    "Strait of Gibraltar, North Africa and Arabia",
  ),
  "2028-01-26": t(
    "De Ecuador y Brasil a España, al ponerse el Sol",
    "From Ecuador and Brazil to Spain, at sunset",
  ),
  "2028-07-22": t("Australia y Nueva Zelanda", "Australia and New Zealand"),
  "2030-06-01": t("Del norte de África a Japón", "From North Africa to Japan"),
  "2030-11-25": t("Sur de África y Australia", "Southern Africa and Australia"),
}
