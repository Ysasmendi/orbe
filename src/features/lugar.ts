import { MapPin } from "lucide-react"
import type { Feature } from "../discover/model.ts"
import { t } from "../i18n.ts"

export default {
  id: "lugar",
  section: "entender",
  title: t("Quién mandó aquí", "Who ruled here"),
  line: t(
    "Toca un punto de la Tierra y descubre todos los estados que ha tenido.",
    "Select a point on Earth and find every state it has belonged to.",
  ),
  link: "#lugar",
  icon: MapPin,
  image: "./discover/lugar.webp",
  keywords: t(
    "lugar punto ciudad historia dueños estados pueblo máquina del tiempo",
    "place point city history owners states town time machine",
  ),
  order: 6,
  since: "2026-12-24",
  items: [
    { title: t("Jerusalén", "Jerusalem"), link: "#lugar/31.7800,35.2300" },
    { title: t("Estrasburgo", "Strasbourg"), link: "#lugar/48.5700,7.7000" },
    { title: t("Leópolis", "Lviv"), link: "#lugar/49.8400,24.0300" },
  ],
} satisfies Feature
