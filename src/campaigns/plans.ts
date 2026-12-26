import { same, t } from "../i18n.ts"
import type { PlanId, Side } from "./model.ts"

/** Where a body of men stands in each phase: centre, width, height, turn.
 * Without a place it has left the field. */
type Post = [x: number, y: number, w: number, h: number, turn?: number] | null
/** Where the name goes, seen from the body. */
type Tag = "left" | "right" | "top" | "below" | "inside"
export type Body = { side: Side; name?: string; tag?: Tag | [Tag, Tag, Tag]; posts: [Post, Post, Post] }
export type Plan = {
  title: string
  /** What stands still: water, a coast, hills. */
  scenery: { kind: "water" | "hill"; path: string; name: string; at: [number, number] }[]
  bodies: Body[]
  phases: [title: string, text: string][]
}

/** Sketches on a field of 320 × 200. They show who moved where, not how
 * many there were or how far they walked. */
export const plans: Record<PlanId, Plan> = {
  cannae: {
    title: t("Cannas", "Cannae"),
    scenery: [
      {
        kind: "water",
        path: "M0 0H26C40 40 18 70 30 105S20 165 34 200H0Z",
        name: t("río Ofanto", "river Ofanto"),
        at: [15, 100],
      },
    ],
    bodies: [
      {
        side: "foe",
        name: t("legiones", "legions"),
        tag: "inside",
        posts: [
          [160, 56, 124, 34],
          [160, 84, 104, 38],
          [160, 98, 74, 42],
        ],
      },
      { side: "foe", posts: [[64, 60, 34, 14], null, null] },
      { side: "foe", posts: [[262, 60, 34, 14], [262, 60, 34, 14], null] },
      {
        side: "own",
        name: t("galos e hispanos", "Gauls and Iberians"),
        tag: "below",
        posts: [
          [160, 100, 52, 13],
          [160, 124, 52, 13],
          [160, 136, 56, 13],
        ],
      },
      {
        side: "own",
        posts: [
          [116, 110, 40, 13, -20],
          [112, 118, 42, 13, 18],
          [108, 126, 38, 13, 50],
        ],
      },
      {
        side: "own",
        posts: [
          [204, 110, 40, 13, 20],
          [208, 118, 42, 13, -18],
          [212, 126, 38, 13, -50],
        ],
      },
      {
        side: "own",
        name: t("africanos", "Africans"),
        tag: "left",
        posts: [
          [84, 142, 16, 40],
          [84, 116, 16, 44],
          [104, 90, 16, 48],
        ],
      },
      {
        side: "own",
        posts: [
          [236, 142, 16, 40],
          [236, 116, 16, 44],
          [216, 90, 16, 48],
        ],
      },
      {
        side: "own",
        name: t("jinetes", "horsemen"),
        tag: ["top", "top", "inside"],
        posts: [
          [64, 98, 34, 14],
          [160, 26, 40, 14],
          [160, 62, 84, 14],
        ],
      },
      {
        side: "own",
        posts: [
          [262, 98, 34, 14],
          [262, 80, 34, 14],
          [270, 30, 34, 14, -30],
        ],
      },
    ],
    phases: [
      [
        t("El cebo", "The bait"),
        t(
          "Aníbal adelanta el centro, su parte más débil. Los romanos cargan contra él.",
          "Hannibal pushes his centre forward, his weakest part. The Romans charge at it.",
        ),
      ],
      [
        t("El centro cede", "The centre gives way"),
        t(
          "El centro retrocede sin romperse. Mientras, la caballería del río vence y rodea al ejército romano.",
          "The centre falls back without breaking. Meanwhile, the cavalry by the river wins and rides around the Roman army.",
        ),
      ],
      [
        t("La bolsa se cierra", "The bag closes"),
        t(
          "Los africanos giran hacia dentro y los jinetes atacan por detrás. Los romanos quedan tan juntos que no pueden luchar.",
          "The Africans turn inwards and the horsemen attack from behind. The Romans are so tightly packed that they cannot fight.",
        ),
      ],
    ],
  },
  lepanto: {
    title: same("Lepanto"),
    scenery: [
      {
        kind: "hill",
        path: "M0 0H320V16C290 30 250 14 214 24S130 12 90 22 30 14 0 20Z",
        name: t("costa", "coast"),
        at: [46, 12],
      },
    ],
    bodies: [
      {
        side: "own",
        name: same("Barbarigo"),
        tag: "left",
        posts: [
          [112, 52, 13, 40],
          [138, 50, 13, 40],
          [168, 46, 13, 40, 24],
        ],
      },
      {
        side: "own",
        name: t("don Juan", "Don John"),
        tag: "left",
        posts: [
          [112, 102, 13, 48],
          [146, 102, 13, 48],
          [166, 100, 13, 48],
        ],
      },
      {
        side: "own",
        name: same("Doria"),
        tag: ["left", "left", "right"],
        posts: [
          [112, 156, 13, 44],
          [140, 174, 13, 40, -18],
          [176, 172, 13, 40, -10],
        ],
      },
      {
        side: "own",
        name: same("Bazán"),
        tag: ["top", "top", "left"],
        posts: [
          [46, 102, 13, 34],
          [74, 112, 13, 34],
          [150, 143, 13, 30],
        ],
      },
      ...[42, 58, 92, 112, 146, 164].map((y, i): Body => ({
        side: "own",
        name: i ? undefined : t("galeazas", "galleasses"),
        tag: "right",
        // They stay behind the Ottomans once these have rowed past.
        posts: [[150, y, 9, 8], null, null],
      })),
      {
        side: "foe",
        name: same("Siroco"),
        tag: "right",
        posts: [[248, 52, 13, 40], [166, 38, 13, 34, 30], null],
      },
      {
        side: "foe",
        name: t("Alí Bajá", "Ali Pasha"),
        tag: "right",
        posts: [[248, 102, 13, 52], [166, 102, 13, 48], null],
      },
      {
        side: "foe",
        name: same("Uluj Ali"),
        tag: ["right", "right", "top"],
        posts: [
          [248, 158, 13, 48],
          [184, 154, 13, 40, -10],
          [252, 186, 13, 18, 60],
        ],
      },
    ],
    phases: [
      [
        t("Dos muros de galeras", "Two walls of galleys"),
        t(
          "Seis galeazas cargadas de cañones van delante de la Liga y rompen el orden de los otomanos al pasar.",
          "Six galleasses full of cannon sail ahead of the League and break up the Ottoman line as it goes by.",
        ),
      ],
      [
        t("Abordaje", "Boarding"),
        t(
          "Los centros chocan y se pelea sobre las cubiertas. Al sur, Doria se aleja y deja un hueco.",
          "The centres collide and men fight on the decks. To the south, Doria drifts away and leaves a gap.",
        ),
      ],
      [
        t("La reserva tapa el hueco", "The reserve fills the gap"),
        t(
          "Bazán llega con la reserva. El centro otomano cae y Uluj Ali escapa con parte de sus naves.",
          "Bazán arrives with the reserve. The Ottoman centre falls and Uluj Ali gets away with some of his ships.",
        ),
      ],
    ],
  },
  austerlitz: {
    title: same("Austerlitz"),
    scenery: [
      {
        kind: "hill",
        path: "M150 62C184 48 214 70 212 104S186 150 160 140 128 80 150 62Z",
        name: t("altos de Pratzen", "Pratzen heights"),
        at: [238, 126],
      },
      {
        kind: "water",
        path: "M128 178C150 170 182 172 204 180S190 198 160 197 116 188 128 178Z",
        name: t("estanques", "ponds"),
        at: [166, 187],
      },
    ],
    bodies: [
      {
        side: "own",
        name: same("Lannes, Murat"),
        tag: "left",
        posts: [
          [104, 34, 14, 40],
          [124, 34, 14, 40],
          [170, 32, 14, 40],
        ],
      },
      {
        side: "own",
        name: same("Soult"),
        tag: ["left", "left", "top"],
        posts: [
          [84, 88, 14, 44],
          [150, 92, 14, 48],
          [162, 134, 52, 14, 14],
        ],
      },
      {
        side: "own",
        name: same("Davout"),
        tag: "left",
        posts: [
          [70, 160, 12, 28],
          [92, 156, 13, 38],
          [100, 158, 13, 40],
        ],
      },
      {
        side: "foe",
        name: same("Bagration"),
        tag: "right",
        posts: [
          [222, 34, 14, 38],
          [200, 34, 14, 38],
          [252, 32, 14, 34],
        ],
      },
      {
        side: "foe",
        name: t("centro aliado", "Allied centre"),
        tag: ["right", "right", "top"],
        posts: [
          [182, 88, 14, 52],
          [184, 92, 14, 30],
          [270, 84, 14, 26],
        ],
      },
      {
        side: "foe",
        name: t("ala sur aliada", "Allied south wing"),
        tag: ["below", "right", "right"],
        posts: [
          [178, 146, 60, 14],
          [122, 158, 14, 44],
          [134, 166, 26, 14, 20],
        ],
      },
    ],
    phases: [
      [
        t("Un ala floja a propósito", "A weak wing on purpose"),
        t(
          "Napoleón deja pocos soldados al sur. Los aliados bajan de los altos para aplastarlos.",
          "Napoleon leaves few soldiers in the south. The Allies come down from the heights to crush them.",
        ),
      ],
      [
        t("El asalto a los altos", "The storming of the heights"),
        t(
          "Soult sube entre la niebla a los altos de Pratzen, que se han quedado casi vacíos. Davout aguanta al sur.",
          "Soult climbs through the fog to the Pratzen heights, now almost empty. Davout holds in the south.",
        ),
      ],
      [
        t("Partidos en dos", "Cut in two"),
        t(
          "Desde arriba, los franceses giran hacia el sur y atrapan al ala aliada contra los estanques.",
          "From the top, the French turn south and trap the Allied wing against the ponds.",
        ),
      ],
    ],
  },
}
