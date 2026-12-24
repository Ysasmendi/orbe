# Añadir algo al índice

**Explorar** es el único sitio donde se descubre todo lo que se puede hacer en Orbe. Cada función se apunta sola con un archivo propio. No hay ninguna lista común que editar, así que dos personas pueden añadir funciones a la vez sin pisarse.

1. Haz que la función se abra con una dirección, por ejemplo `#mundo`. Se interpreta en `followLink`, dentro de [App.tsx](../src/App.tsx).
2. Crea `src/features/mi-funcion.ts`:

```ts
import { Earth } from "lucide-react"
import type { Feature } from "../discover/model.ts"
import { t } from "../i18n.ts"

export default {
  id: "mi-funcion", // igual que el nombre del archivo
  section: "imaginar", // mirar, viajar, entender, imaginar, jugar o escuchar
  title: t("Mundos posibles", "Possible worlds"), // de dos a cinco palabras
  line: t("Una frase que dé ganas de probarlo.", "One sentence that invites you in."),
  link: "#mundo",
  routes: ["#mundos"], // otras direcciones suyas, si las hay
  icon: Earth,
  image: "./discover/mi-funcion.webp",
  keywords: t("palabras que alguien buscaría", "words someone would type"),
  since: "2026-12-24", // la marca como nueva durante 30 días
  items: [{ title: t("Un buen comienzo", "A good place to start"), link: "#mundo/…" }],
} satisfies Feature
```

3. Haz su imagen con la vista previa abierta: `node tools/covers.mjs mi-funcion "#mundo" 8`. El último número son los segundos de espera. También vale cualquier imagen de 960 × 540 con permiso de uso. Sin imagen, la tarjeta muestra el icono.

Con eso aparece en el índice, en el buscador y en «Para hoy». `tests/discover.test.ts` avisa si falta algo.

La barra de arriba a la izquierda (**Capas**, **Historia**, **Relatos**) está completa y no admite más botones. Para llevar a alguien a otra función desde el código, usa `launch("#direccion")`.
