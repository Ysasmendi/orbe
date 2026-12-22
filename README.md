# Orbe · Atlas de fronteras

[Abrir Orbe](https://orbe.jaimedelatorre.com/) · [Amanecer en el Everest](https://orbe.jaimedelatorre.com/#viaje/everest/amanecer) · [Escuchar «La primera luz»](https://orbe.jaimedelatorre.com/music/la-primera-luz.mp3) · [Sobrevolar los Pirineos](https://orbe.jaimedelatorre.com/#vuelo/ESP-FRA/306.300) · [Europa en 1914](https://orbe.jaimedelatorre.com/#tiempo/1914/48.2,16.37,2200,0,0/comparar/48.2,16.37) · [Subir al Teide](https://orbe.jaimedelatorre.com/#capa/active/gvp-383030)

Un globo topográfico en 3D para explorar por qué una frontera sigue un río, sube a una cresta o corta un desierto en línea recta. El mapa se abre sin rótulos ni capas de carreteras o edificios. Las fichas aparecen al elegir un lugar.

![Vista inicial de Orbe con el relieve de África y Europa y la leyenda de fronteras](public/orbe.jpg)

## Primer vuelo

1. Abre la [frontera de España y Francia](https://orbe.jaimedelatorre.com/#frontera/ESP-FRA). En **Historia de la frontera**, busca 1660 y pulsa **Enclave de Llívia**. El vuelo empieza en pausa junto a la villa que quedó rodeada por Francia.
2. Toca otro de los puntos azules del perfil para saltar a un episodio. Arrastra la marca dorada para elegir un lugar, cambia el sentido y pulsa reproducir. Puedes elegir tres alturas y cinco velocidades. Mover la cámara pausa el vuelo y te deja explorar libremente. Pulsa una fecha para leer su contexto. El botón **Volver** te devuelve al mismo kilómetro.
3. En **Música**, pulsa el título para escoger una pieza. Activa **Ambiente** y ajusta su volumen independientemente de la música. La partitura va cambiando con el paisaje. Pulsa **MP3** para llevarte una grabación.
4. Vuela al [Everest](https://orbe.jaimedelatorre.com/#viaje/everest) y abre **Ajustes del mapa**. Prueba **Amanecer** y **Volar al amanecer**. En cualquier viaje, **Iniciar recorrido** enlaza las 40 vistas con una parada cada 30 segundos.
5. Con **B** ocultas las fronteras. Con **H** ocultas la interfaz para contemplar el paisaje.

El buscador reconoce países, códigos, parejas de vecinos, accidentes geográficos, fechas y tratados. Prueba `España Francia`, `fronteras de Brasil`, `río Amazonas` o `Aneto`. También puedes buscar `Paz de los Pirineos` o `Llívia 1660` para abrir la ficha por [un episodio concreto](https://orbe.jaimedelatorre.com/#frontera/ESP-FRA/historia/1660). Puedes guardar las fichas y copiar enlaces a viajes, países, paisajes, fronteras y tramos concretos. Al compartir un vuelo se conservan el kilómetro, la altura, la velocidad y el sentido. El destinatario lo recibe en pausa.

[![El Everest al amanecer con la frontera entre China y Nepal](docs/amanecer.jpg)](https://orbe.jaimedelatorre.com/#viaje/everest/amanecer)

## El tiempo y las capas

En **Historia**, toca el mapa en Viena y cambia de 1914 a 1919 sin mover la cámara. **Comparar con hoy** añade las fronteras actuales en azul discontinuo sobre las antiguas en dorado. El enlace conserva la fecha, la cámara, la comparación y el punto elegido.

Hay 14 mapas históricos, de 1815 a 2019, además del atlas actual. Las fechas representan cortes independientes en el tiempo. El mapa de 1914 corresponde al 1 de junio. Los dos mapas del siglo XIX son reconstrucciones aproximadas. Un cambio entre dos cortes puede reflejar diferencias de fuente o de escala.

![Mapa de 1914 en dorado y límites actuales en azul discontinuo](docs/tiempo.jpg)

En **Capas** puedes combinar colecciones y ocultar las fronteras. Cada colección tiene buscador propio. Por ejemplo, abre [Waterloo](https://orbe.jaimedelatorre.com/#capa/battle/battle-waterloo) y salta al mapa de 1815.

| Colección | Contenido de esta edición |
| --- | --- |
| Grandes batallas | 116 escenarios de combates y campañas, situados de forma aproximada |
| Volcanes activos | 845 centros con erupciones observadas o datadas en el Holoceno según el Smithsonian |
| Volcanes extintos | 24 edificios volcánicos antiguos o erosionados |
| Fallas geológicas | 11.541 trazas de la base de fallas activas de GEM |
| Grandes impactos | 40 estructuras de impacto, con diámetro y edad estimados |
| Grandes terremotos | 219 epicentros de magnitud 7,8 o superior, de 1900 a 2025 según USGS |

Las capas son educativas. Un volcán activo puede llevar siglos en reposo. Orbe no proporciona avisos ni estimaciones de riesgo.

## Ejecutar en local

Se ha probado con Node.js 24 y npm 11. El repositorio incluye los mapas procesados, las fuentes y las muestras musicales. No necesitas claves de API, un servidor de datos ni Python para usar la aplicación.

```sh
npm ci
npm run dev
```

Para generar la aplicación estática y revisarla en local, ejecuta ambos comandos en orden.

```sh
npm run build
npm run preview
```

Sirve el contenido de `dist/` por HTTP o HTTPS. Los recursos usan rutas relativas y los destinos viven en el fragmento de la URL. Funciona también en un subdirectorio, sin reescrituras de rutas. Ejemplos de entrada son `/#viaje/everest`, `/#frontera/ESP-FRA`, `/#pais/CHL` y `/#paisaje/q208081`.

### Controles

En un **trackpad**, desliza dos dedos en horizontal para girar y en vertical para acercar o alejar. También puedes pellizcar para ajustar el zoom sobre el punto señalado. Mantén **Mayús** y desliza dos dedos en vertical para cambiar la inclinación. Con Mayús y arrastre puedes combinar ambos ángulos.

Los cuatro botones que rodean la brújula permiten hacer ajustes precisos. Una pulsación gira 15° o inclina 10°. Mantén pulsado cualquier botón de dirección o de zoom para continuar. También puedes arrastrar la aguja de la brújula. El rumbo y la inclinación se muestran durante el ajuste.

| Acción | Ratón, pantalla táctil o teclado |
| --- | --- |
| Mover el globo | Arrastrar con un dedo o el ratón, o usar las flechas |
| Acercarse a un lugar | Rueda, pellizco, doble clic o doble toque, botones + y − |
| Girar la cámara | Botones laterales de la brújula, Mayús y flechas izquierda o derecha, Alt y rueda, o girar dos dedos en pantalla táctil |
| Inclinar la cámara | Botones superior e inferior de la brújula, Mayús y flechas arriba o abajo, Mayús y rueda, o deslizar dos dedos juntos en vertical sobre la pantalla táctil |
| Girar e inclinar a la vez | Arrastrar la brújula o arrastrar el mapa con Mayús, el botón central o el botón derecho |
| Recuperar el norte | Pulsar la brújula |
| Ver las montañas de perfil | Al acercarse, pulsar la montaña o el sol |
| Leer una frontera o país | Pulsar una línea o el interior del territorio con Fronteras activo |
| Buscar | `/` |
| Alternar fronteras, controles, música o pantalla completa | `B`, `H`, `M`, `F` |
| Volver a la vista inicial | `R` o el botón del globo |
| Cerrar o salir del modo inmersivo | `Esc` |

En móvil, la leyenda se abre con el botón **Fronteras**. **Ajustes del mapa** permite cambiar el relieve, las curvas de nivel, las nubes, la animación, el detalle en línea y la rotación automática. Se respeta la preferencia del sistema para reducir el movimiento.

## Cómo leer el atlas

Hay **258 países y territorios**, **341 parejas fronterizas**, **1.446 tramos** y **3.674 paisajes**. Se representan sobre todo límites terrestres, incluidos ríos y lagos, además de líneas de control y algunos límites especiales. No incluye una delimitación completa de los espacios marítimos.

![Ficha de España con el reparto por longitud y la lista de fronteras compartidas](docs/espana.jpg)

- **Trazado** da prioridad a los ríos y lagos, las montañas y las alineaciones geométricas. Donde no se identifica uno de estos rasgos, indica el contexto histórico predominante. El filtro separa las fronteras naturales de las políticas y trazadas. Pulsar un color lo aísla.
- **Origen** utiliza una categoría editorial por pareja. Distingue herencias coloniales, límites históricos, acuerdos políticos y conflictos o armisticios. Una misma frontera puede responder a varios procesos.
- Las fichas de países y fronteras comparan los dos criterios con una barra de colores. Los porcentajes representan la longitud aproximada de las líneas dibujadas, calculada sobre el elipsoide WGS84. Están redondeados y pueden diferir de las cifras oficiales. En la ficha de un país, pulsa una categoría para filtrar también sus vecinos.
- Cada frontera tiene una nota y una cronología propia. Hay 1.466 hitos, con enlaces a los mapas disponibles más próximos desde 1815. En 182 fichas hay un enlace a un documento del archivo *International Boundary Studies*. Algunos acontecimientos también enlazan directamente a un tratado, un estudio geográfico o una sentencia. La fuente geométrica se indica en el tramo.
- Las cronologías incluyen 364 lugares, con al menos uno por pareja. Cada lugar lleva al punto más cercano de la línea representada. Las ubicaciones son orientativas. Los textos sin lugar se refieren al conjunto de la frontera. El vuelo recorre por separado los sectores discontinuos, incluidos los enclaves. El perfil usa alturas aproximadas de ETOPO a lo largo del trazado, sin sumar la distancia del salto entre sectores.

La clasificación combina interpretación histórica con estimaciones sobre la forma de la línea, la elevación y la proximidad de ríos y lagos. Los contornos están simplificados, con detalle adicional de LSIB en 281 parejas. La línea en la isla de Hans es esquemática. Las categorías pueden fallar, en particular en tramos muy cortos, cauces móviles y territorios disputados. El atlas tiene finalidad educativa, sin validez jurídica ni actualización militar en tiempo real.

![Perfil del vuelo por los Pirineos con la historia del Tratado de Corbeil](docs/vuelo.jpg)

## Relieve, sonido y privacidad

![Vista de mediodía del Everest desde el visor de Orbe en Calidad Ultra](docs/himalaya.jpg)

- El motor usa WebGL 2, Three.js y una malla esférica con niveles de detalle, casquetes polares y alturas exageradas para facilitar la lectura. Si WebGL 2 no está disponible, se usa una proyección interactiva sobre Canvas sin desplazamiento del terreno.
- La base local combina ETOPO 2022 a 60 segundos de arco, colores de NASA Blue Marble y cartografía física de Natural Earth. **Calidad Ultra** aumenta la densidad de la malla, la resolución de imagen y el muestreo de sombras y nubes según las capacidades del dispositivo.
- El reloj solar simula un equinoccio en el meridiano central. Puedes elegir la hora o reproducir el día completo. La luz, la bruma, las nubes volumétricas y los reflejos en el agua son simulaciones. El tiempo meteorológico y las imágenes de satélite no son en directo.
- Al acercarte, el navegador puede solicitar elevación a Mapzen Terrain Tiles en AWS, cobertura de suelo a ESA WorldCover a través de Terrascope y textura de Sentinel-2 a EOxCloudless 2016. Una máscara limita el uso de las imágenes a superficies naturales. La cobertura, su precisión y la resolución varían por zona. Pueden quedar trazas de actividad humana. Puedes quitar la **Textura satelital**. Hay teselas de detalle incluidas para una selección de vuelos. Si falla la red, se conserva la mejor vista local disponible.
- En el Everest, el Teide, el Aneto, el Aconcagua, el Mont Blanc, el Kilimanjaro y el Fuji se añade una toma local de **Sentinel-2 de 2024 o 2025**, calculada a partir de las bandas de 10 m para conservar la textura en nieve y roca. Consulta las fechas de adquisición exactas en las fuentes. Los enlaces de un viaje admiten `/amanecer` y `/atardecer` al final.
- Desactiva **Detalle en línea** para impedir nuevas solicitudes de cartografía a terceros. Los lugares guardados y el volumen se conservan en el almacenamiento local de ese navegador. No hay cuentas, geolocalización ni analítica.
- La música empieza tras una acción del usuario. Web Audio interpreta seis piezas originales de unos 25 minutos y medio en conjunto, con 124 muestras y 18 voces instrumentales de *Versilian Studios Chamber Orchestra 2 Community Edition*, síntesis y reverberación estéreo. La orquestación sigue la altura del terreno, la superficie, la latitud, la distancia, la hora y el vuelo. El viento, las olas y los truenos tienen volumen independiente de la música. El reproductor solo carga las grabaciones de la tabla al pedir una descarga.

## Escuchar fuera del mapa

Estas seis interpretaciones se han grabado con el mismo motor que toca en el navegador. Cada una sigue un recorrido distinto y deja cuatro segundos adicionales para la resonancia del final.

El arpa marca la corriente en *El río de jade*. En *Tierras altas* los arcos acentúan un compás de cinco tiempos. *La piel del hielo* deja compases enteros al eco del piano. Si escuchas los seis movimientos seguidos, el piano de *Más allá del horizonte* recupera en re mayor la primera melodía de *La primera luz*.

| Pieza | Recorrido de la grabación | Duración |
| --- | --- | ---: |
| [La primera luz](https://orbe.jaimedelatorre.com/music/la-primera-luz.mp3) | De la órbita a los Pirineos por el Atlántico | 4 min 04 s |
| [El río de jade](https://orbe.jaimedelatorre.com/music/el-rio-de-jade.mp3) | Del nacimiento de un río a su desembocadura | 3 min 50 s |
| [Tierras altas](https://orbe.jaimedelatorre.com/music/tierras-altas.mp3) | Ascenso por una ladera hasta una cresta nevada | 4 min 17 s |
| [La piel del hielo](https://orbe.jaimedelatorre.com/music/la-piel-del-hielo.mp3) | Un litoral polar al anochecer | 4 min 43 s |
| [Los continentes se mueven](https://orbe.jaimedelatorre.com/music/los-continentes-se-mueven.mp3) | De la costa a la cordillera y vuelta al espacio | 4 min 45 s |
| [Más allá del horizonte](https://orbe.jaimedelatorre.com/music/mas-alla-del-horizonte.mp3) | Una travesía desde los trópicos hasta el hielo | 4 min 16 s |

## Pruebas y datos

```sh
npm test
npm run build
npm run test:e2e
```

Las pruebas de integración usan Chromium. Si no está instalado en `/usr/bin/chromium`, indica su ejecutable en `CHROMIUM_PATH` o instala el navegador de Playwright con `npx playwright install chromium`. Usan el puerto local 4173 y simulan indisponibilidad de los servicios externos para comprobar el funcionamiento con los datos incluidos.

Consulta la [guía de generación](tools/README.md), los [créditos generales](public/creditos.txt) y las [fuentes y licencias de cada capa](public/layers/sources/sources.txt). Los mapas de 1900 a 2019 usan CShapes 2.0 y se distribuyen bajo **CC BY-NC-SA 4.0**, que limita su uso a fines no comerciales. Los de 1815 y 1871 se distribuyen bajo GPL 3.0. Las adaptaciones de las fallas y los impactos se distribuyen bajo CC BY-SA 4.0.

La idea parte del mapa «What Is the Origin of Every Border?» de Tomás Pueyo, de *Uncharted Territories*.
