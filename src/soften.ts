/** Lets any part of the atlas lower the music and the ambience while someone
 * speaks. Safe to call when nothing is playing, or before the music exists.
 *
 *   const release = softenMusic()
 *   voice.onend = release
 *
 * Several voices may overlap. The quietest request wins and the sound comes
 * back when the last one is released. Releasing twice does nothing. */
const requests = new Map<symbol, number>()
const listeners = new Set<(level: number) => void>()

export const softening = () => Math.min(1, ...requests.values())

export function softenMusic(level = 0.26) {
  const key = Symbol()
  requests.set(key, Math.min(1, Math.max(0, level)))
  announce()
  return () => {
    if (requests.delete(key)) announce()
  }
}

export function onSoften(listener: (level: number) => void) {
  listeners.add(listener)
  listener(softening())
  return () => {
    listeners.delete(listener)
  }
}

function announce() {
  const level = softening()
  for (const listener of listeners) listener(level)
}

// Narrators can also announce themselves without importing this module:
// new CustomEvent("orbe:voz", { detail: { hablando: true } })
let narrator: (() => void) | undefined
globalThis.window?.addEventListener("orbe:voz", (event) => {
  const speaking = !!(event as CustomEvent<{ hablando?: boolean }>).detail?.hablando
  if (speaking) narrator ??= softenMusic()
  else {
    narrator?.()
    narrator = undefined
  }
})
