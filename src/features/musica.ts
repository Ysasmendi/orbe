import { Music } from "lucide-react"
import type { Feature } from "../discover/model.ts"
import { t } from "../i18n.ts"

export default {
  id: "musica",
  section: "escuchar",
  title: t("Una orquesta que mira el mapa", "An orchestra that watches the map"),
  line: t(
    "La música cambia con la altura, el agua y la hora del lugar que tienes delante.",
    "The music changes with the height, the water and the hour of the place in front of you.",
  ),
  link: "#musica",
  icon: Music,
  image: "./discover/musica.webp",
  keywords: t(
    "música sonido ambiente banda sonora canciones orquesta",
    "music sound ambience soundtrack songs orchestra",
  ),
  order: 10,
} satisfies Feature
