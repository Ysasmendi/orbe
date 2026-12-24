import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { epochById } from "../epochs"
import { angular, R, wrap } from "../geo"
import type { Pose, Viewport } from "../globe/camera"
import type { Globe } from "../globe/engine"
import { snapshot } from "../layers"
import type { Overlay } from "../layers"
import { noMap } from "./format"
import type { Scene, Tale } from "./format"
import { poseFor } from "./shape"

/** How the globe below a story has to look. */
export type Stage = { borders: boolean; hour: number; overlay?: Overlay }
export const emptyStage: Stage = { borders: true, hour: 12 }

/** Load the map of the scene. The previous one stays until it arrives. */
export function useStage(scene: Scene | undefined, change: (stage: Stage) => void) {
  const [failed, fail] = useState(false)
  const { map = "hoy", hour = 12 } = scene ?? {}
  const kept = useRef<{ map: string; overlay?: Overlay }>({ map: "hoy" })
  useEffect(() => {
    const show = (overlay?: Overlay) => {
      kept.current = { map, overlay }
      change({ borders: map !== noMap, hour, overlay })
    }
    fail(false)
    const epoch = epochById.get(map)
    if (!epoch?.year) return show()
    if (kept.current.map === map) return show(kept.current.overlay)
    const request = new AbortController()
    snapshot(epoch, request.signal)
      .then((past) => {
        if (!request.signal.aborted) show({ points: [], faults: [], compare: false, epoch, snapshot: past })
      })
      .catch(() => {
        if (request.signal.aborted) return
        change({ borders: false, hour })
        fail(true)
      })
    return () => request.abort()
  }, [map, hour, change])
  return failed
}

/** The part of the window that the panels of the studio leave free. Mark
 * them with data-edge and the side of the map where they are. */
export function useFreeArea(globe: Globe, key: unknown) {
  const [area, setArea] = useState<Viewport>()
  useLayoutEffect(() => {
    const measure = () => {
      const { innerWidth: w, innerHeight: h } = window
      let left = 0,
        top = 0,
        right = w,
        bottom = h
      for (const el of document.querySelectorAll<HTMLElement>(".studio [data-edge]")) {
        const box = el.getBoundingClientRect()
        if (!box.width || !box.height) continue
        // A panel as wide as the window can only be above or below the map.
        const side = box.width > w * 0.7 && el.dataset.edge === "left" ? "bottom" : el.dataset.edge
        if (side === "top") top = Math.max(top, box.bottom)
        else if (side === "bottom") bottom = Math.min(bottom, box.top)
        else if (side === "left") left = Math.max(left, box.right)
      }
      const width = Math.max(120, right - left - 16),
        height = Math.max(110, bottom - top - 16)
      const next = { x: (left + right) / 2, y: (top + bottom) / 2, width, height }
      globe.rig.readingArea = next
      setArea((old) =>
        old && Math.abs(old.width - width) + Math.abs(old.height - height) < 3 && Math.abs(old.y - next.y) < 3
          ? old
          : next,
      )
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(document.documentElement)
    for (const el of document.querySelectorAll(".studio [data-edge]")) observer.observe(el)
    return () => observer.disconnect()
  }, [globe, key])
  useEffect(
    () => () => {
      globe.rig.readingArea = undefined
    },
    [globe],
  )
  return area
}

export function samePose(a: Pose, b: Pose) {
  return (
    angular(a, b) * R < Math.min(a.range, b.range) * 0.002 &&
    Math.abs(Math.log(a.range / b.range)) < 0.004 &&
    Math.abs(a.tilt - b.tilt) < 0.3 &&
    Math.abs(wrap(a.bearing - b.bearing)) < 0.3
  )
}

export function showScene(globe: Globe, tale: Tale, index: number, area: Viewport) {
  const pose = poseFor(tale, index, globe.rig.height, area)
  // A copy, because the camera keeps changing its own.
  return { ...globe.rig.show(globe.hardware ? pose : { ...pose, tilt: 0 }) }
}
