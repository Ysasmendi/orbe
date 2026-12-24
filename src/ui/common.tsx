import { useEffect, useRef } from "react"
import type { ButtonHTMLAttributes, ReactNode } from "react"
import { X } from "lucide-react"
import { t } from "../i18n"
import { categories } from "../atlas"
import type { Category } from "../atlas"

type IconProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "title"> & {
  label: string
  tip?: "bottom" | "top" | "left" | "right" | "none"
}

export function IconButton({ label, tip = "bottom", className = "", children, ...rest }: IconProps) {
  return (
    <button
      aria-label={label}
      data-tip={tip === "none" ? undefined : label}
      data-side={tip}
      className={"icon-btn " + className}
      {...rest}
    >
      {children}
    </button>
  )
}

export function Toggle({
  label,
  enabled,
  onChange,
  disabled = false,
}: {
  label: string
  enabled: boolean
  onChange: (enabled: boolean) => void
  disabled?: boolean
}) {
  return (
    <button
      className="switch"
      aria-label={label}
      role="switch"
      aria-checked={enabled}
      onClick={() => onChange(!enabled)}
      disabled={disabled}
    >
      <span />
    </button>
  )
}

export function Stroke({ type, small = false }: { type: Category; small?: boolean }) {
  return (
    <span
      aria-hidden
      className={"sample" + (small ? " short" : "")}
      style={{ color: categories[type].color }}
    />
  )
}

export function Coloring({ byOrigin, change }: { byOrigin: boolean; change: (origin: boolean) => void }) {
  return (
    <div
      className="mode-selector"
      role="group"
      aria-label={t("Color de las fronteras", "Colour of the borders")}
    >
      <button aria-pressed={!byOrigin} onClick={() => change(false)}>
        {t("Trazado", "Line")}
      </button>
      <button aria-pressed={byOrigin} onClick={() => change(true)}>
        {t("Origen", "Origin")}
      </button>
    </div>
  )
}

export function Close({ onClick, label = t("Cerrar", "Close") }: { onClick: () => void; label?: string }) {
  return (
    <IconButton label={label} tip="none" className="bare" onClick={onClick}>
      <X />
    </IconButton>
  )
}

export function Dialog({
  children,
  title,
  onClose,
  className = "",
}: {
  children: ReactNode
  title: string
  onClose: () => void
  className?: string
}) {
  const element = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = element.current!
    const before = document.activeElement
    dialog.showModal()
    return () => {
      dialog.close()
      // Return to the button that opened it, unless something else took over.
      if (before instanceof HTMLElement && before.isConnected && document.activeElement === document.body)
        before.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      aria-label={title}
      className={"dialog glass " + className}
      ref={element}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === element.current) {
          const r = element.current.getBoundingClientRect()
          if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
            onClose()
        }
      }}
    >
      {children}
    </dialog>
  )
}

export function readStored<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem("orbe:" + key)
    return value ? JSON.parse(value) : fallback
  } catch {
    return fallback
  }
}

export function store<T>(key: string, value: T) {
  try {
    localStorage.setItem("orbe:" + key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

/** F6 goes around the parts of the screen, as in a desktop program. */
export function nextRegion(backwards = false) {
  const regions = [
    ...document.querySelectorAll<HTMLElement>(
      ".globe, .interface > header, .layer-dock, .world-panel, .details, .popover, .time-stack, .legend, .nav-tools, .interface > footer",
    ),
  ].filter((node) => node.checkVisibility({ visibilityProperty: true }))
  if (!regions.length) return
  const here = regions.findIndex((node) => node.contains(document.activeElement))
  for (let i = 1; i <= regions.length; i++) {
    const node =
      regions[
        (Math.max(here, backwards ? 0 : -1) + (backwards ? -i : i) + regions.length * 2) % regions.length
      ]
    const first = node.matches("[tabindex]")
      ? node
      : node.querySelector<HTMLElement>("button:not(:disabled), a[href], input, select")
    first?.focus()
    if (first && document.activeElement === first) return
  }
}
