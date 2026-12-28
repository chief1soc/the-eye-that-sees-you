// The "Download here" button. Chrome and Edge can install the page as an app right from a click.
// Safari does it from its own menu, so there we say where to look.

const button = document.getElementById('d'), how = document.getElementById('how');
const isApp = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
let install = null;

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

function nowAnApp() {
  document.getElementById('get').hidden = true;
  // Open tall and skinny the first time, so it can sit beside whatever you're doing.
  try {
    if (!localStorage.getItem('sized')) { resizeTo(460, 800); localStorage.setItem('sized', '1'); }
  } catch { /* some browsers don't allow it, and that's fine */ }
}
if (isApp) nowAnApp();
// Right after installing, the page moves into its own window without reloading.
matchMedia('(display-mode: standalone)').addEventListener('change', (event) => { if (event.matches) nowAnApp(); });

addEventListener('beforeinstallprompt', (event) => { event.preventDefault(); install = event; });
addEventListener('appinstalled', () => { install = null; how.textContent = 'You’ve got it! Look for “The Eye” with your apps.'; });

function directions() {
  const ua = navigator.userAgent;
  if (/iPhone|iPad/.test(ua)) return 'Tap the Share button, then “Add to Home Screen”.';
  if (/Android/.test(ua)) return 'Open your browser’s menu, then tap “Install app” or “Add to Home screen”.';
  if (/Edg\/|Chrome\//.test(ua)) return 'Look for “Install page as app” in your browser’s menu. If you already have it, it’s with your apps.';
  if (/Macintosh/.test(ua) && /Safari\//.test(ua)) return 'Click File at the top of your screen, then “Add to Dock”.';
  return 'This browser can’t install it. Open this page in Chrome, Edge or Safari and try again.';
}

button.onclick = async () => {
  if (!install) { how.textContent = directions(); return; }
  const ask = install;
  install = null;
  ask.prompt();
  await ask.userChoice;
};
