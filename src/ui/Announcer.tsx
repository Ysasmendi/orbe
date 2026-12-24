import { useEffect, useRef, useState } from "react"
import type { RefObject } from "react"
import type { Atlas } from "../atlas"
import type { Globe } from "../globe/engine"
import type { Pose } from "../globe/camera"
import { featureAt } from "../discover/model"
import { features } from "../discover"
import { t } from "../i18n"

const name = t("Orbe — Atlas de fronteras", "Orbe — An atlas of borders")

/** Tells a screen reader where the map is, names the browser tab after the
 * open place, and marks the centre of the map for the keyboard. */
export function Announcer({
  text,
  atlas,
  globe,
  pose,
  view,
  quiet,
}: {
  text: string
  atlas?: Atlas
  globe?: Globe
  pose: Pose
  view: RefObject<HTMLDivElement | null>
  /** In the game, the name of what is at the centre would give the answer away. */
  quiet: boolean
}) {
  const [below, setBelow] = useState("")
  const [aim, setAim] = useState<{ x: number; y: number }>()
  const keyboard = useRef(false)
  // A feature with an address and no text of its own is announced by its title in the index.
  const [feature, setFeature] = useState("")
  useEffect(() => {
    const title = location.hash.length > 1 ? (featureAt(features, location.hash)?.title ?? "") : ""
    setFeature(title)
  })
  const heading = text || feature
  useEffect(() => {
    document.title = heading ? heading + " · Orbe" : name
  }, [heading])
  useEffect(() => {
    const node = view.current!
    const press = () => {
      keyboard.current = true
    }
    const release = () => {
      keyboard.current = false
      setAim(undefined)
      setBelow("")
    }
    node.addEventListener("keydown", press)
    node.addEventListener("blur", release)
    node.addEventListener("pointerdown", release)
    return () => {
      node.removeEventListener("keydown", press)
      node.removeEventListener("blur", release)
      node.removeEventListener("pointerdown", release)
    }
  }, [view])
  useEffect(() => {
    if (quiet) {
      setAim(undefined)
      setBelow("")
      return
    }
    if (!keyboard.current || !globe || !atlas) return
    // Wait until the globe stops, so that it does not read every step.
    const timer = setTimeout(() => {
      const { x, y, border, country } = globe.centre()
      setAim({ x, y })
      const place = country && atlas.countries[country]?.name
      setBelow(
        border
          ? t("En el centro, la frontera ", "At the centre, the border ") + atlas.borders[border].title
          : place
            ? t("En el centro, ", "At the centre, ") + place
            : t("En el centro, el mar", "At the centre, the sea"),
      )
    }, 350)
    return () => clearTimeout(timer)
  }, [pose.lat, pose.lon, pose.range, globe, atlas, quiet])
  return (
    <>
      <p className="unseen" role="status">
        {heading}
      </p>
      <p className="unseen" role="status">
        {below}
      </p>
      {aim && !text && (
        <div className="aim" aria-hidden style={{ left: aim.x, top: aim.y }}>
          <span>{below}</span>
        </div>
      )}
    </>
  )
}
