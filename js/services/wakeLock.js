/**
 * Keeps the screen on while a timer is running, using the Screen Wake Lock API when available.
 */

/** @type {WakeLockSentinel | null} */
let sentinel = null;
let wanted = false;

async function acquire() {
    if (!wanted || sentinel || !('wakeLock' in navigator) || document.visibilityState !== 'visible') {
        return;
    }

    try {
        const lock = await navigator.wakeLock.request('screen');
        // The timer may have stopped while the request was pending.
        if (!wanted) {
            await lock.release();
            return;
        }
        sentinel = lock;
        lock.addEventListener('release', () => {
            if (sentinel === lock) {
                sentinel = null;
            }
        });
    } catch (error) {
        console.warn('Impossibile impedire la sospensione dello schermo:', error);
    }
}

export function keepScreenAwake() {
    wanted = true;
    acquire();
}

export function allowScreenSleep() {
    wanted = false;
    const lock = sentinel;
    sentinel = null;
    lock?.release().catch(() => {});
}

// The browser releases the lock when the page is hidden, so request it again on return.
document.addEventListener('visibilitychange', acquire);
