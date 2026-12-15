import { ROLE_DESCRIPTIONS, Role, TEAMS } from '../data/roles.js';
import { settings } from '../services/settings.js';
import { byId } from '../utils/dom.js';
import { shuffle } from '../utils/random.js';
import { goHome, registerScreen } from '../ui/navigation.js';

/**
 * @typedef {{ role: string, team: (typeof TEAMS)[number] | null }} Assignment
 */

const HIDDEN_ROLE_LABEL = 'Ruolo nascosto';

/**
 * Builds the shuffled list of roles for the given number of players.
 * @param {number} playerCount
 * @param {{ teams: boolean, follower: boolean }} options
 * @returns {Assignment[]}
 */
export function createAssignments(playerCount, { teams, follower }) {
    if (teams) {
        // A single Judge serves both teams; the rest split as evenly as possible, extra player to the first team.
        const teamPlayers = playerCount - 1;
        return shuffle([
            { role: Role.JUDGE, team: null },
            ...TEAMS.flatMap((team, index) => {
                const size = Math.ceil((teamPlayers - index) / TEAMS.length);
                return [Role.INSIDER, ...Array(size - 1).fill(Role.CITIZEN)].map((role) => ({ role, team }));
            })
        ]);
    }

    const roles = [Role.JUDGE, Role.INSIDER];
    if (follower) {
        roles.push(Role.FOLLOWER);
    }
    roles.push(...Array(Math.max(0, playerCount - roles.length)).fill(Role.CITIZEN));
    return shuffle(roles.map((role) => ({ role, team: null })));
}

/** @param {Assignment} assignment */
function describeAssignment({ role, team }) {
    const description = ROLE_DESCRIPTIONS[role];
    return team && role === Role.CITIZEN
        ? description.replace("l'Infiltrato", "l'Infiltrato avversario")
        : description;
}

/** Secret roles screen: picks the player count, then lets each player privately reveal their role. */
export function initRolesScreen() {
    const el = {
        playerCount: byId('playerCount'),
        playerHint: byId('playerHint'),
        decrease: byId('decreasePlayers'),
        increase: byId('increasePlayers'),
        assignButton: byId('assignRolesButton'),
        revealButton: byId('revealRoleButton'),
        status: byId('playerStatus'),
        card: byId('roleCard'),
        team: byId('roleTeam'),
        name: byId('roleDisplay'),
        description: byId('roleDescription')
    };

    const state = {
        playerCount: settings.playerLimits.min,
        /** @type {Assignment[]} */
        assignments: [],
        currentPlayer: 0,
        roleVisible: false
    };

    const updateCountControls = () => {
        const { min, max } = settings.playerLimits;
        const locked = state.assignments.length > 0;
        state.playerCount = Math.min(max, Math.max(min, state.playerCount));
        el.playerCount.textContent = String(state.playerCount);
        el.playerHint.textContent = settings.teams
            ? `Da ${min} a ${max} persone: un Giudice e due squadre`
            : `Da ${min} a ${max} persone`;
        el.decrease.disabled = locked || state.playerCount <= min;
        el.increase.disabled = locked || state.playerCount >= max;
    };

    const hideRole = () => {
        state.roleVisible = false;
        el.name.textContent = HIDDEN_ROLE_LABEL;
        el.team.hidden = true;
        delete el.card.dataset.team;
        el.description.textContent = '';
        el.description.hidden = true;
    };

    const showRole = () => {
        const assignment = state.assignments[state.currentPlayer];
        state.roleVisible = true;
        el.name.textContent = assignment.role;
        el.team.textContent = assignment.team?.name ?? '';
        el.team.hidden = !assignment.team;
        if (assignment.team) {
            el.card.dataset.team = assignment.team.color;
        }
        el.description.textContent = describeAssignment(assignment);
        el.description.hidden = false;
    };

    const announceCurrentPlayer = () => {
        el.status.textContent = `Giocatore ${state.currentPlayer + 1} di ${state.assignments.length}: prendi il telefono.`;
    };

    const reset = () => {
        state.assignments = [];
        state.currentPlayer = 0;
        hideRole();
        updateCountControls();
        el.assignButton.hidden = false;
        el.assignButton.textContent = 'Avvia';
        el.revealButton.hidden = true;
        el.revealButton.textContent = 'Mostra il mio ruolo';
        el.status.textContent = '';
        el.status.hidden = true;
    };

    const startAssignment = () => {
        state.assignments = createAssignments(state.playerCount, settings);
        state.currentPlayer = 0;
        hideRole();
        updateCountControls();
        el.assignButton.hidden = true;
        announceCurrentPlayer();
        el.status.hidden = false;
        el.revealButton.textContent = 'Mostra il mio ruolo';
        el.revealButton.hidden = false;
        el.revealButton.focus();
    };

    const finishAssignment = () => {
        state.assignments = [];
        el.status.textContent = 'Tutti i ruoli sono stati mostrati.';
        el.revealButton.hidden = true;
        updateCountControls();
        el.assignButton.textContent = 'Nuova partita';
        el.assignButton.hidden = false;
        el.assignButton.focus();
    };

    // The reveal button alternates between "show my role" and "hide and pass the phone".
    const toggleRole = () => {
        if (!state.roleVisible) {
            showRole();
            const isLast = state.currentPlayer === state.assignments.length - 1;
            el.revealButton.textContent = isLast ? 'Nascondi e termina' : 'Nascondi e passa';
            return;
        }

        hideRole();
        state.currentPlayer++;
        if (state.currentPlayer === state.assignments.length) {
            finishAssignment();
        } else {
            announceCurrentPlayer();
            el.revealButton.textContent = 'Mostra il mio ruolo';
        }
    };

    el.decrease.addEventListener('click', () => {
        state.playerCount--;
        updateCountControls();
    });
    el.increase.addEventListener('click', () => {
        state.playerCount++;
        updateCountControls();
    });
    el.assignButton.addEventListener('click', startAssignment);
    el.revealButton.addEventListener('click', toggleRole);
    byId('charactersBackButton').addEventListener('click', goHome);
    settings.addEventListener('change', updateCountControls);

    updateCountControls();

    registerScreen('characters', {
        element: byId('charactersView'),
        title: 'Ruoli segreti — Insider',
        focusTarget: byId('charactersHeading'),
        launcher: byId('charactersButton'),
        onEnter: reset,
        onLeave: reset
    });
}
