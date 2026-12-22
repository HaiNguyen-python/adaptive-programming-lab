// Growth feature: the Coding Universe. Every course is a planet that Nova flies to; the Universe page shows them as a
// planet carousel (the way a star map works in a game) and the Learn page shows the current planet above its map.
// Off in a study, like every growth feature (registry.js). The page itself is lazy-loaded.
import { registerPage, registerNav } from './registry.js';

registerNav({ id: 'universe', label: 'Universe', icon: 'planet' });
registerPage('universe', (el) => import('./universe-page.js')
  .then((m) => m.universePage(el))
  .catch((e) => {
    console.error('universe page failed', e);
    if (el.isConnected) el.textContent = 'The star map could not be loaded. Reload the page to try again.';
  }));
