// Workplace missions for the Data Engineering & AI course: one per unit, made of items that already exist in the
// course (see docs/GROWTH_BRIEF.md section 4). The briefs set a realistic task and never contradict the items.
export default {
  course: 'dataeng',
  missions: [
    {
      id: 'de-m1', unitId: 'de-u1', title: 'Your first week on the data team', from: 'Priya, team lead',
      brief: 'Welcome to the data team! Next week we connect a new source of readings, and you will help me build the pipeline. Before we touch the real feed, here are four small warm-up tasks from our practice set: keep only the good rows, fix a column picker that stops with an error, and add up values from CSV text and from JSON lines. Take your time, and ask if anything is unclear.',
      steps: [
        { lessonId: 'de-what-is-de', step: 6 },
        { lessonId: 'de-rows-schemas', step: 9 },
        { lessonId: 'de-csv', step: 9 },
        { lessonId: 'de-json', step: 9 },
      ],
      debrief: 'You filtered rows, fixed a small bug in a select step, and read both CSV and JSON Lines. These are the first jobs of almost every pipeline: get the data in, keep the right rows and check that the numbers add up.',
    },
    {
      id: 'de-m2', unitId: 'de-u2', title: 'Broken rows from the weather station', from: 'Mikko, data engineer',
      brief: 'Good morning! The weather station in Tampere sends broken rows again: numbers written as text that do not convert, empty values, and the same row sent twice. Before I add checks to that feed, could you practise each fix on smaller data sets from other teams? Four tasks: convert text to numbers safely, fix an average that counts missing values, remove duplicates with a clean key, and write a quality rule.',
      steps: [
        { lessonId: 'de-convert-types', step: 9 },
        { lessonId: 'de-missing', step: 7 },
        { lessonId: 'de-duplicates', step: 10 },
        { lessonId: 'de-validation', step: 9 },
      ],
      debrief: 'Safe conversion, careful averages, clean keys for duplicates and clear quality rules are the checks that keep bad rows out of a table. With them in place, a broken feed gives a short list of problems instead of a wrong report.',
    },
    {
      id: 'de-m3', unitId: 'de-u3', title: 'A daily summary for the shop team', from: 'Amara, analytics lead',
      brief: 'Hello! The shop team would like a daily summary of what was sold, per day and per product. To build it we need three tools: group and summarise, join two tables, and reshape rows. Please warm up on each one with a small practice task. In the last task you put them together and print the summary itself, one line per day and product.',
      steps: [
        { lessonId: 'de-group-aggregate', step: 8 },
        { lessonId: 'de-joins', step: 10 },
        { lessonId: 'de-reshape', step: 4 },
        { lessonId: 'de-build-report', step: 9 },
      ],
      debrief: 'You fixed a total that stopped with an error, joined two tables so no row was lost, pivoted long rows into a wide table and built a real report. Reports like this are what many people in a company read every morning.',
    },
    {
      id: 'de-m4', unitId: 'de-u4', title: 'The load that ran twice', from: 'Kenji, platform engineer',
      brief: 'Hi! Last night our nightly load ran twice by mistake, and the data is also getting too big to read in one go. Let us make the loads lighter and safe to repeat. Four small tasks: chain generator stages, fix a batch loop, load only new rows with a watermark and an upsert, and split readings into partitions by station.',
      steps: [
        { lessonId: 'de-generators', step: 4 },
        { lessonId: 'de-batches', step: 9 },
        { lessonId: 'de-incremental', step: 9 },
        { lessonId: 'de-partitioning', step: 10 },
      ],
      debrief: 'Generators and batches keep memory small, a watermark with an upsert makes a load safe to run again, and partitions let a report read only the part it needs. A load that can run twice without harm lets the whole team sleep well.',
    },
    {
      id: 'de-m5', unitId: 'de-u5', title: 'A calm night for the pipeline', from: 'Sofia, on-call engineer',
      brief: 'Hello! This week I am on call for our pipelines, and I would like them to look after themselves a little better. Can you help with four small pieces? Find which tasks are ready to run, retry a task that fails with growing waits, raise alerts when the data is low or old, and fix a runner that says every task is ok.',
      steps: [
        { lessonId: 'de-dag', step: 6 },
        { lessonId: 'de-retries', step: 10 },
        { lessonId: 'de-monitoring', step: 10 },
        { lessonId: 'de-build-runner', step: 6 },
      ],
      debrief: 'You ran tasks in the order of their needs, retried with backoff, wrote monitoring checks and made a runner report failures honestly. A pipeline that retries small problems and tells people about big ones is much easier to look after.',
    },
    {
      id: 'de-m6', unitId: 'de-u6', title: 'Fair data for the new model', from: 'Oluwaseun, machine learning engineer',
      brief: 'Hi! Our team is training a small model, and I want the data behind it to be fair and honest. Before we start, please help me with four checks on practice data. Scale a feature with min-max scaling, stop the test rows from leaking into the scaling, measure precision and recall, and watch for drift in new data.',
      steps: [
        { lessonId: 'de-features', step: 7 },
        { lessonId: 'de-splits-leakage', step: 8 },
        { lessonId: 'de-metrics', step: 10 },
        { lessonId: 'de-drift', step: 10 },
      ],
      debrief: 'Good features, a clean split, honest metrics and a drift check are the data side of machine learning. A model is only as trustworthy as the data and the tests around it, and you just built both.',
    },
    {
      id: 'de-m7', unitId: 'de-u7', title: 'Notes for the help assistant', from: 'Leila, AI team',
      brief: 'Hello! We are building a help assistant that answers questions from our own notes. The notes must be cut into chunks, turned into vectors, searched, and cleaned of private details before anything reaches the model. Here are four small tasks, one for each part. The data is from our practice set, so the topics will change from task to task.',
      steps: [
        { lessonId: 'de-text-chunks', step: 8 },
        { lessonId: 'de-embeddings', step: 8 },
        { lessonId: 'de-retrieval', step: 10 },
        { lessonId: 'de-responsible-data', step: 10 },
      ],
      debrief: 'You fixed chunking and a similarity score, built a prompt from the best matches and hid phone numbers and emails. That is the path that notes take before an assistant can use them: clean, searchable and safe.',
    },
    {
      id: 'de-m8', unitId: 'de-u8', title: 'Three pipelines before the review', from: 'Priya, team lead',
      brief: 'Hello again! On Friday we show our three new pipelines to the rest of the company: the weather readings, the features for the shelter model, and the help desk search. Before the review, please finish one last piece of each. Quarantine readings that are not numbers or are out of range, print daily averages, build the feature rows, and build the prompt for the search.',
      steps: [
        { lessonId: 'de-capstone-1', step: 7 },
        { lessonId: 'de-capstone-1', step: 10 },
        { lessonId: 'de-capstone-2', step: 10 },
        { lessonId: 'de-capstone-3', step: 8 },
      ],
      debrief: 'You finished three pipelines from start to end: clean readings with a quarantine list, model features, and a search that builds a prompt. That is a small version of the work a data team does every week. Well done.',
    },
  ],
};
