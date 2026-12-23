// The desktop host serves local assets only. No tracking or remote requests.
(() => {
  const keepAlive = () => fetch('./__shiji/ping', {
    cache: 'no-store', credentials: 'omit', mode: 'same-origin',
    redirect: 'error', referrerPolicy: 'no-referrer'
  }).catch(() => {});
  window.addEventListener('pageshow', keepAlive);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') keepAlive();
  });
  setInterval(keepAlive, 30000);
})();
