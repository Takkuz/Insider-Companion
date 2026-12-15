import { APP_TITLE } from '../config.js';
import { settings } from '../services/settings.js';
import { byId } from '../utils/dom.js';
import { HOME, registerScreen, showScreen } from '../ui/navigation.js';

/**
 * Home screen: game options and the buttons that open every other screen.
 * @param {Record<string, HTMLElement>} launchers Map of screen name → home button.
 */
export function initHomeScreen(launchers) {
    const toggles = {
        simple: byId('simpleModeToggle'),
        follower: byId('followerToggle'),
        teams: byId('teamModeToggle')
    };

    const syncToggles = () => {
        toggles.simple.checked = settings.simple;
        toggles.follower.checked = settings.follower;
        toggles.follower.disabled = settings.teams;
        toggles.teams.checked = settings.teams;
    };

    for (const [key, toggle] of Object.entries(toggles)) {
        toggle.addEventListener('change', () => settings.update(key, toggle.checked));
    }
    settings.addEventListener('change', syncToggles);
    syncToggles();

    for (const [name, button] of Object.entries(launchers)) {
        button.addEventListener('click', () => showScreen(name));
    }

    registerScreen(HOME, {
        element: byId('homeView'),
        title: APP_TITLE,
        focusTarget: byId('startButton')
    });
}
