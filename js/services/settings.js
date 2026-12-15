import { DISCUSSION_MINUTES, PLAYER_LIMITS, SETTINGS_STORAGE_KEY } from '../config.js';

/**
 * @typedef {{ simple: boolean, follower: boolean, teams: boolean }} GameSettings
 */

/** @type {Readonly<GameSettings>} */
const DEFAULTS = Object.freeze({ simple: false, follower: false, teams: false });

/**
 * Applies the cross-option rules: the Gregario can't be used in team mode.
 * @param {GameSettings} values
 * @returns {Readonly<GameSettings>}
 */
function normalize(values) {
    return Object.freeze({ ...values, follower: values.teams ? false : values.follower });
}

/** @returns {GameSettings} Saved settings merged onto the defaults; invalid entries are ignored. */
function readStoredSettings() {
    const values = { ...DEFAULTS };
    try {
        const saved = JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY));
        if (saved && typeof saved === 'object') {
            for (const key of Object.keys(DEFAULTS)) {
                if (typeof saved[key] === 'boolean') {
                    values[key] = saved[key];
                }
            }
        }
    } catch (error) {
        console.warn('Impossibile leggere le impostazioni salvate:', error);
    }
    return values;
}

/**
 * Persisted game options. Dispatches a `change` event whenever a value is updated.
 */
class SettingsStore extends EventTarget {
    /** @type {Readonly<GameSettings>} */
    #values = normalize(readStoredSettings());

    get simple() { return this.#values.simple; }
    get follower() { return this.#values.follower; }
    get teams() { return this.#values.teams; }

    /** @returns {{ min: number, max: number }} */
    get playerLimits() {
        if (this.teams) {
            return PLAYER_LIMITS.teams;
        }
        return this.follower ? PLAYER_LIMITS.follower : PLAYER_LIMITS.classic;
    }

    /** Duration of each discussion phase, in seconds. */
    get discussionSeconds() {
        return (this.simple ? DISCUSSION_MINUTES.simple : DISCUSSION_MINUTES.standard) * 60;
    }

    /**
     * @param {keyof GameSettings} key
     * @param {boolean} value
     */
    update(key, value) {
        this.#values = normalize({ ...this.#values, [key]: value });
        this.#persist();
        this.dispatchEvent(new Event('change'));
    }

    #persist() {
        try {
            localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(this.#values));
        } catch (error) {
            console.warn('Impossibile salvare le impostazioni:', error);
        }
    }
}

export const settings = new SettingsStore();
