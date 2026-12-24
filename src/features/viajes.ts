import { Compass } from "lucide-react"
import type { Feature } from "../discover/model.ts"
import { t } from "../i18n.ts"

export default {
  id: "viajes",
  section: "viajar",
  title: t("Viajes por el mundo", "Journeys around the world"),
  line: t(
    "Más de cuarenta lugares con su ángulo de llegada y una historia corta.",
    "More than forty places, each with its own angle of approach and a short story.",
  ),
  link: "#explorar/viajes",
  routes: ["#viaje"],
  icon: Compass,
  image: "./discover/viajes.webp",
  keywords: t("recorrido volar lugares paisajes descubrir", "tour fly places landscapes discover"),
  order: 10,
} satisfies Feature
