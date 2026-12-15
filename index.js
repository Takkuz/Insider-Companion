function applyTheme() {
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        document.body.classList.add('dark-theme');
    } else {
        document.body.classList.remove('dark-theme');
    }
}

applyTheme();

if (window.matchMedia) {
    const themePreference = window.matchMedia('(prefers-color-scheme: dark)');
    const handleThemeChange = (event) => {
        document.body.classList.toggle('dark-theme', event.matches);
    };

    if (typeof themePreference.addEventListener === 'function') {
        themePreference.addEventListener('change', handleThemeChange);
    } else if (typeof themePreference.addListener === 'function') {
        themePreference.addListener(handleThemeChange);
    }
}

const homeView = document.getElementById('homeView');
const gameView = document.getElementById('gameView');
const startButton = document.getElementById('startButton');
const progress = document.getElementById('timerProgress');
const secondsDisplay = document.getElementById('timerSeconds');
const audioStatus = document.getElementById('audioStatus');
const countdownView = document.getElementById('countdownView');
const countdownButton = document.getElementById('countdownButton');
const countdownTime = document.getElementById('countdownTime');
const countdownProgress = document.getElementById('countdownProgress');
const countdownStatus = document.getElementById('countdownStatus');
const countdownActionButton = document.getElementById('countdownActionButton');
const countdownPhase = document.getElementById('countdownPhase');
const charactersView = document.getElementById('charactersView');
const charactersButton = document.getElementById('charactersButton');
const playerCount = document.getElementById('playerCount');
const decreasePlayers = document.getElementById('decreasePlayers');
const increasePlayers = document.getElementById('increasePlayers');
const assignRolesButton = document.getElementById('assignRolesButton');
const playerStatus = document.getElementById('playerStatus');
const roleDisplay = document.getElementById('roleDisplay');
const roleDescription = document.getElementById('roleDescription');
const revealRoleButton = document.getElementById('revealRoleButton');
const roleTeam = document.getElementById('roleTeam');
const roleCard = document.getElementById('roleCard');
const playerHint = document.getElementById('playerHint');
const wordTeam = document.getElementById('wordTeam');
const wordCard = document.getElementById('wordCard');
const gameInstruction = document.getElementById('gameInstruction');
const wordActionButton = document.getElementById('wordActionButton');
const countdownChip = document.getElementById('countdownChip');
const decisionActions = document.getElementById('decisionActions');
const simpleModeToggle = document.getElementById('simpleModeToggle');
const followerToggle = document.getElementById('followerToggle');
const teamModeToggle = document.getElementById('teamModeToggle');
const restrictionsView = document.getElementById('restrictionsView');
const restrictionsButton = document.getElementById('restrictionsButton');
const restrictions = [
    { name: 'Come si usa', rule: 'Non è possibile fare domande su come si usa', example: 'Ad esempio: Puoi suonarlo? Puoi cavalcarlo?' },
    { name: 'Materiale', rule: 'Non è possibile fare domande sulla composizione', example: 'Ad esempio: Si fabbrica dagli alberi? È morbido?' },
    { name: 'Aspetto', rule: "Non è possibile fare domande sull'aspetto", example: 'Ad esempio: Si vede? È bianco?' },
    { name: 'Numeri', rule: 'Non è possibile fare domande che contengono numeri', example: 'Ad esempio: Una persona può farlo? È vecchio di 100 anni?' },
    { name: 'Giudice', rule: 'Non è possibile fare domande che riguardano il Giudice', example: "Ad esempio: Lo possiedi? L'hai mai visto?" }
];
const teamNames = ['Squadra Bianca', 'Squadra Nera'];
const roleDescriptions = {
    Cittadino: "devi indovinare chi è l'Infiltrato",
    Giudice: 'dichiarati al gruppo',
    Infiltrato: 'aiuta i cittadini senza farti scoprire',
    Gregario: "aiuta di nascosto l'Infiltrato: vincete insieme se non viene scoperto"
};
const settingsKey = 'insider-settings';
const settings = loadSettings();
// The Gregario can't be used in team mode.
if (settings.teams) {
    settings.follower = false;
}

function loadSettings() {
    const defaults = { simple: false, follower: false, teams: false };
    try {
        const saved = JSON.parse(localStorage.getItem(settingsKey));
        if (saved && typeof saved === 'object') {
            Object.keys(defaults).forEach((key) => {
                if (typeof saved[key] === 'boolean') {
                    defaults[key] = saved[key];
                }
            });
        }
    } catch (error) {
        console.warn('Impossibile leggere le impostazioni salvate:', error);
    }
    return defaults;
}

function saveSettings() {
    try {
        localStorage.setItem(settingsKey, JSON.stringify(settings));
    } catch (error) {
        console.warn('Impossibile salvare le impostazioni:', error);
    }
}

function playerLimits() {
    if (settings.teams) {
        return { min: 7, max: 11 };
    }
    return { min: settings.follower ? 6 : 4, max: 8 };
}

let numberOfPlayers = playerLimits().min;
let assignedRoles = [];
let currentPlayer = 0;
let roleVisible = false;
let waitingForTimer = false;
let audioContext;
let timerInterval;
let timerTimeout;
let countdownInterval;
let countdownRunning = false;
let countdownValue = 0;
let countdownPhaseName = 'guess';
let countdownSegmentStart = 0;
let activeAudioStatus = audioStatus;
let countdownDuration = 3 * 60;
let majorityAccused = false;
let wordRounds = [null];
let wordRoundIndex = 0;
let wakeLock = null;
let wakeLockWanted = false;

async function requestWakeLock() {
    if (!wakeLockWanted || wakeLock || !('wakeLock' in navigator) || document.visibilityState !== 'visible') {
        return;
    }

    try {
        const sentinel = await navigator.wakeLock.request('screen');
        if (!wakeLockWanted) {
            sentinel.release();
            return;
        }
        wakeLock = sentinel;
        wakeLock.addEventListener('release', () => {
            if (wakeLock === sentinel) {
                wakeLock = null;
            }
        });
    } catch (error) {
        console.warn('Impossibile impedire la sospensione dello schermo:', error);
    }
}

function keepScreenAwake() {
    wakeLockWanted = true;
    requestWakeLock();
}

function allowScreenSleep() {
    wakeLockWanted = false;
    if (wakeLock) {
        const sentinel = wakeLock;
        wakeLock = null;
        sentinel.release().catch(() => {});
    }
}

// The browser releases the lock when the page is hidden, so request it again on return.
document.addEventListener('visibilitychange', requestWakeLock);

function showAudioUnavailable(message) {
    activeAudioStatus.textContent = message;
    activeAudioStatus.hidden = false;
}

function updateAudioStatus() {
    if (audioContext.state === 'running') {
        activeAudioStatus.hidden = true;
    } else if (audioContext.state === 'closed') {
        showAudioUnavailable('Audio non disponibile.');
    } else {
        showAudioUnavailable('Il browser ha bloccato o interrotto l’audio.');
    }
}

function prepareAudio() {
    const AudioContext = window.AudioContext || window.webkitAudioContext;

    if (!AudioContext) {
        console.error('Audio non supportato dal browser.');
        showAudioUnavailable('Audio non supportato dal browser.');
        return;
    }

    if (!audioContext || audioContext.state === 'closed') {
        try {
            audioContext = new AudioContext();
            audioContext.addEventListener('statechange', updateAudioStatus);
        } catch (error) {
            console.error('Errore nell’inizializzazione dell’audio:', error);
            showAudioUnavailable('Audio non disponibile.');
            return;
        }
    }

    if (audioContext.state === 'running') {
        updateAudioStatus();
    } else {
        // Wait for resume() before reporting, otherwise the warning flashes while audio starts.
        resumeAudio();
    }
}

function resumeAudio() {
    audioContext.resume().then(updateAudioStatus).catch((error) => {
        console.error('Errore nell’attivazione dell’audio:', error);
        showAudioUnavailable('Impossibile attivare l’audio.');
    });
}

function playTone(frequency, duration, volume, delay = 0) {
    if (!audioContext || audioContext.state !== 'running') {
        return;
    }

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const now = audioContext.currentTime + delay;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + duration);
}

function showHome() {
    const fromCharacters = !charactersView.hidden;
    const fromCountdown = !countdownView.hidden;
    const fromRestrictions = !restrictionsView.hidden;
    waitingForTimer = false;
    window.clearInterval(timerInterval);
    window.clearTimeout(timerTimeout);
    window.clearInterval(countdownInterval);
    countdownRunning = false;
    allowScreenSleep();
    gameView.hidden = true;
    charactersView.hidden = true;
    countdownView.hidden = true;
    restrictionsView.hidden = true;
    resetRoles();
    homeView.hidden = false;
    document.body.classList.remove('game-active');
    document.title = 'Insider — Gioco di gruppo';
    if (fromCharacters) {
        charactersButton.focus();
    } else if (fromCountdown) {
        countdownButton.focus();
    } else if (fromRestrictions) {
        restrictionsButton.focus();
    } else {
        startButton.focus();
    }
}

function loadRandomWord() {
    const display = document.getElementById('wordDisplay');
    const opposite = document.getElementById('wordOpposite');
    opposite.textContent = '';

    if (typeof wordList === 'undefined' || !Array.isArray(wordList) ||
        !wordList.every((word) => typeof word === 'string' && word.trim())) {
        console.error('Errore nel caricamento delle parole: lista mancante o non valida');
        display.textContent = 'Errore nel caricamento';
        return false;
    }

    if (wordList.length === 0) {
        display.textContent = 'Nessuna parola disponibile';
        return false;
    }

    const word = wordList[Math.floor(Math.random() * wordList.length)];
    display.textContent = word;
    opposite.textContent = word;
    return true;
}

let wordPhase = 'judge';

// judge → judgeViewing → ready → timing, repeating ready → timing for each team, then done.
function renderWordPhase() {
    const team = wordRounds[wordRoundIndex];
    const judgePhase = wordPhase === 'judge' || wordPhase === 'judgeViewing';
    const instructions = {
        judge: 'Passate il telefono al Giudice: solo lui deve vedere la parola.',
        judgeViewing: 'Memorizza la parola, poi nascondila.',
        ready: team
            ? `Tocca la schermata per mostrare la parola all'Infiltrato della ${team} e avviare il conto alla rovescia`
            : 'Tocca la schermata per mostrare la parola e avviare il conto alla rovescia',
        timing: 'La parola sparirà al termine del tempo.',
        done: 'Tempo scaduto.'
    };
    const buttonLabels = {
        judge: 'Sono il giudice',
        judgeViewing: 'Nascondi parola',
        done: 'Torna alla home'
    };

    document.getElementById('gameHeading').textContent = team && !judgePhase
        ? `Parola a tempo — ${team}`
        : 'Parola a tempo';
    wordCard.hidden = !(wordPhase === 'judgeViewing' || wordPhase === 'timing');
    wordTeam.textContent = wordPhase === 'done' ? 'Parola nascosta' : team || '';
    wordTeam.hidden = wordPhase !== 'done' && (judgePhase || !team);
    gameInstruction.textContent = instructions[wordPhase];
    wordActionButton.hidden = !buttonLabels[wordPhase];
    wordActionButton.textContent = buttonLabels[wordPhase] || '';
    waitingForTimer = wordPhase === 'ready';
}

function setWordPhase(phase) {
    wordPhase = phase;
    renderWordPhase();
    if (wordActionButton.hidden) {
        document.getElementById('gameHeading').focus();
    } else {
        wordActionButton.focus();
    }
}

function resetWordTimer() {
    progress.value = 10;
    progress.setAttribute('aria-valuetext', '10 secondi rimanenti');
    secondsDisplay.textContent = '10';
}

function prepareWordRound() {
    resetWordTimer();
    document.getElementById('gameHeading').textContent = 'Parola a tempo';
    if (!loadRandomWord()) {
        waitingForTimer = false;
        wordCard.hidden = false;
        wordTeam.hidden = true;
        gameInstruction.textContent = '';
        wordActionButton.hidden = true;
        return;
    }
    wordPhase = 'judge';
    renderWordPhase();
}

function startTimer() {
    const duration = 10000;
    const startedAt = performance.now();
    let lastTick = -1;
    let lastSeconds = 10;

    function updateTimer() {
        const elapsed = Math.min(performance.now() - startedAt, duration);
        const remaining = duration - elapsed;
        const seconds = Math.ceil(remaining / 1000);
        const tick = Math.floor(elapsed / 1000);

        progress.value = remaining / 1000;
        if (seconds !== lastSeconds) {
            secondsDisplay.textContent = seconds;
            progress.setAttribute('aria-valuetext', `${seconds} secondi rimanenti`);
            lastSeconds = seconds;
        }

        if (remaining > 0 && tick !== lastTick) {
            lastTick = tick;
            playTone(880, 0.08, 0.06);
        }
    }

    updateTimer();
    timerInterval = window.setInterval(updateTimer, 50);
    timerTimeout = window.setTimeout(() => {
        playTone(440, 0.6, 0.2);
        window.clearInterval(timerInterval);
        allowScreenSleep();
        // In team mode the same word is then shown to the next team's Infiltrato.
        if (wordRoundIndex < wordRounds.length - 1) {
            wordRoundIndex++;
            resetWordTimer();
            setWordPhase('ready');
            return;
        }
        progress.value = 0;
        progress.setAttribute('aria-valuetext', '0 secondi rimanenti');
        secondsDisplay.textContent = '0';
        setWordPhase('done');
    }, Math.max(0, duration - (performance.now() - startedAt)));
}

startButton.addEventListener('click', () => {
    activeAudioStatus = audioStatus;
    audioStatus.hidden = true;
    homeView.hidden = true;
    gameView.hidden = false;
    document.body.classList.add('game-active');
    document.title = 'Parola a tempo — Insider';
    wordRounds = settings.teams ? teamNames : [null];
    wordRoundIndex = 0;
    prepareWordRound();
    document.getElementById('gameHeading').focus();
});

wordActionButton.addEventListener('click', () => {
    if (wordPhase === 'judge') {
        setWordPhase('judgeViewing');
    } else if (wordPhase === 'judgeViewing') {
        setWordPhase('ready');
    } else if (wordPhase === 'done') {
        showHome();
    }
});

document.getElementById('backButton').addEventListener('click', showHome);

function formatCountdown(seconds) {
    const minutes = Math.floor(seconds / 60);
    return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}

function describeCountdown(seconds) {
    const minutes = Math.floor(seconds / 60);
    const rest = seconds % 60;
    const parts = [];
    if (minutes) {
        parts.push(minutes === 1 ? '1 minuto' : `${minutes} minuti`);
    }
    if (rest || !minutes) {
        parts.push(rest === 1 ? '1 secondo' : `${rest} secondi`);
    }
    const total = parts.join(' e ');
    return seconds === 1 || seconds === 60 ? `${total} rimanente` : `${total} rimanenti`;
}

function playMinuteSound() {
    playTone(660, 0.18, 0.15);
    playTone(880, 0.25, 0.15, 0.2);
}

function playFinalSecondsSound() {
    playTone(1000, 0.08, 0.08);
}

function playCountdownEndSound() {
    [523, 659, 784, 1047].forEach((frequency, index) => {
        playTone(frequency, index === 3 ? 0.9 : 0.22, 0.2, index * 0.22);
    });
}

function renderCountdown(seconds) {
    countdownTime.textContent = formatCountdown(seconds);
    countdownProgress.value = seconds;
    countdownProgress.setAttribute('aria-valuetext', describeCountdown(seconds));
}

function currentCountdownValue() {
    const elapsed = (performance.now() - countdownSegmentStart) / 1000;
    return Math.max(0, countdownValue - elapsed);
}

function endCountdown(message) {
    countdownView.classList.add('countdown-finished');
    countdownPhase.textContent = message;
    countdownActionButton.textContent = 'Torna alla home';
}

// In team mode the first discussion ends with a verdict that decides whether the counter-discussion happens.
function endTeamDiscussion(timedOut) {
    const prefix = timedOut ? 'Tempo scaduto! ' : '';
    countdownView.classList.add('countdown-deciding');
    if (countdownPhaseName === 'discussion') {
        countdownPhaseName = 'teamReveal';
        countdownActionButton.hidden = true;
        decisionActions.hidden = false;
        countdownPhase.textContent = `${prefix}Al via del Giudice i giocatori della Squadra Sbagliata indicano chi accusano di essere l'Infiltrato della Squadra Corretta. L'accusato rivela il suo ruolo: è l'Infiltrato?`;
        document.getElementById('decisionYesButton').focus();
    } else {
        endCountdown(`${prefix}Al via del Giudice i giocatori della Squadra Corretta indicano chi accusano di essere l'Infiltrato della Squadra Sbagliata. L'accusato rivela il suo ruolo. Se è l'Infiltrato vincono il Giudice e la Squadra Corretta, se non lo è vince la Squadra Sbagliata.`);
    }
}

function startCounterDiscussion() {
    countdownView.classList.remove('countdown-deciding');
    decisionActions.hidden = true;
    countdownPhaseName = 'counterDiscussion';
    countdownValue = countdownDuration;
    renderCountdown(countdownValue);
    countdownActionButton.textContent = 'Avvia';
    countdownActionButton.hidden = false;
    countdownPhase.textContent = "I giocatori della Squadra Corretta e il Giudice possono ancora vincere. Devono capire chi sia l'Infiltrato della Squadra Sbagliata.";
    countdownActionButton.focus();
}

// In classic mode the discussion ends with a guided decision instead of a pause.
function startDecision(timedOut) {
    countdownView.classList.add('countdown-deciding');
    countdownPhaseName = 'majority';
    countdownActionButton.hidden = true;
    decisionActions.hidden = false;
    countdownPhase.textContent = `${timedOut ? 'Tempo scaduto! ' : ''}Tranne l'accusato, alzino la mano tutti quelli che pensano che chi ha indovinato la parola sia l'Infiltrato. La maggioranza ha alzato la mano?`;
    document.getElementById('decisionYesButton').focus();
}

function insiderSideWinMessage() {
    return settings.follower ? "Vincono l'Infiltrato e il Gregario!" : "Vince l'Infiltrato!";
}

function finishDecision(message) {
    decisionActions.hidden = true;
    countdownActionButton.hidden = false;
    endCountdown(message);
    countdownActionButton.focus();
}

function answerDecision(yes) {
    if (countdownPhaseName === 'teamReveal') {
        if (yes) {
            startCounterDiscussion();
        } else {
            finishDecision('I giocatori della Squadra Corretta hanno vinto!');
        }
        return;
    }

    if (countdownPhaseName === 'majority') {
        majorityAccused = yes;
        countdownPhaseName = 'reveal';
        countdownPhase.textContent = "Chi ha indovinato la parola rivela il suo ruolo. Era l'Infiltrato?";
        document.getElementById('decisionYesButton').focus();
        return;
    }

    if (yes) {
        finishDecision(majorityAccused ? 'Vincono i Cittadini e il Giudice!' : insiderSideWinMessage());
    } else if (majorityAccused) {
        finishDecision(settings.follower
            ? "Vincono il giocatore che ha indovinato la parola, l'Infiltrato e il Gregario!"
            : "Vincono il giocatore che ha indovinato la parola e l'Infiltrato!");
    } else {
        countdownPhaseName = 'votePending';
        decisionActions.hidden = true;
        countdownPhase.textContent = "Chi ha indovinato la parola non è l'Infiltrato. Premete Vota.";
        countdownActionButton.textContent = 'Vota';
        countdownActionButton.hidden = false;
        countdownActionButton.focus();
    }
}

function showVote() {
    const loss = settings.follower ? "vincono l'Infiltrato e il Gregario" : "vince l'Infiltrato";
    endCountdown(`Al via del Giudice tutti i giocatori puntano il dito verso chi pensano sia l'Infiltrato. In caso di parità sceglie il Giudice. Se l'Infiltrato viene indovinato vincono il Giudice e i Cittadini, altrimenti ${loss}.`);
}

function finishCountdown() {
    window.clearInterval(countdownInterval);
    countdownRunning = false;
    allowScreenSleep();
    playCountdownEndSound();
    if (countdownPhaseName === 'guess') {
        endCountdown('Tempo scaduto! La parola non è stata indovinata.');
    } else if (settings.teams) {
        endTeamDiscussion(true);
    } else {
        startDecision(true);
    }
}

function startCountdown() {
    let lastSeconds = Math.ceil(countdownValue);
    countdownSegmentStart = performance.now();

    function updateCountdown() {
        const value = currentCountdownValue();
        const seconds = Math.ceil(value);
        countdownProgress.value = value;

        if (seconds === lastSeconds) {
            return;
        }

        // Only the latest crossed boundary sounds, so throttled background tabs don't play a burst.
        lastSeconds = seconds;
        renderCountdown(seconds);

        if (seconds === 0) {
            countdownValue = 0;
            finishCountdown();
        } else if (seconds <= 10) {
            playFinalSecondsSound();
        } else if (seconds % 60 === 0) {
            playMinuteSound();
        }
    }

    window.clearInterval(countdownInterval);
    countdownRunning = true;
    countdownActionButton.textContent = 'Ferma';
    if (countdownPhaseName === 'guess') {
        countdownPhase.textContent = 'Fate domande al Giudice per indovinare la parola. Premete Ferma quando la indovinate.';
    } else if (!settings.teams) {
        countdownPhase.textContent = "Tutti discutono per decidere se chi ha indovinato la parola sia l'Infiltrato.";
    } else if (countdownPhaseName === 'discussion') {
        countdownPhase.textContent = "La Squadra Sbagliata e il Giudice discutono su chi sia l'Infiltrato della Squadra Corretta.";
    } else {
        countdownPhase.textContent = "Il Giudice e i giocatori della Squadra Corretta discutono per capire chi sia l'Infiltrato della Squadra Sbagliata.";
    }
    if (Math.ceil(countdownValue) === 0) {
        finishCountdown();
        return;
    }
    countdownInterval = window.setInterval(updateCountdown, 100);
}

function stopCountdown() {
    window.clearInterval(countdownInterval);
    countdownRunning = false;
    allowScreenSleep();
    if (countdownPhaseName === 'guess') {
        // Word guessed: the discussion phase starts with a fresh full-length timer.
        countdownPhaseName = 'discussion';
        countdownValue = countdownDuration;
        countdownPhase.textContent = settings.teams
            ? "Parola indovinata! La squadra che ha indovinato la parola sarà la Squadra Corretta e l'altra sarà la Squadra Sbagliata. Premete Avvia: la Squadra Sbagliata e il Giudice discutono su chi sia l'Infiltrato della Squadra Corretta."
            : "Parola indovinata! Premete Avvia per discutere se chi ha indovinato la parola sia l'Infiltrato.";
    } else if (settings.teams) {
        endTeamDiscussion(false);
        return;
    } else {
        startDecision(false);
        return;
    }
    renderCountdown(countdownValue);
    countdownActionButton.textContent = 'Avvia';
}

function resetCountdown() {
    window.clearInterval(countdownInterval);
    countdownRunning = false;
    allowScreenSleep();
    countdownDuration = (settings.simple ? 5 : 3) * 60;
    countdownProgress.max = countdownDuration;
    countdownChip.textContent = `${countdownDuration / 60} min`;
    countdownValue = countdownDuration;
    countdownPhaseName = 'guess';
    decisionActions.hidden = true;
    countdownActionButton.hidden = false;
    majorityAccused = false;
    countdownStatus.hidden = true;
    countdownStatus.textContent = '';
    countdownView.classList.remove('countdown-finished', 'countdown-deciding');
    countdownActionButton.textContent = 'Avvia';
    countdownPhase.textContent = `Premete Avvia per iniziare: avete ${countdownDuration / 60} minuti per indovinare la parola.`;
    renderCountdown(countdownValue);
}

countdownButton.addEventListener('click', () => {
    activeAudioStatus = countdownStatus;
    resetCountdown();
    homeView.hidden = true;
    countdownView.hidden = false;
    document.body.classList.add('game-active');
    document.title = 'Timer — Insider';
    document.getElementById('countdownHeading').focus();
});

document.getElementById('countdownBackButton').addEventListener('click', showHome);
document.getElementById('decisionYesButton').addEventListener('click', () => answerDecision(true));
document.getElementById('decisionNoButton').addEventListener('click', () => answerDecision(false));
countdownActionButton.addEventListener('click', () => {
    if (countdownRunning) {
        stopCountdown();
        return;
    }

    if (countdownView.classList.contains('countdown-finished')) {
        showHome();
        return;
    }

    if (countdownPhaseName === 'votePending') {
        showVote();
        return;
    }

    prepareAudio();
    keepScreenAwake();
    startCountdown();
});

function updatePlayerCountControls() {
    const { min, max } = playerLimits();
    numberOfPlayers = Math.min(max, Math.max(min, numberOfPlayers));
    playerCount.textContent = numberOfPlayers;
    playerHint.textContent = settings.teams
        ? `Da ${min} a ${max} persone: un Giudice e due squadre`
        : `Da ${min} a ${max} persone`;
    decreasePlayers.disabled = assignedRoles.length > 0 || numberOfPlayers <= min;
    increasePlayers.disabled = assignedRoles.length > 0 || numberOfPlayers >= max;
}

decreasePlayers.addEventListener('click', () => {
    numberOfPlayers--;
    updatePlayerCountControls();
});

increasePlayers.addEventListener('click', () => {
    numberOfPlayers++;
    updatePlayerCountControls();
});

function syncSettingsToggles() {
    simpleModeToggle.checked = settings.simple;
    followerToggle.checked = settings.follower;
    followerToggle.disabled = settings.teams;
    teamModeToggle.checked = settings.teams;
}

[
    [simpleModeToggle, 'simple'],
    [followerToggle, 'follower'],
    [teamModeToggle, 'teams']
].forEach(([toggle, key]) => {
    toggle.addEventListener('change', () => {
        settings[key] = toggle.checked;
        if (settings.teams) {
            settings.follower = false;
        }
        saveSettings();
        syncSettingsToggles();
        updatePlayerCountControls();
    });
});

syncSettingsToggles();
updatePlayerCountControls();

function resetRoles() {
    assignedRoles = [];
    currentPlayer = 0;
    roleVisible = false;
    roleDisplay.textContent = 'Ruolo nascosto';
    roleTeam.hidden = true;
    delete roleCard.dataset.team;
    roleDescription.textContent = '';
    roleDescription.hidden = true;
    updatePlayerCountControls();
    assignRolesButton.hidden = false;
    assignRolesButton.textContent = 'Avvia';
    revealRoleButton.hidden = true;
    revealRoleButton.textContent = 'Mostra il mio ruolo';
    playerStatus.textContent = '';
    playerStatus.hidden = true;
}

charactersButton.addEventListener('click', () => {
    resetRoles();
    homeView.hidden = true;
    charactersView.hidden = false;
    document.title = 'Ruoli segreti — Insider';
    document.getElementById('charactersHeading').focus();
});

document.getElementById('charactersBackButton').addEventListener('click', showHome);

restrictionsButton.addEventListener('click', () => {
    const restriction = restrictions[Math.floor(Math.random() * restrictions.length)];
    document.getElementById('restrictionName').textContent = restriction.name;
    document.getElementById('restrictionRule').textContent = restriction.rule;
    document.getElementById('restrictionExample').textContent = restriction.example;
    homeView.hidden = true;
    restrictionsView.hidden = false;
    document.title = 'Restrizioni — Insider';
    document.getElementById('restrictionsHeading').focus();
});

document.getElementById('restrictionsBackButton').addEventListener('click', showHome);

assignRolesButton.addEventListener('click', () => {
    if (settings.teams) {
        // A single Giudice serves both teams; the rest split as evenly as possible, extra player to the first team.
        const teamPlayers = numberOfPlayers - 1;
        assignedRoles = [{ role: 'Giudice', team: null }, ...teamNames.flatMap((team, index) => {
            const size = Math.ceil((teamPlayers - index) / teamNames.length);
            return ['Infiltrato', ...Array(size - 1).fill('Cittadino')].map((role) => ({ role, team }));
        })];
    } else {
        const roles = ['Giudice', 'Infiltrato'];
        if (settings.follower) {
            roles.push('Gregario');
        }
        while (roles.length < numberOfPlayers) {
            roles.push('Cittadino');
        }
        assignedRoles = roles.map((role) => ({ role, team: null }));
    }
    for (let i = assignedRoles.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [assignedRoles[i], assignedRoles[j]] = [assignedRoles[j], assignedRoles[i]];
    }

    currentPlayer = 0;
    roleVisible = false;
    roleDisplay.textContent = 'Ruolo nascosto';
    roleTeam.hidden = true;
    delete roleCard.dataset.team;
    roleDescription.textContent = '';
    roleDescription.hidden = true;
    updatePlayerCountControls();
    assignRolesButton.hidden = true;
    playerStatus.textContent = `Giocatore 1 di ${assignedRoles.length}: prendi il telefono.`;
    playerStatus.hidden = false;
    revealRoleButton.textContent = 'Mostra il mio ruolo';
    revealRoleButton.hidden = false;
    revealRoleButton.focus();
});

revealRoleButton.addEventListener('click', () => {
    if (!roleVisible) {
        const { role, team } = assignedRoles[currentPlayer];
        roleDisplay.textContent = role;
        roleTeam.textContent = team || '';
        roleTeam.hidden = !team;
        if (team) {
            roleCard.dataset.team = team === teamNames[0] ? 'white' : 'black';
        }
        roleDescription.textContent = team && role === 'Cittadino'
            ? roleDescriptions[role].replace("l'Infiltrato", "l'Infiltrato avversario")
            : roleDescriptions[role];
        roleDescription.hidden = false;
        roleVisible = true;
        revealRoleButton.textContent = currentPlayer === assignedRoles.length - 1
            ? 'Nascondi e termina'
            : 'Nascondi e passa';
        return;
    }

    roleDisplay.textContent = 'Ruolo nascosto';
    roleTeam.hidden = true;
    delete roleCard.dataset.team;
    roleDescription.textContent = '';
    roleDescription.hidden = true;
    roleVisible = false;
    currentPlayer++;

    if (currentPlayer === assignedRoles.length) {
        assignedRoles = [];
        playerStatus.textContent = 'Tutti i ruoli sono stati mostrati.';
        revealRoleButton.hidden = true;
        updatePlayerCountControls();
        assignRolesButton.textContent = 'Nuova partita';
        assignRolesButton.hidden = false;
        assignRolesButton.focus();
    } else {
        playerStatus.textContent = `Giocatore ${currentPlayer + 1} di ${assignedRoles.length}: prendi il telefono.`;
        revealRoleButton.textContent = 'Mostra il mio ruolo';
    }
});

function startWaitingTimer() {
    if (!waitingForTimer) {
        return;
    }

    prepareAudio();
    keepScreenAwake();
    wordPhase = 'timing';
    renderWordPhase();
    startTimer();
}

document.addEventListener('click', (event) => {
    if (event.target instanceof Element && !event.target.closest('button')) {
        startWaitingTimer();
    }
});

document.addEventListener('keydown', (event) => {
    if (waitingForTimer && !event.isComposing && !event.repeat &&
        (event.key === 'Enter' || event.key === ' ') &&
        event.target instanceof Element && !event.target.closest('button')) {
        event.preventDefault();
        startWaitingTimer();
    }
});
