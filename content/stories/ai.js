export default {
  course: 'ai',
  title: 'The Library Garden',
  premise: 'In the town of Maplecross, the old library has a garden full of seeds and a reading room full of news. The librarian, Mr. Oyelaran, asks you to build a small learning helper with him, and to make sure it is fair and honest.',
  chapters: {
    'ai-u1': {
      title: 'A helper for the library',
      intro: 'The library in Maplecross has a quiet garden behind it. Seeds dry on wooden trays, and fruit from the trees fills a basket by the door. Mr. Oyelaran, the librarian, has an idea. "People ask me to sort things all day. Fruit, seeds, letters, news. Could a computer help?" His helper, Saanvi, is not sure. "Does a computer think, or does it follow rules?" In this chapter you find out what AI is, see how examples become data, and write a fruit sorter with rules you choose yourself.',
      outro: 'Your fruit sorter works, and the basket by the door is tidy for the first time. Saanvi points out that you wrote every rule by hand. "So what happens when the rules are hard to write?" she asks. Mr. Oyelaran smiles. "Then we let the examples teach us. That comes next."',
    },
    'ai-u2': {
      title: 'The seed notebook',
      intro: 'Every season the garden club writes notes about its seeds: how tall the plants grew, how much water they needed, how many fruits they gave. The notes fill a thick notebook. Some pages are neat. Others have smudges, blank boxes and numbers in the wrong place. "A helper can only learn from good notes," says Mr. Oyelaran. In this chapter you treat the notebook as a table of data, find averages, the smallest and the largest values, and clean up messy entries before anyone uses them.',
      outro: 'The seed notebook is now a clean table. Your report shows the average height, the tallest plant and the driest month. The garden club reads it at their meeting. "We never saw it this clearly," says Grandpa Matti, who has grown beans here for many years. Clean data is a good start.',
    },
    'ai-u3': {
      title: 'Which seeds are alike?',
      intro: 'A child named Lucia brings a jar of mixed seeds to the library. "My grandmother saved these, but the labels fell off," she says. "Can you tell which kind each one is?" The garden club has many seeds with labels already. Mr. Oyelaran has a thought. "A new seed is probably the same kind as the labelled seeds that look most like it." In this chapter you learn a threshold from data, measure how far apart two examples are, and make predictions from the nearest neighbours.',
      outro: 'One by one, the seeds in Lucia\'s jar get a label. The helper compares each one with seeds it already knows, and most of its guesses match what the garden club expects. Lucia plants three of each kind in the garden. "Now I can grow her garden again," she says.',
    },
    'ai-u4': {
      title: 'Guess, check, adjust',
      intro: 'The garden club wants to know how much water each bed needs. They have records of past days: how warm it was, and how much water the plants used. Saanvi tries a simple guess with a straight line, and it is not quite right. "That is fine," says Mr. Oyelaran. "We measure how wrong we are, then we make a small change and try again." In this chapter you measure the error of a model, use two numbers to make a prediction, and let the model learn in small steps.',
      outro: 'Step by step, the line moves closer to the real records, and the error shrinks. You also test the model on days it has never seen, so you know it did not just remember the old ones. Saanvi waters the beds by the new numbers, and the plants look happy.',
    },
    'ai-u5': {
      title: 'A tiny brain cell',
      intro: 'On a rainy afternoon, the library hosts a talk for families. A visiting teacher, Ms. Haddad, draws a small circle on the board with arrows going into it. "This is a model of one neuron," she says. "It adds up its inputs, each with a weight, and then decides." Children lean forward to see. Mr. Oyelaran turns to you. "Shall we build one for the garden?" In this chapter you build a neuron, give it an activation, join neurons in layers, and train a perceptron that learns.',
      outro: 'Your perceptron learns to tell ripe fruit from unripe fruit using a few simple numbers. It makes mistakes at first, then fewer as it adjusts its weights. Ms. Haddad shows your program to the families. "Many small parts, working together," she says. The rain stops just as the talk ends.',
    },
    'ai-u6': {
      title: 'Fair words, honest answers',
      intro: 'The library reading room is busy. People ask a chatbot for help with homework and recipes, and it answers quickly. But one answer about the garden is plainly wrong. Saanvi frowns. "It sounded so sure." Mr. Oyelaran sits down with you. "A language model guesses the next word from patterns in text. That can be useful, and it can also be wrong or unfair." In this chapter you cut text into tokens, guess the next word, look at fair and unfair data, and check an AI\'s answers.',
      outro: 'You and Saanvi write a short sign for the reading room. It says: check important answers, ask where the data came from, and treat people fairly. Readers stop to read it. Mr. Oyelaran adds one more line in his neat hand: "A helper is a tool. People stay in charge."',
    },
    'ai-u7': {
      title: 'The news sorter',
      intro: 'Every week, the library gets a big pile of local news: sports days, garden fairs, school plays and weather notes. Readers want to find the stories they care about. Mr. Oyelaran asks for one last project. "Can our helper sort the news into topics? And can we tell readers honestly how well it works?" Saanvi gathers examples with labels. In this chapter you build a small AI news sorter in three parts, from the data to a fair test and an honest report.',
      outro: 'The news sorter is ready, and the report beside it is just as important. It shows how often the sorter is right and where it still makes mistakes. Readers find their stories faster, and they know what to trust. Mr. Oyelaran shakes your hand. "Useful, fair and honest. Well done."',
    },
  },
};
