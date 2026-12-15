/**
 * Registers the offline service worker once the page has finished loading,
 * so caching doesn't compete with the first render.
 */
export function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) {
        return;
    }

    const register = () => {
        navigator.serviceWorker.register('sw.js').catch((error) => {
            console.error('Registrazione del service worker fallita:', error);
        });
    };

    if (document.readyState === 'complete') {
        register();
    } else {
        window.addEventListener('load', register, { once: true });
    }
}
