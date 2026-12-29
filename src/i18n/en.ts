import type { ExclusionRule } from '../domain/exclusions';

/** "Net stars" becomes "net stars" within a sentence, "HN points" stays. */
const inSentence = (label: string) =>
  label.replace(/^[A-Z](?=[a-z])/, (first) => first.toLowerCase());

export const en = {
  nav: {
    discover: 'Discover',
    gems: 'Hidden gems',
    gemsShort: 'Gems',
    new: 'New',
    community: 'Community',
    watchlist: 'Watchlist',
    search: 'Search',
    searchProjects: 'Search projects',
    subscribe: 'Subscribe',
    switchLanguage: 'Auf Deutsch wechseln',
  },
  views: {
    discover: {
      title: 'Trending repositories',
      hint: 'Ranked by net stars gained between GitHub snapshots.',
      leaders: 'Top movers',
    },
    gems: {
      title: 'Hidden gems',
      hint: 'Growing projects with 20 to 999 stars, ranked by percentage gain.',
      leaders: 'Top movers',
    },
    new: {
      title: 'New on the radar',
      hint: 'Projects that entered the sample in the last 72 hours, ranked by stars gained since then.',
      leaders: 'Fastest starts',
    },
    community: {
      title: 'Hacker News',
      hint: 'Tracked repositories linked in recent Hacker News stories.',
      leaders: 'Most discussed',
    },
    watchlist: {
      title: 'Your watchlist',
      hint: 'Changes since you saved each project. Updated with every reading while a project is in the sample. Stored on this device.',
      leaders: 'Saved projects',
    },
    search: {
      title: 'GitHub search',
      hint: 'GitHub search results by total stars. Save projects to track future changes.',
      leaders: 'Most stars',
    },
    x: {
      title: 'Signals from X',
      hint: 'Seven days of link counts, imported on this device.',
      leaders: 'Most discussed',
    },
  },
  metrics: {
    stars: 'Stars',
    forks: 'Forks',
    starDelta: 'Net stars',
    forkDelta: 'Net forks',
    growthPercent: 'Growth',
    hnPoints: 'HN points',
    hnPointsShort: 'HN pts',
    xPosts: 'X posts',
    xPostsShort: 'X · 7d',
    notMeasured: 'New',
    pending: 'Pending',
  },
  intro: {
    updated: 'Updated',
    snapshot: 'Snapshot',
    measured: (measured: number, pending: number) => `${measured} measured · ${pending} pending`,
    projects: (count: number) => `${count} ${count === 1 ? 'project' : 'projects'}`,
    window: { day: '24h', days: (count: number) => `${count}d`, all: 'Since start' },
    windowUnavailable: 'Waiting for a matching observation',
    connectX: 'Connect X',
    xSignals: 'X signals',
    manageX: 'Manage',
    firstMeasurements: (date: string) =>
      `First measurements from ${date}. More time windows unlock as new readings arrive.`,
  },
  filters: {
    allTopics: 'All topics',
    language: 'Language',
    allLanguages: 'All languages',
    ready: 'Ready to try',
    readyHint:
      'Has a release, a licence GitHub recognises and a push in the last 14 days. Says nothing about quality.',
    clearQuery: (query: string) => `Remove the filter "${query}"`,
    xWeek: (start: string) => `${start} UTC + 7d`,
  },
  empty: {
    watchlistTitle: 'Your watchlist is empty',
    watchlistHint: 'Save a repository to track it on this device.',
    noMatchTitle: 'No matching projects',
    noMatchHint: 'Reset filters or search for a new topic.',
    browseAll: 'Browse all projects',
  },
  visit: {
    since: (date: string) => `Since your last visit on ${date}:`,
    releases: (count: number) =>
      `${count} ${count === 1 ? 'release' : 'releases'} on your watchlist`,
    arrivals: (count: number) => `${count} new ${count === 1 ? 'project' : 'projects'}`,
    gained: (name: string, stars: string) => `${name} gained most with ${stars} stars`,
    releasesTitle: 'Releases on your watchlist',
    arrivalsTitle: 'New on the radar',
    gainsTitle: 'Largest gains',
    dismiss: 'Hide what changed',
  },
  subscribe: {
    title: 'Subscribe',
    intro:
      'Follow the radar in your feed reader. No account and no email address. Copy a link and add it to your reader.',
    weekly: 'The week on GitHub',
    weeklyHint: 'Mondays: the ten largest gains and three small projects',
    arrivals: 'All new projects',
    arrivalsHint: 'Every project that enters the sample',
    byTopic: 'New projects by topic',
    releases: 'Releases of your saved projects',
    releasesText:
      'GitHub has a feed for the releases of every repository. This file adds those of your whole watchlist to your reader at once, through its OPML import.',
    exportReleases: (count: number) =>
      count === 0
        ? 'Save a project first'
        : `Export ${count} ${count === 1 ? 'feed' : 'feeds'} (OPML)`,
  },
  radar: {
    chartLabel: 'The ranking as a radar by topic, or as a mountain range',
  },
  scene: {
    label: 'View',
    radar: 'Radar',
    peaks: 'Peaks',
  },
  stage: {
    topics: 'Topics',
    readRadar: (metric: string) => `Further out: more ${inSentence(metric)}. Size: total stars.`,
    pickRadar: 'Pick a dot for details, a topic to zoom in.',
    readPeaks: (metric: string) => `Every summit is a project. Height: ${inSentence(metric)}.`,
    pickPeaks: 'Pick a summit for details.',
  },
  inspector: {
    open: 'Open on GitHub',
    details: 'Details',
    pushed: 'Pushed',
    previous: 'Previous project',
    next: 'Next project',
    rank: (place: number, total: number) => `Rank ${place} of ${total}`,
  },
  lead: {
    leads: 'leads with',
    unit: {
      stars: (value: number): string => (value === 1 ? 'star' : 'stars'),
      starDelta: (value: number): string => (Math.abs(value) === 1 ? 'star' : 'stars'),
      growthPercent: (_value: number): string => 'growth',
      hnPoints: (value: number) => `${value === 1 ? 'point' : 'points'} on Hacker News`,
      xPosts: (value: number) => `${value === 1 ? 'post' : 'posts'} on X in seven days`,
    },
    period: {
      day: 'in 24 hours',
      days: (count: number) => `in ${count} days`,
      all: 'since tracking began',
    },
    share: 'Share',
    windowLabel: 'Period',
  },
  table: {
    title: 'All results',
    method: 'Method',
    repository: 'Repository',
    actions: 'Actions',
    upkeep: 'Last push',
    releaseFeeds: 'Release feeds',
    addXData: 'Add X data',
    compare: (name: string) => `Compare ${name}`,
    openOnGitHub: (name: string) => `Open ${name} on GitHub`,
    page: (current: number, total: number) => `Page ${current} / ${total}`,
    previous: 'Previous',
    next: 'Next',
  },
  bookmark: {
    save: (name: string) => `Save ${name}`,
    remove: (name: string) => `Remove ${name}`,
    saved: 'Saved on this device',
    removed: 'Removed from watchlist',
    sessionOnly: 'Session only. Browser storage unavailable.',
  },
  details: {
    checkGitHub: 'Check GitHub now',
    checking: 'Updating…',
    updated: 'Counters updated',
    updateFailed: 'GitHub unavailable or identity changed. Try later.',
    created: 'Created',
    lastPush: 'Last push',
    latestRelease: 'Latest release',
    followReleases: 'Release feed',
    compare: 'Compare',
    share: 'Share',
  },
  history: {
    title: 'Star history',
    observations: (count: string) => `${count} observations`,
    firstReading: 'First reading recorded. Changes appear after the next reading.',
  },
  community: {
    title: 'Community',
    importCounts: 'Import counts',
    postsLinking: 'Posts linking to this repo',
    searchX: 'Search X',
    points: (points: number) => `Hacker News · ${points} ${points === 1 ? 'pt' : 'pts'}`,
    comments: (count: number) => `${count} ${count === 1 ? 'comment' : 'comments'}`,
    search: 'Search',
  },
  compare: {
    title: 'Compare projects',
    secondProject: 'Second project',
    noSharedWindow: 'No matching time windows. Only totals are compared.',
    open: (name: string) => `Open ${name}`,
    share: 'Share comparison',
  },
  share: {
    title: 'Share project',
    titlePair: 'Share comparison',
    landscape: 'X / Medium',
    portrait: 'LinkedIn',
    post: 'Post',
    copyText: 'Copy text',
    copyLink: 'Copy link',
    copied: 'Copied',
    note: 'The PNG freezes this reading. Project links open the latest available data.',
    since: (delta: string, date: string) => `${delta} since ${date} UTC`,
    card: {
      netChange: 'GitHub stars gained, net',
      compared: 'GitHub stars compared',
      publicRepositories: 'Public repositories',
      netNewStars: 'Net new stars',
      xPosts: (count: string) => `${count} X posts with links in 7 days`,
    },
  },
  search: {
    title: 'Search projects',
    keyword: 'Keyword',
    placeholder: 'Repository, topic or language',
    filter: 'Filter',
    searchGitHub: 'Search GitHub',
    searching: 'Searching…',
    invalid: 'Enter a topic, for example MCP.',
    noResults: 'No projects matched that search.',
    unavailable: 'GitHub is unavailable or rate limited. Try again later or use local search.',
    note: 'GitHub search sends only your query directly to GitHub. Up to 50 public projects, 3 to 90 days old and at least 20 stars. No paid API calls.',
  },
  x: {
    title: 'Connect X privately',
    readTitle: 'Read the conversation',
    readText: 'Open the search on X for links to this repository. No developer account required.',
    findPosts: (name: string) => `Find posts about ${name}`,
    privateTitle: 'Private analysis with your own X account',
    privateText:
      'Optional. Enter your app-only Bearer Token in your terminal. Only api.x.com receives it. This page reads counts from a CSV, never your token.',
    pick: (count: number, max: number) => `1. Pick up to ${max} projects · ${count}/${max}`,
    estimated: 'Estimated',
    costNote: 'One Counts All request per project, charged to your X credits.',
    checkPricing: 'Check pricing',
    runTitle: '2. Review and run locally',
    runText:
      'Python 3.10+. In the download folder, run the command. Inspect the code first. Nothing is sent until you type START and enter your token.',
    viewSource: 'View source',
    copyCommand: 'Copy command',
    importTitle: '3. Import totals',
    importText:
      'Seven complete UTC days of posts linking to each repository, excluding reposts. Counts stay in this browser.',
    importCsv: 'Import counts CSV',
    pasteInstead: 'Paste CSV instead',
    pasteWarning: 'Paste the counts only. Never paste API keys.',
    checkAndImport: 'Check and import',
    invalidCsv:
      'Check the CSV. Use tracked project names and seven consecutive, completed UTC days for every repository.',
    replaceWeek: 'Replace the earlier X window with this one?',
    clear: 'Clear local X counts',
    updated: 'Local counts updated',
    sessionOnly: 'Session only',
  },
  leftOut: {
    title: 'Left out',
    intro:
      'The daily search found these repositories, and a rule kept them out of the ranking. That is a pattern, not proof of anything. A rule can also hit an honest project.',
    noLinks:
      'The names are not links on purpose. Some pages like these exist only to lead visitors to a download somewhere else.',
    empty: 'Nothing to show yet. The list fills with the next daily search.',
    rules: {
      'no-forks': 'At least 100 stars and not a single fork',
      'few-forks': 'At least 300 stars and fewer than 3 forks per 1,000 stars',
      'search-topics': 'At least three topics worded like search queries',
      abuse: 'The description or a topic names bulk accounts or fake audiences',
    } satisfies Record<ExclusionRule, string>,
    counters: (stars: number, forks: number, number: (value: number) => string) =>
      `${number(stars)} stars, ${number(forks)} ${forks === 1 ? 'fork' : 'forks'}`,
    checked: (date: string) => `checked ${date}`,
    allRules: 'All rules',
    report: 'Report a wrong entry',
  },
  methodology: {
    title: 'Sources & methodology',
    radarTitle: 'How to read the radar',
    radarText:
      'Each dot is a repository. The sector indicates its topic, and larger dots have more total stars. The farther out a dot sits, the larger its value, on a logarithmic scale; zero and negative values stay on the inner ring. The angle within a sector has no meaning. The table shows exact values.',
    changeTitle: 'Measured change',
    changeText:
      'Net stars = latest count minus an earlier count. Growth divides that difference by the earlier count. Time windows require an observation within four hours of the target. Since start begins at each project’s oldest retained reading, up to 35 days back. No baseline means pending, never zero.',
    comparable: (comparable: number, total: number) => `${comparable} / ${total} comparable`,
    sampleTitle: 'Sample and limitations',
    sampleText:
      'The sample holds up to 240 public repositories from six topics. Young projects that already drew attention are added daily. When the sample is full, the projects with the least growth over the last seven days make room. Repositories that match one of three public rules for unusual figures are left out. That is a pattern, not proof that stars were bought. Tools that describe themselves as made for bulk account creation or fake audiences are left out too. A sample can miss projects. Stars and forks do not establish real usage, security or quality. Descriptions are the authors’ claims.',
    showLeftOut: (count: number) =>
      count > 0 ? `See what was left out (${count})` : 'See what was left out',
    hackerNewsText:
      'Hacker News points come from direct GitHub links in up to 1,000 recent submissions over seven days via Algolia. A missing match does not rule out other discussions.',
    unavailable: 'Unavailable',
    privacyTitle: 'Your device, your keys',
    privacyText:
      'No Radar login or analytics. Your watchlist, the time of your last visit and imported counts stay in this browser. Avatars load from GitHub. Manual searches and watchlist checks go directly to GitHub. X is optional. Its app-only token is entered locally, never in this site. Link counts exclude reposts.',
    fullMethod: 'Full methodology',
    xSource: 'X client source',
  },
  footer: {
    leftOut: 'Left out',
    sources: 'Sources & privacy',
    data: 'Open data (JSON)',
  },
  boot: {
    loading: 'Loading Wealthior Radar…',
    failed: 'Unable to load the radar',
    reload: 'Reload',
  },
  close: 'Close',
  back: 'Back',
  until: 'to',
};

export type Messages = typeof en;
