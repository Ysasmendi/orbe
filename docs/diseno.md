# Letra, esquinas y movimiento

Todos los paneles comparten las medidas de [tokens.css](../src/ui/tokens.css). Al escribir estilos, usa estas variables y no números sueltos.

## Letra

| Variable | Tamaño | Para qué |
| --- | --- | --- |
| `--text-label` | 11 px | Antetítulos en mayúsculas y unidades. Es el mínimo |
| `--text-small` | 12 px | Notas, fuentes y texto secundario |
| `--text-ui` | 13 px | Botones, listas y controles |
| `--text-body` | 14 px | Texto normal de un panel |
| `--text-read` | 15 px | Lectura larga |
| `--text-lead` | 17 px | Entradillas y campos de texto |
| `--text-title` | 21 px | Título de una sección o tarjeta |
| `--text-head` | 26 px | Título de un panel |
| `--text-display` | 36 px | Título de una pantalla completa |

Los titulares y la lectura van en `var(--serif)`. Los controles, en la letra general. Solo la primera visita y las portadas usan titulares mayores. En móvil, un campo de texto necesita 16 px o más para que el navegador no amplíe la página.

## Esquinas

`--corner-xs` (6 px) para marcas, `--corner-s` (9 px) para botones dentro de un panel, `--corner-m` (12 px) para tarjetas, `--corner-l` (18 px) para paneles y `--corner-pill` para botones sueltos sobre el mapa.

## Movimiento

`--quick` (0,18 s) para responder al puntero, `--calm` (0,28 s) para abrir y cerrar y `--slow` (0,6 s) para cambios de escena, siempre con `var(--ease)`. Con la preferencia de reducir el movimiento, el estilo general anula las transiciones. Una animación hecha con código tiene que comprobar esa preferencia.

## Un panel nuevo

- Clase `glass`, antetítulo dorado, titular con serifa y el botón de cerrar arriba a la derecha.
- Se cierra con `Esc` y devuelve el foco al botón que lo abrió. `Dialog`, en `src/ui/common.tsx`, ya lo hace.
- Se abre con una dirección y aparece en el índice. La guía está en [indice.md](indice.md).
