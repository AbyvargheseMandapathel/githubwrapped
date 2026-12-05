// Collects one user's GitHub activity for one calendar year and turns it into "wrapped" stats.

const USER_FIELDS = `
    login name avatarUrl createdAt bio
    followers { totalCount }
    contributionsCollection(from: $from, to: $to) {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      totalPullRequestReviewContributions
      totalRepositoryContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount weekday } }
      }
      pullRequestContributions(first: 100) {
        nodes { pullRequest { additions deletions } }
      }
      commitContributionsByRepository(maxRepositories: 25) {
        contributions { totalCount }
        repository {
          nameWithOwner url stargazerCount isPrivate
          primaryLanguage { name color }
        }
      }
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false,
                 orderBy: { field: STARGAZERS, direction: DESC }) {
      nodes { name stargazerCount createdAt primaryLanguage { name color } }
    }`;

// One GraphQL request for many users: each login gets an alias (u0, u1, ...).
const buildQuery = (n) => `query($from: DateTime!, $to: DateTime!${
  Array.from({ length: n }, (_, i) => `, $l${i}: String!`).join('')}) {${
  Array.from({ length: n }, (_, i) => `
  u${i}: user(login: $l${i}) {${USER_FIELDS}
  }`).join('')}
}`;

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export class StatsError extends Error {
  constructor(message, status = 500) { super(message); this.status = status; }
}

async function graphql(token, logins, from, to) {
  const variables = { from, to };
  logins.forEach((l, i) => { variables[`l${i}`] = l; });
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'git-wrapped-2026',
    },
    body: JSON.stringify({ query: buildQuery(logins.length), variables }),
    cache: 'no-store',
  });
  if (res.status === 401) throw new StatsError('GitHub token is missing or invalid', 500);
  if (res.status === 403 || res.status === 429) throw new StatsError('GitHub rate limit reached. Try again in a few minutes.', 429);
  if (!res.ok) throw new StatsError(`GitHub API error (${res.status})`, 502);
  const body = await res.json();
  // Per-user NOT_FOUND errors come back with a null alias; other errors fail the batch.
  const fatal = body.errors?.find((e) => e.type !== 'NOT_FOUND');
  if (fatal && !body.data) throw new StatsError(fatal.message, 502);
  return logins.map((_, i) => body.data?.[`u${i}`] ?? null);
}

function range(year) {
  const now = new Date();
  const from = new Date(Date.UTC(year, 0, 1));
  const end = new Date(Date.UTC(year, 11, 31, 23, 59, 59));
  if (from > now) throw new StatsError('That year has not started yet', 400);
  return { from, to: end < now ? end : now };
}

function streaks(days) {
  let longest = { length: 0, start: null, end: null };
  let run = 0, runStart = null;
  for (const d of days) {
    if (d.contributionCount > 0) {
      if (run === 0) runStart = d.date;
      run++;
      if (run > longest.length) longest = { length: run, start: runStart, end: d.date };
    } else run = 0;
  }
  // Current streak: counted back from the last day; today with zero does not break it yet.
  let current = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].contributionCount > 0) current++;
    else if (i === days.length - 1) continue;
    else break;
  }
  return { longest, current };
}

function archetype(s) {
  const { commits, pullRequests, issues, reviews } = s.totals;
  const night = s.weekendShare;
  if (s.totals.contributions === 0) return { name: 'The Lurker', blurb: 'Reads every PR. Says nothing. Stars quietly.' };
  if (reviews > commits * 0.5 && reviews > 20) return { name: 'The Staff Engineer', blurb: 'Approves with one emoji. Blocks with one comment.' };
  if (pullRequests > commits * 0.3 && pullRequests > 15) return { name: 'The 10x Teammate', blurb: "You don't just ship. You make everyone else ship." };
  if (issues > pullRequests && issues > 15) return { name: 'The Bug Bounty Hunter', blurb: 'You find it before the users do.' };
  if (s.streaks.longest.length >= 30) return { name: 'The On-Call Hero', blurb: 'Never offline. Pager in one hand, commit in the other.' };
  if (night > 0.35) return { name: 'The Side-Project Founder', blurb: 'Weekdays pay the bills. Weekends are for building.' };
  if (s.newRepos >= 10) return { name: 'The Idea Guy', blurb: 'So many repos, so little time.' };
  if (s.peakDay.count >= 40) return { name: 'The Hackathon Legend', blurb: 'One epic sprint, fuelled by pizza.' };
  return { name: 'The Senior Dev', blurb: 'Steady, wise and always building.' };
}

/** Stats for several users in one GitHub request. Missing users come back as null. */
export async function getStatsMany(token, usernames, year) {
  const { from, to } = range(year);
  const users = await graphql(token, usernames, from.toISOString(), to.toISOString());
  return users.map((u) => (u ? build(u, year, from, to) : null));
}

export async function getStats(token, username, year) {
  const [s] = await getStatsMany(token, [username], year);
  if (!s) throw new StatsError('User not found', 404);
  return s;
}

function build(u, year, from, to) {
  const cc = u.contributionsCollection;
  const days = cc.contributionCalendar.weeks.flatMap((w) => w.contributionDays)
    .filter((d) => d.date.startsWith(String(year)));

  const byWeekday = Array(7).fill(0);
  const byMonth = Array(12).fill(0);
  let peakDay = { date: null, count: 0 }, activeDays = 0, weekend = 0;
  for (const d of days) {
    byWeekday[d.weekday] += d.contributionCount;
    byMonth[Number(d.date.slice(5, 7)) - 1] += d.contributionCount;
    if (d.contributionCount > 0) activeDays++;
    if (d.weekday === 0 || d.weekday === 6) weekend += d.contributionCount;
    if (d.contributionCount > peakDay.count) peakDay = { date: d.date, count: d.contributionCount };
  }
  const total = cc.contributionCalendar.totalContributions;
  const bestWeekday = byWeekday.indexOf(Math.max(...byWeekday));
  const bestMonth = byMonth.indexOf(Math.max(...byMonth));

  // Languages: weighted by commits in each repo; fallback to own repos' main languages.
  const langs = new Map();
  const add = (l, n) => {
    if (!l) return;
    const cur = langs.get(l.name) || { name: l.name, color: l.color || '#888', weight: 0 };
    cur.weight += n; langs.set(l.name, cur);
  };
  const repoContribs = cc.commitContributionsByRepository;
  const commitSum = repoContribs.reduce((a, r) => a + r.contributions.totalCount, 0);
  if (commitSum >= 3) repoContribs.forEach((r) => add(r.repository.primaryLanguage, r.contributions.totalCount));
  else u.repositories.nodes.forEach((r) => add(r.primaryLanguage, 1));
  const langTotal = [...langs.values()].reduce((a, l) => a + l.weight, 0) || 1;
  const topLanguages = [...langs.values()].sort((a, b) => b.weight - a.weight).slice(0, 5)
    .map((l) => ({ name: l.name, color: l.color, percent: Math.round((l.weight / langTotal) * 100) }));

  const topRepos = repoContribs.filter((r) => !r.repository.isPrivate).slice(0, 5).map((r) => ({
    name: r.repository.nameWithOwner,
    url: r.repository.url,
    stars: r.repository.stargazerCount,
    commits: r.contributions.totalCount,
    language: r.repository.primaryLanguage?.name ?? null,
  }));

  // PRs in repos we cannot see (private, deleted) come back as null: skip them.
  const prs = (cc.pullRequestContributions?.nodes || []).filter((n) => n?.pullRequest);
  const newRepos = u.repositories.nodes.filter((r) => r.createdAt.startsWith(String(year))).length;

  const stats = {
    user: {
      login: u.login, name: u.name || u.login, avatarUrl: u.avatarUrl,
      followers: u.followers.totalCount, memberSince: Number(u.createdAt.slice(0, 4)), createdAt: u.createdAt,
    },
    year,
    range: { from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10) },
    totals: {
      contributions: total,
      commits: cc.totalCommitContributions,
      pullRequests: cc.totalPullRequestContributions,
      issues: cc.totalIssueContributions,
      reviews: cc.totalPullRequestReviewContributions,
      reposCreated: cc.totalRepositoryContributions,
      private: cc.restrictedContributionsCount,
    },
    activeDays,
    daysInRange: days.length,
    streaks: streaks(days),
    peakDay,
    bestWeekday: WEEKDAYS[bestWeekday],
    bestMonth: MONTHS[bestMonth],
    weekendShare: total ? +(weekend / total).toFixed(2) : 0,
    byWeekday: WEEKDAYS.map((name, i) => ({ name: name.slice(0, 3), count: byWeekday[i] })),
    byMonth: MONTHS.map((name, i) => ({ name, count: byMonth[i] })),
    calendar: days.map((d) => d.contributionCount),
    calendarStart: days[0]?.date ?? null,
    topLanguages,
    topRepos,
    newRepos,
    totalStars: u.repositories.nodes.reduce((a, r) => a + r.stargazerCount, 0),
    // Lines changed in their pull requests this year (first 100 PRs; `prSampled` says how many were counted).
    linesAdded: prs.reduce((a, n) => a + (n.pullRequest?.additions || 0), 0),
    linesDeleted: prs.reduce((a, n) => a + (n.pullRequest?.deletions || 0), 0),
    prSampled: prs.length,
  };
  stats.archetype = archetype(stats);
  return stats;
}
