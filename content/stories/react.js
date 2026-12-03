export default {
  course: 'react',
  title: 'The Museum of Small Wonders',
  premise: 'The Museum of Small Wonders in Port Selin is getting new screens for its exhibits. The curator, Dr. Amani, asks you to build them with React, one small piece at a time, so that children can touch, click and explore.',
  chapters: {
    'react-u1': {
      title: 'Pieces of a page',
      intro: 'The Museum of Small Wonders stands by the harbour in Port Selin. Inside are shells, fossils, magnets and a huge model of the moon. Dr. Amani, the curator, walks you past empty screens. "Each exhibit will have a screen," she says. "Our builder, Jun, likes to make things from small parts, like bricks." Jun shows you a cardboard model of a page, cut into pieces. In this chapter you build a page from components, follow the rules of JSX and pass data with props. Your first job: a card for each museum guide.',
      outro: 'A row of guide cards now greets visitors at the door. Every card comes from the same component, with different props: a name, a favourite exhibit, a friendly picture. Jun counts the pieces. "One part, used many times," he says. Dr. Amani asks for more screens before the school visits begin.',
    },
    'react-u2': {
      title: 'The reading corner',
      intro: 'In a quiet corner of the museum, there is a small shelf of books about science. Children sit on cushions and read about stars, frogs and volcanoes. Dr. Amani wants a screen that shows the books on the shelf. "Some are new this month," she says. "Can the screen show a little badge only on those?" Jun nods. "And a frame around each one, the same every time." In this chapter you show a list with `map`, show things only when needed, and wrap content with `children`.',
      outro: 'The reading corner screen lists every book, and the new ones wear a bright badge. Each book sits in the same tidy frame. A boy named Emre points at the badge and picks a book about volcanoes. Dr. Amani writes "more like this" in her notebook.',
    },
    'react-u3': {
      title: 'Buttons that answer back',
      intro: 'The museum has a long hall with a painted path on the floor. Children like to walk it step by step, from the first fish to the first birds. Dr. Amani wants a screen at the end of the path. "When a child presses a button, the screen should change," she says. "And they should be able to type their own name." Jun grins. "So the page must remember things." In this chapter you remember values with `useState`, handle clicks with events and read typing with controlled inputs.',
      outro: 'The step counter at the end of the hall is a favourite. Every press moves the count, and each child types a name to see it on the screen. Some children walk the path twice just to press the button again. Jun watches with a happy face. "It listens," he says.',
    },
    'react-u4': {
      title: 'The volunteers\' board',
      intro: 'Volunteers help the museum every day. They clean the fish tank, sort fossils and guide school groups. The jobs are written on a paper board, and it is always a little out of date. Rosa, who leads the volunteers, asks for a screen. "Add a job, tick it off, and show how many are left." Dr. Amani adds, "Keep it simple. One place should know the list." In this chapter you share state through a parent, work out values instead of storing them, and update arrays and objects in state.',
      outro: 'The volunteers\' to-do list now lives on a screen by the staff door. Jobs are added, ticked and counted, and every part of the screen agrees. Rosa takes the old paper board down and keeps it as a souvenir. "No more crossing out," she says with a smile.',
    },
    'react-u5': {
      title: 'Join the science club',
      intro: 'The museum is starting a science club for young visitors. There will be meetings about rockets, rock pools and robots. Dr. Amani needs a sign-up form on the screen by the entrance. "A name, an age group, a box to tick for the newsletter, and a menu to choose a favourite topic," she says. Jun adds, "And after it shows, it could say hello in the page title." In this chapter you send a form with `onSubmit`, use checkboxes and select menus, and run code after render with `useEffect`.',
      outro: 'The sign-up form is busy all weekend. Children choose their topics and press the button with great care. Each one gets a friendly message on the screen. By Sunday the science club has a full first meeting. Dr. Amani prints the list and pins it beside the moon model.',
    },
    'react-u6': {
      title: 'The museum shop',
      intro: 'Next to the exit, the museum has a small shop with postcards, crystal kits and paper planes. The money it makes helps pay for new exhibits. Kofi, who runs the shop, wants a screen where visitors pick items and see a basket. "Many parts of the screen need the same basket," he says. Jun sighs. "Passing it down through every piece is a lot of work." In this chapter you manage bigger state with `useReducer`, share data with context and reuse logic with custom hooks.',
      outro: 'The shop screen is clear and quick. Every part of it knows what is in the basket, without long chains of props. Kofi adds a new crystal kit, and the screen updates at once. A girl named Noor buys a paper plane and flies it gently across the shop.',
    },
    'react-u7': {
      title: 'The great animal quiz',
      intro: 'The museum is opening a new hall about animals: owls, octopuses, beetles and whales. Dr. Amani has one more wish. "I would love a quiz at the entrance. Questions, answers, a score and a happy end screen." Jun lays out all the pieces you have made so far: cards, lists, buttons, forms and shared state. "We have everything," he says. In this chapter you build a complete animal quiz app in three parts, step by step.',
      outro: 'On opening day, a long line of children waits for the animal quiz. They read each question, choose an answer and cheer at the final score. Dr. Amani thanks you in front of the whole team. Jun hands you a small brick with your name on it. "For the next museum," he says.',
    },
  },
};
