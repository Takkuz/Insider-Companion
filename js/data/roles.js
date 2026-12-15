/**
 * Secret roles and teams used by the role assignment screen.
 */

export const Role = Object.freeze({
    JUDGE: 'Giudice',
    INSIDER: 'Infiltrato',
    FOLLOWER: 'Gregario',
    CITIZEN: 'Cittadino'
});

export const ROLE_DESCRIPTIONS = Object.freeze({
    [Role.CITIZEN]: "devi indovinare chi è l'Infiltrato",
    [Role.JUDGE]: 'dichiarati al gruppo',
    [Role.INSIDER]: 'aiuta i cittadini senza farti scoprire',
    [Role.FOLLOWER]: "aiuta di nascosto l'Infiltrato: vincete insieme se non viene scoperto"
});

/** `color` matches the `data-team` attribute used for styling the team badge. */
export const TEAMS = Object.freeze([
    Object.freeze({ name: 'Squadra Bianca', color: 'white' }),
    Object.freeze({ name: 'Squadra Nera', color: 'black' })
]);
