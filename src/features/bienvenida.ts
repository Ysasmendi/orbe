import { Sparkles } from "lucide-react"
import type { Feature } from "../discover/model.ts"
import { t } from "../i18n.ts"

export default {
  id: "bienvenida",
  section: "entender",
  title: t("El mapa en un minuto", "The map in a minute"),
  line: t(
    "Cinco pasos con las manos en el globo para aprender a leer las fronteras.",
    "Five steps with your hands on the globe to learn how to read borders.",
  ),
  link: "#bienvenida",
  icon: Sparkles,
  image: "./orbe.jpg",
  keywords: t(
    "ayuda aprender empezar primera visita guía tutorial",
    "help learn begin first visit guide tutorial",
  ),
  order: 5,
} satisfies Feature
