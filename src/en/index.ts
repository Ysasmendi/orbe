import { chapters } from "./chapters.ts"
import { epochs } from "./epochs.ts"
import { englishDate, landforms, regions } from "./names.ts"
import { references } from "./references.ts"
import { art, captions, stories } from "./stories.ts"

/** The long English texts. Only en.html loads this file, just before the
 * application, so that visitors who read in Spanish never download it. */
const english = {
  chapters,
  epochs,
  references,
  stories,
  captions,
  art,
  regions,
  landforms,
  date: englishDate,
}
export type English = typeof english
Object.assign(globalThis, { orbeEnglish: english })
