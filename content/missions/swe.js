// Workplace missions for the Software Engineering course: one per unit, made of items that already exist in the
// course (see docs/GROWTH_BRIEF.md section 4). The briefs set a realistic task and never contradict the items.
export default {
  course: 'swe',
  missions: [
    {
      id: 'se-m1', unitId: 'se-u1', title: 'Small requests from three teams', from: 'Chiara, tech lead',
      brief: 'Welcome to the team! On Mondays, small requests arrive from other teams, and today there are four. Two are bugs where an amount comes out wrong, and two are new features with clear examples. Read each requirement carefully, turn it into code, and check the result against the examples. Prices are always in whole cents.',
      steps: [
        { lessonId: 'se-what-is-se', step: 9 },
        { lessonId: 'se-requirements', step: 9 },
        { lessonId: 'se-decomposition', step: 7 },
        { lessonId: 'se-readable-code', step: 10 },
      ],
      debrief: 'You turned requirements into code, fixed two pricing bugs by reading the rules closely, and used named constants so the next person understands the numbers. Careful reading is a large part of the job, and you just did it four times.',
    },
    {
      id: 'se-m2', unitId: 'se-u2', title: 'Tests before Friday', from: 'Kwame, quality engineer',
      brief: 'Hi! We release on Friday, and some of our code still has no tests. Can you help? Four small tasks: write tests for ticket prices, test the edges of a loan limit, find the line where a refactor changed what the code does, and give a test a fake clock so it does not depend on the real day.',
      steps: [
        { lessonId: 'se-first-tests', step: 10 },
        { lessonId: 'se-edge-cases', step: 9 },
        { lessonId: 'se-tdd', step: 8 },
        { lessonId: 'se-test-doubles', step: 4 },
      ],
      debrief: 'You wrote tests, checked the boundaries where bugs like to hide, caught a refactor that changed behaviour, and used a fake to make a test repeatable. Tests like these let the whole team change code without fear.',
    },
    {
      id: 'se-m3', unitId: 'se-u3', title: 'Types that say what we mean', from: 'Anika, senior developer',
      brief: 'Hello! A few bugs last month came from data in a state that should never happen. Let us use types to make those states impossible. Four small tasks: model an order with a status type, finish an exhaustive switch, return errors as values instead of throwing, and parse unknown input at the edge of the program.',
      steps: [
        { lessonId: 'se-domain-model', step: 9 },
        { lessonId: 'se-impossible-states', step: 8 },
        { lessonId: 'se-errors-results', step: 9 },
        { lessonId: 'se-parse-dont-validate', step: 9 },
      ],
      debrief: 'Clear domain types, unions with an exhaustive check, results instead of exceptions and parsers at the edges let the type checker find mistakes before any user does. The code now says exactly what is allowed.',
    },
    {
      id: 'se-m4', unitId: 'se-u4', title: 'Untangle the old module', from: 'Diego, developer',
      brief: 'Hi! I am cleaning up an old part of our app, where one big file does far too much. Before I start, please help me with four small pieces. Hide a list behind a small interface, fix a function that ignores the clock it is given, split a job into functions with one task each, and build a helper from small skills.',
      steps: [
        { lessonId: 'se-cohesion-coupling', step: 9 },
        { lessonId: 'se-dependency-injection', step: 4 },
        { lessonId: 'se-solid', step: 9 },
        { lessonId: 'se-composition', step: 8 },
      ],
      debrief: 'Small modules with private data, dependencies passed in, functions with one job and composition over inheritance make code easier to test and to change. The old module will be much friendlier after this.',
    },
    {
      id: 'se-m5', unitId: 'se-u5', title: 'Patterns for the new features', from: 'Yuki, tech lead',
      brief: 'Hello! Three new features are planned, and I would like us to build them with patterns the team already knows. Four small tasks: fix a function that ignores the strategy passed in, add listeners to an event, write a factory for tickets, and write the table of allowed moves for a library loan.',
      steps: [
        { lessonId: 'se-strategy', step: 6 },
        { lessonId: 'se-observer', step: 9 },
        { lessonId: 'se-factory', step: 9 },
        { lessonId: 'se-state-machine', step: 9 },
      ],
      debrief: 'Strategy, observer, factory and state machine each solve one common problem in a way that others recognise. When a teammate reads your code and sees a known pattern, they understand it faster.',
    },
    {
      id: 'se-m6', unitId: 'se-u6', title: 'Bug reports and a review', from: 'Fatima, developer',
      brief: 'Good morning! Two bug reports came in overnight, and a pull request is waiting for changes. Could you take these four tasks? Extract a rule into its own function while the tests stay green, fix a function that changes its input, add a guard for a reported bug, and make the changes a reviewer asked for.',
      steps: [
        { lessonId: 'se-refactoring', step: 9 },
        { lessonId: 'se-code-smells', step: 7 },
        { lessonId: 'se-debugging', step: 9 },
        { lessonId: 'se-code-review', step: 9 },
      ],
      debrief: 'You refactored with a safety net, removed a hidden change to shared data, fixed a bug together with a test that keeps it fixed, and answered a review. That is a normal, good day of changing code safely.',
    },
    {
      id: 'se-m7', unitId: 'se-u7', title: 'Getting ready to ship', from: 'Lars, release lead',
      brief: 'Hi! The next version ships soon. Before it goes out, I need four small things. Work out the next version number, fix a cache that stores its values under the wrong key, retry a send that fails at first, and fix the build runner so that a failed test stops the deploy.',
      steps: [
        { lessonId: 'se-versioning', step: 9 },
        { lessonId: 'se-performance', step: 7 },
        { lessonId: 'se-async-reliability', step: 9 },
        { lessonId: 'se-ci-delivery', step: 9 },
      ],
      debrief: 'Clear version numbers, a working cache, retries that give up in time and a pipeline that stops at the first failure all make shipping calm. Users get the new version, and broken code never goes online.',
    },
    {
      id: 'se-m8', unitId: 'se-u8', title: 'The library service goes live', from: 'Chiara, tech lead',
      brief: 'Hello again! Our library service goes live next week, and three last pieces are open. Please limit how often a loan can be renewed, fix a fee rule that broke during a refactor, and write the reminder that says whether a loan is late, due today or fine, using the clock that is passed in.',
      steps: [
        { lessonId: 'se-capstone-1', step: 9 },
        { lessonId: 'se-capstone-2', step: 7 },
        { lessonId: 'se-capstone-3', step: 9 },
      ],
      debrief: 'You used result types, tests, a safe refactor and a fake clock to finish a real service. Every idea from the course worked together here. Thank you for helping the library service go live.',
    },
  ],
};
