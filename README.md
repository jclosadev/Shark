# Shark · 0.10.1

La aleta despliega cinco botones ovalados alrededor del logo, con nombres integrados y separación uniforme. Al pasar el ratón, la aleta se mueve suavemente y los botones resaltan. El arco se mantiene cerca del logo, centrado y con un hover suave y luminoso. Al plegarlo, las opciones se ocultan por completo. El menú admite apertura hacia ambos lados y respeta el ajuste de animaciones.

Las ventanas se abren a la derecha de la aleta, centradas en vertical, también al volver a abrirlas después de mover el logo. Si no hay espacio a la derecha, se colocan al otro lado y dentro del monitor. Durante una grabación dejan libre el contador.

Portapapeles comparte tamaños de texto e iconos con Configuración. Los títulos de Portapapeles y Fijados se alinean a la izquierda. Se mantienen la copia con un clic, el arrastre, las previsualizaciones y el borrado con opción de deshacer.

Actualizaciones coloca primero la versión disponible, las novedades y la descarga. Muestra porcentaje, cantidad transferida y velocidad, con animación de progreso. Al pulsar Actualizar y reiniciar, Shark conserva las novedades, aplica la actualización en silencio y vuelve a abrirse con el resumen de cambios.

El instalador **Shark-Setup** tiene interfaz propia: logo, elección de carpeta, progreso y bienvenida. El asistente inicial conserva los tres pasos visibles de idioma y aspecto, transcripciones y audio. El paquete **Shark-Update** lo utiliza el actualizador interno; para instalar manualmente usa **Shark-Setup**.

Shark se muestra en los recortes de Windows y en las capturas del escritorio: sus ventanas y anotaciones ya no usan exclusión de captura. Para mostrar la aleta y las anotaciones sobre otras aplicaciones en Discord, comparte **la pantalla completa**; compartir una ventana individual muestra esa ventana.

El icono es una aleta blanca sobre fondo transparente en el ejecutable, bandeja y ventanas. En **Configuración → Apariencia → Tamaño de la aleta** puedes elegir entre 100 % y 200 %. El menú se amplía junto a la aleta y se adapta al espacio disponible; los paneles conservan su tamaño.

El clic derecho en la bandeja abre un menú de Shark con **Mostrar Shark, Abrir Portapapeles, Grabar pantalla, Configuración y Salir de Shark**. Admite ratón, flechas, Enter y Escape, y se cierra al pulsar fuera. Grabar pantalla abre los controles y espera a que pulses Grabar.

Esta versión simplifica Portapapeles con el mismo buscador de Configuración, textos más grandes y menos indicaciones. El grabador añade Captura con anotaciones y controles de resolución, calidad y FPS; el arrastre para IA entrega una copia sin audio y la transcripción en TXT.

## Captura de pantalla con anotaciones

Abre Grabar desde la aleta y pulsa **Captura**, junto a Grabar. Se activan las mismas herramientas de dibujo, selección, figuras y texto, con fuentes, tamaños y negrita. Puedes mover las anotaciones antes de pulsar **Capturar**. Shark guarda un PNG a resolución original en Portapapeles y lo copia. La X cancela sin guardar. Las capturas no graban audio ni se envían a Groq.

## Calidad y FPS

En Opciones de la barra puedes elegir resolución Original, 720p, 1080p, 1440p o 4K; calidad Ligera, Equilibrada, Alta o Máxima (4, 8, 12 o 20 Mbps), y 24, 30 o 60 FPS. Los ajustes se guardan y están también en Configuración → Grabación. Shark conserva la proporción y no amplía una pantalla menor que la resolución elegida. FPS y bitrate son objetivos que dependen del equipo.

## Compartir grabaciones con la IA

Desde una miniatura, el vídeo del reproductor o **Arrastrar al proveedor de IA**, el arrastre contiene la copia WebM **sin pista de audio** y un archivo **TXT con la transcripción de Groq**. No incluye los fragmentos de audio. La grabación original conserva su audio para reproducirla, copiarla o exportarla.

Shark prepara la copia sin recodificar los fotogramas. Las grabaciones con voz esperan a que termine la transcripción; sin clave de Groq o si falla, se indica que hay que completarla antes de arrastrar el conjunto. Las grabaciones silenciosas, o aquellas en las que Groq no detecta voz, se arrastran como vídeo sin audio. La aplicación receptora debe admitir los tipos de archivo. Los archivos derivados se conservan con la grabación y se eliminan al borrarla definitivamente.


## Apariencia y reproducción

El reproductor de Shark incorpora progreso, saltos de diez segundos, volumen, velocidad y pantalla completa. Configuración → Apariencia ofrece Shark oscuro, Azul noche, Bosque, Pizarra, Arena y Ciruela, con vistas previas coordinadas. Más temas conserva Shark claro, Según Windows, Nord, One Dark, GitHub Dark y Dracula. El fondo personalizado adapta textos y superficies para mantener el contraste. Desde el mismo apartado puedes importar fuentes TTF, OTF, WOFF o WOFF2: Shark guarda una copia local y las ofrece en las herramientas de texto del grabador. No las instala en Windows. Se pueden retirar cuando no hay una grabación activa.

## Desarrollo sin recompilar

```powershell
npm run dev
```

Guardar cambios en la interfaz la recarga automáticamente. Los cambios en los módulos del proceso principal reinician Shark. Si hay una grabación activa, la recarga o el reinicio esperan a que termine. No necesitas generar un `.exe` para probar cada cambio.

## Actualizaciones de la aplicación

La edición **Shark Setup** se instala para el usuario de Windows y usa `electron-updater` contra las Releases de [jclosadev/Shark](https://github.com/jclosadev/Shark). Desde Configuración → Actualizaciones se puede buscar, descargar e instalar una nueva versión; se puede activar la búsqueda al iniciar y la descarga automática. El usuario inicia el reinicio con Actualizar y reiniciar; la instalación posterior es silenciosa y espera a que terminen grabaciones y transcripciones. El logo y una animación anuncian el reinicio, y al volver se muestran las novedades.

El portable sigue disponible, con actualización manual. Para actualizar desde la propia app, instala la edición Setup. La actualización conserva la carpeta de datos y preferencias.

Para distribuir una versión nueva, actualiza la versión del proyecto, confirma el código y sube una etiqueta `vX.Y.Z`. GitHub Actions ejecuta las comprobaciones, construye los paquetes y publica el instalador personalizado, el paquete interno de actualización, el portable, `latest.yml` y el mapa diferencial del paquete de actualización. Las compilaciones de distribución siguen siendo necesarias una vez por versión; las realiza GitHub, no el usuario final.

## Configuración y controles

La opción Configuración de la aleta abre General, Apariencia, Atajos, Grabación, Audio, Transcripciones, Sonidos, Portapapeles, Almacenamiento y Actualizaciones. Busca un nombre o una descripción y elige Todo o En este apartado. Los cambios se guardan automáticamente.

Los atajos globales se pueden capturar, desactivar con Supr o restablecer. Shark rechaza duplicados y recupera las combinaciones anteriores si otra aplicación impide registrar una nueva. Los sonidos tienen interruptor, volumen y categorías; se silencian durante la captura por defecto para evitar que entren en el audio del ordenador.

El botón de cerrar de la barra, mientras se graba, **oculta los controles sin detener la captura**. La aleta muestra un contador; púlsalo para recuperar la barra. También se puede usar el atajo configurable de mostrar/ocultar controles. El contador respeta la pausa. Al ocultar se vuelve al modo ratón para poder interactuar con otras aplicaciones.

Cada copia muestra su tamaño; las grabaciones muestran el tamaño del vídeo y el espacio total que incluye audio y miniatura. Configuración → Almacenamiento calcula el espacio real de medios e historial.

Una aleta flotante para copiar, grabar y explicar cambios en pantalla. Aplicación para Windows con historial local, anotaciones editables y transcripción con Groq.

## Primer arranque

El asistente pide:

1. **Idioma de interfaz** (español o inglés), **idioma de voz** y **aspecto** (oscuro, claro o según Windows).
2. **API key de Groq**, opcional, con instrucciones y enlace a [GroqCloud · API Keys](https://console.groq.com/keys). Puedes comprobarla antes de guardar o añadirla más adelante.
3. **Modo de audio**, **micrófono** e **inicio con Windows**. «Detectar micrófonos» solicita acceso para identificar los dispositivos y detiene la prueba al terminar.

La clave se cifra con la protección de Windows mediante Electron safeStorage. Nunca se devuelve a las ventanas después de guardarla. La captura del portapapeles se pausa mientras el asistente está visible y omite claves de Groq reconocibles. No puede detectar todos los secretos o texto sensible.

Los ajustes se pueden abrir de nuevo desde los paneles o desde la bandeja. El inicio con Windows se aplica a la aplicación empaquetada, con la ruta del ejecutable portable, al guardar esa preferencia. Si mueves el ejecutable, vuelve a guardar la configuración de arranque.

## Aleta y Portapapeles

En reposo solo se ve la aleta, sobre una superficie transparente de 80 × 84 píxeles al 100 %. Arrástrala para moverla. Un clic abre un panel con cinco acciones: grabador, Portapapeles, grabaciones, fijados y configuración. Los nombres están integrados en cada fila y el panel se abre hacia el lado que tiene espacio. La aleta permanece igual al pasar el ratón por encima.

**Grabar abre la barra al pie de la pantalla; no inicia la captura.** El botón Grabar de esa barra empieza la grabación cuando estés preparado.

La barra lateral contiene **Todo, Texto, Enlaces, Fotos, Vídeos y Archivos**. Los enlaces HTTP/HTTPS completos se separan del texto. Los vídeos importados están en Portapapeles y muestran previsualización silenciosa al pasar el ratón; las capturas de Shark están en Grabaciones.

Un clic copia el contenido. Mantén y arrastra para llevarlo a otra aplicación compatible. El ojo abre la vista previa. La papelera elimina de la lista inmediatamente, con ocho segundos para **Deshacer**. Pasado ese plazo se borra el medio propio de Shark; los originales importados nunca se borran. Los archivos importados deben seguir disponibles en su ubicación original.

El historial guarda hasta 250 copias sin fijar, además de los fijados y grabaciones. Vaciar las copias conserva estos últimos. El portapapeles se muestrea cada 900 ms; cambios extremadamente rápidos pueden no capturarse.

## Grabar y editar anotaciones

Elige un monitor y uno de cuatro modos:

| Modo | Audio incluido |
| --- | --- |
| Sin audio | Ninguno |
| Mi micrófono | El dispositivo seleccionado |
| Solo ordenador | Sonido del sistema mediante loopback de Windows |
| Micrófono y ordenador | Ambos, mezclados en una pista |

Los controles permiten pausar y terminar. Si el sistema no proporciona el audio solicitado, Shark muestra un error en lugar de cambiar el modo silenciosamente.

Las herramientas son ratón, **selección y movimiento**, lápiz, flecha, línea, rectángulo, círculo, triángulo, texto y borrador. **Shift** al arrastrar un rectángulo produce un cuadrado. Hay cinco colores y grosores de 1 a 16.

Para mover algo ya colocado, elige Seleccionar y mover, pulsa dentro de la figura o sobre el trazo y arrástralo. El texto también se mueve. La selección admite cambiar color y grosor; en texto, también fuente, tamaño y negrita. Las fuentes disponibles son Manrope, Arial, Georgia, Verdana, Consolas, Times New Roman y Segoe UI, con tamaños habituales de 8 a 144. Manrope está incluida; las demás usan las fuentes de Windows.

Para crear texto, pulsa en el lienzo, escribe y confirma con **Enter**. **Esc** vuelve al ratón, **Ctrl + Z** deshace y **Supr** elimina la selección mientras el lienzo está enfocado. Limpiar se puede deshacer.

Las anotaciones se dibujan sobre el escritorio y son visibles para Windows y otras aplicaciones de captura. El grabador recoge la pantalla tal como se ve, sin volver a dibujar los mismos trazos sobre el vídeo. Puedes ocultar la barra durante la grabación mediante su X o el atajo de mostrar/ocultar controles. WebM a resolución disponible, 24/30/60 fps solicitados y calidad configurable; el resultado depende del equipo. La selección de una zona de pantalla sigue pendiente.

## Grabaciones y transcripción

Al terminar se abre una vista con miniaturas de grabaciones, reproductor y transcripción al lado. Puedes copiar o exportar el vídeo, copiar o guardar la transcripción, y arrastrar cualquiera de los dos. La reproducción se mantiene mientras cambia el progreso de transcripción. Enfoca el reproductor y usa Espacio para reproducir o pausar, las flechas para avanzar o retroceder cinco segundos y F para pantalla completa. Esc sale de pantalla completa.

Si has configurado una clave y activado la transcripción automática, **se envía el audio a Groq al terminar**. El vídeo permanece local. Shark guarda el audio en fragmentos WebM independientes de aproximadamente dos minutos, usa `whisper-large-v3-turbo` y concatena las respuestas. Consulta los límites de tu cuenta en [Groq Speech to Text](https://console.groq.com/docs/speech-to-text).

Sin clave se puede grabar igualmente y transcribir más tarde desde la vista de la grabación. Las grabaciones sin audio no se envían. Los errores y límites del proveedor permiten reintentar; una transcripción interrumpida al salir se indica al volver a abrir. Las grabaciones anteriores a esta versión no conservan el audio separado necesario para este flujo de transcripción.

## Atajos

| Acción | Atajo |
| --- | --- |
| Mostrar aleta / plegar acciones | Ctrl + Shift + Espacio |
| Abrir controles de grabación | Ctrl + Shift + 9 |
| Terminar grabación | Ctrl + Shift + 0 |
| Buscar en Portapapeles | Ctrl + K |
| Volver al ratón desde el lienzo | Esc |

Los atajos ocupados pueden no registrarse; la bandeja ofrece los mismos accesos. «Salir de Shark» guarda la grabación activa antes de salir.

## Ejecutar y empaquetar

Windows 10/11 y Node.js 22 o posterior:

```powershell
npm install
npm start
```

```powershell
npm run dist
```

Se generan `release/Shark-Setup-0.4.0-x64.exe` y `release/Shark-Portable-0.4.0-x64.exe`, sin firma digital. El icono se regenera con `npm run icon`.

Los datos de desarrollo están en `.local/data/`. El portable usa la carpeta de usuario de Electron, normalmente `%APPDATA%/Shark`. El historial, vídeos, audio y transcripciones se guardan sin cifrar; la API key se almacena en un archivo cifrado aparte. No hay sincronización ni cuenta de Shark.

## Verificación

```powershell
npm run check
npm test
npm run smoke
```

Las pruebas de lógica cubren persistencia, eliminación recuperable, protección de originales, validación y movimiento de anotaciones, estilos de texto, preferencias, cifrado y contrato HTTP de Groq con respuestas simuladas.

La prueba de escritorio usa datos aislados y no lee el portapapeles real. Comprueba el asistente, cifrado real de Windows con una clave ficticia, español/inglés, temas, menú radial, clasificación, copia, mover figuras y texto, tipografía, miniaturas, previsualización y dibujos en el vídeo decodificado. Prueba las cuatro rutas de audio con fuentes sintéticas e inaudibles. Genera capturas e informe en `shots/`.

Quedan para validación manual el micrófono físico, loopback del equipo, inicio automático con Windows, arrastre a otras aplicaciones y una petición real a Groq con una clave del usuario. La prueba no usa credenciales reales ni envía audio a Groq.

Los flujos de comprobación y publicación están configurados para el repositorio `jclosadev/Shark`.

## Licencias

Código y marca vectorial: [MIT](LICENSE). Remultiplexado de vídeo: [Mediabunny (MPL-2.0)](https://github.com/Vanilagy/mediabunny). Manrope: [SIL Open Font License](assets/fonts/OFL.txt).

La prueba básica `npm run smoke` captura solo contenido de las ventanas de Shark. `npm run smoke:desktop` amplía la prueba a la pantalla real con un fondo de Shark; ese fondo debe estar visible durante la comprobación.
