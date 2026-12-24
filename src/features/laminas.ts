import { MapPinned } from "lucide-react"
import type { Feature } from "../discover/model.ts"
import { localized, t } from "../i18n.ts"

export default {
  id: "laminas",
  section: "entender",
  title: t("Láminas con historia", "Plates with a story"),
  line: t(
    "Seis mapas que responden a una pregunta y se descargan como póster.",
    "Six maps that each answer a question and download as a poster.",
  ),
  link: "#laminas",
  routes: ["#lamina"],
  icon: MapPinned,
  image: localized("./plates/telon.jpg"),
  keywords: t(
    "póster cartel mapa datos muros telón terremotos plata países perdidos",
    "poster print map data walls curtain earthquakes silver lost countries",
  ),
  order: 10,
  since: "2026-12-24",
  items: [
    {
      title: t("Los países que duraron un suspiro", "The countries that lasted a heartbeat"),
      link: "#lamina/suspiro",
      image: localized("./plates/suspiro.jpg"),
    },
    {
      title: t("El mundo que se amuralla", "The world is walling itself in"),
      link: "#lamina/muros",
      image: localized("./plates/muros.jpg"),
    },
    {
      title: t("El telón que partió Europa en dos", "The curtain that split Europe in two"),
      link: "#lamina/telon",
      image: localized("./plates/telon.jpg"),
    },
    {
      title: t("Una de cada cuatro es una recta", "One in four is a straight line"),
      link: "#lamina/rectas",
      image: localized("./plates/rectas.jpg"),
    },
    {
      title: t("Un solo terremoto soltó la cuarta parte", "A single earthquake released a quarter of it all"),
      link: "#lamina/sacudida",
      image: localized("./plates/sacudida.jpg"),
    },
    {
      title: t("La plata que dio la vuelta al mundo", "The silver that went round the world"),
      link: "#lamina/plata",
      image: localized("./plates/plata.jpg"),
    },
  ],
} satisfies Feature
