/**
 * The coach: turns the learner's insights (js/insights.js) into a few short, kind messages with one action each.
 *
 * It is rule based, so it works offline and for everyone; the optional AI coach (js/ai.js coachNote) only writes
 * a personal summary on top of the same numbers. The rules follow what motivates people to keep learning:
 * competence (show real progress), autonomy (offer a choice, never a demand), and a way back after a break
 * (no guilt). Streak messages never shame. A card the learner closes stays away for three days.
 */
export const SNOOZE_DAYS = 3;
const DAY = 86400000;
const pct = (x) => `${Math.round(x * 100)}%`;

/** Cards the learner has not closed lately, most important first. `now` in milliseconds. */
export function coachCards(ins, state, now, { max = 3 } = {}) {
  const cards = [];
  const add = (card) => cards.push(card);
  const a = ins.activity;
  const hour = new Date(now).getHours();
  const lessonsDone = Object.values(state.lessons || {}).filter((l) => l && l.done).length;

  if (ins.nextCourse && ins.course) {
    const n = ins.nextCourse;
    add({ id: `next-course-${n.id}`, priority: 95, tone: 'cheer', icon: 'trophy', title: `You finished ${ins.course.title}`,
      text: `Next on the ${n.path} path: ${n.title}. Start when you are ready. Your memory checks for ${ins.course.title} keep coming, so nothing is lost.`,
      action: { label: `Start ${n.title}`, kind: 'course', courseId: n.id } });
  }
  const away = ins.learned >= 1 && a.daysSince !== null && a.daysSince >= 3;
  if (away) {
    add({ id: 'comeback', priority: 100, tone: 'warm', icon: 'play', title: 'Welcome back',
      text: `It has been ${a.daysSince} days. Your ideas are not lost: a short warm-up brings them back. Three questions, about two minutes.`,
      action: { label: 'Warm up', kind: 'warmup' } });
  }
  if (!away && ins.atRisk.length >= 2) {
    const n = ins.atRisk.length;
    add({ id: 'rescue', priority: 90, tone: 'nudge', icon: 'memory', title: `${n} ideas will fade soon`,
      text: 'Ideas fade when they are not used. A few quick questions now keep them for weeks.',
      action: { label: 'Practise now', kind: 'rescue' } });
  }
  if (ins.streak.count >= 3 && !ins.streak.doneToday && hour >= 16) {
    add({ id: 'streak', priority: 80, tone: 'nudge', icon: 'flame', title: `Keep your ${ins.streak.count}-day streak`,
      text: 'One short session today is enough. A memory check takes about a minute.',
      action: { label: 'Learn now', kind: 'learn' } });
  }
  const ind = ins.independence;
  if (ind.change !== null && ind.change >= 0.1) {
    add({ id: 'independence', priority: 70, tone: 'cheer', icon: 'solo', title: 'You need less help',
      text: `In the last two weeks you solved ${pct(ind.recent.share)} of practice questions on your own, up from ${pct(ind.before.share)}.` });
  }
  if (ins.learned >= 5 && ins.memoryScore >= 80) {
    add({ id: 'memory-strong', priority: 60, tone: 'cheer', icon: 'lantern', title: 'Your memory is strong',
      text: `About ${ins.memoryScore}% of what you learned is still fresh. That is what lasting learning looks like.` });
  }
  const cal = ins.calibration;
  if (cal.verdict === 'over') {
    add({ id: 'calibration-over', priority: 55, tone: 'info', icon: 'scale', title: 'Check yourself before you trust yourself',
      text: 'Lately you felt more sure than your answers were right. Before a check, ask: could I write this from memory, with no hint?' });
  } else if (cal.verdict === 'under') {
    add({ id: 'calibration-under', priority: 55, tone: 'cheer', icon: 'scale', title: 'You know more than you think',
      text: 'Lately you were right more often than you expected. Trust your first idea a little more.' });
  }
  const t = ins.timeOfDay;
  if (t.best && t.gap >= 0.08) {
    add({ id: 'time-of-day', priority: 40, tone: 'info', icon: 'bolt', title: `You answer best in the ${t.best.label}`,
      text: `${pct(t.best.accuracy)} right on the first try then, against ${pct(t.best.accuracy - t.gap)} at your weakest time. Try to plan new lessons for your best time.` });
  }
  if (ins.pace.weeks !== null && ins.pace.weeks <= 52 && ins.course) {
    add({ id: 'pace', priority: 30, tone: 'info', icon: 'tent', title: `${ins.course.title}: about ${ins.pace.weeks} ${ins.pace.weeks === 1 ? 'week' : 'weeks'} to go`,
      text: `You finish about ${ins.pace.perWeek} lessons a week. ${ins.pace.left} ${ins.pace.left === 1 ? 'lesson is' : 'lessons are'} left. A little more each week brings the end closer.` });
  }
  if (lessonsDone >= 2 && ins.streak.count < 3) {
    add({ id: 'plan', priority: 20, tone: 'info', icon: 'calendar', title: 'Pick a time to learn',
      text: 'People who decide in advance when they will learn keep going longer. Choose a time and add a reminder to your calendar.',
      action: { label: 'Set a reminder', kind: 'settings' } });
  }

  const hidden = (c) => {
    const t0 = state.coach && state.coach.dismissed ? state.coach.dismissed[c.id] : 0;
    return t0 && now - t0 < SNOOZE_DAYS * DAY;
  };
  return cards.filter((c) => !hidden(c)).sort((x, y) => y.priority - x.priority).slice(0, max);
}

export function dismissCard(state, id, now) {
  if (!state.coach) state.coach = { dismissed: {} };
  state.coach.dismissed[id] = now;
}
