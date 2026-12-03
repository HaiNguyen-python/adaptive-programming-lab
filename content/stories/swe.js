export default {
  course: 'swe',
  title: 'The Library App Team',
  premise: 'The town library of Elmsworth wants an app so readers can borrow and return books more easily. You join a small software team, led by Nadia, that plans, builds, tests and ships it together.',
  chapters: {
    'se-u1': {
      title: 'A request from the library',
      intro: 'The Elmsworth town library is old and full of light. Its librarian, Mr Osei, writes every loan in a thick paper book. One morning he visits your small software team. "We want an app," he says, "so readers can borrow and return books more easily." Nadia, the team lead, opens a notebook. "First we listen. Then we plan. Then we build." In this chapter you see how software is planned, split into parts and kept easy to read.',
      outro: 'The team now has clear requirements written as examples, a problem split into small parts, and code that people can read. Mr Osei reads the plan and nods. "You understood exactly what we need," he says. Nadia pins the plan above her desk.',
    },
    'se-u2': {
      title: 'Proof that it works',
      intro: 'The first piece of the library app is ready: it works out when a book is due back. But how do you know it is right? Ji-woo, a teammate, asks a good question. "What about a loan on the last day of the month? Or a loan of zero days?" Nadia smiles. "That is why we write tests." In this chapter you write small tests, choose good test cases, write a test first and use fakes when the real thing is not handy.',
      outro: 'The due date code now has a set of tests, including the tricky edge cases. When Ji-woo changes something, the tests tell her in a second if anything broke. Nadia calls the tests a safety net. The team feels much more confident.',
    },
    'se-u3': {
      title: 'Books, readers and loans',
      intro: 'The app needs a clear picture of the library: books, readers and loans. Rafael, the newest teammate, finds a strange case in the old data. A book is marked as on the shelf and borrowed at the same time. "How did that happen?" he asks. Nadia says, "Let us design our types so that it cannot happen." In this chapter you model the domain with types, make wrong states impossible, treat errors as values and check input at the edges.',
      outro: 'The new types describe the library clearly, and a book can no longer be on the shelf and borrowed at once. Errors are values the code must handle, and input is checked when it arrives. Rafael smiles. "Now the code protects us from our own mistakes."',
    },
    'se-u4': {
      title: 'Rooms with clear walls',
      intro: 'The library app is growing. The code for loans, readers and reminders is starting to tangle. When Ji-woo changes the reminder code, the loan code breaks. "Everything touches everything," she says. Nadia draws boxes on the whiteboard. "Each part needs clear walls and a clear door." In this chapter you learn about cohesion and coupling, pass dependencies in, meet the SOLID ideas in plain words, and combine small parts instead of building deep families.',
      outro: 'The code now has clear boundaries. Each part does one job, dependencies are passed in, and small parts work together. Ji-woo changes the reminder code again, and nothing else breaks. Nadia adds a happy face to the boxes on the whiteboard.',
    },
    'se-u5': {
      title: 'Shapes that repeat',
      intro: 'Mr Osei has new ideas. He wants different late fee rules for children and adults. He wants readers to hear when a reserved book comes back. And each book should move through clear stages, from on the shelf to borrowed to returned. Rafael scratches his head. "These problems feel familiar." Nadia nods. "Many teams have solved them before." In this chapter you learn four well-known designs: strategy, observer, factory and state machine.',
      outro: 'Fee rules can now be swapped, readers hear when a reserved book returns, books are created in one place, and each book moves through clear states. Mr Osei tries every new feature and claps. "It works like a real library," he says.',
    },
    'se-u6': {
      title: 'Spring cleaning',
      intro: 'After months of work, some parts of the code feel heavy. One function is very long. Some names no longer match what they do. And there is a strange bug: a few reminders arrive twice. Nadia plans a week of spring cleaning. "Small steps," she says, "and the tests stay green." In this chapter you refactor in small steps, spot code smells, debug with a method instead of guessing, and review changes kindly as a team.',
      outro: 'The long function is now three clear ones, the names make sense again, and the double reminder bug is found and fixed with a calm, step by step search. Every change got a kind review. The code feels light, and the tests are still green.',
    },
    'se-u7': {
      title: 'Ready for readers',
      intro: 'The app is almost ready for real readers. Nadia makes a list. "We need version numbers and a changelog. We must check that the app is fast enough. When the catalogue server is slow, the app must wait and fail well. And every change must pass automatic checks." Rafael and Ji-woo split the list. In this chapter you learn about versions, speed, async calls that fail well and continuous integration for a team.',
      outro: 'Version one is released, with a clear changelog. The app is fast enough, it handles a slow server gracefully, and every change passes automatic checks before it joins the main code. Mr Osei borrows the first book through the app. The whole team cheers.',
    },
    'se-u8': {
      title: 'The library service',
      intro: 'Mr Osei has one more request. "Other libraries in the region want a service like ours. Can you build a clean, small version they can use?" This is your capstone. In three parts, you build a small library service. You use types and results for loans, tests as a safety net, rules you can swap, and a fake clock for notifications. You will use ideas from the whole course, one careful step at a time.',
      outro: 'The library service is complete: clear types, honest results, strong tests, rules that swap and a fake clock that makes time easy to test. Mr Osei shares it with the other libraries. Nadia shakes your hand. "You are a real part of this team," she says.',
    },
  },
};
