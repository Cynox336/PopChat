# PopChat Overlay

Muestra el chat de Twitch en OBS y sobre tu juego cuando alguien canjea una recompensa de puntos de canal.

## Requisitos

- Canal de Twitch Afiliado o Partner.
- Windows. Con el instalador no hace falta nada más; con `Iniciar.bat` se necesita [Node.js](https://nodejs.org).
- OBS, si quieres mostrarlo en el stream.

## Configuración (una sola vez)

1. **Crea la recompensa** en el Panel de control del creador de Twitch, en Puntos de canal.
2. **Abre PopChat Overlay** (o `Iniciar.bat`, si usas el código).
3. **Pulsa «Conectar con Twitch»** y autoriza con la cuenta de tu canal. El programa no ve tu contraseña.
4. **Elige la recompensa** en la lista.
5. **En OBS**, agrega una Fuente de navegador con `http://127.0.0.1:4747/overlay` y el tamaño de tu lienzo (por ejemplo, 1920 × 1080). El fondo es transparente y el chat sale en el mismo sitio y tamaño que en tu pantalla. No muevas la fuente en OBS: usa «Mover o cambiar tamaño» en el programa.
6. Pulsa **Probar**. No gasta puntos.

## Idioma

El instalador pregunta si quieres el programa en español o en inglés. Puedes cambiarlo después en «Programa», en «Idioma / Language».

## Uso diario

- Da igual si abres antes OBS o el programa: la fuente se conecta sola. Solo la primera vez hace falta tener el programa abierto.
- Al cerrar el panel, el programa sigue junto al reloj de Windows. Para apagarlo, haz clic derecho en el icono y pulsa «Salir». En «Programa» puedes cambiarlo o hacer que se abra con Windows o con OBS.
- Para que se abra con OBS, pulsa «Abrir al iniciar OBS…» y después, en OBS, ve a Herramientas > Scripts, pulsa «+» y selecciona el archivo `Abrir PopChat con OBS.lua`. El programa te muestra en qué carpeta está.
- «Desconectar» borra la sesión de esta PC y anula el acceso en Twitch.
- `Ctrl+Shift+H` oculta el chat al instante.
- El juego debe estar en modo ventana sin bordes. En pantalla completa exclusiva la ventana puede no verse.
- Los GIF del chat salen como texto. Para verlos, marca «Mostrar los GIF del chat» en «Apariencia».
- «Chat siempre visible» deja el chat fijo en tu pantalla y en OBS, aunque nadie canjee. `Ctrl+Shift+H` lo oculta y lo vuelve a mostrar.
- Para mover el chat o cambiar su tamaño, pulsa «Mover o cambiar tamaño» en el panel. Arrástralo para moverlo y tira de un borde o esquina para el tamaño. Pulsa «Guardar» al terminar. También puedes escribir el ancho y el alto en píxeles.

## Datos

Los ajustes y la sesión se guardan en `%APPDATA%\PopChat Overlay` (o en `datos`, con `Iniciar.bat`). La sesión está cifrada con tu usuario de Windows. No compartas esa carpeta.
Con los emotes de 7TV y BTTV activados, el programa consulta esos servicios con el ID público de tu canal.

Para ejecutar las pruebas: `npm test`.

## Publicar una versión nueva

1. Sube el número de `version` en `package.json` (por ejemplo, de `1.0.0` a `1.0.1`).
2. Sube los cambios a la rama `main` de GitHub.

GitHub crea el instalador y lo publica en Releases en unos minutos. Los programas instalados avisan al abrirse y cada 6 horas. El repositorio debe ser público.
