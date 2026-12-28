/** Panels that move with the thumb, on touch screens held upright.
 *
 * A panel (`.details`) rests at three heights: a strip, half the screen or
 * the whole of it. Dragging the strip away closes it. Dialogs leave when they
 * are pulled down, and a story folds, unfolds and turns its pages. Any panel
 * with those classes gets this by itself. Every gesture presses a button that
 * is also on the screen, so nothing depends on knowing it. */

export type Snap = "peek" | "half" | "full"
type Kind = "sheet" | "dialog" | "reader"

const HEADS = ".sheet-actions, .dialog-heading, .reader-cover"
const FIXED = "input, select, textarea, canvas, [data-still]"
const upright = matchMedia("(max-width: 729px) and (min-height: 501px) and (pointer: coarse)")
const calm = matchMedia("(prefers-reduced-motion: reduce)")

// Keep the same tools when a phone is turned on its side. A short desktop
// window with a mouse still has space for its usual controls.
const phone = matchMedia(
  "(max-width: 729px), (pointer: coarse) and (orientation: landscape) and (max-height: 500px)",
)
export const phoneLayout = () => phone.matches
export function watchPhone(change: () => void) {
  phone.addEventListener("change", change)
  return () => phone.removeEventListener("change", change)
}

/** Where a panel comes to rest. `speed` is in pixels per millisecond,
 * positive when the panel grows. */
export function restingSnap(
  height: number,
  speed: number,
  from: Snap,
  sizes: Record<Snap, number>,
): Snap | "closed" {
  const goal = height + speed * 170
  if (from === "peek" ? goal < sizes.peek * 0.62 : height < sizes.peek * 0.5) return "closed"
  let best: Snap = "peek"
  for (const snap of ["half", "full"] as const)
    if (Math.abs(goal - sizes[snap]) < Math.abs(goal - sizes[best])) best = snap
  // A firm flick always leaves the starting point, however short it was.
  if (best === from && speed > 0.45) return from === "peek" ? "half" : "full"
  if (best === from && speed < -0.45) return from === "full" ? "half" : from === "half" ? "peek" : "closed"
  return best
}

const snapOf = (el: HTMLElement) => (el.dataset.snap as Snap | undefined) ?? "half"
const setSnap = (el: HTMLElement, snap: Snap) => {
  if (snap === "half") delete el.dataset.snap
  else el.dataset.snap = snap
}
function release(el: HTMLElement) {
  for (const name of ["height", "max-height", "transform", "transition", "animation"])
    el.style.removeProperty(name)
}
/** The height of a panel at each of its positions, for what it holds now. */
function measure(el: HTMLElement) {
  const now = snapOf(el)
  const { cssText } = el.style
  release(el)
  const sizes = {} as Record<Snap, number>
  for (const snap of ["peek", "half", "full"] as const) {
    setSnap(el, snap)
    sizes[snap] = el.offsetHeight
  }
  setSnap(el, now)
  el.style.cssText = cssText
  // A panel with little to say is never taller than its contents.
  sizes.peek = Math.min(sizes.peek, sizes.half)
  return sizes
}
function scrollerFrom(target: Element, root: Element) {
  for (let el: Element | null = target; el && el !== root; el = el.parentElement)
    if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return el
}
/** Move with a transition and clean up afterwards. */
function glide(el: HTMLElement, styles: Record<string, string>, done: () => void) {
  const time = calm.matches ? 0 : 260
  el.style.transition = `height ${time}ms var(--ease), transform ${time}ms var(--ease)`
  void el.offsetHeight
  for (const [name, value] of Object.entries(styles)) el.style.setProperty(name, value)
  setTimeout(done, time)
}

export function moveWithThumb(root: HTMLElement, changed: (snap: Snap) => void) {
  const known = new WeakMap<HTMLElement, string>()
  const controller = new AbortController()
  let told: Snap = "half"
  const tell = () => {
    const sheet = root.querySelector<HTMLElement>(".details")
    const snap = sheet ? snapOf(sheet) : "half"
    if (snap !== told) changed((told = snap))
  }

  function rest(el: HTMLElement, snap: Snap, sizes = measure(el)) {
    const moved = snap !== snapOf(el)
    if (!el.style.height) el.style.height = el.offsetHeight + "px"
    el.style.maxHeight = "none"
    setSnap(el, snap)
    glide(el, { height: sizes[snap] + "px", transform: "none" }, () => release(el))
    if (moved) navigator.vibrate?.(6)
    tell()
  }
  function dismiss(el: HTMLElement, kind: Kind) {
    glide(el, { transform: "translateY(110%)" }, () => {
      if (kind === "dialog") el.dispatchEvent(new Event("cancel", { cancelable: true }))
      else el.querySelector<HTMLElement>(".sheet-actions button:last-of-type")?.click()
      // If something keeps it open, it has to come back.
      setTimeout(() => release(el), 250)
    })
  }

  function follow(el: HTMLElement, kind: Kind) {
    const { signal } = controller
    let drag:
      | {
          x: number
          y: number
          head: boolean
          scroller?: Element
          mode?: "move" | "turn" | "none"
          sizes?: Record<Snap, number>
          height: number
          shift: number
          trail: { y: number; t: number }[]
        }
      | undefined

    el.addEventListener(
      "touchstart",
      (e) => {
        drag = undefined
        const target = e.target as Element
        if (kind === "sheet" && target.closest("dialog")) return
        if (!upright.matches || e.touches.length > 1 || target.closest(FIXED)) return
        const { clientX: x, clientY: y } = e.touches[0]
        drag = {
          x,
          y,
          head: !!target.closest(HEADS),
          scroller: scrollerFrom(target, el),
          height: 0,
          shift: 0,
          trail: [{ y, t: e.timeStamp }],
        }
      },
      { passive: true, signal },
    )
    el.addEventListener(
      "touchmove",
      (e) => {
        if (!drag || drag.mode === "none") return
        if (e.touches.length > 1) return end(true)
        const { clientX, clientY } = e.touches[0]
        const dx = clientX - drag.x
        const dy = clientY - drag.y
        if (!drag.mode) {
          if (Math.hypot(dx, dy) < 7) return
          const atTop = !drag.scroller || drag.scroller.scrollTop <= 0
          if (Math.abs(dx) > Math.abs(dy)) drag.mode = kind === "reader" && !drag.head ? "turn" : "none"
          else if (kind === "sheet") {
            if (el.dataset.folded && dy < 0) {
              drag.mode = "none"
              if (e.cancelable) e.preventDefault()
              el.querySelector<HTMLButtonElement>("[data-unfold]")?.click()
              return
            }
            drag.sizes = measure(el)
            const grows = dy < 0 && snapOf(el) !== "full" && drag.sizes.full > el.offsetHeight + 8
            drag.mode = drag.head || (dy > 0 ? atTop : grows) ? "move" : "none"
          } else drag.mode = drag.head || (kind === "dialog" && dy > 0 && atTop) ? "move" : "none"
          // Once the browser is scrolling, the gesture is no longer ours.
          if (!e.cancelable) drag.mode = "none"
          if (drag.mode === "none") return
          drag.height = el.offsetHeight
          drag.y = clientY
          el.style.transition = "none"
          el.style.animation = "none"
          return e.preventDefault()
        }
        e.preventDefault()
        drag.shift = dy
        drag.trail.push({ y: clientY, t: e.timeStamp })
        if (drag.trail.length > 6) drag.trail.shift()
        if (drag.mode === "turn") return
        if (kind === "sheet") {
          const { peek, full } = drag.sizes!
          const wanted = drag.height - dy
          // Beyond its limits the panel gives a little and resists.
          const height = wanted > full ? full + (wanted - full) * 0.18 : Math.max(peek, wanted)
          el.style.maxHeight = "none"
          el.style.height = height + "px"
          el.style.transform = `translateY(${Math.max(0, peek - wanted)}px)`
        } else if (kind === "dialog") el.style.transform = `translateY(${dy > 0 ? dy : dy * 0.12}px)`
        else el.style.transform = `translateY(${Math.max(-14, Math.min(26, dy * 0.3))}px)`
      },
      { passive: false, signal },
    )
    const end = (cancelled: boolean) => {
      const last = drag
      drag = undefined
      if (!last || !last.mode || last.mode === "none") return
      const a = last.trail[0]
      const b = last.trail[last.trail.length - 1]
      const speed = b.t > a.t ? (b.y - a.y) / (b.t - a.t) : 0
      if (last.mode === "turn") return
      if (kind === "sheet") {
        const sizes = last.sizes!
        const next = cancelled ? snapOf(el) : restingSnap(last.height - last.shift, -speed, snapOf(el), sizes)
        if (next === "closed") dismiss(el, kind)
        else rest(el, next, sizes)
        return
      }
      if (kind === "dialog" && !cancelled && (last.shift > 130 || (last.shift > 24 && speed > 0.55)))
        return dismiss(el, kind)
      glide(el, { transform: "none" }, () => release(el))
      const fold = el.querySelector<HTMLElement>(".reader-actions [aria-expanded]")
      if (kind !== "reader" || cancelled || !fold || Math.abs(last.shift) < 34) return
      if ((fold.getAttribute("aria-expanded") === "true") === last.shift > 0) {
        navigator.vibrate?.(6)
        fold.click()
      }
    }
    el.addEventListener(
      "touchend",
      (e) => {
        if (drag?.mode === "turn") {
          const dx = e.changedTouches[0].clientX - drag.x
          const buttons = el.querySelectorAll<HTMLButtonElement>(".reader-buttons .icon-btn")
          const button = dx < 0 ? buttons[buttons.length - 1] : buttons[0]
          if (Math.abs(dx) > 56 && button && !button.disabled) button.click()
          release(el)
        }
        end(false)
      },
      { signal },
    )
    el.addEventListener("touchcancel", () => end(true), { signal })
    if (kind !== "sheet") return
    // The same three heights, without dragging.
    el.addEventListener(
      "click",
      (e) => {
        const target = e.target as Element
        if (!upright.matches || !target.closest(".sheet-actions") || target.closest("button, a")) return
        if (el.dataset.folded) return el.querySelector<HTMLButtonElement>("[data-unfold]")?.click()
        const sizes = measure(el)
        const now = snapOf(el)
        const taller = sizes.full > sizes.half + 8
        rest(el, now === "half" ? (taller ? "full" : "peek") : "half", sizes)
      },
      { signal },
    )
  }

  const kinds: [string, Kind][] = [
    [".details", "sheet"],
    [".dialog", "dialog"],
    [".story-reader", "reader"],
  ]
  const look = () => {
    for (const [selector, kind] of kinds)
      for (const el of root.querySelectorAll<HTMLElement>(selector)) {
        const title = el.querySelector("h2")?.textContent ?? ""
        const before = known.get(el)
        if (before === undefined) follow(el, kind)
        // Another place was chosen on the map: show what it is.
        else if (before !== title && el.dataset.snap === "peek") rest(el, "half")
        known.set(el, title)
      }
    tell()
  }
  const observer = new MutationObserver(look)
  observer.observe(root, { childList: true, subtree: true, characterData: true })
  look()
  return () => {
    observer.disconnect()
    controller.abort()
  }
}

/** Keep the screen on while something is being watched without touching it. */
export function keepAwake() {
  let lock: WakeLockSentinel | undefined
  let over = false
  const ask = async () => {
    if (document.hidden || over) return
    try {
      const next = await navigator.wakeLock?.request("screen")
      if (over) void next?.release()
      else lock = next
    } catch {
      // Low battery or an older browser. The screen follows its own rules.
    }
  }
  void ask()
  document.addEventListener("visibilitychange", ask)
  return () => {
    over = true
    document.removeEventListener("visibilitychange", ask)
    void lock?.release().catch(() => {})
  }
}
