/** Share of the full resolution used while the map moves. */
export const paces = [1, 0.8, 0.62, 0.48] as const

const WINDOW = 24
const SLOW = 27
const CRAWL = 48
const HOPELESS = 120
const SMOOTH = 17.6

/**
 * Finds, by timing the frames themselves, how many pixels this device can
 * move without stuttering. Nothing is assumed from its name or its brand.
 * A still map is always drawn in full.
 */
export class Pacer {
  level: number
  private samples: number[] = []
  private skip = 2
  private fits = 0
  /** Windows in a row that must fit before trying more pixels. */
  private patience = 4
  private raised = false
  private before?: { level: number; median: number }
  /** A frame time that fewer pixels do not improve: a capped screen, or a
   * device whose bottleneck is somewhere else. */
  private floor = 0
  private readonly learned: (level: number) => void

  constructor(level = 0, learned: (level: number) => void = () => {}) {
    this.level = Number.isInteger(level) && level >= 0 && level < paces.length ? level : 0
    this.learned = learned
  }

  get scale() {
    return paces[this.level]
  }

  /** The map has stopped: the next frames are not comparable. */
  rest() {
    this.samples = []
    this.skip = 2
  }

  frame(ms: number) {
    // Long gaps are other work or another tab, not the cost of drawing.
    if (ms > 1200) return this.rest()
    // The first frames of a movement also pay for resizing the canvas.
    if (this.skip > 0) {
      this.skip--
      return
    }
    this.samples.push(ms)
    // Do not make a device that is really struggling wait for a full window.
    if (this.samples.length < (ms > HOPELESS ? 3 : ms > CRAWL ? 9 : WINDOW)) return
    const sorted = this.samples.sort((a, b) => a - b)
    const median = sorted[sorted.length >> 1]
    this.rest()
    this.judge(median)
  }

  private judge(median: number) {
    const { before } = this
    this.before = undefined
    if (before && median > before.median * 0.9) {
      // Fewer pixels changed nothing, so give them back.
      this.floor = Math.max(this.floor, before.median)
      return this.set(before.level)
    }
    const slow = median > Math.max(SLOW, this.floor * 1.2)
    if (slow) {
      this.fits = 0
      // The last rise was too much. Take longer to try it again.
      if (this.raised) this.patience = Math.min(64, this.patience * 2)
      this.raised = false
      if (this.level === paces.length - 1) return
      this.before = { level: this.level, median }
      const steps = median > HOPELESS ? 3 : median > CRAWL ? 2 : 1
      this.set(Math.min(paces.length - 1, this.level + steps))
      return
    }
    if (median > SMOOTH || !this.level) {
      this.fits = 0
      if (median <= SMOOTH) this.raised = false
      return
    }
    if (++this.fits < this.patience) return
    this.fits = 0
    this.raised = true
    this.set(this.level - 1)
  }

  private set(level: number) {
    if (level === this.level) return
    this.level = level
    this.learned(level)
  }
}
