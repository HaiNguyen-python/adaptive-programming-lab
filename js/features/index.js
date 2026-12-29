// Every growth feature module registers its hooks when imported (see js/features/registry.js and
// docs/GROWTH_BRIEF.md). main.js imports this file once at start-up. Keep each module light: lazy-import heavy code.
import './projects.js';
import './portfolio.js';
import './practice.js';
import './memory-map.js';
import './due.js';
import './teach-nova.js';
import './interview.js';
import './story.js';
import './missions.js';
import './class-goals.js';
import './universe.js';
import './install-app.js';
import './homework.js';
