/* Register the app-shell worker without blocking the existing app. */
if ('serviceWorker' in navigator && window.isSecureContext) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' })
      .catch(error => console.warn('ChrisFit offline shell registration failed:', error));
  });
}
