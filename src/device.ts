type Start = { phone: boolean; early: Record<string, Promise<Blob>> }

// index.html decides before the program arrives, because it already starts
// downloading one of the two sets of images.
const start = (globalThis as { orbe?: Start }).orbe

/** A phone, or a visitor who has asked the browser to save data. */
export const phone = start?.phone ?? false

/** Pick the light copy of an image of the whole planet on a phone. */
export const planet = (name: "preview" | "globe" | "clouds") =>
  "./earth/" + name + (phone ? "-phone" : "") + ".webp"

/** Settles once the first images are here, whether or not they worked. */
export const planetArrived = Promise.allSettled(Object.values(start?.early ?? {}))

/** On a phone the borders go before the sharper planet, which is already
 * on the screen in a lighter version. Nothing waits for them forever. */
let linesHere = () => {}
export const roomForDetail = phone
  ? new Promise<void>((resolve) => {
      linesHere = resolve
      setTimeout(resolve, 12_000)
    })
  : Promise.resolve()
export const linesArrived = () => linesHere()

/** A download that index.html started. Each one can be used once. */
export function takeEarly(url: string) {
  const blob = start?.early[url]
  if (start) delete start.early[url]
  return blob
}

/** Fetch one of Orbe's own files. Mobile networks often drop a connection
 * when the phone changes antenna, so a failed attempt gets a second one. */
export async function download(url: string, init: RequestInit = {}) {
  const attempt = async () => {
    const reply = await fetch(url, init)
    if (!reply.ok) throw new Error("No se pudo leer " + url)
    return reply.blob()
  }
  try {
    return await (takeEarly(url) ?? attempt())
  } catch (error) {
    if (init.signal?.aborted) throw error
    await new Promise((resolve) => setTimeout(resolve, 700))
    init.signal?.throwIfAborted()
    return attempt()
  }
}
