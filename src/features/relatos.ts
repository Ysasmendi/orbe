import { BookOpen } from "lucide-react"
import type { Feature } from "../discover/model.ts"
import { t } from "../i18n.ts"

export default {
  id: "relatos",
  section: "entender",
  title: t("Relatos históricos", "Stories from history"),
  line: t(
    "Diez historias y cien paradas, de las polis griegas al Pacífico.",
    "Ten stories and a hundred stops, from the Greek cities to the Pacific.",
  ),
  link: "#relatos",
  routes: ["#relato"],
  icon: BookOpen,
  image: "./stories/alejandro-magno.jpg",
  keywords: t("historias libros leer narración", "stories books read narrative"),
  order: 30,
  items: [
    {
      title: t("Alejandro Magno", "Alexander the Great"),
      link: "#relato/alejandro-magno",
      image: "./stories/alejandro-magno.jpg",
    },
    {
      title: t("Roma y sus fronteras", "Rome and its frontiers"),
      link: "#relato/roma",
      image: "./stories/roma.jpg",
    },
    {
      title: t("Colón y el Atlántico", "Columbus and the Atlantic"),
      link: "#relato/colon",
      image: "./stories/colon.jpg",
    },
    {
      title: t("La plata y los dos océanos", "Silver and the two oceans"),
      link: "#relato/ruta-de-la-plata",
      image: "./stories/ruta-de-la-plata.jpg",
    },
  ],
} satisfies Feature
