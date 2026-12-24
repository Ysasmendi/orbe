import { History } from "lucide-react"
import type { Feature } from "../discover/model.ts"
import { t } from "../i18n.ts"

export default {
  id: "historia",
  section: "entender",
  title: t("El mapa en otra época", "The map in another age"),
  line: t(
    "Mueve el reloj entre 500 a. C. y hoy y mira cómo cambian los países.",
    "Move the clock between 500 BC and today and watch countries change.",
  ),
  link: "#tiempo/1914",
  icon: History,
  image: "./discover/historia.webp",
  keywords: t(
    "historia tiempo años siglos imperios pasado comparar",
    "history time years centuries empires past compare",
  ),
  order: 20,
  items: [
    { title: t("El mundo en 1914", "The world in 1914"), link: "#tiempo/1914" },
    {
      title: t("El Imperio romano en el año 100", "The Roman Empire in AD 100"),
      link: "#tiempo/100",
    },
    { title: t("El mundo en 1492", "The world in 1492"), link: "#tiempo/1492" },
    {
      title: t("Estados Unidos en 1783", "The United States in 1783"),
      link: "#tiempo/eeuu-1783",
    },
  ],
} satisfies Feature
