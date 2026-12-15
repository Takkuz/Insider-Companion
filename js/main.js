/**
 * Application entry point: wires every screen and registers the service worker.
 * Loaded as a module, so it runs after the document has been parsed.
 */
import { registerServiceWorker } from './services/serviceWorker.js';
import { byId } from './utils/dom.js';
import { initHomeScreen } from './screens/home.js';
import { initWordScreen } from './screens/word.js';
import { initCountdownScreen } from './screens/countdown.js';
import { initRolesScreen } from './screens/roles.js';
import { initRestrictionsScreen } from './screens/restrictions.js';

initHomeScreen({
    word: byId('startButton'),
    countdown: byId('countdownButton'),
    characters: byId('charactersButton'),
    restrictions: byId('restrictionsButton')
});
initWordScreen();
initCountdownScreen();
initRolesScreen();
initRestrictionsScreen();

registerServiceWorker();
