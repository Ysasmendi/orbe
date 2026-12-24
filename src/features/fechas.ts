import { Columns2 } from "lucide-react"
import type { Feature } from "../discover/model.ts"
import { t } from "../i18n.ts"

export default {
  id: "fechas",
  section: "entender",
  title: t("Dos fechas, un mapa", "Two dates, one map"),
  line: t(
    "Arrastra una línea por el globo y compara el antes con el después.",
    "Drag a line across the globe and compare before with after.",
  ),
  link: "#fechas/1914/1919",
  routes: ["#fechas"],
  icon: Columns2,
  image: "./discover/fechas.webp",
  keywords: t(
    "comparar antes después dos mapas cortina guerra máquina del tiempo",
    "compare before after two maps curtain war time machine",
  ),
  order: 8,
  since: "2026-12-24",
  items: [
    { title: t("De 1914 a 1919", "From 1914 to 1919"), link: "#fechas/1914/1919" },
    { title: t("De 1989 a 1991", "From 1989 to 1991"), link: "#fechas/1989/1991" },
    { title: t("De 200 a 500", "From AD 200 to 500"), link: "#fechas/200/500" },
  ],
} satisfies Feature
