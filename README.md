<p align="right">
  <img src="docs/es.svg" width="24" alt="Bandera de España"> <b>Español</b> &nbsp;|&nbsp;
  <a href="README.en.md"><img src="docs/en.svg" width="24" alt="Bandera del Reino Unido"> English</a>
</p>

# PopChat Overlay

Muestra el chat de Twitch en OBS y sobre tu juego cuando alguien canjea una recompensa de puntos de canal.

**[Descargar para Windows](https://github.com/Cynox336/PopChat/releases/latest)**

## Requisitos

- Windows.
- Un canal de Twitch Afiliado o Partner, porque los puntos de canal lo necesitan.
- OBS, si quieres mostrar el chat en el stream.

## Instalación

1. Descarga `PopChat-Overlay-Instalador` desde [Releases](https://github.com/Cynox336/PopChat/releases/latest) y ábrelo.
2. Elige el idioma, la carpeta y si quieres accesos directos en el escritorio y en el menú Inicio.

Si borras los accesos directos, puedes abrir el programa con `PopChat Overlay.exe`, en la carpeta donde lo instalaste.

Windows puede mostrar «Windows protegió su PC», porque el instalador no lleva firma digital. Para seguir, pulsa **Más información** y después **Ejecutar de todas formas**.

## Configuración (una sola vez)

1. **Crea la recompensa** en el Panel de control del creador de Twitch, en Puntos de canal.
2. **Pulsa «Conectar con Twitch»** en PopChat Overlay y autoriza con la cuenta de tu canal. El programa no ve tu contraseña.
3. **Elige la recompensa** en la lista.
4. **En OBS**, agrega una Fuente de navegador con `http://127.0.0.1:4747/overlay` y el tamaño de tu lienzo (por ejemplo, 1920 × 1080). El chat sale en el mismo sitio y tamaño que en tu pantalla. No muevas la fuente en OBS: usa «Mover o cambiar tamaño» en el programa.
5. Pulsa **Probar**. No gasta puntos.

## Uso diario

- **OBS:** da igual si lo abres antes o después; la fuente se conecta sola. Solo la primera vez hace falta tener el programa abierto.
- **Cerrar el panel:** el programa sigue junto al reloj de Windows. Para apagarlo, haz clic derecho en el icono y pulsa «Salir».
- **Mover el chat:** pulsa «Mover o cambiar tamaño», arrástralo o tira de un borde, y pulsa «Guardar».
- **Chat siempre visible:** deja el chat fijo en tu pantalla y en OBS, aunque nadie canjee.
- **Ocultar el chat al instante:** `Ctrl+Shift+H`.
- **Modo del juego:** usa ventana sin bordes. En pantalla completa exclusiva, el chat puede no verse sobre el juego.
- **GIF del chat:** salen como texto. Para verlos, marca «Mostrar los GIF del chat».
- **Abrir con OBS:** pulsa «Abrir al iniciar OBS…» y sigue la guía.
- **Idioma:** se cambia en «Programa», en «Idioma / Language».

## Actualizaciones

El programa busca versiones nuevas en GitHub al abrirse y cada 6 horas. Si hay una, te avisa, y solo la descarga si pulsas **Actualizar**.

## Privacidad

- Los ajustes y la sesión se guardan en tu PC, en `%APPDATA%\PopChat Overlay`. La sesión está cifrada con tu usuario de Windows. No compartas esa carpeta.
- «Desconectar» borra la sesión de tu PC y anula el acceso en Twitch.
- Con los emotes de 7TV y BTTV activados, el programa consulta esos servicios con el ID público de tu canal.

## Para desarrolladores

Con [Node.js](https://nodejs.org) instalado, `Iniciar.bat` abre el programa desde el código y `npm test` ejecuta las pruebas.

Para publicar una versión, sube el número de `version` en `package.json` y envía el cambio a `main`. GitHub crea el instalador y lo publica en Releases.
