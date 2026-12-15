import { WORD_REVEAL_SECONDS } from '../config.js';
import { WORDS } from '../data/words.js';
import { TEAMS } from '../data/roles.js';
import { audio, sounds } from '../services/audio.js';
import { settings } from '../services/settings.js';
import { allowScreenSleep, keepScreenAwake } from '../services/wakeLock.js';
import { byId } from '../utils/dom.js';
import { describeRemaining } from '../utils/format.js';
import { pickRandom } from '../utils/random.js';
import { goHome, registerScreen } from '../ui/navigation.js';

/**
 * Flow: JUDGE → JUDGE_VIEWING → READY → TIMING, repeating READY → TIMING for each team, then DONE.
 * ERROR is used when no word can be shown.
 */
const Phase = Object.freeze({
    JUDGE: 'judge',
    JUDGE_VIEWING: 'judgeViewing',
    READY: 'ready',
    TIMING: 'timing',
    DONE: 'done',
    ERROR: 'error'
});

const BUTTON_LABELS = Object.freeze({
    [Phase.JUDGE]: 'Sono il giudice',
    [Phase.JUDGE_VIEWING]: 'Nascondi parola',
    [Phase.DONE]: 'Torna alla home'
});

/**
 * @param {string} phase
 * @param {string | null} team
 */
function instructionFor(phase, team) {
    switch (phase) {
        case Phase.JUDGE: return 'Passate il telefono al Giudice: solo lui deve vedere la parola.';
        case Phase.JUDGE_VIEWING: return 'Memorizza la parola, poi nascondila.';
        case Phase.READY: return team
            ? `Tocca la schermata per mostrare la parola all'Infiltrato della ${team} e avviare il conto alla rovescia`
            : 'Tocca la schermata per mostrare la parola e avviare il conto alla rovescia';
        case Phase.TIMING: return 'La parola sparirà al termine del tempo.';
        case Phase.DONE: return 'Tempo scaduto.';
        default: return '';
    }
}

/** Word screen: the Judge memorises a secret word, then it is shown to each Insider for a few seconds. */
export function initWordScreen() {
    const el = {
        view: byId('gameView'),
        heading: byId('gameHeading'),
        team: byId('wordTeam'),
        card: byId('wordCard'),
        word: byId('wordDisplay'),
        wordOpposite: byId('wordOpposite'),
        instruction: byId('gameInstruction'),
        actionButton: byId('wordActionButton'),
        progress: byId('timerProgress'),
        seconds: byId('timerSeconds'),
        audioStatus: byId('audioStatus')
    };

    const state = {
        phase: Phase.JUDGE,
        /** One entry per Insider who must see the word: team names in team mode, a single `null` otherwise. */
        /** @type {(string | null)[]} */
        rounds: [null],
        roundIndex: 0,
        intervalId: 0,
        timeoutId: 0
    };

    const currentTeam = () => state.rounds[state.roundIndex];
    const isWaitingForTap = () => !el.view.hidden && state.phase === Phase.READY;

    const render = () => {
        const { phase } = state;
        const team = currentTeam();
        const inTeamRound = Boolean(team) && ![Phase.JUDGE, Phase.JUDGE_VIEWING, Phase.ERROR].includes(phase);
        const buttonLabel = BUTTON_LABELS[phase];

        el.heading.textContent = inTeamRound ? `Parola a tempo — ${team}` : 'Parola a tempo';
        el.card.hidden = ![Phase.JUDGE_VIEWING, Phase.TIMING, Phase.ERROR].includes(phase);
        el.team.textContent = phase === Phase.DONE ? 'Parola nascosta' : team ?? '';
        el.team.hidden = !(phase === Phase.DONE || inTeamRound);
        el.instruction.textContent = instructionFor(phase, team);
        el.actionButton.hidden = !buttonLabel;
        el.actionButton.textContent = buttonLabel ?? '';
    };

    /** Changes phase and moves focus to the next actionable element. */
    const setPhase = (phase) => {
        state.phase = phase;
        render();
        (el.actionButton.hidden ? el.heading : el.actionButton).focus();
    };

    /** @param {number} remaining Seconds, possibly fractional. */
    const renderTimer = (remaining) => {
        const seconds = Math.ceil(remaining);
        el.progress.value = remaining;
        el.progress.setAttribute('aria-valuetext', describeRemaining(seconds));
        el.seconds.textContent = String(seconds);
    };

    const stopTimer = () => {
        clearInterval(state.intervalId);
        clearTimeout(state.timeoutId);
    };

    const loadRandomWord = () => {
        const word = pickRandom(WORDS);
        el.word.textContent = word ?? 'Nessuna parola disponibile';
        el.wordOpposite.textContent = word ?? '';
        return word !== undefined;
    };

    const onTimerEnd = () => {
        sounds.wordEnd();
        clearInterval(state.intervalId);
        allowScreenSleep();
        // In team mode the same word is then shown to the next team's Insider.
        if (state.roundIndex < state.rounds.length - 1) {
            state.roundIndex++;
            renderTimer(WORD_REVEAL_SECONDS);
            setPhase(Phase.READY);
            return;
        }
        renderTimer(0);
        setPhase(Phase.DONE);
    };

    const startTimer = () => {
        const durationMs = WORD_REVEAL_SECONDS * 1000;
        const startedAt = performance.now();
        let lastTick = -1;
        let lastSeconds = WORD_REVEAL_SECONDS;

        const update = () => {
            const elapsed = Math.min(performance.now() - startedAt, durationMs);
            const remainingMs = durationMs - elapsed;
            const seconds = Math.ceil(remainingMs / 1000);
            const tick = Math.floor(elapsed / 1000);

            el.progress.value = remainingMs / 1000;
            if (seconds !== lastSeconds) {
                lastSeconds = seconds;
                renderTimer(seconds);
            }
            if (remainingMs > 0 && tick !== lastTick) {
                lastTick = tick;
                sounds.wordTick();
            }
        };

        update();
        state.intervalId = setInterval(update, 50);
        state.timeoutId = setTimeout(onTimerEnd, Math.max(0, durationMs - (performance.now() - startedAt)));
    };

    const startWaitingTimer = () => {
        if (!isWaitingForTap()) {
            return;
        }
        audio.prepare();
        keepScreenAwake();
        state.phase = Phase.TIMING;
        render();
        startTimer();
    };

    el.actionButton.addEventListener('click', () => {
        switch (state.phase) {
            case Phase.JUDGE: setPhase(Phase.JUDGE_VIEWING); break;
            case Phase.JUDGE_VIEWING: setPhase(Phase.READY); break;
            case Phase.DONE: goHome(); break;
        }
    });
    byId('backButton').addEventListener('click', goHome);

    // While waiting, a tap anywhere (except on a button) or Enter/Space starts the reveal.
    document.addEventListener('click', (event) => {
        if (event.target instanceof Element && !event.target.closest('button')) {
            startWaitingTimer();
        }
    });
    document.addEventListener('keydown', (event) => {
        if (isWaitingForTap() && !event.isComposing && !event.repeat &&
            (event.key === 'Enter' || event.key === ' ') &&
            event.target instanceof Element && !event.target.closest('button')) {
            event.preventDefault();
            startWaitingTimer();
        }
    });

    registerScreen('word', {
        element: el.view,
        title: 'Parola a tempo — Insider',
        focusTarget: el.heading,
        launcher: byId('startButton'),
        onEnter() {
            audio.setStatusElement(el.audioStatus);
            el.audioStatus.hidden = true;
            state.rounds = settings.teams ? TEAMS.map((team) => team.name) : [null];
            state.roundIndex = 0;
            renderTimer(WORD_REVEAL_SECONDS);
            state.phase = loadRandomWord() ? Phase.JUDGE : Phase.ERROR;
            render();
        },
        onLeave: stopTimer
    });
}
