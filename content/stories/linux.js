export default {
  course: 'linux',
  title: 'The Camp Fernhollow Computer',
  premise: 'Camp Fernhollow is a summer science camp in a pine forest. Its old computer has no pictures and no buttons, only a terminal. Camp leader Olu asks you to learn its commands and become the camp computer helper.',
  chapters: {
    'linux-u1': {
      title: 'The quiet screen',
      intro: 'The bus stops under tall pine trees, and you smell wood smoke and rain. Camp Fernhollow has cabins, a lake and a small hut with one old computer. Olu, the camp leader, switches it on. There are no pictures, only a short line of text and a blinking cursor. "This is the terminal," Olu says. "It looks quiet, but it can do a lot. Will you learn to talk to it?" In this chapter you type your first commands.',
      outro: 'The quiet screen is not so quiet now. You can read the prompt, give commands with options and arguments, handle spaces with quotes and ask the terminal for help. Olu nods. "You speak its language already," she says. Outside, the campers light the evening lamps.',
    },
    'linux-u2': {
      title: 'A map of folders',
      intro: 'The camp computer holds years of camp files: songs, maps, photos and lists. But they are spread across many folders, and nobody knows where anything is. Dev, a camper who loves maps, asks, "How do you know where you are in there?" Olu laughs. "The same way you know where you are in the forest. You look around and read the signs." In this chapter you move between folders and always know where you are.',
      outro: 'You can now find your way through the folders like a forest guide. You know where you are, you read paths, you move with `cd` and you can even see the hidden files. Dev draws a map of the folders and pins it above the computer.',
    },
    'linux-u3': {
      title: 'Tidying the cabin',
      intro: 'This week, every cabin gets tidied, and Olu wants the computer tidied too. There are old lists to copy, files with strange names and folders that nobody uses. "Be careful," Olu says. "A tidy cabin is good. A missing sleeping bag is not." Hana, a camper who likes order, offers to help. In this chapter you make, copy, move and rename files and folders. You also delete them safely and work with many files at once.',
      outro: 'The camp files are neat at last. New folders hold the songs and maps, old lists have sensible names, and nothing important was lost. Hana checks every folder twice and gives the computer a gold star sticker. Olu says it is the tidiest cabin in camp.',
    },
    'linux-u4': {
      title: 'The big song book',
      intro: 'On Friday nights, the camp sings around the fire. The song book file is very long, and campers keep asking questions. Which songs mention the lake? How many songs are there? Which song comes first in the alphabet? Kwesi, the music leader, scrolls and scrolls. "There must be a faster way," he says. In this chapter you read files, find lines with `grep`, count and sort lines, and find files with `find`.',
      outro: 'Kwesi asks a question, and the terminal answers in a moment. Songs about the lake, the number of songs, the list in order: it is all there. Friday night comes, and the campers sing three new songs that they found in the big song book.',
    },
    'linux-u5': {
      title: 'Small tools, big jobs',
      intro: 'The camp has a new plan for the weather station by the lake. It writes a reading every hour, and Olu wants a short daily report. "One command cannot do it all," she says, "but small commands can work together." Dev imagines a chain of campers passing buckets of water. In this chapter you save output to files, join small commands with pipes, keep errors apart from normal output, and check if a command worked.',
      outro: 'Your daily weather report is ready, made by small commands joined together. The output goes into a file, errors stay apart, and you can check that each step worked. Dev reads the report at breakfast. "Sunny again," he says, and the campers cheer.',
    },
    'linux-u6': {
      title: 'Keys to the cabins',
      intro: 'More campers want to use the computer, and Olu creates accounts for them. But not everyone should change everything. "At camp, every cabin has a key," Olu explains. "You open your own cabin, not every cabin." Some jobs, like installing new software, need the camp leader. In this chapter you learn about users and groups, read and change permissions, and use `sudo` with care when a job needs the administrator.',
      outro: 'Every camper now has the right keys. Files have clear permissions, groups share what they need, and `sudo` is used only when it is truly needed. Olu feels calm, because nobody can change the important files by accident. The computer is a safe place for everyone.',
    },
    'linux-u7': {
      title: 'The helper that remembers',
      intro: 'Every morning, Hana types the same commands: make a folder for the day, copy the schedule, and list the activities. "I do this every day," she says. "Could the computer remember the steps for me?" Olu smiles. "It can, if you write them down for it." In this chapter you store values in variables, write your first shell scripts, give them arguments, and let them make decisions and repeat steps.',
      outro: 'Hana runs one script, and the whole morning routine is done. The script takes the day as an argument, makes decisions and repeats steps on its own. Hana has time for breakfast now. "Best helper at camp," she says, pointing at the screen.',
    },
    'linux-u8': {
      title: 'The last week of camp',
      intro: 'It is the last week of camp, and Olu has one big request. "Next summer, a new leader will use this computer. Can you leave everything in good order?" This is your capstone. In three parts, you organise the camp files, find answers in a log, and write a backup script that keeps the camp project safe. You will use everything you have learned, from the first command to your own scripts.',
      outro: 'The camp files are organised, the log has given its answers, and the backup script keeps everything safe. Olu reads your notes for next summer and thanks you by the fire. "The quiet screen was waiting for a friend," she says. "It found one in you."',
    },
  },
};
