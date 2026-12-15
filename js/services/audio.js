/**
 * Small Web Audio wrapper used for timer beeps.
 * Audio can only start after a user gesture, so `prepare()` must be called from a click handler.
 */
class AudioService {
    /** @type {AudioContext | null} */
    #context = null;

    /** Element where audio problems are reported; each screen sets its own. */
    /** @type {HTMLElement | null} */
    #statusElement = null;

    /** @param {HTMLElement} element */
    setStatusElement(element) {
        this.#statusElement = element;
    }

    /** Creates or resumes the audio context and reports any problem in the status element. */
    prepare() {
        if (!('AudioContext' in window)) {
            console.error('Audio non supportato dal browser.');
            this.#showProblem('Audio non supportato dal browser.');
            return;
        }

        if (!this.#context || this.#context.state === 'closed') {
            try {
                this.#context = new AudioContext();
                this.#context.addEventListener('statechange', () => this.#updateStatus());
            } catch (error) {
                console.error('Errore nell’inizializzazione dell’audio:', error);
                this.#showProblem('Audio non disponibile.');
                return;
            }
        }

        if (this.#context.state === 'running') {
            this.#updateStatus();
        } else {
            // Wait for resume() before reporting, otherwise the warning flashes while audio starts.
            this.#context.resume().then(() => this.#updateStatus()).catch((error) => {
                console.error('Errore nell’attivazione dell’audio:', error);
                this.#showProblem('Impossibile attivare l’audio.');
            });
        }
    }

    /**
     * Plays a short sine tone with an exponential fade-out. Silently does nothing if audio isn't running.
     * @param {number} frequency Hz.
     * @param {number} duration Seconds.
     * @param {number} volume Peak gain (0–1).
     * @param {number} [delay] Seconds from now.
     */
    playTone(frequency, duration, volume, delay = 0) {
        const context = this.#context;
        if (context?.state !== 'running') {
            return;
        }

        const oscillator = new OscillatorNode(context, { frequency });
        const gain = new GainNode(context);
        const start = context.currentTime + delay;
        gain.gain.setValueAtTime(volume, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
        oscillator.connect(gain).connect(context.destination);
        oscillator.start(start);
        oscillator.stop(start + duration);
    }

    #updateStatus() {
        const state = this.#context?.state;
        if (state === 'running') {
            if (this.#statusElement) {
                this.#statusElement.hidden = true;
            }
        } else if (state === 'closed') {
            this.#showProblem('Audio non disponibile.');
        } else {
            this.#showProblem('Il browser ha bloccato o interrotto l’audio.');
        }
    }

    /** @param {string} message */
    #showProblem(message) {
        if (this.#statusElement) {
            this.#statusElement.textContent = message;
            this.#statusElement.hidden = false;
        }
    }
}

export const audio = new AudioService();

/** Named sound effects used by the game screens. */
export const sounds = Object.freeze({
    /** Once per second while the word is visible. */
    wordTick: () => audio.playTone(880, 0.08, 0.06),
    /** The word reveal time is over. */
    wordEnd: () => audio.playTone(440, 0.6, 0.2),
    /** A whole minute of the discussion has passed. */
    minute: () => {
        audio.playTone(660, 0.18, 0.15);
        audio.playTone(880, 0.25, 0.15, 0.2);
    },
    /** Each of the last ten seconds of the discussion. */
    finalSecond: () => audio.playTone(1000, 0.08, 0.08),
    /** Rising arpeggio when the discussion timer runs out. */
    countdownEnd: () => {
        [523, 659, 784, 1047].forEach((frequency, index) => {
            audio.playTone(frequency, index === 3 ? 0.9 : 0.22, 0.2, index * 0.22);
        });
    }
});
