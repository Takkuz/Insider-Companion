import { audio, sounds } from '../services/audio.js';
import { settings } from '../services/settings.js';
import { allowScreenSleep, keepScreenAwake } from '../services/wakeLock.js';
import { byId } from '../utils/dom.js';
import { describeRemaining, formatClock } from '../utils/format.js';
import { goHome, registerScreen } from '../ui/navigation.js';

/**
 * Classic flow:  GUESS → DISCUSSION → MAJORITY → REVEAL (→ VOTE_PENDING) → finished.
 * Team flow:     GUESS → DISCUSSION → TEAM_REVEAL (→ COUNTER_DISCUSSION) → finished.
 */
const Phase = Object.freeze({
    GUESS: 'guess',
    DISCUSSION: 'discussion',
    TEAM_REVEAL: 'teamReveal',
    COUNTER_DISCUSSION: 'counterDiscussion',
    MAJORITY: 'majority',
    REVEAL: 'reveal',
    VOTE_PENDING: 'votePending'
});

const TICK_INTERVAL_MS = 100;

/** Discussion timer screen, including the guided end-of-round verdict. */
export function initCountdownScreen() {
    const el = {
        view: byId('countdownView'),
        heading: byId('countdownHeading'),
        chip: byId('countdownChip'),
        time: byId('countdownTime'),
        progress: byId('countdownProgress'),
        status: byId('countdownStatus'),
        actionButton: byId('countdownActionButton'),
        phase: byId('countdownPhase'),
        decisionActions: byId('decisionActions'),
        yesButton: byId('decisionYesButton'),
        noButton: byId('decisionNoButton')
    };

    const state = {
        phase: Phase.GUESS,
        running: false,
        finished: false,
        /** Seconds left when the current running segment started. */
        remaining: 0,
        segmentStart: 0,
        duration: 0,
        majorityAccused: false,
        intervalId: 0
    };

    const insiderSideWins = () => (settings.follower ? "Vincono l'Infiltrato e il Gregario!" : "Vince l'Infiltrato!");

    /** @param {number} seconds Whole seconds. */
    const renderTime = (seconds) => {
        el.time.textContent = formatClock(seconds);
        el.progress.value = seconds;
        el.progress.setAttribute('aria-valuetext', describeRemaining(seconds));
    };

    const setMessage = (message) => {
        el.phase.textContent = message;
    };

    /** Shows the yes/no buttons in place of the main action button. */
    const askDecision = (message) => {
        el.view.classList.add('countdown-deciding');
        el.actionButton.hidden = true;
        el.decisionActions.hidden = false;
        setMessage(message);
        el.yesButton.focus();
    };

    const showActionButton = (label) => {
        el.decisionActions.hidden = true;
        el.actionButton.textContent = label;
        el.actionButton.hidden = false;
        el.actionButton.focus();
    };

    /** Final state: the action button now leads back home. */
    const finish = (message) => {
        state.finished = true;
        el.view.classList.add('countdown-finished');
        setMessage(message);
        el.actionButton.textContent = 'Torna alla home';
    };

    const finishWithVerdict = (message) => {
        el.decisionActions.hidden = true;
        el.actionButton.hidden = false;
        finish(message);
        el.actionButton.focus();
    };

    const clearTicker = () => {
        clearInterval(state.intervalId);
        state.running = false;
        allowScreenSleep();
    };

    // In team mode the first discussion ends with a verdict that decides whether the counter-discussion happens.
    const endTeamDiscussion = (timedOut) => {
        const prefix = timedOut ? 'Tempo scaduto! ' : '';
        el.view.classList.add('countdown-deciding');
        if (state.phase === Phase.DISCUSSION) {
            state.phase = Phase.TEAM_REVEAL;
            askDecision(`${prefix}Al via del Giudice i giocatori della Squadra Sbagliata indicano chi accusano di essere l'Infiltrato della Squadra Corretta. L'accusato rivela il suo ruolo: è l'Infiltrato?`);
        } else {
            finish(`${prefix}Al via del Giudice i giocatori della Squadra Corretta indicano chi accusano di essere l'Infiltrato della Squadra Sbagliata. L'accusato rivela il suo ruolo. Se è l'Infiltrato vincono il Giudice e la Squadra Corretta, se non lo è vince la Squadra Sbagliata.`);
        }
    };

    // In classic mode the discussion ends with a guided decision instead of a pause.
    const startMajorityDecision = (timedOut) => {
        state.phase = Phase.MAJORITY;
        askDecision(`${timedOut ? 'Tempo scaduto! ' : ''}Tranne l'accusato, alzino la mano tutti quelli che pensano che chi ha indovinato la parola sia l'Infiltrato. La maggioranza ha alzato la mano?`);
    };

    const endDiscussion = (timedOut) => {
        if (settings.teams) {
            endTeamDiscussion(timedOut);
        } else {
            startMajorityDecision(timedOut);
        }
    };

    const startCounterDiscussion = () => {
        el.view.classList.remove('countdown-deciding');
        state.phase = Phase.COUNTER_DISCUSSION;
        state.remaining = state.duration;
        renderTime(state.remaining);
        setMessage("I giocatori della Squadra Corretta e il Giudice possono ancora vincere. Devono capire chi sia l'Infiltrato della Squadra Sbagliata.");
        showActionButton('Avvia');
    };

    /** @param {boolean} yes */
    const answerDecision = (yes) => {
        switch (state.phase) {
            case Phase.TEAM_REVEAL:
                if (yes) {
                    startCounterDiscussion();
                } else {
                    finishWithVerdict('I giocatori della Squadra Corretta hanno vinto!');
                }
                return;

            case Phase.MAJORITY:
                state.majorityAccused = yes;
                state.phase = Phase.REVEAL;
                setMessage("Chi ha indovinato la parola rivela il suo ruolo. Era l'Infiltrato?");
                el.yesButton.focus();
                return;

            case Phase.REVEAL:
                if (yes) {
                    finishWithVerdict(state.majorityAccused ? 'Vincono i Cittadini e il Giudice!' : insiderSideWins());
                } else if (state.majorityAccused) {
                    finishWithVerdict(settings.follower
                        ? "Vincono il giocatore che ha indovinato la parola, l'Infiltrato e il Gregario!"
                        : "Vincono il giocatore che ha indovinato la parola e l'Infiltrato!");
                } else {
                    state.phase = Phase.VOTE_PENDING;
                    setMessage("Chi ha indovinato la parola non è l'Infiltrato. Premete Vota.");
                    showActionButton('Vota');
                }
                return;
        }
    };

    const showVote = () => {
        const loss = settings.follower ? "vincono l'Infiltrato e il Gregario" : "vince l'Infiltrato";
        finish(`Al via del Giudice tutti i giocatori puntano il dito verso chi pensano sia l'Infiltrato. In caso di parità sceglie il Giudice. Se l'Infiltrato viene indovinato vincono il Giudice e i Cittadini, altrimenti ${loss}.`);
    };

    const onTimeUp = () => {
        clearTicker();
        sounds.countdownEnd();
        if (state.phase === Phase.GUESS) {
            finish('Tempo scaduto! La parola non è stata indovinata.');
        } else {
            endDiscussion(true);
        }
    };

    const runningMessage = () => {
        if (state.phase === Phase.GUESS) {
            return 'Fate domande al Giudice per indovinare la parola. Premete Ferma quando la indovinate.';
        }
        if (!settings.teams) {
            return "Tutti discutono per decidere se chi ha indovinato la parola sia l'Infiltrato.";
        }
        return state.phase === Phase.DISCUSSION
            ? "La Squadra Sbagliata e il Giudice discutono su chi sia l'Infiltrato della Squadra Corretta."
            : "Il Giudice e i giocatori della Squadra Corretta discutono per capire chi sia l'Infiltrato della Squadra Sbagliata.";
    };

    const start = () => {
        let lastSeconds = Math.ceil(state.remaining);
        state.segmentStart = performance.now();

        // Time is derived from performance.now() so throttled background tabs stay accurate.
        const update = () => {
            const elapsed = (performance.now() - state.segmentStart) / 1000;
            const value = Math.max(0, state.remaining - elapsed);
            const seconds = Math.ceil(value);
            el.progress.value = value;
            if (seconds === lastSeconds) {
                return;
            }

            // Only the latest crossed boundary sounds, so throttled background tabs don't play a burst.
            lastSeconds = seconds;
            renderTime(seconds);
            if (seconds === 0) {
                state.remaining = 0;
                onTimeUp();
            } else if (seconds <= 10) {
                sounds.finalSecond();
            } else if (seconds % 60 === 0) {
                sounds.minute();
            }
        };

        clearInterval(state.intervalId);
        state.running = true;
        el.actionButton.textContent = 'Ferma';
        setMessage(runningMessage());
        if (lastSeconds === 0) {
            onTimeUp();
            return;
        }
        state.intervalId = setInterval(update, TICK_INTERVAL_MS);
    };

    const stop = () => {
        clearTicker();
        if (state.phase !== Phase.GUESS) {
            endDiscussion(false);
            return;
        }

        // Word guessed: the discussion phase starts with a fresh full-length timer.
        state.phase = Phase.DISCUSSION;
        state.remaining = state.duration;
        setMessage(settings.teams
            ? "Parola indovinata! La squadra che ha indovinato la parola sarà la Squadra Corretta e l'altra sarà la Squadra Sbagliata. Premete Avvia: la Squadra Sbagliata e il Giudice discutono su chi sia l'Infiltrato della Squadra Corretta."
            : "Parola indovinata! Premete Avvia per discutere se chi ha indovinato la parola sia l'Infiltrato.");
        renderTime(state.remaining);
        el.actionButton.textContent = 'Avvia';
    };

    const reset = () => {
        clearTicker();
        state.duration = settings.discussionSeconds;
        state.remaining = state.duration;
        state.phase = Phase.GUESS;
        state.finished = false;
        state.majorityAccused = false;

        const minutes = state.duration / 60;
        el.progress.max = state.duration;
        el.chip.textContent = `${minutes} min`;
        el.decisionActions.hidden = true;
        el.actionButton.hidden = false;
        el.actionButton.textContent = 'Avvia';
        el.status.hidden = true;
        el.status.textContent = '';
        el.view.classList.remove('countdown-finished', 'countdown-deciding');
        setMessage(`Premete Avvia per iniziare: avete ${minutes} minuti per indovinare la parola.`);
        renderTime(state.remaining);
    };

    el.actionButton.addEventListener('click', () => {
        if (state.running) {
            stop();
        } else if (state.finished) {
            goHome();
        } else if (state.phase === Phase.VOTE_PENDING) {
            showVote();
        } else {
            audio.prepare();
            keepScreenAwake();
            start();
        }
    });
    el.yesButton.addEventListener('click', () => answerDecision(true));
    el.noButton.addEventListener('click', () => answerDecision(false));
    byId('countdownBackButton').addEventListener('click', goHome);

    registerScreen('countdown', {
        element: el.view,
        title: 'Timer — Insider',
        focusTarget: el.heading,
        launcher: byId('countdownButton'),
        onEnter() {
            audio.setStatusElement(el.status);
            reset();
        },
        onLeave: clearTicker
    });
}
