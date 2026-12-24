/** Everything that a visitor reads in the sky panel. */
export const skyText = {
  title: "Cielo",
  panel: "Luz y cielo de la Tierra",
  now: "La Tierra, ahora mismo",
  intro:
    "Así reparte el Sol su luz en este instante. En la mitad oscura brillan las ciudades que ven los satélites.",
  free: "La Tierra en otro momento",
  live: "En directo",
  goLive: "Ahora",
  play: "Reproducir",
  pause: "Pausar",
  pace: "Velocidad",
  hour: "Hora del día",
  day: "Día del año",
  share: "Copiar enlace a este cielo",
  close: "Volver al atlas",
  zenith: "Sol en lo más alto",
  sea: "Mar abierto",
  moon: "Luna iluminada",
  daylight: "Horas de luz",
  here: "En el centro del mapa",
  chosen: "En el lugar marcado",
  touch: "Toca un lugar para ver a qué hora sale y se pone el Sol.",
  rise: "Sale el Sol",
  set: "Se pone el Sol",
  always: "El Sol no se pone",
  never: "El Sol no sale",
  covered: "Sol tapado",
  noCover: "El eclipse no se ve desde aquí",
  clear: "Quitar la marca",
  moments: "Momentos",
  eclipses: "Próximos eclipses de Sol",
  year: "Las estaciones",
  lamps: "Luces de las ciudades",
  aurora: "Auroras",
  method:
    "La posición del Sol, la Luna y las estrellas se calcula para cada instante con Astronomy Engine. Las luces son la mediana de cinco meses medidos por satélite entre 2024 y 2025. Las nubes son un mapa fijo en movimiento, no el tiempo de hoy. Las auroras siguen la zona habitual alrededor de los polos magnéticos y no son un pronóstico. El aire se dibuja unas seis veces más grueso para que se vea.",
  zone: "Horas de tu dispositivo.",
  failed: "No se pudo abrir el cielo.",
  copied: "Enlace a este cielo copiado",
  quality: "Calidad",
  qualities: ["Ligera", "Normal", "Ultra"],
  slow: "Calidad ligera activada para que el giro sea fluido",
  open: "La Tierra ahora mismo",
}

export const paces = [10, 60, 360] as const
export const paceNames: Record<number, string> = { 10: "10 min/s", 60: "1 h/s", 360: "6 h/s" }

export const seasonText: Record<string, { title: string; text: string }> = {
  marzo: {
    title: "Equinoccio de marzo",
    text: "El Sol cae a plomo sobre el ecuador. El día y la noche duran casi lo mismo en todas partes.",
  },
  junio: {
    title: "Solsticio de junio",
    text: "El polo norte se inclina hacia el Sol. Dentro del círculo polar ártico no anochece.",
  },
  septiembre: {
    title: "Equinoccio de septiembre",
    text: "La luz vuelve a repartirse por igual. A partir de aquí la noche dura más que el día en el hemisferio norte.",
  },
  diciembre: {
    title: "Solsticio de diciembre",
    text: "El Ártico pasa el día entero a oscuras y en la Antártida el Sol no se pone.",
  },
}

export const eclipseText = {
  total: {
    title: "Eclipse total",
    text: "La Luna tapa el Sol por completo dentro de una franja estrecha. La línea dorada marca su centro.",
  },
  annular: {
    title: "Eclipse anular",
    text: "La Luna está más lejos y no llega a cubrir el Sol. Desde la línea dorada se ve un anillo de luz.",
  },
}
/** Places crossed by some of the coming eclipses, by date. */
export const eclipsePlaces: Record<string, string> = {
  "2027-02-06": "Chile, Argentina y el Atlántico hasta África occidental",
  "2027-08-02": "Estrecho de Gibraltar, norte de África y Arabia",
  "2028-01-26": "De Ecuador y Brasil a España, al ponerse el Sol",
  "2028-07-22": "Australia y Nueva Zelanda",
  "2030-06-01": "Del norte de África a Japón",
  "2030-11-25": "Sur de África y Australia",
}
