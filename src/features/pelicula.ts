import { Clapperboard } from "lucide-react"
import type { Feature } from "../discover/model.ts"
import { t } from "../i18n.ts"

export default {
  id: "pelicula",
  section: "viajar",
  title: t("La película de los siglos", "The film of the centuries"),
  line: t(
    "Dale a reproducir y mira crecer y romperse los imperios durante 2500 años.",
    "Press play and watch empires grow and break apart over 2,500 years.",
  ),
  link: "#pelicula",
  icon: Clapperboard,
  image: "./discover/pelicula.webp",
  keywords: t(
    "película animación tiempo siglos imperios guerras tratados máquina del tiempo",
    "film animation time centuries empires wars treaties time machine",
  ),
  order: 5,
  since: "2026-12-24",
  items: [
    { title: t("La vida de Roma", "The life of Rome"), link: "#pelicula/roma" },
    { title: t("Los imperios mongoles", "The Mongol empires"), link: "#pelicula/mongoles" },
    { title: t("El siglo XX desde 1900", "The 20th century from 1900"), link: "#pelicula/1900" },
  ],
} satisfies Feature
