// YearInDiff score: one number out of 100 for a year of public GitHub activity.
// Fixed scales (not percentiles), so a score never changes because of other people.
// Shared by the server (leaderboard) and the browser (story slide). Pure function, no I/O.
//
//   Active days    35  share of the year so far with at least one contribution
//   Longest streak 25  log scale, full marks at ~100 days in a row
//   Contributions  20  log scale, full marks at ~2,000
//   Collaboration  15  pull requests + reviews, log scale, full marks at ~200
//   Consistency     5  share of the year's months (so far) with any activity
//
// Bump SCORE_VERSION when the formula changes, so stored scores can be recomputed.

export const SCORE_VERSION = 1;

export const SCORE_PARTS = [
  { key: 'active', label: 'Active days', max: 35 },
  { key: 'streak', label: 'Longest streak', max: 25 },
  { key: 'contributions', label: 'Contributions', max: 20 },
  { key: 'collab', label: 'Collaboration', max: 15 },
  { key: 'consistency', label: 'Consistency', max: 5 },
];

const clamp01 = (x) => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0));
const logScale = (n, full) => clamp01(Math.log1p(Math.max(0, n)) / Math.log1p(full));
const r1 = (x) => Math.round(x * 10) / 10;

/** Months of the stats year that have started so far (12 for past years). */
function monthsSoFar(s) {
  const to = s.range?.to ? new Date(`${s.range.to}T00:00:00Z`) : null;
  if (to && to.getUTCFullYear() === s.year) return to.getUTCMonth() + 1;
  return 12;
}

/** { total, parts: { active, streak, contributions, collab, consistency } }, each rounded to 0.1. */
export function computeScore(s) {
  const t = s.totals || {};
  const months = monthsSoFar(s);
  const activeMonths = (s.byMonth || []).slice(0, months).filter((m) => (m.count ?? m) > 0).length;

  const parts = {
    active: 35 * clamp01(s.activeDays / (s.daysInRange || 365)),
    streak: 25 * logScale(s.streaks?.longest?.length || 0, 100),
    contributions: 20 * logScale(t.contributions || 0, 2000),
    collab: 15 * logScale((t.pullRequests || 0) + (t.reviews || 0), 200),
    consistency: 5 * clamp01(activeMonths / months),
  };
  const total = Object.values(parts).reduce((a, b) => a + b, 0);
  return { total: r1(total), parts: Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, r1(v)])) };
}
