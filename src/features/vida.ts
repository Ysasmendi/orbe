import { Landmark } from "lucide-react"
import type { Feature } from "../discover/model.ts"
import { t } from "../i18n.ts"

export default {
  id: "vida",
  section: "entender",
  title: t("Vidas de los estados", "The lives of states"),
  line: t(
    "Sigue a Roma, China o Polonia desde que aparecen hasta hoy.",
    "Follow Rome, China or Poland from their first map to today.",
  ),
  link: "#vida",
  icon: Landmark,
  image: "./discover/vida.webp",
  keywords: t(
    "vida país imperio superficie tamaño crecer caída máquina del tiempo",
    "life country empire area size growth fall time machine",
  ),
  order: 7,
  since: "2026-12-24",
  items: [
    { title: t("Polonia", "Poland"), link: "#vida/polonia/1815" },
    {
      title: t("Gran Bretaña y su imperio", "Great Britain and its empire"),
      link: "#vida/gran-bretana/1919",
    },
    { title: t("El Imperio inca", "The Inca Empire"), link: "#vida/incas/1530" },
  ],
} satisfies Feature
