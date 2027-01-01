const $ = (id) => document.getElementById(id);
// Sections of each column, from left to right. "top" goes above them, across the whole window.
const LAYOUTS = [
  {
    query: '(min-width: 1220px)',
    columns: [['account', 'reward', 'sound', 'program'], ['chat', 'look', 'filters'], ['alerts']],
  },
  {
    query: '(min-width: 824px)',
    top: ['account'],
    columns: [['chat', 'reward', 'sound', 'look'], ['alerts', 'filters', 'program']],
  },
  { query: 'all', columns: [['account', 'chat', 'reward', 'sound', 'look', 'alerts', 'filters', 'program']] },
];
function arrange() {
  const { top = [], columns } = LAYOUTS.find(({ query }) => matchMedia(query).matches);
  const main = document.querySelector('main');
  const old = [...main.querySelectorAll(':scope > div')];
  const add = (names, className) => {
    const div = document.createElement('div');
    div.className = className;
    main.append(div);
    // moveBefore keeps the focus and what is being typed in the section.
    for (const name of names) div.moveBefore(document.querySelector(`[data-section=${name}]`), null);
  };
  if (top.length) add(top, 'wide');
  for (const names of columns) add(names, 'column');
  for (const div of old) div.remove();
}
for (const { query } of LAYOUTS) matchMedia(query).addEventListener('change', arrange);

const fields = [...document.querySelectorAll('[data-key]')];
let current;
const copied = new Set(); // buttons showing "Copied"

const STATUS = {
  out: 'Sin conectar',
  login: 'Esperando autorización',
  connecting: 'Conectando…',
  connected: 'Conectado a Twitch',
  reconnecting: 'Reconectando…',
};

const ALERTS = {
  off: 'El enlace es privado: no lo compartas ni lo enseñes en directo.',
  loading: 'Cargando las alertas…',
  ready: 'Alertas listas.',
  failed: 'No se pudo abrir el enlace. Comprueba que sea correcto. Se volverá a intentar cada 15 segundos.',
};

async function call(action, value) {
  const state = await window.app.call(action, value);
  if (state) render(state);
}

function tick() {
  if (!current) return;
  const { chat, config, login } = current;
  const left = Math.max(0, Math.ceil((chat.until - Date.now()) / 1000));
  $('substatus').textContent = chat.visible
    ? t('Chat visible, quedan {0} s', left)
    : !login ? t('Conecta la cuenta de tu canal')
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
  $('account').hidden = state.builtInId || Boolean(state.login); // only to type a Client ID of their own
  $('login').hidden = Boolean(state.login);
  $('login').title = t('Autoriza el programa con la cuenta de tu canal. No verá tu contraseña.');
  $('test').classList.toggle('main', Boolean(state.login)); // one highlighted button at a time
  $('signedin').hidden = !state.login;
  $('user').textContent = $('user').title = state.login;
  $('waiting').hidden = status !== 'login';
  $('hide').disabled = !state.chat.visible && !state.pinned && !state.pinnedHidden;
  $('hide').textContent = state.pinnedHidden && !state.chat.visible ? t('Mostrar chat') : t('Ocultar ahora');
  $('rewards').disabled = !state.login;
  $('obsHelp').hidden = !config.showInObs;
  $('url').textContent = state.url;
  for (const id of ['copy', 'copyAlerts']) $(id).textContent = copied.has(id) ? t('Copiado') : t('Copiar');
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

  const { alerts } = state;
  if (document.activeElement !== $('alertsUrl') && !state.alertsError) $('alertsUrl').value = config.alertsUrl;
  $('alertsStatus').textContent = state.alertsError || t(ALERTS[alerts.status]);
  $('alertsMore').disabled = !config.alertsUrl;
  $('alertsFirst').hidden = Boolean(config.alertsUrl);
  document.querySelector('[data-key=alertsVolume]').disabled = !config.alertsSound;
  $('alertsEdit').textContent = alerts.editing ? t('Guardar') : t('Mover o cambiar tamaño');
  $('alertsEdit').classList.toggle('main', alerts.editing);
  for (const el of document.querySelectorAll('#alertsEdit, [data-part], [data-place=alerts]')) el.disabled = !config.alertsOn;
  $('alertsSite').disabled = !config.alertsUrl;
  $('alertsObsUrl').textContent = state.alertsUrl;
  $('alertsObsStatus').textContent = state.obsAlerts
    ? t('OBS está conectado a las alertas.')
    : t('OBS no está conectado a las alertas. La primera vez, agrega la fuente con el programa abierto.');
  for (const el of document.querySelectorAll('[data-place]')) {
    if (el !== document.activeElement) el.value = state.boxes[el.dataset.place][el.dataset.side];
  }
  $('alertsObsHelp').hidden = !config.alertsInObs;
  $('alertsReload').disabled = !config.alertsOn && !config.alertsInObs;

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

for (const id of ['hide', 'test', 'login', 'logout', 'rewards', 'console', 'checkUpdate', 'installUpdate', 'playSound', 'showObsScript', 'alertsReload', 'alertsSite']) $(id).addEventListener('click', () => call(id));
$('edit').addEventListener('click', () => call('edit', !current.editing));
$('alertsEdit').addEventListener('click', () => call('alertsEdit', !current.alerts.editing));
for (const el of document.querySelectorAll('[data-place]')) {
  el.addEventListener('change', () => call('place', { target: el.dataset.place, [el.dataset.side]: el.value }));
  el.addEventListener('blur', () => { if (current) render(current); });
}
$('alertsUrl').addEventListener('change', (e) => call('alertsLink', e.target.value));
$('obsScript').addEventListener('click', async () => {
  await call('obsScript');
  $('obsScriptHelp').hidden = !current.obsScript.ready;
  // The guide appears below the button: scroll so it is in view.
  $('obsScript').scrollIntoView({ block: 'start', behavior: 'smooth' });
});
$('startWithWindows').addEventListener('change', (e) => call('startWithWindows', e.target.checked));
$('soundOn').addEventListener('click', () => call('config', { soundOn: !current.config.soundOn }));
for (const menu of document.querySelectorAll('.menu')) {
  for (const button of menu.querySelectorAll('button')) {
    button.addEventListener('click', () => {
      menu.open = false;
      const { reset, part } = button.dataset;
      if (reset) call(reset);
      else call('alertsReset', part);
    });
  }
  document.addEventListener('click', (e) => { if (!menu.contains(e.target)) menu.open = false; });
  menu.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    menu.open = false;
    menu.querySelector('summary').focus();
  });
}
for (const [id, action] of [['copy', 'copyUrl'], ['copyAlerts', 'copyAlertsUrl']]) {
  $(id).addEventListener('click', () => {
    copied.add(id);
    call(action);
    setTimeout(() => {
      copied.delete(id);
      render(current);
    }, 1500);
  });
}

arrange();
window.app.onState(render);
setInterval(tick, 500);
call('state');
