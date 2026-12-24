import { Sunrise } from "lucide-react"
import type { Feature } from "../discover/model.ts"
import { t } from "../i18n.ts"

export default {
  id: "amanecer",
  section: "mirar",
  title: t("Amanecer en una cumbre", "Sunrise from a summit"),
  line: t(
    "Ponte a ras de montaña y espera a que salga el sol.",
    "Stand level with the peaks and wait for the sun.",
  ),
  link: "#viaje/everest/amanecer",
  icon: Sunrise,
  image: "./discover/amanecer.webp",
  keywords: t("sol atardecer luz hora noche horizonte", "sun sunset light time night horizon"),
  order: 20,
  items: [
    { title: t("Amanecer en el Everest", "Sunrise on Everest"), link: "#viaje/everest/amanecer" },
    { title: t("Atardecer en el Teide", "Sunset on Teide"), link: "#viaje/teide/atardecer" },
    {
      title: t("Amanecer en el Kilimanjaro", "Sunrise on Kilimanjaro"),
      link: "#viaje/kilimanjaro/amanecer",
    },
    { title: t("Atardecer en los Alpes", "Sunset in the Alps"), link: "#viaje/alpes/atardecer" },
  ],
} satisfies Feature
