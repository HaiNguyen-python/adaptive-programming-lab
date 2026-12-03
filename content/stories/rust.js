export default {
  course: 'rust',
  title: 'The Hut at Kestrel Pass',
  premise: 'High in the mountains, the village of Kestrel Pass runs a small hut for hikers. The hut keeper, Ama, asks you to write Rust programs that help the hut, one small tool at a time.',
  chapters: {
    'rust-u1': {
      title: 'A new helper arrives',
      intro: 'The path to Kestrel Pass is steep, but the view is wide and calm. At the top stands a wooden hut with a green door. Ama, the hut keeper, waves you inside. "Welcome! Hikers come here every day for soup, maps and a warm seat. Our old notebook is full, so we want small programs to help us." She points to a laptop by the window. "Can you start with something simple? Say hello, keep a few numbers, and add up what hikers buy at the camp shop."',
      outro: 'The first receipt prints neatly, and Ama reads every line twice. "The numbers are right!" she says. Hikers at the counter smile as they pay. You have written your first Rust program, stored values with `let` and `mut`, and done the math. The hut has a new helper.',
    },
    'rust-u2': {
      title: 'Weather on the pass',
      intro: 'Morning clouds roll over the pass. Ama looks at the sky and sighs. "Every day I make the same choices. If it rains, we light the stove early. If the path is icy, we put up a sign. And some jobs I repeat again and again, like counting the beds." Joaquim, the village carpenter, laughs. "A program can choose and repeat for you. It never gets tired." In this chapter you teach your programs to decide with `if` and `match`, and to repeat work with loops.',
      outro: 'By evening, your programs make choices on their own and repeat jobs as many times as needed. Joaquim plays the FizzBuzz game with the children by the stove and checks their answers on your screen. "It counts faster than all of us," he says. The clouds clear, and the stars come out.',
    },
    'rust-u3': {
      title: 'The festival scoreboard',
      intro: 'Summer is near, and Kestrel Pass prepares its mountain festival. There will be races, a rope pull and a long table of soup. Ama has a list of jobs, and the list keeps growing. "We need lists of names, lists of scores, and lots of text for signs," she says. Kiri, a young volunteer from the valley, offers to help with the signs. In this chapter you write your own functions, so each job has a name, and you keep many values together in vectors.',
      outro: 'The festival scoreboard is ready. Each function does one clear job, and the vectors hold every name and score. Kiri prints the results in big letters, and the children cheer for every team. Ama pins the board by the green door. "Now everyone can see who is in the lead," she says.',
    },
    'rust-u4': {
      title: 'Who has the lantern?',
      intro: 'After the festival, the storeroom is a mess. Ropes, lanterns and blankets lie everywhere. Joaquim scratches his head. "Who has the big lantern? Did someone borrow it, or did they take it home?" Ama smiles. "In Rust, every value has an owner too. Maybe that idea can help us." In this chapter you learn who owns a value and how to borrow it. You also build your own types with structs and enums, so the storeroom list finally makes sense.',
      outro: 'The camp inventory works. Every rope, lantern and blanket has its own place in your types, and nothing gets lost, because you always know who owns a value and who only borrows it. Joaquim finds the big lantern on the first try and hangs it proudly over the door.',
    },
    'rust-u5': {
      title: 'Visitors from the valley',
      intro: 'A surprise arrives at Kestrel Pass: the valley farm brings its animals up for a summer week. There are goats, two alpacas and a family of ducks. Each animal eats, rests and makes a sound, but each does it in its own way. "How can one program care for all of them?" asks Kiri. In this chapter you give different types shared behaviour with traits, print your own types clearly, and write generic functions that work for many types at once.',
      outro: 'The feeding plan hangs in the barn, printed neatly by your own code. The animals share the same trait, so one function can care for them all. The goats eat first, the ducks splash last, and the alpacas hum happily. Kiri says it is the calmest farm week the village can remember.',
    },
    'rust-u6': {
      title: 'The hiking school',
      intro: 'In autumn, Ama opens a small hiking school. Learners practise map reading, knot tying and first aid, and each lesson gets a grade. The grades pile up in a big box of paper slips. Some slips are hard to read, and some are missing. "We need a tidy grade book," says Ama, "and it must tell us clearly when something is wrong." In this chapter you use iterator tools, store values in maps, and handle errors with `Result` and `?`.',
      outro: 'The grade book is finished. Iterators add up the grades, a map keeps every name in order, and a bad slip no longer stops the whole program. It simply reports an error. Ama hands out the certificates with a big smile. "Clear, careful and kind," she says. "Just like a good hiking guide."',
    },
    'rust-u7': {
      title: 'The Valley League',
      intro: 'Winter comes, and the villages along the valley start a friendly sports league. Teams from Kestrel Pass, Silver Lake and Two Bridges play every weekend on the snow field. After each match, people crowd around Ama and ask the same question: "Who is at the top of the table?" This is your biggest job yet. Step by step, in three parts, you build a complete league table program. You will use ideas from the whole course, and Ama will be the first to test it.',
      outro: 'The league table is complete. After every match, the new results go in and the table is clear and correct. The whole valley gathers by the green door to read it. Ama shakes your hand. "When you came here, you wrote one line of Rust. Now you build tools the whole valley uses. Thank you, helper."',
    },
  },
};
