import { allowScreenSleep } from '../services/wakeLock.js';

/**
 * @typedef {object} ScreenConfig
 * @property {HTMLElement} element Root `<section>` of the screen.
 * @property {string} title Document title while the screen is visible.
 * @property {HTMLElement} focusTarget Element focused when the screen opens.
 * @property {HTMLElement} [launcher] Home button that opens the screen; refocused when returning home.
 * @property {() => void} [onEnter] Prepares the screen before it becomes visible.
 * @property {() => void} [onLeave] Stops timers and resets state when the screen is hidden.
 */

export const HOME = 'home';

/** @type {Map<string, ScreenConfig>} */
const screens = new Map();

/** @type {string | null} */
let currentName = null;

/**
 * @param {string} name
 * @param {ScreenConfig} config
 */
export function registerScreen(name, config) {
    screens.set(name, config);
    if (!config.element.hidden) {
        currentName = name;
    }
}

/**
 * Hides the current screen and shows `name`, moving focus so keyboard and screen-reader users follow along.
 * @param {string} name
 */
export function showScreen(name) {
    const next = screens.get(name);
    if (!next) {
        throw new Error(`Unknown screen "${name}"`);
    }

    const previous = currentName ? screens.get(currentName) : undefined;
    if (previous) {
        previous.onLeave?.();
        previous.element.hidden = true;
    }
    allowScreenSleep();

    next.onEnter?.();
    next.element.hidden = false;
    document.title = next.title;
    currentName = name;

    const returningHome = name === HOME && previous?.launcher;
    (returningHome ? previous.launcher : next.focusTarget).focus();
}

export function goHome() {
    showScreen(HOME);
}
