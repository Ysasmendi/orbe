import { Mountain } from "lucide-react"
import type { Feature } from "../discover/model.ts"
import { t } from "../i18n.ts"

export default {
  id: "panoramicas",
  section: "mirar",
  title: t("Panorámicas en relieve", "Relief panoramas"),
  line: t(
    "Los Alpes, los Andes y el Himalaya con las montañas levantadas y sin nada delante.",
    "The Alps, the Andes and the Himalayas raised in 3D, with nothing in the way.",
  ),
  link: "#relieve/europa",
  icon: Mountain,
  image: "./discover/panoramicas.webp",
  keywords: t("montañas cordilleras 3D altura vista limpia", "mountains ranges 3D height clean view"),
  order: 10,
  items: [
    {
      title: t("Europa en relieve", "Europe in relief"),
      link: "#relieve/europa",
      image: "./places/relieve-europa.webp",
    },
    {
      title: t("Los Andes en relieve", "The Andes in relief"),
      link: "#relieve/andes",
      image: "./places/relieve-andes.webp",
    },
    {
      title: t("El Himalaya en relieve", "The Himalayas in relief"),
      link: "#relieve/himalaya",
      image: "./places/relieve-himalaya.webp",
    },
  ],
} satisfies Feature
