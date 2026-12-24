import { Earth } from "lucide-react"
import type { Feature } from "../discover/model.ts"
import { t } from "../i18n.ts"

export default {
  id: "mundos",
  section: "imaginar",
  title: t("Mundos posibles", "Possible worlds"),
  line: t(
    "Borra los países y déjalos crecer otra vez desde sus capitales.",
    "Wipe out the countries and let them grow again from their capitals.",
  ),
  link: "#mundo",
  icon: Earth,
  image: "./discover/mundos.webp",
  keywords: t(
    "simular simulación crecer capitales fundar alternativo",
    "simulate simulation grow capitals found alternative",
  ),
  order: 10,
  since: "2026-12-24",
} satisfies Feature
