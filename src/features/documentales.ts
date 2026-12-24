import { Clapperboard } from "lucide-react"
import type { Feature } from "../discover/model.ts"
import { films } from "../films/index.ts"
import { t } from "../i18n.ts"

export default {
  id: "documentales",
  section: "viajar",
  title: t("Documentales", "Documentaries"),
  line: t(
    "Películas de cinco minutos rodadas en directo sobre el globo, con voz y subtítulos.",
    "Five-minute films shot live on the globe, with a voice and subtitles.",
  ),
  link: "#documentales",
  routes: ["#documental"],
  icon: Clapperboard,
  image: "./discover/documentales.webp",
  keywords: t(
    "película vídeo narrador voz subtítulos capítulos ver everest andes glaciar río enclaves",
    "film movie video narrator voice subtitles chapters watch everest andes glacier river enclaves",
  ),
  order: 5,
  since: "2026-12-24",
  items: films.map(({ id, title, subtitle }) => ({
    title,
    note: subtitle,
    link: `#documental/${id}` as const,
    image: `./films/${id}.webp`,
  })),
} satisfies Feature
