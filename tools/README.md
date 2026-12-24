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

Por defecto, `sources.py` descarga las fuentes a `tools/data/` y verifica la suma SHA-256 de cada archivo de [inputs.json](inputs.json) antes de descomprimirlo. El manifiesto de las capas temáticas es [layer-inputs.json](../public/layers/sources/layer-inputs.json). Puedes limitar las descargas con `--only earth`, `--only layers` o `--only music`, o añadir `--check` para comprobar los ficheros locales sin descargar nada. Si una fuente cambia de versión, revisa la edición antes de cambiar el manifiesto. En particular, el importador de Natural Earth identifica por índice algunas líneas especiales. Los mosaicos de detalle se preparan aparte.

Las ilustraciones de [Relatos](../public/stories/sources.json) se descargan en `tools/data/stories/` con `--only stories`. El visor usa las copias de `public/stories/`. Comprueba estas últimas con `python tools/sources.py public --only stories --check`. Los títulos, las atribuciones y el encuadre se guardan en [art.json](../src/stories/art.json). Tras cualquier cambio de ilustración, actualiza ambos archivos y ejecuta `npm run credits`.

La edición utiliza Natural Earth 1:10 millones, ETOPO 2022 Ice Surface de 60 segundos de arco, NASA Blue Marble de julio de 2004, LSIB 11.4 y la textura de nubes de Solar System Scope. El pequeño archivo [vat.geojson](vat.geojson) viene del [registro gbOpen del Vaticano](https://www.geoboundaries.org/api/current/gbOpen/VAT/ADM0/), edición VAT-ADM0-52476719 de dominio público.

## Procesamiento

```sh
python tools/atlas.py
python tools/profiles.py
python tools/chronicles.py
python public/layers/sources/history.py tools/data
python tools/phenomena.py tools/data
python tools/landscapes.py
python tools/cities.py
python tools/terrain.py
python tools/night.py tools/data
python tools/plates.py
python tools/itineraries.py
python tools/optical.py tools/data
python tools/reflectance.py tools/data
python tools/orchestra.py
npm run credits
node tools/orbit.mjs
node tools/orbit.mjs --sky
node tools/orbit.mjs --panoramas
node tools/record.mjs --all
```

- **atlas.py** genera `public/atlas/{areas,borders,countries}.json`. Los vértices se almacenan en orden longitud, latitud con cinco decimales y diferencias sucesivas. El decodificador está en `src/geo.ts`.
- **detail.py** empareja líneas internacionales ordinarias del mismo par de países y contrasta sus puntos extremos, longitud y distancia en ambas direcciones. Conserva los sectores de control y litigio de Natural Earth. Cuando hay coincidencia se recorta y simplifica LSIB, se unen los extremos compartidos y se actualizan las siluetas de los países para seleccionar ambos lados. Se incluyen las pequeñas parcelas de Baarle y la Vennbahn, Büsingen, Campione y los dos puntos triples de Kazungula.
- **profiles.py** recorre los tramos de `borders.json` en su orden original y muestrea ETOPO a lo largo de cada uno. Hay que regenerar los perfiles si se modifica una geometría o cambia la numeración de sus tramos.
- **chronicles.py** valida las parejas, fechas y enlaces de las cronologías y comprueba que cada documento o lugar corresponde a un hito existente. Las pruebas de `tests/layers.test.ts` comprueban además la proximidad del punto al trazado, el sentido de cada tramo y la longitud del perfil.
- **history.py** crea un archivo por fecha con polígonos y fronteras compartidas. Se publica junto a las [licencias de las capas](../public/layers/sources/sources.txt) y el manifiesto con las versiones usadas. De 1900 a 2019, CShapes 2.0 limita el uso a fines no comerciales.
- **phenomena.py** combina los catálogos de volcanes, fallas, terremotos e impactos con los nombres de [epicentres.psv](epicentres.psv) y las selecciones de [battle.psv](battle.psv) y [extinct.psv](extinct.psv). Si la respuesta de un catálogo vivo cambia, revisa el contenido y los criterios de selección antes de renovar la suma SHA-256. Guarda una copia local de la edición utilizada.
- **landscapes.py** selecciona y normaliza nombres y encuadres de la geografía física. Incluye ríos, islas, cumbres, mares y otras formas del relieve. Los identificadores se basan en Wikidata o en los registros de Natural Earth.
- **cities.py** escribe en `public/atlas/cities.json` los nombres de las ciudades que se pueden buscar al crear una historia. Proceden de la capa de lugares poblados de Natural Earth.
- **studio.mjs** toma las imágenes de los ejemplos del estudio y la de los enlaces compartidos. Necesita la vista previa abierta.
- **terrain.py** crea la máscara de tierra, colores y sombreado multiescala, y la pirámide de textura y elevación de `public/earth/`. Se conservan `land.tif` y `pigments.tif` como caché. Si cambias materias primas o la paleta, genera en un nuevo directorio de datos o aparta las cachés correspondientes antes de volver a ejecutar. El argumento `--base-only` después del directorio limita la salida a las texturas globales.
- **phone.py** crea las copias ligeras `public/earth/*-phone.webp` que descargan los móviles. Ejecútalo después de cambiar cualquiera de las imágenes de partida.
- **offline.ts** recorre la compilación y escribe la lista de archivos que se pueden guardar en el dispositivo, con un resumen criptográfico de cada uno. La lógica de `sw.js` está en `src/offline/sw.js`. Una carpeta nueva en `public/` entra por sí sola en la descarga del atlas.
- **icons.mjs** dibuja los iconos de la aplicación instalada a partir de `public/orbe.svg`.
- **night.py** genera las luces nocturnas `night.webp`, el catálogo de estrellas `stars.bin` y la Vía Láctea `galaxy.webp`. Lee de AWS una versión reducida de cinco composiciones mensuales de VIIRS. Necesita en la carpeta de datos `stars.8.json` y `mw.json`, del paquete `d3-celestial` 0.7.35. Se queda con la mediana de los meses para descartar incendios y auroras. Cada estrella ocupa seis bytes, que `src/globe/stars.ts` interpreta.
- **plates.py** toma los encuadres de `src/explore.ts` y recorta el mismo ráster de color para las tarjetas.
- **itineraries.ts** selecciona las teselas de las vistas cercanas. **itineraries.py** descarga las que faltan de AWS y Terrascope, comprime la elevación en intervalos de dos metros y neutraliza las clases urbanas y agrícolas. Solo se registran recursos válidos en `src/globe/regions.json`. La disponibilidad externa puede variar. Con `python tools/itineraries.py tools/data --local` se actualiza el índice utilizando únicamente los archivos ya presentes. Usa `--layer dem` o `--layer cover` para descargar solo elevación o cobertura. Si una fuente limita la frecuencia, respeta su pausa antes de volver a intentarlo.
- **optical.py** descarga y convierte a WebP las teselas de Sentinel-2 con cobertura del suelo y relieve locales. Genera el índice de textura óptica en `regions.json` después de actualizar los itinerarios. Acepta `--local`. Se utiliza el mosaico EOxCloudless de 2016, bajo CC BY 4.0. Otras ediciones pueden tener condiciones distintas.
- **reflectance.py** recorta las escenas Sentinel-2 especificadas en [summits.json](../src/globe/summits.json). Lee las ventanas de las bandas de 10 m mediante peticiones HTTP parciales, conserva una caché en `tools/data/reflectance/` y las combina en el disco. Para generar una sola vista, por ejemplo, usa `--only everest`. El recorte de cada cumbre se proyecta en Web Mercator y el shader suaviza las transiciones con la textura mundial. Si cambias de granulado, revisa el desplazamiento radiométrico de su ficha STAC y actualiza las atribuciones.
- **flights.py** prepara el relieve y la cobertura del suelo bajo los vuelos pilotados, con los encuadres de `summits.json`. Recorta la cobertura directamente de los rásteres de ESA WorldCover 2021. Las rutas están en [flights/index.ts](../src/flights/index.ts) y las notas, en `prose.es.ts` y `prose.en.ts`.
- **soundscape.py** resume la vegetación, el suelo árido y los volcanes activos en `public/music/lugares.webp`, a partir de la textura del globo, de `active.json` y de los grandes lagos de Natural Earth. Se ejecuta con `python tools/soundscape.py tools/data`. El ambiente y la Partitura viva la usan como guía. No es un mapa de cobertura del suelo.
- **orchestra.py** prepara las muestras CC0 de VSCO 2 CE en mono a 32 kHz. Produce un banco MP3 y un índice con la nota y los tiempos de cada muestra. La música se compone por compases en `src/score.ts`. La orquestación varía según el paisaje y el movimiento de la cámara. `src/soundstage.ts` combina los instrumentos acústicos y la síntesis, `src/ambience.ts` genera el ambiente y `src/audio.ts` sincroniza cada pieza con el reloj de Web Audio.
- **record.mjs** graba una interpretación estéreo a 44,1 kHz y 160 kbit/s con Chromium y FFmpeg. Pasa el número de la pieza o `--all` para grabar las seis. El segundo argumento puede ser una carpeta de salida. Por defecto escribe en `tools/data/recordings/`. Las tomas simulan la transición entre la órbita, el agua y las montañas. Las variaciones pequeñas de afinación y ataque son intencionadas. Después de revisar las grabaciones, copia los seis MP3 a `public/music/` conservando sus nombres. El banco de muestras `orchestra.mp3` se prepara por separado.
- **notices.mjs** reúne las atribuciones de [credits.txt](credits.txt), de su versión inglesa [en/credits.txt](en/credits.txt) y los avisos de las dependencias distribuidas en el producto. Ejecuta `npm run credits` también después de actualizar esas dependencias.
- **english.py** genera los datos ingleses de `public/atlas/en/` y `public/layers/en/` a partir de los españoles y de las tablas de [en/](en/). Ejecútalo después de `chronicles.py` y `phenomena.py`. Si falta una traducción, se detiene y dice cuál.
- **orbit.mjs** arranca un servidor de desarrollo temporal y Chromium con WebGL 2 para renderizar la imagen de arranque usando el mismo motor del visor. Con `--sky` genera el fondo de estrellas `sky.webp`. Con `--panoramas` genera las tarjetas de Europa, los Andes y el Himalaya en `public/places/relieve-*.webp` y una vista de Europa de 1969 × 1280 píxeles en `public/relieve.jpg`. Ambos formatos usan los datos locales y las cámaras de `src/globe/camera.ts`. Respeta `CHROMIUM_PATH` y la instalación de Chromium de Playwright.

Los comandos de Python que leen datos permiten indicar un directorio diferente como primer argumento. Para `orchestra.py` indica el subdirectorio `vsco` de esa ruta.

## Revisar la línea del tiempo y los relatos

[history.py](../public/layers/sources/history.py) lee 33 GeoJSON de Historical Basemaps, el archivo de CShapes 2.0 y el de estados y territorios de la Newberry Library. Las tres fuentes conservan sus propios criterios y condiciones de uso. La [tabla de nombres](../public/layers/sources/early-names.psv) y las excepciones fechadas de la función `label` evitan aplicar mecánicamente los nombres de países modernos a jurisdicciones más antiguas.

Las fechas en [epochs.ts](../src/epochs.ts) usan años civiles. El año −1 precede al 1. El valor interno 0 indica el atlas de hoy. El identificador de un mapa mundial es su año y la serie estadounidense lleva el prefijo `eeuu-`. El mapa mundial de 1783 y el de sus estados tienen archivos, enlaces y entradas de caché independientes. El visor solo pide los archivos de las fechas que se consultan.

Cada parada en [stories](../src/stories/) identifica el episodio, su fecha y lugar, el mapa elegido y una lectura. Las áreas iluminadas deben coincidir con los nombres del mapa. Los puntos auxiliares se expresan como pares de longitud y latitud. `include` añade lugares al encuadre sin dibujar una línea. `via` conecta con la parada anterior en un viaje real. `journey` ilustra un trayecto que parte del punto actual y solo aparece en ese episodio. `connect` enlaza dos episodios de libros diferentes en ambas direcciones.

Las pruebas de [historia](../tests/history.test.ts) verifican identificadores, enlaces, áreas, ilustraciones y el encuadre de los recorridos. Tras cambiar las fechas o los relatos, ejecuta también las pruebas de navegación con `npm run build` y `npm run test:e2e -- atlas-layers`.

## Retos de «Traza tu frontera»

Los encargos están en `challenges`, dentro de [trace.ts](../src/trace.ts). El texto plantea la situación sin revelar en qué se apoya la línea. La explicación final sale de `borders.psv` y `chronicles.psv`. Tras añadir un reto, ejecuta `npm run build`, deja abierta la vista previa en el puerto 4173 y crea su imagen con `node tools/challenges.mjs`. La compilación genera las páginas para compartir con [previews.ts](previews.ts).

## Mundos posibles

1. `python tools/worlds.py` lee las capitales y los ríos de Natural Earth. Escribe [capitals.json](capitals.json) y la cuadrícula de ríos `public/worlds/rivers.png`. `CHOSEN` fija la capital cuando la fuente ofrece varias.
2. `node --experimental-strip-types tools/worlds.ts` busca la ventaja de salida de cada país para que acabe con un tamaño parecido al real. Repite el cálculo con las doce combinaciones de reglas y guarda el resultado en `public/worlds/origins.json`. Usa cuatro núcleos durante unos cuatro minutos. Abre Chromium para leer las imágenes igual que la aplicación. Indica su ruta en `CHROMIUM_PATH` si hace falta.

La simulación está en [simulate.ts](../src/worlds/simulate.ts) y las reglas en [rules.ts](../src/worlds/rules.ts). Si cambias los contornos, los costes o las capitales, repite los dos pasos. `node tools/challenges.mjs --world` renueva la imagen para compartir.

## Fronteras invisibles

1. Descarga las fuentes que cita [credits.txt](credits.txt) en una carpeta con los nombres que lee [invisible.py](invisible.py).
2. `python tools/invisible.py carpeta` dibuja cada fuente en una cuadrícula y escribe en `public/invisible/` una imagen y un JSON por mapa. Añade nombres como `cuencas` u `horas` para repetir solo esos. Los nombres en los dos idiomas están en [invisible.json](invisible.json).
3. `node --experimental-strip-types tools/invisible.ts` mide cuánto coinciden los mapas entre sí y con las fronteras de los países, y lo guarda en `public/invisible/summary.json`. Tarda más de un minuto.

Las historias están en [stories.ts](../src/invisible/stories.ts) y sus textos en `prose.es.ts` y `prose.en.ts`. Las pruebas vuelven a calcular en los mapas las cifras principales que citan.

## Mapas temáticos

1. Descarga V-Dem, Maddison, CShapes y The World Factbook en una carpeta con los nombres que indica la cabecera de [themes.py](themes.py).
2. `python tools/themes.py carpeta` escribe en `public/themes/` un archivo por fecha, el índice y la cuadrícula del terreno. Tarda unos segundos y avisa si un nombre no existe en los mapas.

Lo que se ha leído y decidido a mano está en [themes](themes/). `realms.psv` tiene una fila por reinado: nombre del mapa, primera y última fecha, religión de la corte, casa en los dos idiomas y artículo de Wikipedia. Un asterisco al final indica que el mapa conserva un nombre anterior. `owners.psv` dice de quién depende cada territorio (`c` colonia, `v` vasallo o protectorado), `faith-today.psv` ajusta la rama de cada religión actual, `places.psv` une los nombres antiguos con los códigos de las series y `powers.json` reúne las potencias y sus colores.

Los modos, sus fechas y sus colores están en [model.ts](../src/themes/model.ts). Un territorio sin fila queda en gris. No añadas una religión o una casa sin una fuente que lo diga. Las pruebas comprueban las cifras de los momentos destacados.

## Láminas

Las seis láminas están en [plates.ts](../src/plates/plates.ts). Cada una indica su encuadre, sus lugares, sus cifras y sus fuentes. Los nombres se colocan solos y `side` propone por dónde empezar a buscarles sitio. Las líneas y los puntos que salen del atlas se añaden en [scenery.ts](../src/plates/scenery.ts).

1. `node --experimental-strip-types tools/plates.ts` reconstruye el telón de acero con los estados federados de Natural Earth. La cabecera del archivo indica qué descargar. Escribe `public/plates/telon.json`.
2. Tras cambiar una lámina, ejecuta `npm run build`, deja abierta la vista previa en el puerto 4173 y renueva las portadas con `node --experimental-strip-types tools/plate-covers.mjs`. Los textos van en [words.es.ts](../src/plates/words.es.ts) y [words.en.ts](../src/plates/words.en.ts), con la misma estructura.

## Revisar una frontera

Cada fila de [borders.psv](borders.psv) contiene cuatro campos separados por `|`. La pareja utiliza los identificadores de Natural Earth en orden alfabético. Después vienen el código de clasificación, el número opcional del estudio histórico y la nota en español.

| Posición | Significado |
| --- | --- |
| Primera letra | `c` colonial, `h` histórico, `p` acuerdo político, `d` conflicto o armisticio |
| Segunda letra opcional | `r` patrón fluvial, `s` alineación geométrica, `m` montaña predominante, `u` relieve mixto |

La cronología en español está en [chronicles.psv](chronicles.psv). Cada fila comienza por el mismo par de códigos y contiene una sucesión de fechas y relatos. En [documents.psv](documents.psv) y [crossings.psv](crossings.psv), cada documento o parada debe repetir la pareja y la fecha tal como figuran en la cronología. La parada lleva nombre, latitud y longitud. El vuelo usa el punto más cercano del trazado, sin mover la frontera a la ubicación del monumento o del paso. Las lecturas generales se editan en [bibliography.psv](bibliography.psv).

En **Origen**, se usa la primera letra para la pareja completa. En **Trazado**, se trabaja con muestras a intervalos aproximados de 3 km. Se buscan alineaciones rectas de más de 56 km, proximidad sostenida a ríos o lagos y, en los casos montañosos, diferencias de altura y rugosidad de ETOPO. Se suavizan estimaciones aisladas y se aplican ajustes locales documentados en `Geography.classify`. Cuando no se identifica un patrón físico, se utiliza la primera letra. En las líneas de control prevalece la categoría de conflicto.

La referencia hidrográfica incluye los suplementos regionales de Natural Earth para Europa y Norteamérica y los niveles 1 a 4 de ríos permanentes de World Data Bank II, distribuidos con GSHHG 2.3.7. Solo se usa su proximidad en la clasificación. En La Raya se han revisado tramos con el [mapa de la red hidrográfica del MITECO](https://www.miteco.gob.es/es/cartografia-y-sig/ide/descargas/agua/red-hidrografica.html), capa de visualización `rios_comp_pfaf`. Los ajustes son aproximados y se aplican sobre la línea del atlas.

La clasificación es una interpretación. Los estudios históricos enlazados sirven para profundizar en el contexto de la pareja. No acreditan por sí mismos la geometría actual ni la clasificación automática de cada tramo. La ordenación de tramos es por longitud decreciente. Una nueva edición geométrica puede cambiar la numeración de sus enlaces.

Tras modificar datos, ejecuta `npm test`, `npm run build` y `npm run test:e2e`. Comprueba en el globo el punto de contacto entre tramos, los enclaves y la transición desde el espacio hasta el horizonte. Para atribuciones completas consulta [creditos.txt](../public/creditos.txt).
