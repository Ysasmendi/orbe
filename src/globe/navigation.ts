import { RAD, clamp, wrap } from "../geo.ts"
import type { Pixel } from "./camera.ts"

type Scroll = Pick<
  WheelEvent,
  "deltaMode" | "deltaX" | "deltaY" | "shiftKey" | "ctrlKey" | "altKey" | "timeStamp"
>
type Axis = "vertical" | "horizontal"
type Action = { zoom: number } | { turn: number; tilt: number }

// Trackpad swipes often include a few stray pixels on the other axis.
// Keep the dominant axis until the user deliberately changes direction.
export class Trackpad {
  private axis?: Axis
  private last = -Infinity

  read(event: Scroll, pageHeight: number): Action | undefined {
    const { deltaMode, deltaX, deltaY, ctrlKey, shiftKey, altKey, timeStamp } = event
    const unit = deltaMode === 1 ? 22 : deltaMode === 2 ? pageHeight : 1
    const x = deltaX * unit,
      y = deltaY * unit
    if (!x && !y) return
    const stale = timeStamp - this.last > 160
    this.last = timeStamp

    // Chromium and Firefox send trackpad pinch as Ctrl + wheel. Some
    // browsers remap Shift + vertical scrolling to a horizontal wheel.
    if (ctrlKey || shiftKey || altKey) {
      this.axis = undefined
      if (ctrlKey) return y ? { zoom: Math.exp(clamp(y * 0.01, -0.73, 0.73)) } : undefined
      const delta = Math.abs(y) >= Math.abs(x) ? y : x
      if (shiftKey) return { turn: 0, tilt: clamp(-delta * 0.14, -18, 18) }
      return { turn: clamp(delta * 0.24, -32, 32), tilt: 0 }
    }
    const ax = Math.abs(x),
      ay = Math.abs(y)
    if (stale || !this.axis) this.axis = ax > ay ? "horizontal" : "vertical"
    else if (ax > ay * 2.5) this.axis = "horizontal"
    else if (ay > ax * 2.5) this.axis = "vertical"
    if (this.axis === "horizontal") return { turn: clamp(x * 0.24, -32, 32), tilt: 0 }
    return { zoom: Math.exp(clamp(y * 0.0027, -0.73, 0.73)) }
  }
}

function pair(a: Pixel, b: Pixel) {
  const x = b.x - a.x,
    y = b.y - a.y
  return {
    center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
    distance: Math.hypot(x, y),
    angle: Math.atan2(y, x) / RAD,
  }
}

/** Two fingers travelling together vertically tilt a touch screen view.
 * Decide once per gesture so a slow pinch never drifts into a tilt. */
export class TouchPair {
  private startA: Pixel
  private startB: Pixel
  private previous: ReturnType<typeof pair>
  private mode?: "tilt" | "pinch"

  constructor(a: Pixel, b: Pixel) {
    this.startA = { x: a.x, y: a.y }
    this.startB = { x: b.x, y: b.y }
    this.previous = pair(a, b)
  }

  update(a: Pixel, b: Pixel) {
    const current = pair(a, b)
    const previous = this.previous
    const dx = current.center.x - previous.center.x
    const dy = current.center.y - previous.center.y
    if (!this.mode) {
      const ay = a.y - this.startA.y,
        by = b.y - this.startB.y
      const ax = a.x - this.startA.x,
        bx = b.x - this.startB.x
      const da = Math.hypot(ax, ay),
        db = Math.hypot(bx, by)
      // Pointer events are delivered one finger at a time. Wait for
      // both samples unless the user is pivoting on a stationary finger.
      if (Math.max(da, db) < 6 || (Math.min(da, db) < 3 && Math.max(da, db) < 24)) return
      this.mode =
        ay * by > 0 && Math.abs(dy) > 1.35 * Math.abs(dx) && Math.hypot(ax - bx, ay - by) < Math.abs(dy)
          ? "tilt"
          : "pinch"
    }
    this.previous = current
    if (this.mode === "tilt") return { tilt: -dy * 0.32 } as const
    if (Math.min(previous.distance, current.distance) < 12) return
    return {
      factor: clamp(previous.distance / current.distance, 0.72, 1.36),
      rotation: wrap(current.angle - previous.angle),
      from: previous.center,
      to: current.center,
    } as const
  }
}
