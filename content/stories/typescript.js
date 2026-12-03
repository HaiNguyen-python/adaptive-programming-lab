export default {
  course: 'typescript',
  title: 'The Guild of Careful Maps',
  premise: 'In the hill city of Altavela, the Guild of Careful Maps checks every label before a map goes out. Master Ilse invites you to join as an apprentice and to write TypeScript the guild way: say what each value is, and let the checker help.',
  chapters: {
    'ts-u1': {
      title: 'The apprentice badge',
      intro: 'The guild hall in Altavela smells of paper and ink. Long tables hold maps of rivers, trails and towns. Master Ilse shows you an old map with one mistake: a lake marked as a mountain. "One wrong label, and travellers get lost," she says. "Here we say what kind of thing each label is." She gives you a blank apprentice badge. Your first task is a profile for it. In this chapter you see what TypeScript adds, use `string`, `number` and `boolean`, and let TypeScript work out types for you.',
      outro: 'Your apprentice badge is ready: a name, an age, a flag for "new member". When you try to put a word where a number belongs, the checker stops you before anything runs. Master Ilse nods. "That is the guild way. Catch the mistake at the table, not on the trail."',
    },
    'ts-u2': {
      title: 'The map reading contest',
      intro: 'Every spring the guild holds a map reading contest for young members. Teams follow clues across the city and collect points. Last year the scores were added by hand, and two teams got the wrong total. This year Tomasz, the contest judge, asks for help. "I need a score keeper I can trust." Master Ilse agrees. "Then each tool must say what goes in and what comes out." In this chapter you give functions typed parameters and return values, and work with arrays, tuples and optional parameters.',
      outro: 'On contest day, Tomasz enters the points and your score keeper adds them without a slip. Every function says what it needs and what it gives back. The winning team, three cousins from the market street, hold up their trophy map. "Even the totals were fair," Tomasz says with a smile.',
    },
    'ts-u3': {
      title: 'The shape of a record',
      intro: 'The guild does more than draw maps. It also helps the animal shelter on Lantern Hill draw a map of its pens. The shelter keeper, Naledi, has records for every animal, but no two records look the same. "Some have a name and an age. Some have only a colour," she says. Master Ilse unrolls a clean sheet. "Agree on the shape first. Then every record follows it." In this chapter you describe the shape of objects with types, interfaces and type aliases, and mark some fields as `readonly`.',
      outro: 'Every animal at the shelter now has a record with the same shape. When a field is missing, the checker points to it at once. Naledi pins your new pen map on the wall, next to a photo of a sleepy cat. "Now the volunteers know where everyone lives," she says.',
    },
    'ts-u4': {
      title: 'Clouds over the hills',
      intro: 'Altavela sits high, and the weather changes fast. The guild keeps a small weather station on its roof, so mapmakers know when to go out. Its readings can be a number, a word like "sunny", or nothing at all on a broken day. Rafael, who looks after the station, scratches his head. "How can one value be different kinds?" Master Ilse smiles. "Say all the kinds it can be, then check which one you have." In this chapter you use union and literal types, narrowing and generic functions.',
      outro: 'The weather station now reports clearly, whatever kind of reading it gets. Each kind is handled in its own place, after a careful check. Rafael hangs a little flag on the roof when the forecast is clear. The mapmakers set out with their pencils and boots.',
    },
    'ts-u5': {
      title: 'The guild storeroom',
      intro: 'Behind the guild hall is a storeroom full of tools: compasses, rulers, pens and rolls of paper. Young members borrow them, and sometimes things go missing. Master Ilse asks Hoang, the storeroom keeper, to work with you. "We need a careful inventory," she says. "Some details anyone may read. Some only the storeroom may change." Hoang laughs. "Like my key ring." In this chapter you write typed classes, use `private`, `readonly` and `implements`, and write generics with limits.',
      outro: 'The storeroom inventory works well. Each tool is an object with clear rules about who may change what. When a compass is borrowed, the count goes down, and nobody can change it by accident from outside. Hoang hangs his key ring back on its hook. "Nothing lost this month," he says.',
    },
    'ts-u6': {
      title: 'Settings for every reader',
      intro: 'The guild is making a map app for travellers. Each traveller can choose settings: big text, night colours, kilometres or miles. Some settings come from old files, and some are missing. Ayesha, who builds the app, shows you the problem. "Sometimes I do not know what a value is until I look." Master Ilse nods. "Then look carefully before you trust it." In this chapter you use `unknown` and type guards, utility types, and the `?.` and `??` operators for missing values.',
      outro: 'The settings panel handles every traveller, even those with old or half empty settings. Missing values fall back to safe defaults, and strange data is checked before it is used. Ayesha tries the app on a night walk and smiles at the soft colours. "Everything works," she says.',
    },
    'ts-u7': {
      title: 'The guild league',
      intro: 'At the end of the year, the guilds of Altavela play a friendly sports league: mapmakers, bakers, weavers and clock makers. Each game brings points, and the table on the town square is always out of date. Master Ilse gives you one last task as an apprentice. "Build the league table, the guild way. Every value with a clear type." In this chapter you build a typed league table in three parts, using everything from the course.',
      outro: 'The league table is finished, and the checker finds no problems. Teams climb and fall in the right order after every game. On the town square, the bakers hand out bread to every team. Master Ilse pins a new badge on your coat. It says: Mapmaker.',
    },
  },
};
