import { readToken } from './token.ts'

const API = 'https://api.github.com'

/** 활동량 집계 기준 기간. GitHub 공개 이벤트는 최대 90일 · 300건까지만 제공된다. */
export const ACTIVITY_WINDOW_DAYS = 90

/** GitHub가 공개 이벤트로 돌려주는 최대 건수. 점수 만점 기준과 일치시킨다. */
export const ACTIVITY_MAX = 300

/** `/users/{u}/repos`는 한 번에 최대 100개까지만 가져온다. */
export const REPO_PAGE_LIMIT = 100

/** 저장소를 최대 몇 페이지까지 훑을지. 요청 한도와 정확도의 절충값. */
export const REPO_MAX_PAGES = 3

/** 스타·언어 집계가 신뢰 가능한 최대 저장소 수. */
export const REPO_SCAN_LIMIT = REPO_PAGE_LIMIT * REPO_MAX_PAGES

export type GitHubErrorKind =
  | 'not_found'
  | 'rate_limit'
  | 'bad_token'
  | 'network'
  | 'unknown'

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
  /** 빈 저장소는 null로 온다. */
  pushed_at: string | null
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
  archived: boolean
  /** 마지막 푸시 시각. 정렬용이며 푸시 이력이 없으면 null. */
  pushedAt: string | null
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
  followers: number
  following: number
  publicRepos: number
  createdAt: string
  accountAgeYears: number
  totalStars: number
  totalForks: number
  /** 최근 90일 공개 활동 이벤트 수 (커밋 수가 아님) */
  recentActivity: number
  /**
   * 이벤트 조회가 실패해 활동량을 알 수 없는 경우 true.
   * "활동이 0건"과 "조회 실패"는 전혀 다른 상태라서 반드시 구분해야 한다.
   */
  activityUnavailable: boolean
  /** 포크를 제외한 스캔 범위 내 전체 저장소. 정렬·상위 N개 추출은 화면에서 한다. */
  repos: RepoSummary[]
  languages: LanguageStat[]
  /** 저장소가 스캔 한도를 넘어 스타·언어 집계가 일부만 반영된 경우 true */
  repoStatsTruncated: boolean
}

/**
 * 외부에서 온 URL은 스킴을 검증한 뒤에만 href/src로 넘긴다.
 * 지금은 github.com이 만들어 준 값이라 안전하지만, 신뢰 경계에서 한 번
 * 걸러 두면 이후 자유 입력 필드를 렌더하게 되어도 문제가 생기지 않는다.
 */
function safeHttpUrl(raw: string | null | undefined): string | null {
  if (!raw) return null
  try {
    const url = new URL(raw)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null
  } catch {
    return null
  }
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
 * 확인 방법: `npm run build && grep -rE "ghp_[A-Za-z0-9]{20,}" dist/` → 결과 없음이 정상.
 * (길이 조건이 없으면 토큰 입력창 placeholder의 "ghp_…"가 잡혀 오탐이 난다)
 *
 * 배포 환경에서 인증이 필요해지면 토큰을 들고 있는 서버 프록시를 두어야 한다.
 * 클라이언트에 토큰을 안전하게 넣을 방법은 없다.
 *
 * `import.meta.env`는 Vite 전용이라 순수 Node(QA 하네스)에서는 존재하지 않는다.
 * try/catch로 감싸되 `import.meta.env.DEV` 리터럴 자체는 그대로 두어야 한다.
 * Vite가 이 문자열을 정적 치환해야 죽은 가지 제거가 동작하기 때문이다.
 */
function readDevToken(): string | undefined {
  try {
    return import.meta.env.DEV ? import.meta.env.VITE_GITHUB_TOKEN : undefined
  } catch {
    return undefined
  }
}

const DEV_TOKEN: string | undefined = readDevToken()

/**
 * 매 요청마다 토큰을 다시 읽는다.
 *
 * 모듈 로드 시점에 한 번만 읽으면, 사용자가 모달에서 토큰을 저장한 뒤에도
 * 새로고침 전까지 비인증으로 계속 요청하게 된다. 그래서 호출 시점에 조회한다.
 *
 * 우선순위: 사용자가 저장한 토큰 > 개발용 .env 토큰 > 없음(비인증)
 */
function resolveToken(override?: string): string | undefined {
  return override ?? readToken() ?? DEV_TOKEN
}

function buildHeaders(override?: string): HeadersInit {
  const headers: Record<string, string> = { Accept: 'application/vnd.github+json' }

  // 토큰이 있으면 한도가 60/시간 -> 5,000/시간으로 올라간다.
  // 없으면 비인증으로 그대로 동작한다 (토큰은 선택 사항).
  const token = resolveToken(override)
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  return headers
}

async function getJson<T>(url: string, tokenOverride?: string): Promise<T> {
  // 자격 증명을 다른 호스트로 보내지 않는다는 것을 관례가 아니라 구조로 보장한다.
  // GitHub 응답에는 *_url 필드가 많아서, 나중에 그 값을 그대로 넘기는 코드가
  // 하나만 생겨도 토큰이 외부로 나갈 수 있다.
  if (!url.startsWith(`${API}/`)) {
    throw new GitHubError('unknown', '허용되지 않은 주소로의 요청을 차단했어요.')
  }

  let response: Response

  try {
    response = await fetch(url, {
      headers: buildHeaders(tokenOverride),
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

  // 토큰이 틀렸거나 폐기된 경우. 저장된 토큰이 만료됐을 때도 여기로 온다.
  if (response.status === 401) {
    throw new GitHubError(
      'bad_token',
      '토큰이 유효하지 않아요. 폐기되었거나 잘못 입력된 토큰일 수 있어요.',
    )
  }

  // 비인증 요청은 시간당 60회 제한. 초과 시 403 또는 429로 돌아온다.
  if (response.status === 403 || response.status === 429) {
    const remaining = response.headers.get('x-ratelimit-remaining')
    if (remaining === '0' || response.status === 429) {
      // Number(null)과 Number('')은 0이라 isFinite를 통과해 버린다.
      // 헤더가 없으면(429 secondary limit, 헤더 제거 프록시) 시간을 추정하지 않는다.
      const rawReset = response.headers.get('x-ratelimit-reset')
      const reset = rawReset ? Number(rawReset) : Number.NaN
      const waitMs = Number.isFinite(reset) ? reset * 1000 - Date.now() : Number.NaN
      const waitMin = Number.isFinite(waitMs) && waitMs > 0 ? Math.ceil(waitMs / 60000) : null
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

const TOP_LANGUAGE_COUNT = 6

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

  const ranked = [...languageCounts.entries()]
    .map(([name, count]) => ({ name, count, ratio: languageTotal ? count / languageTotal : 0 }))
    .sort((a, b) => b.count - a.count)

  const languages: LanguageStat[] = ranked.slice(0, TOP_LANGUAGE_COUNT)

  // 상위 N개만 자르면 비율 합이 100%가 안 되어 막대가 덜 찬 채로 렌더된다.
  // 나머지를 "기타"로 묶어 항상 100%가 되게 한다.
  const restRatio = ranked.slice(TOP_LANGUAGE_COUNT).reduce((sum, item) => sum + item.ratio, 0)
  if (restRatio > 0) {
    const restCount = ranked.slice(TOP_LANGUAGE_COUNT).reduce((sum, item) => sum + item.count, 0)
    languages.push({ name: '기타', count: restCount, ratio: restRatio })
  }

  // 점수 집계와 동일한 필터를 쓴다. archived를 여기서만 빼면
  // 보관된 저장소의 스타는 점수에 들어가는데 목록에는 안 보여서
  // 사용자가 자기 점수를 화면으로 설명할 수 없게 된다.
  // 화면에서 정렬 기준을 바꿀 수 있으므로 여기서 상위 N개로 자르지 않는다.
  // 스타순 상위 5개만 넘기면 "포크 많은 순"이 그 5개 안에서의 순서가 되어
  // 실제 포크 상위 저장소를 영영 보여 줄 수 없다.
  const summaries: RepoSummary[] = repos
    .filter((repo) => !repo.fork)
    .map((repo) => ({
      name: repo.name,
      url: safeHttpUrl(repo.html_url) ?? '',
      description: repo.description,
      language: repo.language,
      stars: repo.stargazers_count,
      forks: repo.forks_count,
      archived: repo.archived,
      pushedAt: repo.pushed_at,
    }))

  return { totalStars, totalForks, languages, repos: summaries }
}

/**
 * 저장소 목록을 최대 `REPO_MAX_PAGES` 페이지까지 모은다.
 *
 * `sort=pushed`라서 첫 페이지는 "최근에 푸시된 100개"일 뿐, 스타 순이 아니다.
 * 몇 년 방치된 고스타 저장소가 첫 페이지 밖으로 밀리면 스타 합계가
 * 통째로 누락되어 티어가 몇 단계씩 낮게 나온다. 그래서 저장소가 많은
 * 계정은 추가 페이지를 더 받는다. 100개 이하인 대다수 계정은 1요청 그대로다.
 */
async function fetchAllRepos(encoded: string, publicRepos: number): Promise<RawRepo[]> {
  const pages = Math.min(REPO_MAX_PAGES, Math.max(1, Math.ceil(publicRepos / REPO_PAGE_LIMIT)))

  const results = await Promise.all(
    Array.from({ length: pages }, (_, index) =>
      getJson<RawRepo[]>(
        `${API}/users/${encoded}/repos?per_page=${REPO_PAGE_LIMIT}&sort=pushed&page=${index + 1}`,
      ).catch(() => [] as RawRepo[]),
    ),
  )

  return results.flat()
}

/** 실패를 빈 배열로 감추면 "활동 없음"과 구분이 안 되므로 null로 구분한다. */
function fetchEventPage(encoded: string, page: number): Promise<RawEvent[] | null> {
  return getJson<RawEvent[]>(
    `${API}/users/${encoded}/events/public?per_page=100&page=${page}`,
  ).catch(() => null)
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

export interface RateLimitInfo {
  limit: number
  remaining: number
}

interface RawRateLimit {
  resources?: { core?: { limit?: number; remaining?: number } }
}

/**
 * 저장하기 전에 토큰이 실제로 동작하는지 확인한다.
 *
 * `/rate_limit`을 쓰는 이유: 스코프가 하나도 없는 토큰도 통과하며(공개 데이터
 * 조회에는 스코프가 필요 없다), 이 엔드포인트 자체는 한도를 소모하지 않는다.
 * 덤으로 상향된 한도 수치를 사용자에게 바로 보여 줄 수 있다.
 */
export async function verifyToken(token: string): Promise<RateLimitInfo> {
  const trimmed = token.trim()
  if (!trimmed) {
    throw new GitHubError('bad_token', '토큰을 입력해 주세요.')
  }

  const data = await getJson<RawRateLimit>(`${API}/rate_limit`, trimmed)
  const core = data.resources?.core

  const limit = typeof core?.limit === 'number' ? core.limit : 0
  const remaining = typeof core?.remaining === 'number' ? core.remaining : 0

  // 인증이 붙으면 한도가 60을 넘는다. 60 그대로면 토큰이 무시된 것이다.
  if (limit <= 60) {
    throw new GitHubError('bad_token', '토큰이 적용되지 않았어요. 다시 확인해 주세요.')
  }

  return { limit, remaining }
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

  // 저장소 페이지 수는 프로필의 public_repos를 봐야 정하므로 프로필을 먼저 받는다.
  const [user, firstEvents] = await Promise.all([
    getJson<RawUser>(`${API}/users/${encoded}`),
    fetchEventPage(encoded, 1),
  ])

  // 첫 페이지가 꽉 찼을 때만 나머지를 더 가져온다.
  // 요청 한도를 활동이 적은 계정에 낭비하지 않기 위함이다.
  let events = firstEvents
  if (firstEvents !== null && firstEvents.length >= 100) {
    const rest = await Promise.all([fetchEventPage(encoded, 2), fetchEventPage(encoded, 3)])
    events = firstEvents.concat(...rest.map((page) => page ?? []))
  }

  const repos = await fetchAllRepos(encoded, user.public_repos)
  const { totalStars, totalForks, languages, repos: repoSummaries } = summarizeRepos(repos)

  return {
    login: user.login,
    name: user.name,
    avatarUrl: safeHttpUrl(user.avatar_url) ?? '',
    profileUrl:
      safeHttpUrl(user.html_url) ?? `https://github.com/${encodeURIComponent(user.login)}`,
    bio: user.bio,
    company: user.company,
    location: user.location,
    followers: user.followers,
    following: user.following,
    publicRepos: user.public_repos,
    createdAt: user.created_at,
    accountAgeYears: yearsSince(user.created_at),
    totalStars,
    totalForks,
    recentActivity: events === null ? 0 : countRecentActivity(events),
    activityUnavailable: events === null,
    repos: repoSummaries,
    languages,
    repoStatsTruncated: user.public_repos > REPO_SCAN_LIMIT,
  }
}
