import { RESTRICTIONS } from '../data/restrictions.js';
import { byId } from '../utils/dom.js';
import { pickRandom } from '../utils/random.js';
import { goHome, registerScreen } from '../ui/navigation.js';

/** Restrictions screen: shows a random question restriction for the round. */
export function initRestrictionsScreen() {
    const name = byId('restrictionName');
    const rule = byId('restrictionRule');
    const example = byId('restrictionExample');

    byId('restrictionsBackButton').addEventListener('click', goHome);

    registerScreen('restrictions', {
        element: byId('restrictionsView'),
        title: 'Restrizioni — Insider',
        focusTarget: byId('restrictionsHeading'),
        launcher: byId('restrictionsButton'),
        onEnter() {
            const restriction = pickRandom(RESTRICTIONS);
            name.textContent = restriction.name;
            rule.textContent = restriction.rule;
            example.textContent = restriction.example;
        }
    });
}
