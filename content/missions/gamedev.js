// Workplace missions for the Game Development course: one per unit, made of items that already exist in the course
// (see docs/GROWTH_BRIEF.md section 4). The briefs set a realistic task and never contradict the items.
export default {
  course: 'gamedev',
  missions: [
    {
      id: 'gd-m1', unitId: 'gd-u1', title: 'The first thing that moves', from: 'Saanvi, lead game designer',
      brief: 'Welcome to the studio! We are making small prototypes this month, and every prototype starts with a loop that updates and draws. Here are four small tasks from our practice set: fix a loop where a rock does not move on, write update and draw for a robot, draw a fox on a text screen, and move a rock with time between frames.',
      steps: [
        { lessonId: 'gd-game-loop', step: 7 },
        { lessonId: 'gd-game-state', step: 8 },
        { lessonId: 'gd-text-screen', step: 9 },
        { lessonId: 'gd-delta-time', step: 9 },
      ],
      debrief: 'You fixed a game loop, kept state apart from drawing, drew a frame and used delta time so speed does not depend on the frame rate. Every game the studio makes, big or small, is built on this loop.',
    },
    {
      id: 'gd-m2', unitId: 'gd-u2', title: 'Movement that feels right', from: 'Emeka, gameplay programmer',
      brief: 'Hi! Our play testers say the movement in the new prototype feels a little strange. Let us check the math together. Four small tasks: fix a bat that flies down when it should fly up, move a bee along a normalised direction, make a penguin jump and land with gravity, and aim a ship at a beacon with an angle.',
      steps: [
        { lessonId: 'gd-coordinates', step: 7 },
        { lessonId: 'gd-vectors', step: 9 },
        { lessonId: 'gd-velocity-gravity', step: 10 },
        { lessonId: 'gd-angles', step: 9 },
      ],
      debrief: 'Screen coordinates where y grows down, vectors with a length of 1, velocity with gravity and angles from atan2 are the math behind movement that feels right. Small fixes here change how the whole game feels.',
    },
    {
      id: 'gd-m3', unitId: 'gd-u3', title: 'Nothing walks through walls', from: 'Hana, gameplay programmer',
      brief: 'Hello! In the latest build, characters sometimes pass through things they should touch. Can you help me find out why? Four small tasks: count the gems a dragon box overlaps, fix a circle test that compares the wrong numbers, stop a fox that walks into a wall, and make a ball bounce back from two walls.',
      steps: [
        { lessonId: 'gd-box-collisions', step: 9 },
        { lessonId: 'gd-circle-collisions', step: 6 },
        { lessonId: 'gd-tile-collisions', step: 8 },
        { lessonId: 'gd-collision-response', step: 10 },
      ],
      debrief: 'Boxes, circles and tiles each need their own test, and a good response pushes things back out after a hit. With these checks in place, characters stay on the right side of every wall.',
    },
    {
      id: 'gd-m4', unitId: 'gd-u4', title: 'Controls and screens', from: 'Matteo, programmer',
      brief: 'Hi! The menu, the controls and the timing of our platformer need some care before the demo. Four small tasks are waiting. Fix a jump that repeats while the key is held, move between the menu, play and game over scenes, make a slime appear on a timer, and fix a player who never leaves the ground.',
      steps: [
        { lessonId: 'gd-input', step: 9 },
        { lessonId: 'gd-scenes', step: 9 },
        { lessonId: 'gd-timers', step: 9 },
        { lessonId: 'gd-build-platformer-frame', step: 8 },
      ],
      debrief: 'Input that reacts once per press, clear scenes, timers that keep their leftover time and a careful ground check make a game feel fair to play. Players notice when these are wrong, even if they cannot say why.',
    },
    {
      id: 'gd-m5', unitId: 'gd-u5', title: 'A level full of creatures', from: 'Zainab, engine programmer',
      brief: 'Hello! The next level has many things moving at once, and our code needs to keep up. Four small tasks: move rocks and remove the ones that leave the screen, fix a system that breaks on an entity without a velocity, spawn bees up to a limit, and fix an event handler that never adds the pickups.',
      steps: [
        { lessonId: 'gd-entities', step: 9 },
        { lessonId: 'gd-components', step: 8 },
        { lessonId: 'gd-spawning', step: 9 },
        { lessonId: 'gd-events', step: 7 },
      ],
      debrief: 'Lists of entities, systems that check their components, spawning with a limit and events with exact names keep a busy level under control. The engine stays simple even when the screen is full.',
    },
    {
      id: 'gd-m6', unitId: 'gd-u6', title: 'A smarter slime', from: 'Arjun, AI programmer',
      brief: 'Hi! Play testers say our creatures feel a bit too simple. Let us give them some behaviour, in a way we can repeat when we test. Four small tasks: fix a dice that rolls from 0, move a bat toward a target, write the rules for patrol, chase and return, and fix a path that is printed back to front.',
      steps: [
        { lessonId: 'gd-seeded-random', step: 7 },
        { lessonId: 'gd-chase-flee', step: 8 },
        { lessonId: 'gd-enemy-states', step: 8 },
        { lessonId: 'gd-pathfinding', step: 8 },
      ],
      debrief: 'Randomness you can repeat, steering toward a target, simple states and paths on a grid are enough to make creatures feel alive. Because the randomness is seeded, the team can replay any test exactly.',
    },
    {
      id: 'gd-m7', unitId: 'gd-u7', title: 'Polish before the demo', from: 'Elif, technical artist',
      brief: 'Hello! The demo is next week, and the game works, but it does not feel finished yet. Four small polish tasks: make a gem rise with ease out, fix an animation that runs past its last frame, fix a camera that scrolls past the end of the level, and load an old save file safely.',
      steps: [
        { lessonId: 'gd-easing', step: 9 },
        { lessonId: 'gd-animation-frames', step: 9 },
        { lessonId: 'gd-camera', step: 8 },
        { lessonId: 'gd-save-and-balance', step: 10 },
      ],
      debrief: 'Easing, looping animation frames, a camera that stays inside the level and saves that still load after an update are the details that make a game feel finished. Polish is many small fixes like these.',
    },
    {
      id: 'gd-m8', unitId: 'gd-u8', title: 'Three games for the play test', from: 'Saanvi, lead game designer',
      brief: 'Hello again! On Friday we show three small games at the play test: the meteor dodger, the maze with a slime, and the platformer level. Each one still needs a last piece. Keep the player inside the field, check at the end of each frame whether a meteor reached the player, choose the next cell for the slime, and draw the part of the level the camera sees.',
      steps: [
        { lessonId: 'gd-capstone-1', step: 7 },
        { lessonId: 'gd-capstone-1', step: 9 },
        { lessonId: 'gd-capstone-2', step: 9 },
        { lessonId: 'gd-capstone-3', step: 9 },
      ],
      debrief: 'You finished three small games with loops, collisions, path finding and a camera. Every idea from the course came together in them. The play testers will enjoy these. Thank you for your work.',
    },
  ],
};
