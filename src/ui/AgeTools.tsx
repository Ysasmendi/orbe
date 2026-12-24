import { Clapperboard, Columns2, Landmark, MapPin } from "lucide-react"
import { t } from "../i18n"
import type { Epoch } from "../epochs"
import { epochByYear } from "../epochs"
import type { Age } from "../time/links"

const tools = [
  { mode: "film", label: t("Película", "Film"), icon: Clapperboard },
  { mode: "place", label: t("Este lugar", "This place"), icon: MapPin },
  { mode: "life", label: t("Vidas", "Lives"), icon: Landmark },
  { mode: "dates", label: t("Dos fechas", "Two dates"), icon: Columns2 },
] as const

/** The way into the time machine, inside the history bar. */
export function AgeTools({
  age,
  epoch,
  open,
}: {
  age?: Age
  epoch: Epoch
  open: (age: Age | undefined) => void
}) {
  const start = (mode: Age["mode"]): Age =>
    mode === "dates" ? { mode, other: epochByYear.get(epoch.year >= 1919 ? 1914 : 1919)! } : { mode }
  return (
    <div className="age-tools" role="group" aria-label={t("Máquina del tiempo", "Time machine")}>
      {tools.map(({ mode, label, icon: Icon }) => (
        <button
          key={mode}
          aria-pressed={age?.mode === mode}
          onClick={() => open(age?.mode === mode ? undefined : start(mode))}
        >
          <Icon size={14} />
          {label}
        </button>
      ))}
    </div>
  )
}
