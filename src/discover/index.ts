import { arrange, featureSearch } from "./model"
import type { Feature } from "./model"

// Every file in src/features/ registers itself. Threads of work that add a
// feature never have to edit a shared list.
const files = import.meta.glob<{ default: Feature }>("../features/*.ts", { eager: true })

export const features = arrange(Object.values(files).map((file) => file.default))
export const findFeatures = featureSearch(features)
