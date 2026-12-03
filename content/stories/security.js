export default {
  course: 'security',
  title: 'Keeping the Club Site Safe',
  premise: 'Maplewood School has one website for all its clubs: chess, astronomy, choir and more. You join the small team that protects it, led by teacher Farah Haddad, and help keep every member and their data safe.',
  chapters: {
    'sec-u1': {
      title: 'Meet the defenders',
      intro: 'The club website at Maplewood School is busy. The chess club posts results, the astronomy club shares star maps, and the choir lists its concerts. Farah Haddad, the computer teacher, leads a small team that keeps the site safe. "We are defenders," she says. "We protect the members, their data and the site itself." Leo and Sita, two students on the team, show you the plan on the wall. In this chapter you learn to think like a defender.',
      outro: 'You can now name the three goals of security, weigh a risk, give only the access that is needed and add layers of checks. Farah writes your name on the team board. "A good defender thinks calmly and plans ahead," she says. "You do both."',
    },
    'sec-u2': {
      title: 'The front door',
      intro: 'Every member logs in to the club site with a password. That login is like the front door of a house, so it needs good care. Leo has a worry. "Some members use very short passwords, and the site stores them in a way we want to improve." Farah nods. "Then the front door is our first job." In this chapter you judge password strength, store salted hashes instead of passwords, and protect the login with lockouts, MFA and sessions.',
      outro: 'The front door is much stronger now. The site helps members choose good passwords, stores only salted, slow hashes, and protects the login with lockouts and a second step. Leo logs in with his new password and smiles. "It feels safe," he says.',
    },
    'sec-u3': {
      title: 'Secret notes',
      intro: 'The astronomy club sends notes to its members about night sky trips. Sita notices that some notes look scrambled, but she is not sure they are really protected. "Is this secret, or does it only look secret?" she asks. The team also wants to know if a note arrived without changes. In this chapter you see why encoding hides nothing, why a cipher needs a huge number of keys, how shared and public keys work, and how to check that a message was not changed.',
      outro: 'Sita now knows the difference between a note that looks scrambled and a note that is truly protected. The team can also check that a message arrived without changes. The astronomy club sends its next trip notice, and every member reads it safely.',
    },
    'sec-u4': {
      title: 'What members send',
      intro: 'Members send many things to the club site: names, comments, search words and file uploads. Most of it is friendly, but a site must be ready for anything. "We treat everything that arrives with care," Farah says. "Data must stay data." Leo starts a list of every place where text comes in. In this chapter you check what users send, keep data apart from commands, show user text safely, and keep file names inside their folder.',
      outro: 'Every door where text comes in now has a careful check. Data stays data, user text is shown as plain text, and file names stay inside their folder. Leo crosses off the last item on his list. The site feels calm and solid.',
    },
    'sec-u5': {
      title: 'Who holds which key',
      intro: 'The clubs want more features. Club leaders want to edit their own pages. Members want to change their own profiles. The school office wants to see everything. Sita draws a big table on the board. "Who may do what?" she asks. "And what if nobody planned for a case?" Farah answers, "Then the answer is no, until we decide." In this chapter you check who someone is, then decide what they may do with roles, owners and deny by default.',
      outro: 'Your club access checker answers every question on the board. Roles give the right abilities, members can only change their own things, and anything not planned is denied by default. Sita erases the big table. "It all fits in one small checker now," she says.',
    },
    'sec-u6': {
      title: 'Watching the lights',
      intro: 'A good team does not only build walls. It also watches calmly. The club site writes a log line for every visit and every login. Most days, everything looks normal. But one Thursday, Leo sees many failed logins in a short time. He takes a deep breath. "What do we do?" Farah smiles. "We follow our plan, step by step." In this chapter you read logs, write detection rules, slow down repeated requests, and respond calmly when something goes wrong.',
      outro: 'Your detection rule spots the many failed logins, rate limiting slows them down, and the team follows its plan calmly. Members can still log in, and the site stays available. Afterwards, the team writes down what they learned. Leo feels proud of how calm everyone stayed.',
    },
    'sec-u7': {
      title: 'A stronger house',
      intro: 'The site is strong, but the team wants to look at the whole house, not just the doors. Sita finds a secret key written inside the code. Leo sees that some packages are old. Farah talks about the school network and which traffic should pass. And the choir leader shows an email with a strange link. "Is this real?" she asks. In this chapter you keep secrets out of code, keep packages up to date, filter network traffic and spot phishing links.',
      outro: 'The secret key now lives outside the code, the packages are up to date, and the network only lets in what it should. The team shows every club leader how to check a link before clicking. The choir leader spots the next strange link on her own.',
    },
    'sec-u8': {
      title: 'The defender toolkit',
      intro: 'A new school year begins, and more clubs join the site. Farah asks the team to put together a toolkit that next year can use. "Show what we have learned," she says. This is your capstone. In three parts, you build a safe sign-up, a login watcher and a small security review of the site. You use ideas from the whole course, and every part protects the members of Maplewood clubs.',
      outro: 'The toolkit is ready: a safe sign-up, a calm login watcher and a clear security review. Farah reads the review and thanks the team. "Next year, new students will start from your work," she says. The club site stays safe, and every member can enjoy it.',
    },
  },
};
