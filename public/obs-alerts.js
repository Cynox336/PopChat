// The user's alerts page for OBS. It fills the source: its place and size are chosen in OBS.
let frame = null;

function show(url) {
  if (frame?.src === url) return;
  frame?.remove();
  frame = null;
  if (!url) return;
  frame = document.createElement('iframe');
  frame.allow = 'autoplay';
  frame.setAttribute('sandbox', 'allow-scripts allow-same-origin');
  frame.src = url;
  document.body.append(frame);
}

// Older page cached in OBS: reload once to use the current program's page.
function outdated(build) {
  if (build === document.documentElement.dataset.build || sessionStorage.build === build) return false;
  sessionStorage.build = build;
  location.reload();
  return true;
}

// Connects to the program and, if it is closed, keeps retrying. The alerts already open stay open.
function connect() {
  const source = new EventSource('/events?mode=alerts');
  source.addEventListener('snapshot', (e) => {
    const { build, alerts } = JSON.parse(e.data);
    if (!outdated(build)) show(alerts);
  });
  source.addEventListener('alerts', (e) => show(JSON.parse(e.data)));
  source.addEventListener('alertsReload', () => {
    const url = frame?.src;
    show('');
    show(url);
  });
  source.onerror = () => {
    source.close();
    setTimeout(connect, 2000);
  };
}
connect();
navigator.serviceWorker?.register('/sw.js').catch(() => {});
