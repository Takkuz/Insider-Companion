/**
 * Static, app-wide configuration values.
 */

export const APP_TITLE = 'Insider — Gioco di gruppo';

/** localStorage key under which the game options are persisted. */
export const SETTINGS_STORAGE_KEY = 'insider-settings';

/** How long the secret word stays visible to each Insider. */
export const WORD_REVEAL_SECONDS = 10;

/** Length of each discussion phase, in minutes. */
export const DISCUSSION_MINUTES = Object.freeze({ standard: 3, simple: 5 });

/** Allowed player counts for each game mode. */
export const PLAYER_LIMITS = Object.freeze({
    classic: Object.freeze({ min: 4, max: 8 }),
    follower: Object.freeze({ min: 6, max: 8 }),
    teams: Object.freeze({ min: 7, max: 11 })
});
