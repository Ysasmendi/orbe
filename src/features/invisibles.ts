import { Puzzle } from "lucide-react"
import type { Feature } from "../discover/model.ts"
import { t } from "../i18n.ts"

export default {
  id: "invisibles",
  section: "entender",
  title: t("Fronteras invisibles", "Invisible borders"),
  line: t(
    "Placas, animales, climas, ríos, lenguas, horas y mares: siete mapas que no salen en el mapa.",
    "Plates, animals, climates, rivers, languages, hours and seas: seven maps that are not on the map.",
  ),
  link: "#invisible",
  icon: Puzzle,
  image: "./discover/invisibles.webp",
  keywords: t(
    "placas tectónicas ecosistemas clima cuencas idiomas husos horarios aguas territoriales alta mar",
    "tectonic plates ecosystems climate watershed languages time zones territorial waters high seas",
  ),
  order: 15,
  since: "2026-12-24",
  items: [
    { title: t("La línea de Wallace", "The Wallace Line"), link: "#invisible/vida/wallace" },
    { title: t("Rusia en Norteamérica", "Russia in North America"), link: "#invisible/placas/siberia" },
    {
      title: t("Los cinco mediterráneos", "The five Mediterraneans"),
      link: "#invisible/climas/mediterraneos",
    },
    {
      title: t("El valle que mira a Francia", "The valley that faces France"),
      link: "#invisible/cuencas/aran",
    },
    { title: t("Los primos del húngaro", "The cousins of Hungarian"), link: "#invisible/lenguas/hungaro" },
    { title: t("El mayor salto de hora", "The biggest jump in time"), link: "#invisible/horas/wakhan" },
    { title: t("La Francia de agua", "The France made of water"), link: "#invisible/mares/francia" },
    {
      title: t("Horas y países, uno sobre otro", "Hours and countries, one on the other"),
      link: "#invisible/horas/con-paises",
    },
  ],
} satisfies Feature
