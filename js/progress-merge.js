/**
 * Which copy of a learner's progress to keep when this device and the cloud disagree (pure, tested).
 * The copy with more learning wins: XP, lessons done and unaided checks taken. On a tie the newer one wins.
 */
export function progressScore(state) {
  if (!state) return 0;
  const lessons = Object.values(state.lessons || {}).filter((l) => l && l.done).length;
  const checks = Object.values(state.concepts || {}).reduce((n, c) => n + (Array.isArray(c && c.checks) ? c.checks.length : 0), 0);
  return (state.xp || 0) + lessons * 50 + checks * 5;
}

/** 'cloud' or 'local'. `cloudTime` is when the cloud copy was saved; the local copy's time is its last activity. */
export function chooseProgress(local, cloud, cloudTime = 0) {
  const a = progressScore(local);
  const b = progressScore(cloud);
  if (b > a) return 'cloud';
  if (a > b) return 'local';
  const localTime = Math.max(0, ...Object.values((local && local.lessons) || {}).map((l) => (l && l.done) || 0));
  return cloudTime > localTime ? 'cloud' : 'local';
}
