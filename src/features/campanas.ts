import { Swords } from "lucide-react"
import type { Feature } from "../discover/model.ts"
import { same, t } from "../i18n.ts"

export default {
  id: "campanas",
  section: "entender",
  title: t("Grandes campañas", "Great campaigns"),
  line: t(
    "Cruza los Alpes con Aníbal, llega a la India con Alejandro o vuelve de Moscú con lo que quedó del ejército de Napoleón.",
    "Cross the Alps with Hannibal, reach India with Alexander or come back from Moscow with what was left of Napoleon’s army.",
  ),
  link: "#campanas",
  routes: ["#campana"],
  icon: Swords,
  image: "./discover/campanas.webp",
  keywords: t(
    "guerra batalla ejército conquista ruta antigüedad roma grecia persia cartago mexicas incas flandes lepanto troya termópilas espartanos",
    "war battle army conquest route antiquity rome greece persia carthage aztecs mexica inca flanders lepanto troy thermopylae spartans",
  ),
  order: 8,
  since: "2026-12-26",
  items: [
    { title: t("La guerra de Troya", "The Trojan War"), link: "#campana/troya" },
    { title: t("Los 300 y las Termópilas", "The 300 and Thermopylae"), link: "#campana/termopilas" },
    { title: t("Alejandro Magno", "Alexander the Great"), link: "#campana/alejandro" },
    { title: t("Aníbal contra Roma", "Hannibal against Rome"), link: "#campana/anibal" },
    { title: t("Escipión el Africano", "Scipio Africanus"), link: "#campana/escipion" },
    { title: t("Julio César", "Julius Caesar"), link: "#campana/cesar" },
    { title: t("La conquista de México", "The conquest of Mexico"), link: "#campana/mexico" },
    { title: t("La conquista del Perú", "The conquest of Peru"), link: "#campana/peru" },
    { title: same("Lepanto"), link: "#campana/lepanto" },
    { title: t("Los tercios en Flandes", "The Spanish army in Flanders"), link: "#campana/flandes" },
    { title: t("El Destino Manifiesto", "Manifest Destiny"), link: "#campana/destino" },
    { title: t("Napoleón", "Napoleon"), link: "#campana/napoleon" },
  ],
} satisfies Feature
