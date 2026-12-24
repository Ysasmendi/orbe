import { addressIn, english, remember } from "../i18n"

/** Opens the same place in the other language. */
export function Language({ className = "icon-btn round glass language-link" }) {
  const other = english ? "es" : "en"
  const label = english ? "Ver Orbe en español" : "View Orbe in English"
  return (
    <a
      className={className}
      href={addressIn(other)}
      lang={other}
      hrefLang={other}
      aria-label={label}
      data-tip={label}
      onClick={(e) => {
        // The address may have changed since this was drawn.
        e.currentTarget.href = addressIn(other)
        remember(other)
      }}
    >
      {other.toUpperCase()}
    </a>
  )
}
