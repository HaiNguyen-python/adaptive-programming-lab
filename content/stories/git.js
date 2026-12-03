export default {
  course: 'git',
  title: 'The Robot Club Logbook',
  premise: 'The Riverside Robot Club is building a robot for the town science fair. Club members Sanna, Ravi and Yusuf ask you to keep their project safe with Git, so no good idea is ever lost.',
  chapters: {
    'git-u1': {
      title: 'The lost wheel code',
      intro: 'The Riverside Robot Club meets every Tuesday in an old boathouse by the river. The robot, called Pip, has two wheels, one arm and a lot of code. Today Sanna looks worried. "Yesterday Pip could turn left. Today it cannot, and I do not know what changed." Ravi sighs. "We have folders called final, final two and really final." Yusuf turns to you. "We need a better way." In this chapter you save snapshots of the project and read its history.',
      outro: 'The club now has a repository, and every good step is saved as a commit. Sanna reads the history and finds the day Pip could still turn left. The old folders called final go into the recycle bin. "Our project has a memory now," says Yusuf.',
    },
    'git-u2': {
      title: 'Small mistakes, quick fixes',
      intro: 'Ravi changes the arm code and Pip waves too fast. Sanna types a message for a commit and spells the robot name wrong. Yusuf notices that Pip saves big test files that nobody needs. Small mistakes like these happen in every club. "Can we see exactly what changed?" asks Ravi. "And undo it before anyone else sees?" In this chapter you look at your changes, undo them before you commit, fix the last commit, and tell Git which files to ignore.',
      outro: 'Ravi sees his change line by line and undoes the fast wave. Sanna fixes the spelling in her last commit. The big test files are now ignored. Pip waves at a calm speed again, and the club feels much more relaxed.',
    },
    'git-u3': {
      title: 'Two ideas at once',
      intro: 'The science fair is close, and the club has two ideas. Sanna wants Pip to sing a short song. Yusuf wants Pip to follow a line on the floor. Both ideas need time, and neither of them should break the robot while it is unfinished. "Can we work on both at once?" asks Sanna. In this chapter you learn branches. You create them, switch between them, and merge the work back together when an idea is ready.',
      outro: 'Pip can now sing and follow a line. Each idea grew on its own branch, safe from the other, and then the branches came together with a merge. Sanna plays the song while Pip rolls along the tape on the floor. The whole boathouse claps.',
    },
    'git-u4': {
      title: 'When ideas collide',
      intro: 'One Tuesday, Ravi and Yusuf both change the same line in the arm code. Ravi wants the arm higher. Yusuf wants it faster. When they try to bring their work together, Git stops and asks for help. Ravi looks nervous, but Sanna stays calm. "This is normal. We just need to decide together." In this chapter you solve collisions, move work with rebase, put work aside for later, and go back safely when you need to.',
      outro: 'The collision is solved: the arm now moves higher and faster, because Ravi and Yusuf chose together. The history is tidy, unfinished work waited safely on the side, and nothing was lost. Ravi laughs. "That was not scary at all."',
    },
    'git-u5': {
      title: 'Friends from across the river',
      intro: 'A second robot club from across the river wants to help with Pip. Their leader, Lucía, has great ideas for the arm. But the two clubs meet on different days, in different places. "How do we share our code without emailing files?" asks Lucía. Yusuf sets up a shared place for the project. In this chapter you work with remotes and clones. You push, fetch and pull, handle a rejected push, and use a branch for every task.',
      outro: 'The two clubs now share one project. Each task has its own branch, and work travels safely with push and pull. When a push is rejected, everyone knows what to do. Lucía sends her arm idea, and Pip picks up a ball for the first time.',
    },
    'git-u6': {
      title: 'Habits of a good club',
      intro: 'The project has grown big. There are many commits, and some messages only say "stuff". Sanna wants to find the day the song changed, but it takes a long time. Ravi asks how to mark the version they show at the fair. And Yusuf finds a club password in a file. "That should never be in the history," he says. In this chapter you write clear commits, tag releases, find things in the history and keep secrets out.',
      outro: 'Commit messages are now clear and kind to the reader. The fair version has a tag, Sanna finds old changes quickly, and secrets stay out of the project. The club writes its good habits on a poster and hangs it above the workbench.',
    },
    'git-u7': {
      title: 'The science fair',
      intro: 'The science fair is next week. The two clubs decide to build a new trick for Pip together, as one team. This is your capstone. Step by step, in three parts, you run the project from the very first commit to a real release. There will be a new feature, a conflict to solve and a shared release to tag. Sanna, Ravi, Yusuf and Lucía are ready. You will use everything you have learned in the course.',
      outro: 'At the fair, Pip rolls onto the stage, sings, follows the line and waves at the crowd. Every step of its journey is safe in the history, from the first commit to the release tag. Sanna hugs the logbook. "We never lost a single good idea," she says.',
    },
  },
};
