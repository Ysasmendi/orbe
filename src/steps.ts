/** The browser's back button.
 *
 * The app rewrites the address all the time: the camera moves, a flight
 * advances. None of that is a step to go back to. Arriving at another place
 * is. The app keeps calling history.replaceState, and this turns the change
 * into a new entry once the address has settled on a different place. */

/** The part of an address that says where the visitor is. */
export function placeIn(hash: string) {
  const parts = hash.split("/")
  const root = parts[0]
  if (["#tiempo", "#mundo", "#explorar", "#capas"].includes(root)) return root
  return parts.slice(0, root === "#capa" ? 3 : 2).join("/")
}

export class Steps {
  /** While a tour moves by itself, its stops do not fill the history. */
  quiet = false
  private settled = location.href
  private timer?: ReturnType<typeof setTimeout>

  constructor() {
    // The browser has already moved: back, forward or a followed link.
    addEventListener("popstate", this.moved)
    addEventListener("hashchange", this.moved)
  }
  destroy() {
    clearTimeout(this.timer)
    removeEventListener("popstate", this.moved)
    removeEventListener("hashchange", this.moved)
  }
  private moved = (event: Event) => {
    if (!event.isTrusted) return
    clearTimeout(this.timer)
    this.settled = location.href
  }

  replace(address: string) {
    history.replaceState(history.state, "", address)
    clearTimeout(this.timer)
    this.timer = setTimeout(this.settle, 300)
  }
  private settle = () => {
    const now = location.href
    const before = new URL(this.settled).hash
    if (!this.quiet && placeIn(before) !== placeIn(location.hash)) {
      history.replaceState(null, "", this.settled)
      history.pushState(null, "", now)
    }
    this.settled = now
  }
}
