import { Compass } from "lucide-react"
import type { Feature } from "../discover/model.ts"
import { t } from "../i18n.ts"

export default {
  id: "expediciones",
  section: "jugar",
  title: t("Expediciones", "Expeditions"),
  line: t(
    "Te dejan junto a una frontera sin nombre. Averigua dónde estás y por qué la línea va por ahí.",
    "You are left beside a border without a name. Work out where you are and why the line runs there.",
  ),
  link: "#expedicion",
  icon: Compass,
  image: "./discover/expediciones.webp",
  keywords: t(
    "jugar juego adivinar retar amigo pistas rutas estrellas medallas",
    "play game guess challenge friend clues routes stars medals",
  ),
  order: 5,
  since: "2026-12-24",
  items: [
    { title: t("Expedición del día", "Daily expedition"), link: "#expedicion/hoy" },
    {
      title: t("Tu atlas de fronteras recuperadas", "Your atlas of recovered borders"),
      link: "#expedicion/atlas",
    },
  ],
} satisfies Feature
