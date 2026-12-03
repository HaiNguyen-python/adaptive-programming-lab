export default {
  course: 'gamedev',
  title: 'Pebble Lantern Studio',
  premise: 'Pebble Lantern is a tiny game studio above a bakery in a seaside town. You join its friendly team, led by Zara, to learn how games work and to make three small games for the town game fair.',
  chapters: {
    'gd-u1': {
      title: 'Upstairs from the bakery',
      intro: 'The stairs smell of fresh bread, and the studio at the top is full of sketches, plants and old game controllers. Zara, the studio lead, welcomes you with a warm cup of tea. "Every game, big or small, has the same heartbeat inside," she says. "It reads the player, it changes the world, and it draws a new picture. Again and again." Kaito, the artist, waves from his desk. In this chapter you discover the loop inside every game.',
      outro: 'You can now see the heartbeat of a game: read input, update the state, draw a frame, and keep track of the time between frames. Zara draws the loop on a sticky note and puts it on your screen. "Everything else we build sits on this," she says.',
    },
    'gd-u2': {
      title: 'Making things move',
      intro: 'Kaito has drawn a small frog called Bobo for the next game. Bobo looks lovely, but Bobo does not move. "Can he hop?" Kaito asks. "And can he catch the glow berries?" Zara laughs. "Movement is just math in disguise." Yusra, the studio programmer, opens a page full of arrows and numbers. In this chapter you move things on the screen with coordinates, vectors, gravity and angles, so that Bobo can run, hop and aim.',
      outro: 'Bobo hops! He moves with vectors, falls back down with gravity and turns to aim at any angle. Kaito watches him jump again and again with a big smile. "He feels alive," he says. Yusra saves the code and gives you a high five.',
    },
    'gd-u3': {
      title: 'Bumping into things',
      intro: 'Bobo can move now, but he walks straight through walls and lily pads. Glow berries pass right through him. "The world needs to be solid," says Yusra. "We must know when two things touch." Zara adds, "And then we decide what happens next. A bounce, a stop or a point." In this chapter you find out when boxes and circles touch, keep Bobo out of the walls on a grid, and decide what happens after a hit.',
      outro: 'The pond is solid now. Bobo lands on lily pads, stops at walls and catches glow berries with a happy sound. Each touch leads to the right result. Kaito places a few more lily pads to test it, and Bobo hops across them all.',
    },
    'gd-u4': {
      title: 'Menus and timers',
      intro: 'Zara invites some children from the bakery to test the game. They press keys fast, and they ask questions. "Where is the start button? What happens when the game ends? Why can Bobo jump a hundred times a second?" Yusra writes every question down. In this chapter you read the keys properly, switch between a menu, play and game over, and use timers and cooldowns. Then you put it together in one complete platformer frame.',
      outro: 'The game now has a menu, a play scene and a game over screen. Keys respond clearly, and a cooldown keeps Bobo from jumping too often. The children play again, and this time they cheer instead of asking questions. Zara writes "great test" on the board.',
    },
    'gd-u5': {
      title: 'A pond full of life',
      intro: 'Kaito wants the pond to feel busy: many glow berries, a few fish, floating leaves and falling raindrops. But Yusra worries. "If we write special code for each thing, the game will become a big knot." Zara opens a new page. "Let us treat them all as entities, with small parts we can mix." In this chapter you run many game objects at once with entities, components and systems. You also spawn waves and send game events.',
      outro: 'The pond is full of life. Glow berries, fish, leaves and raindrops are all entities, and small systems move them together. New waves of glow berries arrive on time, and events tell the score when Bobo catches one. Yusra looks at the tidy code and sighs happily.',
    },
    'gd-u6': {
      title: 'A clever turtle',
      intro: 'The team adds a new character: a slow, clever turtle who wants the same glow berries as Bobo. Kaito asks for more. "Can the glow berries appear in surprising places, but the same way every time we test?" Yusra wants the turtle to follow Bobo, wander off when bored, and find its way around rocks. In this chapter you make randomness you can repeat, and characters that chase, run away, change their mind and find a path on a grid.',
      outro: 'The turtle follows Bobo, wanders when it gets bored and walks around rocks on its own path. The glow berries appear in surprising places, but the same seed always gives the same pond for testing. Kaito laughs. "The turtle is smarter than I expected."',
    },
    'gd-u7': {
      title: 'Making it feel good',
      intro: 'The game works, but Zara plays it and frowns a little. "Everything is correct," she says, "but it does not feel good yet." Bobo stops too suddenly. His hop has only one picture. The pond is bigger than the screen, but the view never moves. And players lose their progress when they close the game. In this chapter you add smooth movement with easing, animation frames, a camera that follows, and saved progress with fair balancing.',
      outro: 'Now Bobo glides to a stop, his hop has a full animation, and the camera follows him across the big pond. Progress is saved, and the challenge feels fair. Zara plays for ten minutes without stopping. "Now it feels good," she says with a big smile.',
    },
    'gd-u8': {
      title: 'The town game fair',
      intro: 'The town game fair is next month, and Pebble Lantern Studio has a table. Zara wants to show three small games: a meteor dodger, a maze with a slime, and a platformer level. "Small games," she says, "but each one polished and fun." This is your capstone. You put together everything from the course, from the game loop to collisions, characters and feel. Kaito is already drawing the posters.',
      outro: 'At the fair, a long line forms at the Pebble Lantern table. Children dodge meteors, find their way through the maze and jump through the platformer level. Zara watches the happy faces. "You built three games from scratch," she says. "Welcome to the studio, for real."',
    },
  },
};
