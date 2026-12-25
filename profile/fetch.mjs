import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_DIR = path.join(__dirname, 'data');
const OUTPUT_PATH = path.join(DATA_DIR, 'github.json');

const GRAPHQL_QUERY = `
query($login: String!) {
  user(login: $login) {
    login
    name
    avatarUrl
    url
    followers {
      totalCount
    }
    pullRequests {
      totalCount
    }
    issues {
      totalCount
    }
    repositories(
      first: 100
      privacy: PUBLIC
      ownerAffiliations: OWNER
      orderBy: { field: UPDATED_AT, direction: DESC }
    ) {
      totalCount
      nodes {
        name
        description
        url
        isPrivate
        isFork
        stargazerCount
        pushedAt
        updatedAt
        primaryLanguage {
          name
          color
        }
        languages(first: 15, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
    contributionsCollection {
      totalCommitContributions
      totalIssueContributions
      totalPullRequestContributions
      totalPullRequestReviewContributions
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            weekday
          }
        }
      }
    }
  }
}
`;

function calculateStreaks(weeks) {
  const days = [];
  for (const week of weeks || []) {
    for (const day of week.contributionDays || []) {
      days.push({
        date: day.date,
        count: Number(day.contributionCount) || 0,
        weekday: day.weekday
      });
    }
  }

  if (days.length === 0) {
    return {
      currentStreak: { count: 0, startDate: null, endDate: null },
      longestStreak: { count: 0, startDate: null, endDate: null }
    };
  }

  days.sort((a, b) => a.date.localeCompare(b.date));

  let longest = { count: 0, startDate: null, endDate: null };
  let runCount = 0;
  let runStart = null;

  for (const day of days) {
    if (day.count > 0) {
      if (runCount === 0) runStart = day.date;
      runCount += 1;
      if (runCount >= longest.count) {
        longest = { count: runCount, startDate: runStart, endDate: day.date };
      }
    } else {
      runCount = 0;
      runStart = null;
    }
  }

  // Current streak: walk backwards from the latest day (allow today to be 0 if yesterday had contributions)
  let current = { count: 0, startDate: null, endDate: null };
  let idx = days.length - 1;
  if (idx >= 0 && days[idx].count === 0) {
    idx -= 1;
  }
  if (idx >= 0 && days[idx].count > 0) {
    const endDate = days[idx].date;
    let startDate = endDate;
    let count = 0;
    while (idx >= 0 && days[idx].count > 0) {
      startDate = days[idx].date;
      count += 1;
      idx -= 1;
    }
    current = { count, startDate, endDate };
  }

  return { currentStreak: current, longestStreak: longest };
}

function aggregateLanguages(repos) {
  const totals = new Map();
  let grandTotal = 0;

  for (const repo of repos) {
    if (repo.isFork) continue;
    for (const lang of repo.languages || []) {
      const prev = totals.get(lang.name) || { name: lang.name, color: lang.color || null, size: 0 };
      prev.size += lang.size;
      if (!prev.color && lang.color) prev.color = lang.color;
      totals.set(lang.name, prev);
      grandTotal += lang.size;
    }
  }

  const list = Array.from(totals.values())
    .sort((a, b) => b.size - a.size)
    .map((item) => ({
      ...item,
      percentage: grandTotal > 0 ? (item.size / grandTotal) * 100 : 0
    }));

  return { totalBytes: grandTotal, breakdown: list };
}

async function readExistingData() {
  try {
    const raw = await fs.readFile(OUTPUT_PATH, 'utf8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function fetchGraphQL(username, token) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'yashmishra1201-arch-profile-builder',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({
      query: GRAPHQL_QUERY,
      variables: { login: username }
    })
  });

  if (!res.ok) {
    const rateRemaining = res.headers.get('x-ratelimit-remaining');
    const rateReset = res.headers.get('x-ratelimit-reset');
    throw new Error(
      `GitHub GraphQL HTTP ${res.status} (rate remaining: ${rateRemaining ?? 'unknown'}, reset: ${rateReset ?? 'unknown'})`
    );
  }

  const payload = await res.json();
  if (payload.errors?.length) {
    throw new Error(`GitHub GraphQL error: ${payload.errors.map((e) => e.message).join('; ')}`);
  }
  if (!payload.data?.user) {
    throw new Error(`GitHub user "${username}" not found in GraphQL response.`);
  }

  const user = payload.data.user;
  const repos = (user.repositories?.nodes || []).map((r) => ({
    name: r.name,
    description: r.description,
    url: r.url,
    isPrivate: Boolean(r.isPrivate),
    isFork: Boolean(r.isFork),
    stars: r.stargazerCount ?? 0,
    pushedAt: r.pushedAt,
    updatedAt: r.updatedAt,
    primaryLanguage: r.primaryLanguage?.name || null,
    languages: (r.languages?.edges || []).map((e) => ({
      name: e.node.name,
      color: e.node.color,
      size: e.size
    }))
  }));

  const totalStars = repos.reduce((sum, r) => sum + (r.stars || 0), 0);
  const calendar = user.contributionsCollection?.contributionCalendar;
  const weeks = calendar?.weeks || [];
  const { currentStreak, longestStreak } = calculateStreaks(weeks);
  const languageStats = aggregateLanguages(repos);

  return {
    source: 'graphql',
    fetchedAt: new Date().toISOString(),
    profile: {
      login: user.login,
      name: user.name,
      avatarUrl: user.avatarUrl,
      url: user.url,
      followers: user.followers?.totalCount ?? null,
      publicRepos: user.repositories?.totalCount ?? repos.length
    },
    stats: {
      totalContributions: calendar?.totalContributions ?? null,
      pullRequests: user.pullRequests?.totalCount ?? null,
      issues: user.issues?.totalCount ?? null,
      stars: totalStars,
      publicRepos: user.repositories?.totalCount ?? repos.length,
      currentStreak,
      longestStreak
    },
    languages: languageStats,
    calendar: {
      available: weeks.length > 0,
      totalContributions: calendar?.totalContributions ?? null,
      weeks
    },
    repositories: repos
  };
}

async function fetchPublicRestFallback(username, existing) {
  const headers = {
    'User-Agent': 'yashmishra1201-arch-profile-builder',
    Accept: 'application/vnd.github+json'
  };

  const userRes = await fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, { headers });
  if (!userRes.ok) {
    throw new Error(`GitHub REST user fetch failed with HTTP ${userRes.status}`);
  }
  const user = await userRes.json();

  const reposRes = await fetch(
    `https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100&sort=updated`,
    { headers }
  );
  if (!reposRes.ok) {
    throw new Error(`GitHub REST repos fetch failed with HTTP ${reposRes.status}`);
  }
  const rawRepos = await reposRes.json();

  const repos = [];
  for (const r of rawRepos) {
    if (r.private) continue;
    let langs = [];
    try {
      const langRes = await fetch(r.languages_url, { headers });
      if (langRes.ok) {
        const langObj = await langRes.json();
        langs = Object.entries(langObj).map(([name, size]) => ({ name, color: null, size }));
      }
    } catch {
      // Ignore per-repo language error
    }
    repos.push({
      name: r.name,
      description: r.description,
      url: r.html_url,
      isPrivate: Boolean(r.private),
      isFork: Boolean(r.fork),
      stars: r.stargazers_count ?? 0,
      pushedAt: r.pushed_at,
      updatedAt: r.updated_at,
      primaryLanguage: r.language || null,
      languages: langs
    });
  }

  const totalStars = repos.reduce((sum, r) => sum + (r.stars || 0), 0);
  const languageStats = aggregateLanguages(repos);

  // Preserve previous GraphQL-only contribution metrics if they existed and were valid
  const prevHasCalendar = Boolean(existing?.calendar?.available);

  return {
    source: 'rest-public',
    fetchedAt: new Date().toISOString(),
    profile: {
      login: user.login,
      name: user.name,
      avatarUrl: user.avatar_url,
      url: user.html_url,
      followers: user.followers ?? null,
      publicRepos: user.public_repos ?? repos.length
    },
    stats: {
      totalContributions: prevHasCalendar ? existing.stats.totalContributions : null,
      pullRequests: existing?.stats?.pullRequests ?? null,
      issues: existing?.stats?.issues ?? null,
      stars: totalStars,
      publicRepos: user.public_repos ?? repos.length,
      currentStreak: prevHasCalendar ? existing.stats.currentStreak : null,
      longestStreak: prevHasCalendar ? existing.stats.longestStreak : null
    },
    languages: languageStats,
    calendar: prevHasCalendar
      ? existing.calendar
      : { available: false, totalContributions: null, weeks: [] },
    repositories: repos
  };
}

function printTokenInstructions() {
  console.warn(
    [
      '',
      '[fetch] GITHUB_TOKEN is not set.',
      '  GitHub GraphQL contribution calendar, PR counts, and issue counts require a personal access token.',
      '  To enable full GraphQL fetching locally:',
      '    PowerShell:  $env:GITHUB_TOKEN="your_token_here"; npm run fetch',
      '    Bash/zsh:    GITHUB_TOKEN="your_token_here" npm run fetch',
      '  Recommended minimal scope: read:user (and public_repo for public repo stats).',
      '  Falling back to public GitHub REST API for profile, repositories, stars, and language bytes.',
      ''
    ].join('\n')
  );
}

async function main() {
  const configRaw = await fs.readFile(CONFIG_PATH, 'utf8');
  const config = JSON.parse(configRaw);
  const username = config.username;
  const token = process.env.GITHUB_TOKEN?.trim();

  await fs.mkdir(DATA_DIR, { recursive: true });
  const existing = await readExistingData();

  let data = null;
  if (token) {
    try {
      console.log(`[fetch] Fetching GitHub GraphQL data for "${username}"...`);
      data = await fetchGraphQL(username, token);
      console.log(`[fetch] GraphQL fetch succeeded (${data.repositories.length} public repositories).`);
    } catch (err) {
      console.error(`[fetch] GraphQL fetch failed: ${err.message}`);
      if (existing) {
        console.warn('[fetch] Preserving existing profile/data/github.json.');
        return;
      }
      console.warn('[fetch] Attempting public REST fallback...');
      try {
        data = await fetchPublicRestFallback(username, existing);
      } catch (restErr) {
        console.error(`[fetch] Public REST fallback also failed: ${restErr.message}`);
        process.exitCode = 1;
        return;
      }
    }
  } else {
    printTokenInstructions();
    try {
      data = await fetchPublicRestFallback(username, existing);
      console.log(`[fetch] Public REST fetch succeeded (${data.repositories.length} public repositories).`);
    } catch (err) {
      console.error(`[fetch] Public REST fetch failed: ${err.message}`);
      if (existing) {
        console.warn('[fetch] Preserving existing profile/data/github.json.');
        return;
      }
      console.warn('[fetch] Continuing with minimal placeholder data so local rendering can proceed.');
      data = {
        source: 'offline-fallback',
        fetchedAt: new Date().toISOString(),
        profile: {
          login: username,
          name: config.name,
          avatarUrl: null,
          url: config.githubUrl,
          followers: null,
          publicRepos: null
        },
        stats: {
          totalContributions: null,
          pullRequests: null,
          issues: null,
          stars: null,
          publicRepos: null,
          currentStreak: null,
          longestStreak: null
        },
        languages: { totalBytes: 0, breakdown: [] },
        calendar: { available: false, totalContributions: null, weeks: [] },
        repositories: []
      };
    }
  }

  await fs.writeFile(OUTPUT_PATH, JSON.stringify(data, null, 2), 'utf8');
  console.log(`[fetch] Saved normalized data to ${path.relative(ROOT_DIR, OUTPUT_PATH)}`);
}

main().catch((err) => {
  console.error('[fetch] Unexpected error:', err);
  process.exit(1);
});
