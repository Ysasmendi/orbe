import type { Film } from "./model.ts"
import { andes } from "./andes.ts"
import { himalaya } from "./himalaya.ts"
import { moving } from "./moving.ts"
import { pieces } from "./pieces.ts"

export const films: Film[] = [moving, andes, himalaya, pieces]
export const filmById = new Map(films.map((film) => [film.id, film]))
/** The film that visits this border, if there is one. */
export const filmAbout = (pair: string) => films.find((film) => film.pairs.includes(pair))

/** The chapter of a film that passes by this border. */
export function chapterAbout(film: Film, pair: string) {
  const index = film.chapters.findIndex(({ shots }) =>
    shots.some((s) => s.reveal?.pair === pair || s.ride?.pair === pair || s.borders?.includes(pair)),
  )
  return Math.max(0, index)
}

/** «#documental/id/90» opens a film at a given second. */
export function readFilm(hash: string) {
  const [, id, seconds] = hash.split("/")
  const film = filmById.get(id)
  const time = Number(seconds)
  return film && { film, time: Number.isFinite(time) && time > 0 ? time : 0 }
}
