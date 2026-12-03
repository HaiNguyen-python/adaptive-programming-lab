export default {
  course: 'fullstack',
  title: 'The Garden Club Web App',
  premise: 'At Willowbrook School, the garden club shares seeds, tools and notes on paper. Their teacher, Ines, asks you to help build a small web app, from the very first request to the day it goes live.',
  chapters: {
    'fs-u1': {
      title: 'A note on the shed door',
      intro: 'Behind Willowbrook School there is a green garden with tomatoes, beans and a wooden shed. On the shed door hangs a note: "Garden club needs a website!" Ines, the teacher who runs the club, opens the door for you. "We write everything on paper," she says, "and the paper gets wet in the rain." Before you build anything, you need to understand the web itself. In this chapter you see what happens between a click and a page.',
      outro: 'Now you know the journey of a click: a client sends a request, a server sends a response, and a status code tells how it went. Ines draws the journey in chalk on the shed wall. "So that is what happens when I open a page," she says. "Every time!"',
    },
    'fs-u2': {
      title: 'Seeds in a message',
      intro: 'The club keeps a seed list: names, amounts and planting months. Kofi, a student who loves beans, wants to share the list with another school. "How do we send it so a computer can read it?" he asks. Ines nods. "And how do we check that what comes back makes sense?" In this chapter you send and read data as text. You meet JSON, check the shape of data, and read query strings and forms.',
      outro: 'Your request parser reads the seed data and checks its shape before using it. Kofi sends the list to the other school, and their reply comes back clean and correct. "Now our seeds can travel," he says, and he plants a bean to celebrate.',
    },
    'fs-u3': {
      title: 'The first server',
      intro: 'It is time to build the heart of the app: the server. Mei, a student who likes puzzles, asks how a server knows what to do. "Every request is different. One asks for seeds, one asks for tools, one asks for a single plant." Ines smiles. "Maybe a server is simpler than it looks." In this chapter you turn requests into responses with handlers. You send each request down the right route, read path parameters, and add middleware that helps every request.',
      outro: 'The garden server is alive. Each route leads to the right handler, and the middleware helps every request on its way. Mei sends request after request, and each one gets a clear response. "It really is just a function," she says, amazed.',
    },
    'fs-u4': {
      title: 'The tool library',
      intro: 'The club owns spades, watering cans and one very old wheelbarrow. Students borrow them, return them, and sometimes forget. Ines wants a tool list that the app can change: add new tools, read the list, update a tool and remove broken ones. "And if someone sends nonsense," she adds, "the app should say so kindly." In this chapter you design clear web APIs, build create, read, update and delete, check what arrives, and return pages of results.',
      outro: 'The tool library API works. Students can add, read, change and remove tools, and a wrong request gets a clear, kind error. Kofi even sorts the tools by name. The old wheelbarrow is still there, but now everyone knows who has it.',
    },
    'fs-u5': {
      title: 'Notes that stay',
      intro: 'So far, the app forgets everything when the server stops. That is a problem, because the club wants to keep its notes for years. "Where does the data live?" asks Mei. Ines points to a new part of the plan: a database. In this chapter you store data in tables with rows and keys. You read and write it with SQL, keep your queries safe from user text, and link tables together, such as students and the plants they care for.',
      outro: 'The garden notes now stay safe in a database, even when the server restarts. Your queries are safe, and linked tables show which student cares for which plant. Ines reads the notes from last month and smiles. "No more wet paper," she says.',
    },
    'fs-u6': {
      title: 'A page for everyone',
      intro: 'The server is strong, but the club cannot read JSON all day. They want a real page with plant names, pictures and friendly messages. Mei offers to design it. "But what if the server is slow?" asks Kofi. "And what if something goes wrong?" In this chapter you work on the browser side. You turn data into HTML, escape text so it stays text, wait for the server, and show loading, success and error states clearly.',
      outro: 'The garden page looks lovely on every screen. It says "Loading" while it waits, shows the plants when they arrive, and gives a kind message when something fails. User text always stays plain text. The younger students visit the page every morning before class.',
    },
    'fs-u7': {
      title: 'Members only',
      intro: 'The garden club grows, and now it needs accounts. Members want to log in and edit their own notes, but not the notes of others. Ines is careful. "We must keep passwords safe and protect our members." The school computer teacher, Mr Adeyemi, offers to check the plan with you. In this chapter you store passwords safely, use cookies and sessions, decide who may do what, and learn the main web dangers and how to avoid them.',
      outro: 'Members can now log in, and their passwords are stored safely. Each member edits only their own notes, and the app guards against the main web dangers. Mr Adeyemi checks the plan twice and nods. "This is careful work," he says. Ines feels calm about opening the app to everyone.',
    },
    'fs-u8': {
      title: 'Ready for the world',
      intro: 'The app works on your computer, but the club wants it on the internet. Ines has a list of questions. "How do we know it still works after a change? Where do the settings go? Will it be fast when the whole school visits?" Kofi adds one more: "How do we put it online?" In this chapter you test your code, keep configuration and logs in good order, make the app faster with caching, and take it from your laptop to the internet.',
      outro: 'The garden app is online. Tests run after every change, settings live outside the code, logs tell you what happens, and caching keeps it quick. The whole school visits on the first day, and the app stays fast. Ines rings the old garden bell to celebrate.',
    },
    'fs-u9': {
      title: 'The full harvest',
      intro: 'It is harvest week at Willowbrook. Ines asks for one more thing: a small, complete notes app that brings every part together. "Show the younger students how a whole app is built," she says, "from the server to the page." This is your capstone. In three steps, you build a notes API, add users and pages, and finish with tests and a release. You will use ideas from the whole course, one careful step at a time.',
      outro: 'The notes app is complete, from the first request to the live page. The younger students write their first garden notes and read them on the screen. Ines thanks you in front of the whole club. "You built this from the ground up," she says. "Just like a garden."',
    },
  },
};
