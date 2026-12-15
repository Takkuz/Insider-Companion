/**
 * @template T
 * @param {readonly T[]} items
 * @returns {T | undefined} A random element, or undefined for an empty list.
 */
export function pickRandom(items) {
    return items[Math.floor(Math.random() * items.length)];
}

/**
 * Fisher–Yates shuffle that returns a new array and leaves the input untouched.
 * @template T
 * @param {readonly T[]} items
 * @returns {T[]}
 */
export function shuffle(items) {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
}
