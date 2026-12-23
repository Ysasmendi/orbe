import { useEffect, useRef, useState } from "react"
import type { PointerEvent, ReactNode } from "react"
import {
  ChevronDown,
  ChevronUp,
  Globe2,
  Minus,
  Mountain,
  Plus,
  RotateCcw,
  RotateCw,
  Sunrise,
} from "lucide-react"
import type { Globe } from "../globe/engine"
import { FOV, MAX_TILT, MIN_RANGE } from "../globe/camera"
import type { CameraRig, Pose } from "../globe/camera"
import { IconButton } from "./common"

type Control = {
  rig?: CameraRig
  label: string
  hint: string
  className?: string
  disabled?: boolean
  children: ReactNode
  action: (seconds?: number) => void
}

function HoldButton({ rig, label, hint, className, disabled, children, action }: Control) {
  const release = useRef<(() => void) | undefined>(undefined)
  const stop = () => {
    release.current?.()
    release.current = undefined
  }
  useEffect(() => {
    window.addEventListener("blur", stop)
    document.addEventListener("visibilitychange", stop)
    return () => {
      stop()
      window.removeEventListener("blur", stop)
      document.removeEventListener("visibilitychange", stop)
    }
  }, [disabled, rig])

  function press(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0 || disabled) return
    event.currentTarget.setPointerCapture(event.pointerId)
    stop()
    action()
    release.current = rig?.hold(action)
  }

  return (
    <IconButton
      label={label}
      aria-description={hint}
      className={className}
      tip="left"
      disabled={disabled}
      onPointerDown={press}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
      onContextMenu={(event) => event.preventDefault()}
      onClick={(event) => {
        if (!event.detail) action()
      }}
    >
      {children}
    </IconButton>
  )
}

function North({ globe, angle }: { globe?: Globe; angle: number }) {
  const drag = useRef<{ x: number; y: number; moved: boolean } | undefined>(undefined)
  return (
    <IconButton
      className="compass"
      label="Orientar al norte"
      tip="left"
      aria-description="Arrastra para girar e inclinar"
      onPointerDown={(e) => {
        if (e.button !== 0 || !e.isPrimary) return
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = { x: e.clientX, y: e.clientY, moved: false }
      }}
      onPointerMove={(e) => {
        const last = drag.current
        if (!last || !e.currentTarget.hasPointerCapture(e.pointerId)) return
        const dx = e.clientX - last.x,
          dy = e.clientY - last.y
        if (!last.moved && Math.hypot(dx, dy) < 3) return
        globe?.turn(dx * 0.75, -dy * 0.48)
        drag.current = { x: e.clientX, y: e.clientY, moved: true }
      }}
      onPointerCancel={() => {
        drag.current = undefined
      }}
      onClick={(e) => {
        if (!e.detail || !drag.current?.moved) globe?.orient(globe.rig.pose.tilt, 0)
        drag.current = undefined
      }}
    >
      <svg
        viewBox="0 0 70 70"
        width="70"
        height="70"
        style={{ transform: "rotate(" + -angle + "deg)" }}
        aria-hidden
      >
        <circle
          cx="35"
          cy="35"
          r="32"
          fill="#080f1c"
          fillOpacity=".75"
          stroke="#f3f6ff"
          strokeOpacity=".22"
          strokeWidth="1"
        />
        <g strokeWidth="1">
          {Array.from(
            { length: 48 },
            (_, i) =>
              i !== 0 &&
              i !== 1 &&
              i !== 47 && (
                <path
                  key={i}
                  d={"M35 6 V" + (i % 12 === 0 ? 12 : i % 3 === 0 ? 10 : 8.2)}
                  stroke="#ffffff"
                  strokeOpacity={i % 12 === 0 ? 0.85 : 0.4}
                  transform={"rotate(" + i * 7.5 + " 35 35)"}
                />
              ),
          )}
        </g>
        <text x="35" y="15.7" fill="#f3d09b" textAnchor="middle" fontSize="10" fontWeight="700">
          N
        </text>
        <path d="M35 19L29.5 36H35Z" fill="#ffe1aa" />
        <path d="M35 19L40.5 36H35Z" fill="#c59859" />
        <path d="M35 53L29.5 36H35Z" fill="#c4cbd3" />
        <path d="M35 53L40.5 36H35Z" fill="#868e9a" />
      </svg>
    </IconButton>
  )
}

function AngleReadout({ globe, pose }: { globe?: Globe; pose: Pose }) {
  const [active, setActive] = useState(false)
  const heading = Math.round(pose.bearing + 360) % 360
  const tilt = Math.round(pose.tilt)
  const prev = useRef({ heading, tilt })
  useEffect(() => {
    const changed = prev.current.heading !== heading || prev.current.tilt !== tilt
    prev.current = { heading, tilt }
    if (!changed || globe?.rig.flying || globe?.touring) {
      setActive(false)
      return
    }
    setActive(true)
    const timeout = setTimeout(() => setActive(false), 1250)
    return () => clearTimeout(timeout)
  }, [heading, tilt, globe])
  return (
    <div className={"angle-readout" + (active ? " visible" : "")} aria-live="off">
      <span>
        Rumbo <b>{heading}°</b>
      </span>
      <span>
        Inclinación <b>{tilt}°</b>
      </span>
    </div>
  )
}

type NavigationProps = {
  globe?: Globe
  home: () => void
  pose: Pose
  setPose: (pose: Pose) => void
  hardware: boolean
}

export function NavControls({ globe, home, pose, setPose, hardware }: NavigationProps) {
  // The compass normally receives throttled frame reports. Publish the
  // last drawn pose with the pointer event, before the held action clears.
  const finishHold = () => {
    if (globe?.rig.holding) setPose({ ...globe.rig.pose })
  }
  // An oblique mountain photograph can be pitched past 70° and still
  // have no sky. Offer the horizon preset until the top ray is level.
  const atHorizon = pose.tilt >= 90 - FOV / 2
  const zoom = (sign: number) => (seconds?: number) =>
    globe?.zoom(Math.exp(sign * (seconds === undefined ? Math.log(1.5) : seconds * 1.7)))
  const turn = (x: number, y: number) => (seconds?: number) =>
    globe?.turn(
      x * (seconds === undefined ? 15 : seconds * 80),
      y * (seconds === undefined ? 10 : seconds * 42),
    )
  return (
    <div
      className="nav-tools"
      role="group"
      aria-label="Navegar por el globo"
      onPointerUpCapture={finishHold}
      onPointerCancelCapture={finishHold}
    >
      <div className="camera-pad glass" role="group" aria-label="Giro e inclinación">
        <North globe={globe} angle={pose.bearing} />
        <HoldButton
          rig={globe?.rig}
          className="turn-left"
          label="Girar a la izquierda"
          hint="Dos dedos en horizontal"
          action={turn(-1, 0)}
        >
          <RotateCcw />
        </HoldButton>
        <HoldButton
          rig={globe?.rig}
          className="turn-right"
          label="Girar a la derecha"
          hint="Dos dedos en horizontal"
          action={turn(1, 0)}
        >
          <RotateCw />
        </HoldButton>
        <HoldButton
          rig={globe?.rig}
          className="tilt-up"
          label="Aumentar inclinación"
          hint="Mayús + deslizar en vertical"
          disabled={pose.tilt >= MAX_TILT - 0.01}
          action={turn(0, 1)}
        >
          <ChevronUp />
        </HoldButton>
        <HoldButton
          rig={globe?.rig}
          className="tilt-down"
          label="Reducir inclinación"
          hint="Mayús + deslizar en vertical"
          disabled={pose.tilt < 0.01}
          action={turn(0, -1)}
        >
          <ChevronDown />
        </HoldButton>
        <AngleReadout globe={globe} pose={pose} />
      </div>
      <div className="zoom-tools glass">
        <HoldButton
          rig={globe?.rig}
          label="Acercar"
          hint="Pellizca o desliza en vertical"
          action={zoom(-1)}
          disabled={pose.range <= MIN_RANGE + 0.01}
        >
          <Plus />
        </HoldButton>
        <div className="divider" />
        <HoldButton
          rig={globe?.rig}
          label="Alejar"
          hint="Pellizca o desliza en vertical"
          action={zoom(1)}
          disabled={globe && pose.range >= globe.rig.far - 0.01}
        >
          <Minus />
        </HoldButton>
      </div>
      <div className="view-presets">
        {hardware && (pose.range < 9000 || pose.tilt > 5) && (
          <IconButton
            label={pose.tilt > 5 ? "Vista cenital" : "Inclinar cámara"}
            tip="left"
            aria-pressed={pose.tilt > 5}
            className="round glass"
            onClick={() => globe?.orient(pose.tilt > 5 ? 0 : 56, pose.bearing)}
          >
            <Mountain />
          </IconButton>
        )}
        {pose.range < 1600 && hardware && (
          <IconButton
            label={atHorizon ? "Alejar del horizonte" : "Ver el horizonte"}
            tip="left"
            aria-pressed={atHorizon}
            className="round glass"
            onClick={() => globe?.orient(atHorizon ? 51 : 80, pose.bearing)}
          >
            <Sunrise />
          </IconButton>
        )}
        <IconButton label="Volver al globo" tip="left" className="round glass" onClick={home}>
          <Globe2 />
        </IconButton>
      </div>
    </div>
  )
}
