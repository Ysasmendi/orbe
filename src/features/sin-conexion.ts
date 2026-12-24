import { Download } from "lucide-react"
import type { Feature } from "../discover/model.ts"
import { t } from "../i18n.ts"

export default {
  id: "sin-conexion",
  section: "viajar",
  title: t("Llévate Orbe", "Take Orbe with you"),
  line: t(
    "El mundo entero en el bolsillo, también en el avión o en la montaña sin cobertura.",
    "The whole world in your pocket, even on a plane or up a mountain with no signal.",
  ),
  link: "#sin-conexion",
  icon: Download,
  keywords: t(
    "descargar instalar móvil teléfono aplicación guardar internet cobertura avión",
    "download install mobile phone app offline save internet signal plane",
  ),
  order: 80,
  since: "2026-12-24",
} satisfies Feature
