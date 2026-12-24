import type { English } from "./en/index.ts"

/** The long English texts on en.html, and nothing on the Spanish page. */
export const prose = (globalThis as { orbeEnglish?: English }).orbeEnglish
