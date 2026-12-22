# Preparar una edición del atlas

Los recursos generados ya se incluyen en `public/`. Estos pasos solo son necesarios para actualizar cartografía, música o imágenes. Ejecuta los comandos desde la raíz del proyecto. Se probaron con Python 3.12, Node.js 24 y FFmpeg con `libmp3lame`. Reserva varios GB de espacio y memoria para procesar los rásteres completos.

## Fuentes de partida

```sh
npm ci
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r tools/requirements.txt
python tools/sources.py
```

Por defecto, `sources.py` descarga las fuentes a `tools/data/` y verifica la suma SHA-256 de cada archivo de [inputs.json](inputs.json) antes de descomprimirlo. Acepta `--only earth`, `--only music` o `--check` para comprobar los ficheros locales sin descargar nada. Si una fuente cambia de versión, revisa la edición antes de cambiar el manifiesto. En particular, el importador de Natural Earth identifica por índice algunas líneas especiales. Los mosaicos de detalle se preparan aparte.

La edición utiliza Natural Earth 1:10 millones, ETOPO 2022 Ice Surface de 60 segundos de arco, NASA Blue Marble de julio de 2004, LSIB 11.4 y la textura de nubes de Solar System Scope. El pequeño archivo [vat.geojson](vat.geojson) viene del [registro gbOpen del Vaticano](https://www.geoboundaries.org/api/current/gbOpen/VAT/ADM0/), edición VAT-ADM0-52476719 de dominio público.

## Procesamiento

```sh
python tools/atlas.py
python tools/landscapes.py
python tools/terrain.py
python tools/stars.py
python tools/plates.py
python tools/itineraries.py
python tools/orchestra.py
npm run credits
node tools/orbit.mjs
```

- **atlas.py** genera `public/atlas/{areas,borders,countries}.json`. Los vértices se almacenan en orden longitud, latitud con cinco decimales y diferencias sucesivas. El decodificador está en `src/geo.ts`.
- **detail.py** empareja líneas internacionales ordinarias del mismo par de países y contrasta sus puntos extremos, longitud y distancia en ambas direcciones. Conserva los sectores de control y litigio de Natural Earth. Cuando hay coincidencia se recorta y simplifica LSIB, se unen los extremos compartidos y se actualizan las siluetas de los países para seleccionar ambos lados. Se incluyen las pequeñas parcelas de Baarle y la Vennbahn, Büsingen, Campione y los dos puntos triples de Kazungula.
- **landscapes.py** selecciona y normaliza nombres y encuadres de la geografía física. Incluye ríos, islas, cumbres, mares y otras formas del relieve. Los identificadores se basan en Wikidata o en los registros de Natural Earth.
- **terrain.py** crea la máscara de tierra, colores y sombreado multiescala, y la pirámide de textura y elevación de `public/earth/`. Se conservan `land.tif` y `pigments.tif` como caché. Si cambias materias primas o la paleta, genera en un nuevo directorio de datos o aparta las cachés correspondientes antes de volver a ejecutar. El argumento `--base-only` después del directorio limita la salida a las texturas globales.
- **stars.py** usa una semilla fija para el fondo de estrellas. **plates.py** toma los encuadres de `src/explore.ts` y recorta el mismo ráster de color para las tarjetas.
- **itineraries.ts** selecciona las teselas de las vistas cercanas. **itineraries.py** descarga las que faltan de AWS y Terrascope, comprime la elevación en intervalos de dos metros y neutraliza las clases urbanas y agrícolas. Solo se registran recursos válidos en `src/globe/regions.json`. La disponibilidad externa puede variar. Con `python tools/itineraries.py tools/data --local` se actualiza el índice utilizando únicamente los archivos ya presentes. Usa `--layer dem` o `--layer cover` para descargar solo elevación o cobertura. Si una fuente limita la frecuencia, respeta su pausa antes de volver a intentarlo.
- **orchestra.py** prepara las muestras CC0 de VSCO 2 CE en mono a 32 kHz. Produce un banco MP3 y un índice con la nota y los tiempos de cada muestra. La composición y los arreglos se encuentran en `src/audio.ts`.
- **notices.mjs** reúne las atribuciones de [credits.txt](credits.txt) y los avisos de las dependencias distribuidas en el producto. Ejecuta `npm run credits` también después de actualizar esas dependencias.
- **orbit.mjs** arranca un servidor de desarrollo temporal y Chromium con WebGL 2 para renderizar la imagen de arranque usando el mismo motor del visor. Respeta `CHROMIUM_PATH` y la instalación de Chromium de Playwright.

Los comandos de Python que leen datos permiten indicar un directorio diferente como primer argumento. Para `orchestra.py` indica el subdirectorio `vsco` de esa ruta.

## Revisar una frontera

Cada fila de [borders.psv](borders.psv) contiene cuatro campos separados por `|`. La pareja utiliza los identificadores de Natural Earth en orden alfabético. Después vienen el código de clasificación, el número opcional del estudio histórico y la nota en español.

| Posición | Significado |
| --- | --- |
| Primera letra | `c` colonial, `h` histórico, `p` acuerdo político, `d` conflicto o armisticio |
| Segunda letra opcional | `r` patrón fluvial, `s` alineación geométrica, `m` montaña predominante, `u` relieve mixto |

En **Origen**, se usa la primera letra para la pareja completa. En **Trazado**, se trabaja con muestras a intervalos aproximados de 3 km. Se buscan alineaciones rectas de más de 56 km, proximidad sostenida a ríos o lagos y, en los casos montañosos, diferencias de altura y rugosidad de ETOPO. Se suavizan estimaciones aisladas y se aplican ajustes locales documentados en `Geography.classify`. Cuando no se identifica un patrón físico, se utiliza la primera letra. En las líneas de control prevalece la categoría de conflicto.

La referencia hidrográfica incluye los suplementos regionales de Natural Earth para Europa y Norteamérica y los niveles 1 a 4 de ríos permanentes de World Data Bank II, distribuidos con GSHHG 2.3.7. Solo se usa su proximidad en la clasificación. En La Raya se han revisado tramos con el [mapa de la red hidrográfica del MITECO](https://www.miteco.gob.es/es/cartografia-y-sig/ide/descargas/agua/red-hidrografica.html), capa de visualización `rios_comp_pfaf`. Los ajustes son aproximados y se aplican sobre la línea del atlas.

La clasificación es una interpretación. Los estudios históricos enlazados sirven para profundizar en el contexto de la pareja. No acreditan por sí mismos la geometría actual ni la clasificación automática de cada tramo. La ordenación de tramos es por longitud decreciente. Una nueva edición geométrica puede cambiar la numeración de sus enlaces.

Tras modificar datos, ejecuta `npm test`, `npm run build` y `npm run test:e2e`. Comprueba en el globo el punto de contacto entre tramos, los enclaves y la transición desde el espacio hasta el horizonte. Para atribuciones completas consulta [creditos.txt](../public/creditos.txt).
