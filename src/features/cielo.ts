import { SunMoon } from "lucide-react"
import type { Feature } from "../discover/model.ts"
import { t } from "../i18n.ts"

export default {
  id: "cielo",
  section: "mirar",
  title: t("La Tierra ahora mismo", "The Earth right now"),
  line: t(
    "Mira dónde es de noche en este instante y qué ciudades están encendidas.",
    "See where it is night at this very moment and which cities are lit.",
  ),
  link: "#cielo",
  icon: SunMoon,
  image: "./discover/cielo.webp",
  keywords: t(
    "cielo sol luna estrellas noche día luces ciudades eclipse estaciones solsticio equinoccio aurora directo hora",
    "sky sun moon stars night day city lights eclipse seasons solstice equinox aurora live time",
  ),
  order: 5,
  since: "2026-12-24",
  items: [
    {
      title: t("Eclipse total del 2 de agosto de 2027", "Total eclipse of 2 August 2027"),
      note: t("De Gibraltar a Arabia", "From Gibraltar to Arabia"),
      link: "#cielo/2027-08-02T10:06Z/22.00,28.00,16000",
    },
    {
      title: t("Eclipse anular del 26 de enero de 2028", "Annular eclipse of 26 January 2028"),
      note: t("De Ecuador a España", "From Ecuador to Spain"),
      link: "#cielo/2028-01-26T15:08Z/12.00,-45.00,18000",
    },
    {
      title: t("Noche polar en diciembre", "Polar night in December"),
      link: "#cielo/2026-12-21T12:00Z/62.00,15.00,18000",
    },
    {
      title: t("Sol de medianoche en junio", "Midnight sun in June"),
      link: "#cielo/2027-06-21T22:00Z/66.00,20.00,18000",
    },
  ],
} satisfies Feature
