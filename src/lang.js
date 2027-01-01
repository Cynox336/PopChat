// Spanish texts are the keys; this table holds their English version.
const EN = {
  'No se pudo guardar la sesión de Twitch. Puede que tengas que volver a conectar la próxima vez.': 'The Twitch session could not be saved. You may have to connect again next time.',
  'No hay conexión con Twitch. Reintentando…': 'No connection to Twitch. Retrying…',
  'La sesión de Twitch venció. Vuelve a conectar tu cuenta.': 'Your Twitch session has expired. Connect your account again.',
  'Se cerró la sesión en esta PC, pero no se pudo avisar a Twitch. Quita PopChat Overlay en Twitch, en Configuración > Conexiones.': 'You are signed out on this PC, but Twitch could not be notified. Remove PopChat Overlay on Twitch, in Settings > Connections.',
  'Primero pega el Client ID.': 'Paste the Client ID first.',
  'Ese atajo no es válido o lo usa otro programa.': 'That shortcut is not valid or another program is using it.',
  'Ese enlace no es válido. Cópialo entero; empieza por https://': 'That link is not valid. Copy all of it; it starts with https://',
  'Otro programa está usando el puerto {0}. Ciérralo y vuelve a abrir PopChat Overlay.': 'Another program is using port {0}. Close it and open PopChat Overlay again.',
  'conectado a Twitch': 'connected to Twitch',
  'sin conexión con Twitch': 'not connected to Twitch',
  'Abrir PopChat Overlay': 'Open PopChat Overlay',
  'Ocultar chat': 'Hide chat',
  'Mostrar chat': 'Show chat',
  Probar: 'Test',
  Salir: 'Exit',
  'PopChat Overlay sigue abierto': 'PopChat Overlay is still running',
  'El chat seguirá funcionando. Para abrirlo o salir, usa el icono junto al reloj.': 'The chat will keep working. To open it or exit, use the icon next to the clock.',
  'Abrir PopChat con OBS.lua': 'Open PopChat with OBS.lua',
  'Abre PopChat Overlay en segundo plano al iniciar OBS.': 'Opens PopChat Overlay in the background when OBS starts.',
  Prueba: 'Test',
  'holaaa, ya se ve el chat': 'hiii, the chat is on screen now',
  'cuidado atrás': 'watch out behind you',
  'esa jugada estuvo buenísima': 'that play was so good',
  '¿cuánto dura el chat en pantalla?': 'how long does the chat stay on screen?',
  'jajajaja no puede ser, otra vez en el mismo lugar': 'hahahaha no way, same spot again',
  'Se acabó el tiempo para autorizar. Vuelve a pulsar Conectar.': 'Time to authorize ran out. Click Connect again.',
  'No se autorizó el programa en Twitch.': 'The program was not authorized on Twitch.',
  'Twitch rechazó el inicio de sesión ({0}).': 'Twitch rejected the sign-in ({0}).',
  'Twitch respondió {0}': 'Twitch answered {0}',
  'Twitch no dejó leer las recompensas. Comprueba que tu canal tenga activados los puntos de canal. Puede que Twitch también exija ser Afiliado o Partner.': 'Twitch did not allow reading the rewards. Check that channel points are turned on for your channel. Twitch may also require being an Affiliate or Partner.',
  'No se pudieron leer las recompensas ({0}).': 'The rewards could not be loaded ({0}).',
  'Twitch retiró un permiso. Desconecta tu cuenta y vuelve a conectarla.': 'Twitch removed a permission. Disconnect your account and connect it again.',
  'Twitch no dejó leer los canjes. Comprueba que tu canal tenga activados los puntos de canal. Puede que Twitch también exija ser Afiliado o Partner.': 'Twitch did not allow reading redemptions. Check that channel points are turned on for your channel. Twitch may also require being an Affiliate or Partner.',
  'No se pudieron escuchar los canjes ({0}).': 'Could not listen for redemptions ({0}).',
  'No se pudo leer el chat ({0}).': 'The chat could not be read ({0}).',
  'Listo, ya puedes cerrar esta pestaña': 'Done, you can close this tab',
  'Vuelve a PopChat Overlay y elige la recompensa que mostrará el chat.': 'Go back to PopChat Overlay and choose the reward that will show the chat.',
  'No se autorizó el programa': 'The program was not authorized',
  'Para usar PopChat Overlay, vuelve al programa y pulsa «Conectar con Twitch» otra vez.': 'To use PopChat Overlay, go back to the program and click “Connect to Twitch” again.',
  'Este enlace ya no sirve': 'This link no longer works',
  'Vuelve a PopChat Overlay y pulsa «Conectar con Twitch».': 'Go back to PopChat Overlay and click “Connect to Twitch”.',
};

let current = 'es';
const language = () => current;
const setLanguage = (code) => { current = code === 'en' ? 'en' : 'es'; };

// t('Hola {0}', name): the text in the current language, with its values filled in.
function t(text, ...values) {
  const base = current === 'en' ? EN[text] ?? text : text;
  return base.replace(/\{(\d)\}/g, (_, i) => values[i]);
}

module.exports = { EN, t, language, setLanguage };
