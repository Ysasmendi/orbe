import { Waypoints } from "lucide-react"
import type { Feature } from "../discover/model.ts"
import { t } from "../i18n.ts"

export default {
  id: "fronteras",
  section: "entender",
  title: t("Por qué va por ahí", "Why it runs there"),
  line: t(
    "Un río, una cresta o una regla: el motivo de cada frontera del mundo.",
    "A river, a ridge or a ruler: the reason behind every border in the world.",
  ),
  link: "#explorar/fronteras",
  routes: ["#frontera"],
  icon: Waypoints,
  image: "./discover/fronteras.webp",
  keywords: t(
    "fronteras límites origen trazado tratado países",
    "borders boundaries origin treaty countries",
  ),
  order: 10,
  items: [
    {
      title: t("España y Francia", "Spain and France"),
      note: t("Montañas", "Mountains"),
      link: "#frontera/ESP-FRA",
    },
    {
      title: t("Egipto y Sudán", "Egypt and Sudan"),
      note: t("Una regla", "A ruler"),
      link: "#frontera/EGY-SDN",
    },
    {
      title: t("Bélgica y Países Bajos", "Belgium and the Netherlands"),
      note: t("Un rompecabezas", "A jigsaw"),
      link: "#frontera/BEL-NLD",
    },
    {
      title: t("Las dos Coreas", "The two Koreas"),
      note: t("Un frente de guerra", "A war front"),
      link: "#frontera/KOR-PRK",
    },
  ],
} satisfies Feature
