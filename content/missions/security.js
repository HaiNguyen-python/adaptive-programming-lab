// Workplace missions for the Cybersecurity course: one per unit, made of items that already exist in the course
// (see docs/GROWTH_BRIEF.md section 4). Every mission is defensive: the learner protects people, data and systems.
export default {
  course: 'security',
  missions: [
    {
      id: 'sec-m1', unitId: 'sec-u1', title: 'A first look at the risks', from: 'Nadia, security lead',
      brief: 'Welcome to the security team! Our first job together is calm and simple: look at what could go wrong, and how bad it would be. Here are four small tasks from our practice set. Name the goal that an event breaks, rank risks by their score, find permissions that are not needed, and fix a check that lets people in when something goes wrong.',
      steps: [
        { lessonId: 'sec-cia', step: 8 },
        { lessonId: 'sec-threats-risk', step: 8 },
        { lessonId: 'sec-least-privilege', step: 9 },
        { lessonId: 'sec-defense-in-depth', step: 6 },
      ],
      debrief: 'You named the goal behind each event, ranked risks, removed extra permissions and made a check fail closed. This is how a defender starts: understand what matters most, then protect it in small, careful steps.',
    },
    {
      id: 'sec-m2', unitId: 'sec-u2', title: 'Safer passwords for the members', from: 'Tomasz, backend developer',
      brief: 'Hi! The members area of our website needs a safer login before the new season starts. I have collected four small pieces of the work. Fix a password check that misses capital letters, find the line that saves a password as plain text, store salted and stretched hashes, and make the login message give nothing away about which users exist.',
      steps: [
        { lessonId: 'sec-password-strength', step: 6 },
        { lessonId: 'sec-hashing', step: 7 },
        { lessonId: 'sec-salting', step: 10 },
        { lessonId: 'sec-login-protection', step: 4 },
      ],
      debrief: 'Strong password rules, stored hashes instead of passwords, salts with slow hashing and careful messages all protect the members, even on a bad day. If a copy of the data ever leaks, the passwords inside it stay hard to use.',
    },
    {
      id: 'sec-m3', unitId: 'sec-u3', title: 'Is this message really from us?', from: 'Aiyana, platform engineer',
      brief: 'Hello! A teammate asked me whether base64 keeps a password safe, and whether an old letter cipher is good enough for our messages. Both questions deserve a careful answer. Please work through four small tasks: spot encoding used where a hash is needed, fix a Caesar decrypt, lock and unlock a message with a toy XOR key, and check message tags with HMAC.',
      steps: [
        { lessonId: 'sec-encoding', step: 8 },
        { lessonId: 'sec-caesar', step: 9 },
        { lessonId: 'sec-symmetric-public', step: 10 },
        { lessonId: 'sec-integrity-hmac', step: 9 },
      ],
      debrief: 'Encoding is not protection, old ciphers are easy to break, and toy ciphers are only for learning. An HMAC tag shows whether a message has changed. Real systems use well-tested libraries for all of this, never home-made crypto.',
    },
    {
      id: 'sec-m4', unitId: 'sec-u4', title: 'Check the comment form', from: 'Hamid, web developer',
      brief: 'Hi! We are adding a comment form to the club website, and everything a visitor types must be handled with care. Four small tasks are waiting. Check user names with an allow-list, keep a query command and its data apart, escape comments before they go into the page, and stop a file path from climbing out of its folder.',
      steps: [
        { lessonId: 'sec-validate-input', step: 9 },
        { lessonId: 'sec-injection', step: 8 },
        { lessonId: 'sec-escaping-output', step: 10 },
        { lessonId: 'sec-safe-paths', step: 8 },
      ],
      debrief: 'You checked input at the door, used placeholders so data stays data, escaped output and kept file paths inside their folder. Together these stop the most common problems with forms, and the people who use the site never notice them.',
    },
    {
      id: 'sec-m5', unitId: 'sec-u5', title: 'Who may change this?', from: 'Mei, product engineer',
      brief: 'Hello! Our members asked for a way to edit their own posts, and we want to be sure nobody can change things that are not theirs. Please help with four small checks. Refuse a visitor with an unknown token, write a roles check that denies by default, fix an ownership rule, and finish the access checker for the robot club.',
      steps: [
        { lessonId: 'sec-authn-authz', step: 6 },
        { lessonId: 'sec-roles', step: 8 },
        { lessonId: 'sec-ownership', step: 7 },
        { lessonId: 'sec-build-access', step: 8 },
      ],
      debrief: 'First you ask who someone is, then what they may do, and anything unknown gets a no. Ownership checks protect each member from the others. You just built the access rules that most apps need.',
    },
    {
      id: 'sec-m6', unitId: 'sec-u6', title: 'Many failed logins last night', from: 'Javier, operations',
      brief: 'Good morning! Last night our logs showed many failed logins in a short time. Nothing seems broken, but we want to understand what happened and be ready next time. Four small tasks: keep passwords out of log lines, count failed logins per user, make a detection rule alert only once, and build one timeline from the logs and the notes.',
      steps: [
        { lessonId: 'sec-logs', step: 6 },
        { lessonId: 'sec-logs', step: 8 },
        { lessonId: 'sec-detection-rules', step: 7 },
        { lessonId: 'sec-incident-response', step: 9 },
      ],
      debrief: 'Safe log lines, simple counts, a rule that alerts once and a clear timeline turn a worrying night into a calm report. Good notes like these help the team decide what to fix, without guessing.',
    },
    {
      id: 'sec-m7', unitId: 'sec-u7', title: 'A tidy-up before the release', from: 'Ingrid, release manager',
      brief: 'Hi! The new version of our app goes out next week, and I would like a short safety tidy-up first. Four small tasks: hide secret values before an event is logged, list the packages that need an update, read firewall rules from top to bottom, and check that a link really goes to our own site.',
      steps: [
        { lessonId: 'sec-secrets', step: 10 },
        { lessonId: 'sec-updates', step: 9 },
        { lessonId: 'sec-network-rules', step: 9 },
        { lessonId: 'sec-phishing', step: 10 },
      ],
      debrief: 'Masked secrets, up-to-date packages, clear firewall rules and careful link checks are the quiet habits that keep a system safe. None of them is exciting, and that is exactly why a release checklist includes them.',
    },
    {
      id: 'sec-m8', unitId: 'sec-u8', title: 'The defender\'s review', from: 'Nadia, security lead',
      brief: 'Hello again! Before the club website goes live, we do one last review together. Please look at four small pieces: a sign-up that stores the password as plain text, a login that compares stretched hashes, a watcher that lists users with too many failed logins, and an edit rule that forgets to check the owner.',
      steps: [
        { lessonId: 'sec-capstone-1', step: 8 },
        { lessonId: 'sec-capstone-1', step: 10 },
        { lessonId: 'sec-capstone-2', step: 10 },
        { lessonId: 'sec-capstone-3', step: 3 },
      ],
      debrief: 'You reviewed a sign-up, a login, a watcher and an access rule, and fixed what was weak. A calm review like this, done before a launch, protects many people who will never know it happened. Thank you.',
    },
  ],
};
