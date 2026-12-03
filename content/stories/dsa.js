export default {
  course: 'dsa',
  title: 'The Lantern Festival Team',
  premise: 'Every year the town of Brightwater holds a lantern festival, and every year more visitors come. The festival team asks you to make their programs fast and smart, so the festival runs smoothly for everyone.',
  chapters: {
    'dsa-u1': {
      title: 'Too many visitors',
      intro: 'Brightwater sits by a wide, slow river. Once a year, thousands of paper lanterns float on the water, and visitors come from far away. Mira, the festival organiser, meets you at the town hall. "Our programs worked well when the festival was small," she says. "Now they are slow, and we do not know why." Before you change anything, you need a way to measure. In this chapter you count steps and compare how fast algorithms grow.',
      outro: 'Now you can look at a program and ask the right question: how does the work grow when the festival grows? Mira writes Big-O on the whiteboard and circles it. "So it is not the computer that is slow," she says. "It is the plan." The team is ready to improve it.',
    },
    'dsa-u2': {
      title: 'The lantern queue',
      intro: 'The lantern makers sell their lanterns in long rows of stalls. Hamid keeps the sales in lists and the visitor messages in long strings of text. His programs check the lists again and again, and they get slower every hour. "There must be a smarter way to walk along a list," he says. In this chapter you learn what lists do cheaply, and you use two pointers and sliding windows to solve problems with less work.',
      outro: 'Hamid now walks through his lists only once, with two pointers or a sliding window instead of checking everything again and again. His reports finish in a moment. He buys you a small blue lantern from the first stall as a thank you.',
    },
    'dsa-u3': {
      title: 'The lost and found desk',
      intro: 'At every festival, people lose things: hats, scarves, phones, a toy rabbit. The lost and found desk has a long list, and finding one item takes ages. Aiko, who runs the desk, also wants to know which items come up most often, and whether a ticket number was already used. In this chapter you learn how hash maps find things fast. You count and group with them, use sets to remember what you have seen, and find pairs that add up.',
      outro: 'The lost and found desk is fast now. A hash map finds an item in a moment, counting shows that hats are lost most often, and a set spots used ticket numbers at once. Aiko returns the toy rabbit to a very happy child.',
    },
    'dsa-u4': {
      title: 'Lines and stacks',
      intro: 'Festival day is busy. Visitors wait in a line for the lantern boats. Volunteers stack clean cups at the tea tent, and they always take the top cup first. The parade is a chain of floats, each one following the one in front. Mira points at them all. "Each of these is a way to keep things in order," she says. In this chapter you meet stacks, queues and linked lists, and you build tools that use them.',
      outro: 'The boat line is fair, the tea cups come off the stack in the right order, and your linked list can walk the whole parade, reverse it and find its middle. Mira watches the floats go by. "Order is everywhere at a festival," she says.',
    },
    'dsa-u5': {
      title: 'The family lantern tree',
      intro: 'In the town square stands a big wooden frame shaped like a tree. Families hang lanterns on its branches, and each branch splits into two smaller ones. The children want to know how many lanterns are on the tree, and which branch goes the deepest. Hamid scratches his head. "Every branch looks like a small tree of its own." In this chapter you write functions that call themselves, and you walk binary trees and binary search trees.',
      outro: 'Your recursive functions walk the whole lantern tree. They count every lantern, find the height of the tree and find the smallest value in a search tree. The children cheer when your answer matches their own careful count. Hamid hangs one more lantern at the very top.',
    },
    'dsa-u6': {
      title: 'Putting things in order',
      intro: 'The festival has a long list of performers, and the list is in no order at all. Musicians, dancers and storytellers are mixed together. Aiko wants them sorted by start time, and she wants to find any performer quickly. "I tried looking at each name one by one," she says, "but it takes too long." In this chapter you learn binary search, the classic sorting algorithms, and how to choose a sort that fits the job.',
      outro: 'The performer list is sorted, and binary search finds any name in a few steps. Aiko now knows why some sorts are slow and others are fast, and which one to choose. The first drummer starts exactly on time, and the square fills with music.',
    },
    'dsa-u7': {
      title: 'Paths through the town',
      intro: 'Brightwater is full of small streets, bridges and squares. Visitors often get lost on the way to the river. Mira spreads a big map on the table. "Each square is a place, and each street joins two places," she says. Some questions about the map take a very long time to answer, because the same work is done again and again. In this chapter you walk graphs, and you save work with memoization and tables.',
      outro: 'Your programs walk the town map from square to square and remember answers they have already found. Questions that took ages now take a moment. Volunteers print small maps for visitors, and nobody gets lost on the way to the river this year.',
    },
    'dsa-u8': {
      title: 'The night of lanterns',
      intro: 'The big night is almost here. Mira has three last requests. The lantern games need a leaderboard. The volunteers need the shortest trail from the hall to the river. And the tasks for the evening must run in a clear line. This is your capstone. You combine the structures from the whole course to build three small, practical systems. The festival team is counting on your careful thinking, one step at a time.',
      outro: 'The leaderboard updates fast, the volunteers walk the shortest trail, and every task runs in its turn. At dusk, thousands of lanterns float down the river. Mira stands beside you on the bridge. "This was the smoothest festival we have had," she says. "Thank you for the plan."',
    },
  },
};
