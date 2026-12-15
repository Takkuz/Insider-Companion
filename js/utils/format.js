/**
 * Formats seconds as a `m:ss` clock string.
 * @param {number} seconds Whole seconds.
 */
export function formatClock(seconds) {
    const minutes = Math.floor(seconds / 60);
    return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}

/**
 * Italian, screen-reader friendly description of the remaining time,
 * e.g. "2 minuti e 5 secondi rimanenti" or "1 secondo rimanente".
 * @param {number} seconds Whole seconds.
 */
export function describeRemaining(seconds) {
    const minutes = Math.floor(seconds / 60);
    const rest = seconds % 60;
    const parts = [];
    if (minutes) {
        parts.push(minutes === 1 ? '1 minuto' : `${minutes} minuti`);
    }
    if (rest || !minutes) {
        parts.push(rest === 1 ? '1 secondo' : `${rest} secondi`);
    }
    const singular = seconds === 1 || seconds === 60;
    return `${parts.join(' e ')} ${singular ? 'rimanente' : 'rimanenti'}`;
}
