import { t } from "../i18n.ts"
import type { Mode } from "./model.ts"

export const modeNames: Record<Mode, string> = {
  reinos: t("Reinos", "Realms"),
  imperios: t("Imperios", "Empires"),
  gobierno: t("Gobierno", "Government"),
  fe: t("Religión", "Religion"),
  casas: t("Dinastías", "Dynasties"),
  riqueza: t("Riqueza", "Wealth"),
  poblacion: t("Población", "Population"),
  terreno: t("Terreno", "Terrain"),
}
