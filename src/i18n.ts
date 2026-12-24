/** Orbe speaks Spanish and English. The page decides which: index.html is
 * marked as Spanish and en.html as English. Changing language opens the other
 * page, so a text can be chosen once, when its module loads.
 *
 * Tests and build tools have no page. They use Spanish unless ORBE_LANG=en. */
export type Language = "es" | "en"

const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
const declared = typeof document === "undefined" ? env?.ORBE_LANG : document.documentElement.lang
export const lang: Language = declared === "en" ? "en" : "es"
export const english = lang === "en"
export const locale = english ? "en-GB" : "es-ES"

/** Write both languages side by side: t("Cerrar", "Close"). Template strings
 * and JSX work too. tests/language.test.ts finds the texts that skip this. */
export function t(es: string, en: string): string
export function t<T>(es: T, en: T): T
export function t<T>(es: T, en: T) {
  return english ? en : es
}

/** Marks a name that is written the same way in both languages. */
export const same = (text: string) => text

/** 1234,5 in Spanish and 1,234.5 in English. */
export const number = (value: number, options?: Intl.NumberFormatOptions) =>
  value.toLocaleString(locale, options)

/** Data files with prose have an English twin in a folder named "en":
 * ./atlas/chronicles.json and ./atlas/en/chronicles.json. */
export const localized = (path: string) => (english ? path.replace(/([^/]+)$/, "en/$1") : path)

const pages = { es: "./?lang=es", en: "./en.html" }
/** The address of the same place in another language. */
export const addressIn = (language: Language, hash = location.hash) =>
  new URL(pages[language] + hash, location.href).href

/** Keeps the choice for the next visit. The script at the top of index.html
 * reads it before anything else loads. */
export function remember(language: Language) {
  try {
    localStorage.setItem("orbe:language", language)
  } catch {
    // Without storage the browser decides again next time.
  }
}
