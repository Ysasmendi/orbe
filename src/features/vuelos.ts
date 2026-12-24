import { Plane } from "lucide-react"
import type { Feature } from "../discover/model.ts"
import { t } from "../i18n.ts"

export default {
  id: "vuelos",
  section: "viajar",
  title: t("Vuelo sobre la línea", "Flight along the line"),
  line: t(
    "Recorre una frontera de punta a punta, con sus alturas y sus episodios.",
    "Follow a border from end to end, with its heights and its episodes.",
  ),
  link: "#vuelo/ESP-FRA/0",
  icon: Plane,
  image: "./discover/vuelos.webp",
  keywords: t("recorrer frontera sobrevolar perfil altura avión", "fly over border profile altitude plane"),
  order: 20,
  items: [
    {
      title: t("Volar sobre los Pirineos", "Fly over the Pyrenees"),
      note: t("España y Francia", "Spain and France"),
      link: "#vuelo/ESP-FRA/0",
    },
    {
      title: t("Volar sobre los Andes", "Fly over the Andes"),
      note: t("Argentina y Chile", "Argentina and Chile"),
      link: "#vuelo/ARG-CHL/0",
    },
    {
      title: t("Volar sobre el Himalaya", "Fly over the Himalayas"),
      note: t("China y Nepal", "China and Nepal"),
      link: "#vuelo/CHN-NPL/0",
    },
    {
      title: t("Volar sobre el río Bravo", "Fly over the Rio Grande"),
      note: t("México y Estados Unidos", "Mexico and the United States"),
      link: "#vuelo/MEX-USA/0",
    },
  ],
} satisfies Feature
