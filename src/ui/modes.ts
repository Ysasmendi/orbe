import { Church, Coins, Crown, Flag, Landmark, Mountain, Shield, Users } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import type { Mode } from "../themes/model"

export const modeIcons: Record<Mode, LucideIcon> = {
  reinos: Flag,
  imperios: Shield,
  gobierno: Landmark,
  fe: Church,
  casas: Crown,
  riqueza: Coins,
  poblacion: Users,
  terreno: Mountain,
}
