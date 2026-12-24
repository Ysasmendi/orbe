import { PlaneTakeoff } from "lucide-react"
import type { Feature } from "../discover/model.ts"
import { routes } from "../flights/index.ts"
import { t } from "../i18n.ts"

export default {
  id: "pilotar",
  section: "viajar",
  title: t("Pilota tú", "Take the controls"),
  line: t(
    "Vuela a ras de montañas, cañones y cataratas con los mandos en tu mano.",
    "Fly low over mountains, canyons and waterfalls with the controls in your hands.",
  ),
  link: "#volar",
  icon: PlaneTakeoff,
  image: "./discover/pilotar.webp",
  keywords: t(
    "avión pilotar volar mandos simulador cañón montaña cervino everest iguazú cabina planeador",
    "aircraft pilot fly controls simulator canyon mountain matterhorn everest iguazu cockpit glider",
  ),
  order: 5,
  since: "2026-12-24",
  items: routes.map(({ id, title, line }) => ({
    title,
    note: line,
    link: `#volar/${id}` as const,
    image: `./places/volar-${id}.webp`,
  })),
} satisfies Feature
