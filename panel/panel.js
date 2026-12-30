const $ = (id) => document.getElementById(id);
const fields = [...document.querySelectorAll('[data-key]')];
let current;
let copied = false; // the button is showing "Copied"

const STATUS = {
  out: 'Sin conectar',
  login: 'Esperando autorización',
  connecting: 'Conectando…',
  connected: 'Conectado a Twitch',
  reconnecting: 'Reconectando…',
};

async function call(action, value) {
  const state = await window.app.call(action, value);
  if (state) render(state);
}

function tick() {
  if (!current) return;
  const { chat, config } = current;
  const left = Math.max(0, Math.ceil((chat.until - Date.now()) / 1000));
  $('substatus').textContent = chat.visible
    ? t('Chat visible, quedan {0} s', left)
    : config.rewardId ? t('Esperando canjes de «{0}»', config.rewardTitle) : t('Falta elegir la recompensa');
}

function renderUpdate({ version, update }) {
  const phase = update?.phase;
  const text = {
    available: t('Hay una versión nueva: {0}. El programa se reiniciará al actualizar.', update?.version),
    downloading: t('Descargando la versión {0}: {1} %', update?.version, update?.percent),
    installing: t('Instalando. El programa se abrirá solo al terminar.'),
    downloadFailed: t('No se pudo descargar la actualización. Revisa tu internet y vuelve a intentarlo.'),
  }[phase];
  $('update').hidden = !text;
  $('updatetext').textContent = text || '';
  $('installUpdate').hidden = phase === 'downloading' || phase === 'installing';
  $('version').textContent = t('Versión {0}', version);
  $('checkUpdate').hidden = !update || Boolean(text);
  $('updatestatus').textContent = {
    checking: ` · ${t('Buscando…')}`,
    latest: ` · ${t('Es la última')}`,
    checkFailed: ` · ${t('No se pudo comprobar')}`,
  }[phase] || '';
}

function render(state) {
  current = state;
  setLanguage(state.config.language);
  renderUpdate(state);
  const { config, status } = state;
  $('status').textContent = t(STATUS[status]);
  $('problem').hidden = !state.problem;
  $('problem').textContent = state.problem;
  $('signin').hidden = Boolean(state.login);
  $('setup').hidden = state.builtInId;
  $('easy').hidden = !state.builtInId;
  $('signedin').hidden = !state.login;
  $('user').textContent = state.login;
  $('waiting').hidden = status !== 'login';
  $('hide').disabled = !state.chat.visible && !state.pinned && !state.pinnedHidden;
  $('hide').textContent = state.pinnedHidden && !state.chat.visible ? t('Mostrar chat') : t('Ocultar ahora');
  $('rewards').disabled = !state.login;
  $('obsHelp').hidden = !config.showInObs;
  $('url').textContent = state.url;
  if (!copied) $('copy').textContent = t('Copiar');
  $('obs').textContent = state.obs
    ? `${t('OBS está conectado.')} ${config.alwaysInGame ? t('El chat se ve siempre.') : t('El chat aparece durante un canje o al pulsar Probar.')}`
    : t('OBS no está conectado. La primera vez, agrega la fuente con el programa abierto; después se conecta sola.');
  $('edit').textContent = state.editing ? t('Guardar') : t('Mover o cambiar tamaño');
  $('edit').classList.toggle('main', state.editing);

  for (const el of fields) {
    if (el === document.activeElement && el.type !== 'checkbox') continue;
    if (el.type === 'checkbox') el.checked = config[el.dataset.key];
    else el.value = config[el.dataset.key];
  }
  for (const el of document.querySelectorAll('.val')) {
    el.textContent = config[el.dataset.for] + (el.dataset.for === 'fontSize' ? ' px' : ' %');
  }

  $('startWithWindows').checked = state.startsWithWindows;
  $('scriptFolder').textContent = state.obsScript.folder;
  $('scriptName').textContent = state.obsScript.name;
  $('soundOn').textContent = config.soundOn ? t('Desactivar sonido') : t('Activar sonido');
  $('soundOn').classList.toggle('main', !config.soundOn);
  $('soundhelp').textContent = config.sound === 'obs'
    ? t('Para no oírlo tú, marca «Controlar audio vía OBS» en las propiedades de la fuente de navegador.')
    : t('Suena en tu PC. El stream lo oye si OBS captura el audio de tu PC.');
  $('playSound').disabled = !config.soundOn || !config.volume;

  const rewards = [...state.rewards];
  if (config.rewardId && !rewards.some((r) => r.id === config.rewardId)) {
    rewards.unshift({ id: config.rewardId, title: config.rewardTitle });
  }
  const options = [new Option(rewards.length ? t('Elige una recompensa')
    : state.login ? t('Tu canal no tiene recompensas') : t('Conecta tu cuenta para verlas'), '')];
  for (const r of rewards) {
    const cost = r.cost ? ` ${t('({0} puntos)', r.cost.toLocaleString(language))}` : '';
    const option = new Option(`${r.title}${cost}${r.enabled === false ? `, ${t('desactivada')}` : ''}`, r.id);
    option.dataset.title = r.title;
    options.push(option);
  }
  if (document.activeElement !== $('reward')) {
    $('reward').replaceChildren(...options);
    $('reward').value = config.rewardId;
  }

  if (document.activeElement !== $('key')) $('key').value = config.panicKey.replace('CommandOrControl', 'Ctrl') || t('Ninguno');
  $('keyhelp').textContent = state.keyError || t('Haz clic y pulsa la combinación. Retroceso la quita.');
  tick();
}

for (const el of fields) {
  const save = () => call('config', { [el.dataset.key]: el.type === 'checkbox' ? el.checked : el.value });
  const live = el.type === 'range' || el.type === 'color';
  el.addEventListener(live ? 'input' : 'change', save);
  el.addEventListener('blur', () => { if (current) render(current); });
}
$('reward').addEventListener('change', (e) => {
  const option = e.target.selectedOptions[0];
  e.target.blur();
  call('config', { rewardId: option.value, rewardTitle: option.dataset.title || '' });
});
$('key').addEventListener('keydown', (e) => {
  if (e.key === 'Tab') return;
  e.preventDefault();
  let key;
  if (e.key === 'Backspace' || e.key === 'Delete') key = '';
  else {
    const letter = /^(?:Key|Digit)(.)$/.exec(e.code)?.[1];
    const main = letter || (/^F\d+$/.test(e.code) ? e.code : null);
    const mods = [e.ctrlKey && 'CommandOrControl', e.altKey && 'Alt', e.shiftKey && 'Shift'].filter(Boolean);
    // A single letter would stop working in every other program.
    if (!main || (letter && !e.ctrlKey && !e.altKey)) return;
    key = [...mods, main].join('+');
  }
  e.target.blur();
  call('config', { panicKey: key });
});

for (const id of ['hide', 'test', 'login', 'logout', 'rewards', 'console', 'checkUpdate', 'installUpdate', 'playSound', 'showObsScript']) $(id).addEventListener('click', () => call(id));
$('edit').addEventListener('click', () => call('edit', !current.editing));
$('obsScript').addEventListener('click', async () => {
  await call('obsScript');
  $('obsScriptHelp').hidden = !current.obsScript.ready;
  // The guide appears below the button: scroll so it is in view.
  $('obsScript').scrollIntoView({ block: 'start', behavior: 'smooth' });
});
$('startWithWindows').addEventListener('change', (e) => call('startWithWindows', e.target.checked));
$('soundOn').addEventListener('click', () => call('config', { soundOn: !current.config.soundOn }));
const resetMenu = $('resetMenu');
for (const button of resetMenu.querySelectorAll('[data-reset]')) {
  button.addEventListener('click', () => {
    resetMenu.open = false;
    call(button.dataset.reset);
  });
}
document.addEventListener('click', (e) => { if (!resetMenu.contains(e.target)) resetMenu.open = false; });
resetMenu.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  resetMenu.open = false;
  resetMenu.querySelector('summary').focus();
});
$('copy').addEventListener('click', async () => {
  await call('copyUrl');
  copied = true;
  $('copy').textContent = t('Copiado');
  setTimeout(() => {
    copied = false;
    $('copy').textContent = t('Copiar');
  }, 1500);
});

window.app.onState(render);
setInterval(tick, 500);
call('state');
