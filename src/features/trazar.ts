import { PencilLine } from "lucide-react"
import type { Feature } from "../discover/model.ts"
import { t } from "../i18n.ts"

export default {
  id: "trazar",
  section: "jugar",
  title: t("Traza tu frontera", "Draw your border"),
  line: t(
    "Orbe borra una línea. Dibuja la tuya y mira por dónde va la real.",
    "Orbe erases a line. Draw your own and see where the real one runs.",
  ),
  link: "#traza",
  icon: PencilLine,
  image: "./discover/trazar.webp",
  keywords: t("dibujar reto trazar juego diario", "draw challenge trace game daily"),
  order: 10,
  since: "2026-12-24",
} satisfies Feature
