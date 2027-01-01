<p align="right">
  <img src="docs/es.svg" width="24" alt="Bandera de España"> <b>Español</b> &nbsp;|&nbsp;
  <a href="README.en.md"><img src="docs/en.svg" width="24" alt="Bandera del Reino Unido"> English</a>
</p>

# PopChat Overlay

Pon el chat de Twitch encima de tu juego. Puedes usarlo de dos formas:

- **Para ti, siempre visible:** lee el chat mientras juegas, sin necesitar un segundo monitor ni el móvil.
- **Con puntos de canal:** el chat aparece durante un tiempo cuando alguien canjea la recompensa que elijas, en tu pantalla, en el stream con OBS o en los dos.

**[Descargar para Windows](https://github.com/Cynox336/PopChat/releases/latest)**

## Requisitos

- Windows.
- Una cuenta de Twitch.
- Solo para los canjes: tener activados los puntos de canal. Si tu canal no es Afiliado ni Partner, puede que Twitch no deje que el programa lea los canjes.
- Solo para mostrar el chat en el stream: OBS.

## Instalación

1. Descarga `PopChat-Overlay-Instalador` desde [Releases](https://github.com/Cynox336/PopChat/releases/latest) y ábrelo.
2. Acepta el permiso de administrador que pide Windows.
3. Elige el idioma, la carpeta y si quieres accesos directos en el escritorio y en el menú Inicio. Si no la cambias, la carpeta es `C:\Program Files (x86)\PopChat Overlay`.

Si borras los accesos directos, puedes abrir el programa con `PopChat Overlay.exe`, en la carpeta donde lo instalaste.

Windows puede mostrar «Windows protegió su PC», porque el instalador no lleva firma digital. Para seguir, pulsa **Más información** y después **Ejecutar de todas formas**.

## Configuración (una sola vez)

Primero, pulsa **Conectar con Twitch** y autoriza con la cuenta de tu canal. El programa no ve tu contraseña. Después, sigue los pasos de la forma que quieras usar.

### Ver el chat siempre en tu pantalla

1. Marca **Mostrar en mi monitor** y **Chat siempre visible**.
2. Si no quieres que el chat salga en el stream, desmarca **Mostrar en OBS** y deja marcado **Ocultar en capturas y grabaciones**.
3. Pulsa **Mover o cambiar tamaño** para colocarlo donde no te moleste.

No hace falta crear ninguna recompensa ni usar OBS.

### Mostrar el chat cuando canjeen puntos

1. **Crea la recompensa** en el Panel de control del creador de Twitch, en Puntos de canal.
2. **Elige la recompensa** en la lista del programa y cuánto tiempo se verá el chat.
3. **Para verlo en tu pantalla**, marca «Mostrar en mi monitor».
4. **Para mostrarlo en el stream**, marca «Mostrar en OBS». En OBS, agrega una Fuente de navegador con `http://127.0.0.1:4747/overlay` y el tamaño de tu lienzo (por ejemplo, 1920 × 1080). El chat sale en el mismo sitio y tamaño que en tu pantalla. No muevas la fuente en OBS: usa «Mover o cambiar tamaño» en el programa.
5. Pulsa **Probar**. No gasta puntos.

### Ver tus alertas mientras juegas (opcional)

1. En «Alertas del stream», pega el enlace de tus alertas de Streamlabs, StreamElements o similares. Es el mismo que usas en OBS.
2. Pulsa **Mover o cambiar tamaño** para colocarlas donde no te molesten y luego **Guardar**. También puedes escribir la posición y el tamaño en píxeles. La alerta se adapta al tamaño de la ventana.
3. Para probarlas, pulsa **Abrir mi web de alertas** y envía una alerta de prueba desde allí. La app no puede enviarlas.

Para oírlas, marca **Oír en mi PC** y ajusta su volumen, que no cambia el del stream. Si OBS captura el audio de tu PC, el stream las oirá dos veces.

Para que las vean tus espectadores, deja en OBS la fuente de alertas que ya tengas. Si prefieres mostrarlas u ocultarlas desde la app, marca **Mostrar en OBS** en ese apartado y cambia esa fuente por la dirección que aparece. La posición y el tamaño en el stream se eligen siempre en OBS.

## Uso diario

- **OBS:** da igual si lo abres antes o después; la fuente se conecta sola. Solo la primera vez hace falta tener el programa abierto.
- **Cerrar el panel:** el programa sigue junto al reloj de Windows. Para apagarlo, haz clic derecho en el icono y pulsa «Salir».
- **Mover el chat:** pulsa «Mover o cambiar tamaño», arrástralo o tira de un borde, y pulsa «Guardar».
- **Ocultar el chat al instante:** `Ctrl+Shift+H`.
- **Modo del juego:** usa ventana sin bordes. En pantalla completa exclusiva, el chat puede no verse sobre el juego.
- **GIF del chat:** salen como texto. Para verlos, marca «Mostrar los GIF del chat».
- **Abrir con OBS:** pulsa «Abrir al iniciar OBS…» y sigue la guía.
- **Idioma:** se cambia en «Programa», en «Idioma / Language».

## Actualizaciones

El programa busca versiones nuevas en GitHub al abrirse y cada 6 horas. Si hay una, te avisa, y solo la descarga si pulsas **Actualizar**.

## Privacidad

- Los ajustes y la sesión se guardan en tu PC, en `%APPDATA%\PopChat Overlay`. La sesión está cifrada con tu usuario de Windows. No compartas esa carpeta.
- El enlace de tus alertas es privado, y quien lo tenga puede verlas. Se guarda sin cifrar en esa carpeta y el programa solo lo usa para abrir la página de alertas.
- «Desconectar» borra la sesión de tu PC y anula el acceso en Twitch.
- Con los emotes de 7TV y BTTV activados, el programa consulta esos servicios con el ID público de tu canal.

## Para desarrolladores

Con [Node.js](https://nodejs.org) instalado, `Iniciar.bat` abre el programa desde el código y `npm test` ejecuta las pruebas.

Para publicar una versión, sube el número de `version` en `package.json` y envía el cambio a `main`. GitHub crea el instalador y lo publica en Releases.
