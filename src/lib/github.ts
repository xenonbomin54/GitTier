const API = 'https://api.github.com'

/** 활동량 집계 기준 기간. GitHub 공개 이벤트는 최대 90일 · 300건까지만 제공된다. */
export const ACTIVITY_WINDOW_DAYS = 90

/** GitHub가 공개 이벤트로 돌려주는 최대 건수. 점수 만점 기준과 일치시킨다. */
export const ACTIVITY_MAX = 300

/** `/users/{u}/repos`는 한 번에 최대 100개까지만 가져온다. */
export const REPO_PAGE_LIMIT = 100

export type GitHubErrorKind = 'not_found' | 'rate_limit' | 'network' | 'unknown'

export class GitHubError extends Error {
  kind: GitHubErrorKind

  constructor(kind: GitHubErrorKind, message: string) {
    super(message)
    this.name = 'GitHubError'
    this.kind = kind
  }
}

interface RawUser {
  login: string
  name: string | null
  avatar_url: string
  html_url: string
  bio: string | null
  company: string | null
  location: string | null
  blog: string | null
  followers: number
  following: number
  public_repos: number
  created_at: string
}

interface RawRepo {
  name: string
  html_url: string
  description: string | null
  language: string | null
  stargazers_count: number
  forks_count: number
  fork: boolean
  archived: boolean
}

interface RawEvent {
  type: string | null
  created_at: string | null
}

export interface RepoSummary {
  name: string
  url: string
  description: string | null
  language: string | null
  stars: number
  forks: number
}

export interface LanguageStat {
  name: string
  count: number
  ratio: number
}

export interface GitHubStats {
  login: string
  name: string | null
  avatarUrl: string
  profileUrl: string
  bio: string | null
  company: string | null
  location: string | null
  blog: string | null
  followers: number
  following: number
  publicRepos: number
  createdAt: string
  accountAgeYears: number
  totalStars: number
  totalForks: number
  /** 최근 90일 공개 활동 이벤트 수 (커밋 수가 아님) */
  recentActivity: number
  topRepos: RepoSummary[]
  languages: LanguageStat[]
  /** 공개 저장소가 100개를 넘어 스타 합계가 일부만 반영된 경우 true */
  repoStatsTruncated: boolean
}

/**
 * 개발 모드에서만 쓰는 인증 토큰.
 *
 * 이 앱은 백엔드가 없는 클라이언트 전용 SPA라서, Vite가 `VITE_*` 값을
 * 빌드 시점에 번들 문자열로 그대로 박아 넣는다. 즉 토큰을 무조건 붙이면
 * 배포된 JS를 열어본 누구나 토큰을 읽을 수 있다.
 *
 * 그래서 `import.meta.env.DEV` 뒤에 둔다. 프로덕션 빌드에서 이 값은
 * `false`로 치환되고, 번들러가 죽은 가지를 제거하면서 토큰 문자열까지 사라진다.
 * 확인 방법: `npm run build && grep -r "ghp_" dist/` → 결과 없음이 정상.
 *
 * 배포 환경에서 인증이 필요해지면 토큰을 들고 있는 서버 프록시를 두어야 한다.
 * 클라이언트에 토큰을 안전하게 넣을 방법은 없다.
 */
const DEV_TOKEN: string | undefined = import.meta.env.DEV
  ? import.meta.env.VITE_GITHUB_TOKEN
  : undefined

function buildHeaders(): HeadersInit {
  const headers: Record<string, string> = { Accept: 'application/vnd.github+json' }

  // 토큰이 있으면 한도가 60/시간 -> 5,000/시간으로 올라간다.
  // 없으면 비인증으로 그대로 동작한다 (토큰은 선택 사항).
  if (DEV_TOKEN) {
    headers.Authorization = `Bearer ${DEV_TOKEN}`
  }

  return headers
}

async function getJson<T>(url: string): Promise<T> {
  let response: Response

  try {
    response = await fetch(url, {
      headers: buildHeaders(),
    })
  } catch {
    throw new GitHubError('network', '네트워크에 연결할 수 없어요. 연결 상태를 확인해 주세요.')
  }

  if (response.ok) {
    return (await response.json()) as T
  }

  if (response.status === 404) {
    throw new GitHubError('not_found', '그런 사용자를 찾을 수 없어요. 아이디를 다시 확인해 주세요.')
  }

  // 비인증 요청은 시간당 60회 제한. 초과 시 403 또는 429로 돌아온다.
  if (response.status === 403 || response.status === 429) {
    const remaining = response.headers.get('x-ratelimit-remaining')
    if (remaining === '0' || response.status === 429) {
      const reset = Number(response.headers.get('x-ratelimit-reset'))
      const waitMin = Number.isFinite(reset)
        ? Math.max(1, Math.ceil((reset * 1000 - Date.now()) / 60000))
        : null
      throw new GitHubError(
        'rate_limit',
        waitMin
          ? `GitHub API 요청 한도를 넘었어요. 약 ${waitMin}분 뒤에 다시 시도해 주세요.`
          : 'GitHub API 요청 한도를 넘었어요. 잠시 뒤에 다시 시도해 주세요.',
      )
    }
    throw new GitHubError('unknown', 'GitHub가 요청을 거부했어요. 잠시 뒤에 다시 시도해 주세요.')
  }

  throw new GitHubError('unknown', `GitHub에서 예상치 못한 응답을 받았어요. (${response.status})`)
}

function yearsSince(iso: string): number {
  const start = new Date(iso).getTime()
  if (!Number.isFinite(start)) return 0
  return Math.max(0, (Date.now() - start) / (365.25 * 24 * 60 * 60 * 1000))
}

function summarizeRepos(repos: RawRepo[]) {
  let totalStars = 0
  let totalForks = 0
  const languageCounts = new Map<string, number>()

  for (const repo of repos) {
    if (repo.fork) continue // 포크한 저장소는 본인 성과가 아니므로 제외

    totalStars += repo.stargazers_count
    totalForks += repo.forks_count

    if (repo.language) {
      languageCounts.set(repo.language, (languageCounts.get(repo.language) ?? 0) + 1)
    }
  }

  const languageTotal = [...languageCounts.values()].reduce((sum, n) => sum + n, 0)

  const languages: LanguageStat[] = [...languageCounts.entries()]
    .map(([name, count]) => ({ name, count, ratio: languageTotal ? count / languageTotal : 0 }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)

  const topRepos: RepoSummary[] = repos
    .filter((repo) => !repo.fork && !repo.archived)
    .sort((a, b) => b.stargazers_count - a.stargazers_count)
    .slice(0, 5)
    .map((repo) => ({
      name: repo.name,
      url: repo.html_url,
      description: repo.description,
      language: repo.language,
      stars: repo.stargazers_count,
      forks: repo.forks_count,
    }))

  return { totalStars, totalForks, languages, topRepos }
}

function fetchEventPage(encoded: string, page: number): Promise<RawEvent[]> {
  return getJson<RawEvent[]>(
    `${API}/users/${encoded}/events/public?per_page=100&page=${page}`,
  ).catch(() => [])
}

function countRecentActivity(events: RawEvent[]): number {
  const cutoff = Date.now() - ACTIVITY_WINDOW_DAYS * 24 * 60 * 60 * 1000

  // PushEvent의 payload.size/commits가 응답에서 누락되는 경우가 있어
  // 커밋 수 대신 "활동 이벤트 수"를 센다.
  return events.filter((event) => {
    if (!event.created_at) return false
    const at = new Date(event.created_at).getTime()
    return Number.isFinite(at) && at >= cutoff
  }).length
}

export function normalizeUsername(input: string): string {
  return input
    .trim()
    .replace(/^@/, '')
    .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
    .replace(/\/.*$/, '')
}

export function isValidUsername(input: string): boolean {
  // GitHub 규칙: 영숫자와 하이픈, 1~39자, 하이픈으로 시작/종료 불가
  return /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i.test(input)
}

export async function fetchGitHubStats(rawUsername: string): Promise<GitHubStats> {
  const username = normalizeUsername(rawUsername)

  if (!username) {
    throw new GitHubError('not_found', '깃허브 아이디를 입력해 주세요.')
  }
  if (!isValidUsername(username)) {
    throw new GitHubError('not_found', '올바른 형식의 깃허브 아이디가 아니에요.')
  }

  const encoded = encodeURIComponent(username)

  const [user, repos, firstEvents] = await Promise.all([
    getJson<RawUser>(`${API}/users/${encoded}`),
    getJson<RawRepo[]>(`${API}/users/${encoded}/repos?per_page=${REPO_PAGE_LIMIT}&sort=pushed`),
    // 이벤트는 실패해도 치명적이지 않으므로 활동량 0으로 이어서 진행한다.
    fetchEventPage(encoded, 1),
  ])

  // 첫 페이지가 꽉 찼을 때만 나머지를 더 가져온다.
  // 비인증 한도가 시간당 60회뿐이라 활동이 적은 계정에 요청을 낭비하지 않는다.
  const events =
    firstEvents.length < 100
      ? firstEvents
      : firstEvents.concat(
          ...(await Promise.all([fetchEventPage(encoded, 2), fetchEventPage(encoded, 3)])),
        )

  const { totalStars, totalForks, languages, topRepos } = summarizeRepos(repos)

  return {
    login: user.login,
    name: user.name,
    avatarUrl: user.avatar_url,
    profileUrl: user.html_url,
    bio: user.bio,
    company: user.company,
    location: user.location,
    blog: user.blog || null,
    followers: user.followers,
    following: user.following,
    publicRepos: user.public_repos,
    createdAt: user.created_at,
    accountAgeYears: yearsSince(user.created_at),
    totalStars,
    totalForks,
    recentActivity: countRecentActivity(events),
    topRepos,
    languages,
    repoStatsTruncated: user.public_repos > REPO_PAGE_LIMIT,
  }
}
