import { Layers2 } from "lucide-react"
import type { Feature } from "../discover/model.ts"
import { t } from "../i18n.ts"

export default {
  id: "capas",
  section: "mirar",
  title: t("Volcanes, fallas y batallas", "Volcanoes, faults and battles"),
  line: t(
    "Enciende capas sobre el globo y mira qué coincide con qué.",
    "Switch on layers over the globe and see what lines up with what.",
  ),
  link: "#capas",
  routes: ["#capa"],
  icon: Layers2,
  image: "./discover/capas.webp",
  keywords: t(
    "capas terremotos sismos impactos meteoritos cráteres geología",
    "layers earthquakes impacts meteorites craters geology",
  ),
  order: 30,
  items: [
    { title: t("Volcanes activos", "Active volcanoes"), link: "#capas/active" },
    { title: t("Grandes batallas", "Great battles"), link: "#capas/battle" },
    { title: t("Grandes terremotos", "Great earthquakes"), link: "#capas/quake" },
    { title: t("Fallas geológicas", "Geological faults"), link: "#capas/fault" },
    { title: t("Grandes impactos", "Great impacts"), link: "#capas/impact" },
  ],
} satisfies Feature
