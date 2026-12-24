import { Crown } from "lucide-react"
import type { Feature } from "../discover/model.ts"
import { t } from "../i18n.ts"

export default {
  id: "temas",
  section: "entender",
  title: t("Mapas temáticos", "Map modes"),
  line: t(
    "Un toque y el globo cambia de idea: reinos, imperios, gobiernos, religiones, dinastías, riqueza, gente o terreno.",
    "One touch and the globe changes its mind: realms, empires, governments, religions, dynasties, wealth, people or terrain.",
  ),
  link: "#tema",
  icon: Crown,
  image: "./discover/temas.webp",
  keywords: t(
    "capas políticas reyes colonias democracia dictadura religión familia dinero habitantes montañas estrategia historia",
    "political layers kings colonies democracy dictatorship faith family money inhabitants mountains strategy history",
  ),
  order: 12,
  since: "2026-12-24",
  items: [
    { title: t("La familia de Gengis Kan", "The family of Genghis Khan"), link: "#tema/casas/1279" },
    { title: t("Los Habsburgo en 1530", "The Habsburgs in 1530"), link: "#tema/casas/1530" },
    { title: t("Los imperios de 1914", "The empires of 1914"), link: "#tema/imperios/1914" },
    { title: t("Gobiernos de 1938", "Governments of 1938"), link: "#tema/gobierno/1938" },
    { title: t("Religión de cada país", "Religion of each country"), link: "#tema/fe/hoy" },
    { title: t("Países ricos y pobres", "Rich and poor countries"), link: "#tema/riqueza/hoy" },
    { title: t("Países llenos y vacíos", "Crowded and empty countries"), link: "#tema/poblacion/hoy" },
    { title: t("Llanuras y montañas", "Plains and mountains"), link: "#tema/terreno/hoy" },
  ],
} satisfies Feature
