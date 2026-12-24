// Loaded only by the local preview launcher. Ignore real identity payloads.
(() => {
  const origin = new URL(document.currentScript.src).origin;
  // The page must be Sayt on the same local host that serves this script (127.0.0.1 unless configured).
  const host = new URL(origin).hostname;
  const local = /^(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/.test(host);
  if (!local || location.origin !== 'http://' + host + ':3001') return;
  let ready;

  window.satis = (action, workspace) => {
    if (action === 'init' && workspace === 'sayt-az' && !ready) {
      ready = Promise.all([import(origin + '/guide.mjs'), import(origin + '/sayt.mjs')]).then(([{
        mount
      }, {
        sayt
      }]) => mount(sayt, origin));
      window.SatisWidget = {
        isInitialized: true
      };
    }

    if (action === 'open') ready?.then(guide => guide.open());
  };
})();
