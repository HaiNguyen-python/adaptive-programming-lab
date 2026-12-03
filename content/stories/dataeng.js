export default {
  course: 'dataeng',
  title: 'The Bike-Share Data Team',
  premise: 'The city of Riverton has a bike-share scheme with green bikes at stations all over town. You join its small data team, led by Priya, to turn messy ride records into clear and useful answers.',
  chapters: {
    'de-u1': {
      title: 'First day at the depot',
      intro: 'The bike-share depot in Riverton is full of green bikes, tools and friendly people. Priya, the team lead, shows you to a desk by the window. "Every ride makes a record," she says. "Where it started, where it ended and how long it took. Our job is to move those records to where people can use them." Tomás, a teammate, shows you a file full of rows. In this chapter you learn what a pipeline does, and how data travels as CSV and JSON.',
      outro: 'You can now read the ride records and write them out again, as CSV rows or as JSON with nested parts. Priya shows you the team board with all the pipelines on it. "Welcome to the team," she says. "Tomorrow we start cleaning."',
    },
    'de-u2': {
      title: 'Messy records',
      intro: 'On Monday, the ride records look strange. Some times are written as text. Some stations are missing. A few rides appear twice. Tomás groans. "If we use this data as it is, the reports will be wrong." Priya stays calm. "Messy data is normal. We clean it and check it before anyone uses it." In this chapter you turn text into the right types, handle missing values and duplicates, and check every row against clear rules.',
      outro: 'The records are clean. Times are real numbers now, missing values are handled, duplicates are gone, and every row passes the quality rules. Tomás runs the report again, and this time the numbers make sense. Priya adds a green tick to the team board.',
    },
    'de-u3': {
      title: 'Questions from the city',
      intro: 'The city office sends questions. Which stations are busiest? How many rides happen each day? Which bikes need repair most often? The answers are hidden in clean rows, but they need some work. Amina, who looks after the bikes, has her own table of repairs. "Can you join my table with the rides?" she asks. In this chapter you group and summarise rows, join two tables, reshape data and add new columns. Then you build a daily summary.',
      outro: 'Your daily summary answers the city office in one clear table. Busy stations, rides per day and repairs per bike are all there, because you grouped, joined and reshaped the data. Amina finds the three bikes that need new brakes first.',
    },
    'de-u4': {
      title: 'A busy summer',
      intro: 'Summer arrives, and so do the riders. The number of ride records grows every day, and the old scripts read the whole history every night. They are getting slow. Priya draws a plan on the whiteboard. "We do not need to carry everything at once. And we only need to load what is new." In this chapter you stream rows, work in batches, load new data safely so a second run does no harm, and split big tables into partitions.',
      outro: 'The summer data flows smoothly. Rows stream through in batches, each night loads only the new rides, and running a load twice gives the same result. Partitions keep the big tables tidy. Tomás leaves the office on time, and the pipeline keeps up with every rider.',
    },
    'de-u5': {
      title: 'Night shift for the pipeline',
      intro: 'The pipeline now has many steps, and they run at night while the team sleeps. Some steps must wait for others. Sometimes the station feed is late, and a step fails. On Tuesday morning, Amina finds an empty report. "Did something go wrong in the night?" she asks. In this chapter you run tasks in the right order, retry failures, and watch that the data stays healthy. Then you build a tiny pipeline runner of your own.',
      outro: 'Your pipeline runner starts each task in the right order, retries when the feed is late and reports clearly when something needs a person. On Wednesday morning, the report is full and correct. Amina checks the monitoring page with her coffee and smiles.',
    },
    'de-u6': {
      title: 'Guessing busy stations',
      intro: 'The team wants to plan ahead. If they know which stations will be busy tomorrow, they can move bikes there tonight. Kenji, who works on models, asks for your help. "A model is only as good as its data," he says. "The features must be fair, and the test must be honest." In this chapter you turn rows into features, split data for training and testing, measure a model, and notice when the data starts to change.',
      outro: 'The busy station model works, and the team trusts it, because the test was fair and nothing leaked. Your checks also watch the data over time. When a new park opens and riders change their habits, the team will notice. Kenji moves the first bikes tonight.',
    },
    'de-u7': {
      title: 'A helper for riders',
      intro: 'Riders send many questions. How do I unlock a bike? What if a dock is full? The help pages have all the answers, but they are long. The team plans a small AI assistant that finds the right part of the help pages. Priya is careful. "We prepare the text well, and we treat the data of our riders with respect." In this chapter you split text into chunks, turn it into toy vectors, find the right chunks, and handle data responsibly.',
      outro: 'The help pages are now in neat chunks, each with its own vector, and the right chunk comes back for a question. Private rider data stays out. Priya reads the test answers with the team. "Helpful and careful," she says. "That is what we want."',
    },
    'de-u8': {
      title: 'Three jobs for friends',
      intro: 'Word spreads about the Riverton data team. Three neighbours in the city ask for help. A weather station by the river needs its readings cleaned and loaded. An animal shelter wants features for a model. And a help desk wants a search for its notes. Priya smiles. "This is a good test for you." This is your capstone. You build three small pipelines, from raw readings to an AI search, with ideas from the whole course.',
      outro: 'All three pipelines run. The weather readings are clean, the shelter has its features, and the help desk search finds the right notes. Priya adds three new cards to the team board, each with your name. "From messy rows to clear answers," she says. "Well done."',
    },
  },
};
