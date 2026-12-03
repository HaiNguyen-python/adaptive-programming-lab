export default {
  course: 'kotlin',
  title: 'The Harbour Game Club',
  premise: 'On a small island, the community hall by the harbour hosts a game club every Friday. The club leaders, Leilani and Mateo, ask you to write Kotlin programs that keep the club running smoothly.',
  chapters: {
    'kt-u1': {
      title: 'Friday at the harbour',
      intro: 'The ferry bumps gently against the pier, and you step onto the island. Gulls call above the boats. In the community hall, tables are full of board games, and a small snack bar sells juice and rice cakes. Leilani waves from the counter. "Welcome to the game club! Our snack bar uses a paper list, and the sums are often wrong." Mateo hands you a laptop. "Can Kotlin help? Start small: print a message, keep some values and do the math."',
      outro: 'Your snack bar receipt is clear and correct. Leilani checks it against her paper list and laughs. "Your program is better at sums than I am!" You have written your first Kotlin program, stored values with `val` and `var`, and done the math. The club has a new helper.',
    },
    'kt-u2': {
      title: 'Rules of the games',
      intro: 'Every game at the club has rules. If you roll a six, you go again. When the timer ends, the round stops. Some games repeat the same steps many times. Mateo writes rules on a whiteboard, but the children keep asking him to check. "I wish the rules could check themselves," he says. In this chapter you teach your programs to decide with `if` and `when`, and to repeat work with ranges and loops. Then you build a classic counting game.',
      outro: 'The FizzBuzz game runs on the big screen, and the whole hall counts along. Your program never misses a turn. Mateo wipes the whiteboard clean. "The rules check themselves now," he says with a grin. "I can finally play too."',
    },
    'kt-u3': {
      title: 'Game night scores',
      intro: 'The club plans a big game night with six teams. Each team plays four games, and every game gives points. Leilani looks at the stack of score cards and shakes her head. "We need a better way to keep all these names and numbers." Nalu, a teenager who helps at the club, has an idea: "What if each job had its own small program part?" In this chapter you write your own functions, and you keep many values together in lists and maps.',
      outro: 'Game night is a big success. Your scoreboard keeps every team in a list and every score in a map, and small functions do the adding. Nalu reads out the winners, and everyone claps for every team. Leilani keeps your program for next month.',
    },
    'kt-u4': {
      title: 'A pet for the club',
      intro: 'The younger members want a club pet, but the hall is no place for a real animal. "What about a virtual pet?" asks Nalu. "It can be hungry, sleepy or happy, and we take care of it together." Leilani likes the idea, but she has one worry. "Some pets will not have a name at first. The program must handle that safely." In this chapter you create your own classes and data classes, and you learn how Kotlin handles null safely.',
      outro: 'The virtual pet lives on the hall computer. It has its own class, its own feelings, and it handles a missing name without trouble. The children feed it, play with it and put it to sleep after the games. Nalu calls it the best club member of all.',
    },
    'kt-u5': {
      title: 'Music night',
      intro: 'Once a month, the club holds a music night. Members bring their favourite songs, and Mateo builds a long playlist. But people have questions. Which songs are short? Who brought the most songs? Can we sort them by length? Mateo scrolls and scrolls. "There must be a faster way." In this chapter you learn lambdas, small functions you can pass around as values. Then you use `filter`, `map`, `sortedBy` and `groupBy` to answer questions about a whole list at once.',
      outro: 'Your playlist report answers every question in a moment. Short songs, long songs, songs grouped by the person who brought them: it is all there. Mateo plays the list from start to end, and people dance between the tables. A few lines of code did the hard work.',
    },
    'kt-u6': {
      title: 'The new floor tiles',
      intro: 'The community hall gets a fresh floor. The islanders want a colourful pattern made of tiles: square tiles, round tiles and tiles with a shell picture. Each kind is different, but they all share some things. They all have a colour, and they all need a place on the floor. Leilani sketches ideas on paper. In this chapter you build families of classes with inheritance, share abilities with interfaces, and make safe choices with sealed classes and `when`.',
      outro: 'Your tile designer draws a pattern that everyone likes. Each tile kind has its own class, and a sealed class makes sure no kind is forgotten. The islanders lay the tiles one weekend. Now the hall floor shows waves, shells and sunshine, planned by your program.',
    },
    'kt-u7': {
      title: 'The island football league',
      intro: 'Summer brings the island football league. Teams from the harbour, the hill farms and the lighthouse play on the field behind the hall. After each match, everyone runs to Leilani with the same question: "Who is at the top?" Her paper table is full of crossed-out numbers. This is your biggest project yet. Step by step, in three parts, you build a complete league table with ideas from the whole course. The whole island is waiting for it.',
      outro: 'The league table is finished, and it is clear and correct after every match. Leilani hangs a screen by the door so everyone can see it. Mateo thanks you in front of the whole club. "You came on the ferry as a visitor," he says. "Now you are one of us."',
    },
  },
};
