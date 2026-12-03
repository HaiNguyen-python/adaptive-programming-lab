export default {
  course: 'sql',
  title: 'The Records of Pine Lake Camp',
  premise: 'Pine Lake Camp opens for the summer, and its little camp shop keeps every sale in a database. The camp leader, Tomasz, asks you to be the records keeper and answer the questions of campers and staff with SQL.',
  chapters: {
    'sql-u1': {
      title: 'The records keeper',
      intro: 'The bus stops at the edge of Pine Lake, and the smell of pine trees fills the air. Tomasz, the camp leader, walks you to a small wooden shop by the water. It sells snacks, torches, rain coats and postcards. "Every sale goes into the database," he says. "But nobody here knows how to ask it anything." He gives you a key on a green ribbon. "You are our records keeper now. Start by finding the rows and columns we need."',
      outro: 'Your first questions work. You can show the snacks, find the cheap items and sort them from smallest price to largest. Tomasz pins your first list to the shop wall. "Now I can see what we have," he says. The records keeper has started work.',
    },
    'sql-u2': {
      title: 'Gaps in the notebook',
      intro: 'On the second day, Fatima, who runs the shop counter, comes to you with a puzzle. "Some items have no price yet, and some names are spelled in odd ways. I want to find every item with the word apple in it." She also wants to know the price of each item with the camp discount. "And at the end of the week, I need a short shop report." In this chapter you search text, handle missing values and calculate new columns.',
      outro: 'Fatima now finds every apple snack in a moment. The missing prices are easy to spot, and the discount column shows the new price of every item. Your shop report sits on her counter. "No more guessing," she says, and she fills in the empty prices.',
    },
    'sql-u3': {
      title: 'The big picture',
      intro: 'A week has passed, and the shop has sold many things. Tomasz wants to see the big picture. "How many items did we sell? How much money came in? Which kind of item sells best: snacks, gear or postcards?" Leilani, a camper who loves numbers, offers to help. She has a notebook full of tally marks. "There must be a faster way," she says. In this chapter you count, add up and group rows, and you find the best sellers.',
      outro: 'The tally marks are no longer needed. Your queries count the sales, add up the money and group the items by kind. The best sellers list shows that trail mix is the camp favourite. Leilani laughs and closes her notebook. "Your way is much faster."',
    },
    'sql-u4': {
      title: 'Two tables meet',
      intro: 'The camp has two tables: one for campers and one for sales. Tomasz scratches his head. "I want to see which camper bought what. And some campers have not bought anything yet." There are also changes to make. A new camper named Obi arrives, a price goes up, and an old item leaves the shop. Fatima wants a new table for the canoe rentals too. In this chapter you connect tables, then add, change and remove rows, and you make your own table.',
      outro: 'Campers and sales now meet in one result, and nobody is left out. Obi is in the database, the price is new, and the canoe rentals have their own table. Tomasz looks at the list. "Now the records match the camp," he says.',
    },
    'sql-u5': {
      title: 'Questions inside questions',
      intro: 'Halfway through the summer, the camp staff meets by the fire circle. Each leader has a harder question. Ingrid wants each item labelled as cheap, fair or special. Rafael wants the items that cost more than the average price. Fatima wants one list with both the shop items and the canoe rentals. Tomasz wants a full report for the parents. In this chapter you label rows, ask a question inside a question, stack lists together and build the camp report.',
      outro: 'Every leader gets an answer. The labels are clear, the costly items are easy to find, and the lists stack neatly into one. The camp report goes home with every camper. Tomasz reads it by the fire. "This is the clearest report we have had."',
    },
    'sql-u6': {
      title: 'Strong foundations',
      intro: 'A storm passes over Pine Lake, and the lights flicker in the shop. Fatima is worried. "What if someone types the same camper twice, or a price below zero?" Tomasz also wants a new column for the size of each rain coat. And some queries are asked so often that he wants to save them. "Data needs good foundations," he says, "like a cabin needs strong posts." In this chapter you change a table, protect data with keys and rules, save queries as views and build a shop analysis.',
      outro: 'The database is strong now. Keys and rules stop mistakes before they get in, the new column is in place, and the saved views answer the common questions at once. Your shop analysis is ready. Fatima smiles when the storm ends. "The data is safe."',
    },
    'sql-u7': {
      title: 'The camp dashboard',
      intro: 'The last weeks of summer are busy. Tomasz wants a dashboard for the shop wall that everyone can read. "Which item is first, second and third? How do the sales grow from day to day? What is the running total?" Leilani is excited. "Like a real scoreboard!" The questions are long, so you will name each step to keep them clear. In this chapter you use named steps, rank rows, keep running totals and averages, and build a shop dashboard.',
      outro: 'The dashboard hangs on the shop wall. It shows the ranking of every item, the running total for the summer and a steady average. Campers stop to read it on their way to the lake. Leilani checks it every morning, like the weather.',
    },
    'sql-u8': {
      title: 'The season report',
      intro: 'The summer ends tomorrow. The campers pack their bags, and the canoes are back on the shore. Tomasz sits with you at the shop counter one last time. "Every year we write a season report for the camp board. This year, I want you to build it from the database." The report needs everything: sales, campers, best sellers, rankings and totals. In this chapter you build the season report of the camp shop, step by step, with tools from the whole course.',
      outro: 'The season report is complete, and every number comes from your queries. Tomasz reads it to the staff around the last campfire. "Our records keeper did this." Next summer, the shop will open with a clean, strong database, ready for new questions.',
    },
  },
};
