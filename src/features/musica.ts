import { Music } from "lucide-react"
import type { Feature } from "../discover/model.ts"
import { t } from "../i18n.ts"

export default {
  id: "musica",
  section: "escuchar",
  title: t("Una orquesta que mira el mapa", "An orchestra that watches the map"),
  line: t(
    "La melodía dibuja las montañas de tu pantalla, y alrededor suenan el viento, el mar o los ríos.",
    "The melody draws the mountains on your screen, with wind, sea or rivers around it.",
  ),
  link: "#musica",
  icon: Music,
  image: "./discover/musica.webp",
  keywords: t(
    "música sonido ambiente banda sonora canciones orquesta partitura viva grabar viento olas río",
    "music sound ambience soundtrack songs orchestra living score record wind waves river",
  ),
  order: 10,
} satisfies Feature
