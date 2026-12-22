# Orbe · Atlas de fronteras

[Abrir Orbe](https://orbe.dcycle-0170.chatgpt.site/) · [Volar al Everest](https://orbe.dcycle-0170.chatgpt.site/#viaje/everest) · [Explorar España](https://orbe.dcycle-0170.chatgpt.site/#pais/ESP)

Un globo topográfico en 3D para explorar por qué una frontera sigue un río, sube a una cresta o corta un desierto en línea recta. La Tierra se presenta sin rótulos, carreteras ni edificios. Las fichas aparecen al elegir un lugar.

![Vista inicial de Orbe con el relieve de África y Europa y la leyenda de fronteras](docs/orbe.jpg)

## Primer vuelo

1. Abre **Explorar** y elige **El techo del mundo**. Pulsa el icono del sol para ver la cordillera del Himalaya de perfil.
2. Pulsa la línea verde para conocer el trazado. Desde la ficha puedes pasar a cualquiera de los dos países o volver al vuelo.
3. En **Fronteras**, cambia de **Trazado** a **Origen**. Prueba en el sur de África para ver cómo un acuerdo colonial puede seguir el cauce de un río.
4. Activa **Música** para escuchar la partitura original de Orbe. En cualquier viaje, **Iniciar recorrido** enlaza las 40 vistas con una parada cada 30 segundos. Mover el globo interrumpe el recorrido.
5. Con **B** ocultas las fronteras. Con **H** ocultas la interfaz para contemplar el paisaje.

El buscador admite un país, sus códigos, dos vecinos juntos y accidentes geográficos. Prueba `España Francia`, `fronteras de Brasil`, `Llívia`, `río Amazonas` o `Aneto`. Puedes guardar las fichas y copiar enlaces a viajes, países, paisajes, fronteras y tramos concretos.

![El Himalaya desde el lado nepalí con la frontera adaptada a la cresta](docs/himalaya.jpg)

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

En móvil, la leyenda se abre con el botón de capas. **Ajustes del mapa** permite cambiar el relieve, las curvas de nivel, las nubes, la animación, el detalle en línea y la rotación automática. Se respeta la preferencia del sistema para reducir el movimiento.

## Cómo leer el atlas

Hay **258 países y territorios**, **341 parejas fronterizas**, **1.446 tramos** y **3.674 paisajes**. Se representan sobre todo límites terrestres, incluidos ríos y lagos, además de líneas de control y algunos límites especiales. No incluye una delimitación completa de los espacios marítimos.

![Ficha de España con el reparto por longitud y la lista de fronteras compartidas](docs/espana.jpg)

- **Trazado** da prioridad a los ríos y lagos, las montañas y las alineaciones geométricas. Donde no se identifica uno de estos rasgos, indica el contexto histórico predominante. El filtro separa las fronteras naturales de las políticas y trazadas. Pulsar un color lo aísla.
- **Origen** utiliza una categoría editorial por pareja. Distingue herencias coloniales, límites históricos, acuerdos políticos y conflictos o armisticios. Una misma frontera puede responder a varios procesos.
- Las fichas de países y fronteras comparan los dos criterios con una barra de colores. Los porcentajes representan la longitud aproximada de las líneas dibujadas, calculada sobre el elipsoide WGS84. Están redondeados y pueden diferir de las cifras oficiales. En la ficha de un país, pulsa una categoría para filtrar también sus vecinos.
- Cada ficha tiene una nota propia. En 182 fichas hay un enlace a un documento del archivo histórico *International Boundary Studies*. La fuente geométrica se indica en el tramo. El panel **Ayuda → Método** explica los criterios.

La clasificación combina interpretación histórica con estimaciones sobre la forma de la línea, la elevación y la proximidad de ríos y lagos. Los contornos están simplificados, con detalle adicional de LSIB en 281 parejas. La línea en la isla de Hans es esquemática. Las categorías pueden fallar, en particular en tramos muy cortos, cauces móviles y territorios disputados. El atlas tiene finalidad educativa, sin validez jurídica ni actualización militar en tiempo real.

## Relieve, sonido y privacidad

- El motor usa WebGL 2, Three.js y una malla esférica con niveles de detalle, casquetes polares y alturas exageradas para facilitar la lectura. Si WebGL 2 no está disponible, se usa una proyección interactiva sobre Canvas sin desplazamiento del terreno.
- La base local combina ETOPO 2022 a 60 segundos de arco, colores de NASA Blue Marble y cartografía física de Natural Earth. El relieve, la vegetación y el cielo son una interpretación visual. Las nubes no son meteorología en directo.
- Al acercarte, el navegador puede solicitar elevación a Mapzen Terrain Tiles en AWS y cobertura de suelo a ESA WorldCover a través de Terrascope. Consulta únicamente las teselas de la región visible. La resolución efectiva varía por zona. Hay teselas de detalle incluidas para una selección de vuelos. Si falla la red, se conserva la mejor vista local disponible.
- Desactiva **Detalle en línea** para impedir nuevas solicitudes de cartografía a terceros. Los lugares guardados y el volumen se conservan en el almacenamiento local de ese navegador. No hay cuentas, geolocalización ni analítica.
- La música empieza tras una acción del usuario. Web Audio interpreta cuatro temas con variaciones, doce voces y muestras de *Versilian Studios Chamber Orchestra 2 Community Edition*.

## Pruebas y datos

```sh
npm test
npm run build
npm run test:e2e
```

Las pruebas de integración usan Chromium. Si no está instalado en `/usr/bin/chromium`, indica su ejecutable en `CHROMIUM_PATH` o instala el navegador de Playwright con `npx playwright install chromium`. Usan el puerto local 4173 y simulan indisponibilidad de los servicios externos para comprobar el funcionamiento con los datos incluidos.

Consulta la [guía de generación](tools/README.md) y los [créditos y licencias de terceros](public/creditos.txt). La idea parte del mapa «What Is the Origin of Every Border?» de Tomás Pueyo, de *Uncharted Territories*.
