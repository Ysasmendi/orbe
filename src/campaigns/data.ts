import type { Campaign } from "./model.ts"
import { antiquity } from "./antiquity.ts"
import { modern } from "./modern.ts"

/** From the oldest to the most recent. */
export const campaigns: Campaign[] = [...antiquity, ...modern]
export const campaignOf = (id: string) => campaigns.find((c) => c.id === id)
