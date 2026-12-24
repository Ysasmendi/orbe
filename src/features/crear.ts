import { PenTool } from "lucide-react"
import type { Feature } from "../discover/model.ts"
import { t } from "../i18n.ts"

export default {
  id: "crear",
  section: "imaginar",
  title: t("Crea tu historia", "Create your own story"),
  line: t(
    "Cuenta un viaje, una clase o una vida sobre el globo y compártelo con un enlace.",
    "Tell a journey, a lesson or a life on the globe and share it with a link.",
  ),
  link: "#crear",
  icon: PenTool,
  image: "./discover/crear.webp",
  keywords: t(
    "crear estudio hacer propia presentar presentación clase profesor viaje ruta dibujar compartir archivo",
    "create studio make own present presentation lesson teacher journey route draw share file",
  ),
  order: 5,
  since: "2026-12-24",
  items: [
    {
      title: t("La primera vuelta al mundo", "The first voyage around the world"),
      link: "#crear/ejemplo-vuelta-al-mundo",
    },
    {
      title: t("El Danubio, un río y diez países", "The Danube, one river and ten countries"),
      link: "#crear/ejemplo-danubio",
    },
    {
      title: t("La maleta de la bisabuela", "Great-grandmother’s suitcase"),
      link: "#crear/ejemplo-bisabuela",
    },
  ],
} satisfies Feature
