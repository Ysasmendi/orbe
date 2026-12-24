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
    dialog.showModal()
    return () => dialog.close()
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
