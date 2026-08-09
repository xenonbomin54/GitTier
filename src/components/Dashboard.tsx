import { useMemo, useState } from 'react'
import type { GitHubStats, RepoSummary } from '../lib/github'
import { ACTIVITY_WINDOW_DAYS, REPO_SCAN_LIMIT } from '../lib/github'
import { calculateTier } from '../lib/tier'
import TierBadge from './TierBadge'
import StatCard from './StatCard'
import LanguageBar from './LanguageBar'

function StarIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2.5l2.9 5.9 6.5.95-4.7 4.58 1.11 6.47L12 17.4l-5.81 3-1.11-6.47L.38 9.35l6.5-.95L12 2.5z" />
    </svg>
  )
}

function UsersIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M9 11a4 4 0 100-8 4 4 0 000 8zm0 2c-3.3 0-6 1.8-6 4v2h12v-2c0-2.2-2.7-4-6-4zm8.5-2a3.5 3.5 0 100-7 3.5 3.5 0 000 7zm.5 2c-.9 0-1.7.15-2.4.4 1.2.95 1.9 2.2 1.9 3.6v2h5v-2c0-2.2-2.3-4-4.5-4z" />
    </svg>
  )
}

function RepoIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M5 3.5A2.5 2.5 0 017.5 1H19a1 1 0 011 1v15a1 1 0 01-1 1H7.5a.5.5 0 000 1H19a1 1 0 110 2H7.5A2.5 2.5 0 015 18.5v-15zm3 .5v11h10V4H8z" />
    </svg>
  )
}

function PulseIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
      <path d="M2 12h4l3-8 4 16 3-8h6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function ForkIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M6 3a3 3 0 00-1 5.83V10a3 3 0 003 3h2v2.17a3 3 0 102 0V13h2a3 3 0 003-3V8.83A3 3 0 1016 8.83V10a1 1 0 01-1 1H9a1 1 0 01-1-1V8.83A3 3 0 006 3z" />
    </svg>
  )
}

function formatJoinDate(iso: string): string {
  const date = new Date(iso)
  if (!Number.isFinite(date.getTime())) return '-'
  return `${date.getFullYear()}년 ${date.getMonth() + 1}월`
}

/** 목록에 보여 줄 저장소 개수. 정렬 기준이 바뀌어도 개수는 같다. */
const TOP_REPO_COUNT = 5

const REPO_SORTS = [
  { key: 'stars', label: '스타순' },
  { key: 'forks', label: '포크순' },
  { key: 'recent', label: '최근 업데이트' },
] as const

type RepoSortKey = (typeof REPO_SORTS)[number]['key']

/** 푸시 이력이 없거나 날짜가 깨진 저장소는 0으로 취급해 목록 끝으로 보낸다. */
function pushedTime(repo: RepoSummary): number {
  if (!repo.pushedAt) return 0
  const time = new Date(repo.pushedAt).getTime()
  return Number.isFinite(time) ? time : 0
}

function sortRepos(repos: RepoSummary[], key: RepoSortKey): RepoSummary[] {
  const sorted = [...repos]
  switch (key) {
    case 'forks':
      return sorted.sort((a, b) => b.forks - a.forks)
    case 'recent':
      return sorted.sort((a, b) => pushedTime(b) - pushedTime(a))
    default:
      return sorted.sort((a, b) => b.stars - a.stars)
  }
}

interface DashboardProps {
  stats: GitHubStats
}

function Dashboard({ stats }: DashboardProps) {
  const result = calculateTier(stats)

  const [repoSort, setRepoSort] = useState<RepoSortKey>('stars')
  const visibleRepos = useMemo(
    () => sortRepos(stats.repos, repoSort).slice(0, TOP_REPO_COUNT),
    [stats.repos, repoSort],
  )

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 px-4 pb-20">
      {/* 프로필 + 티어 */}
      <section
        className="animate-rise rounded-3xl p-6 sm:p-8"
        style={{
          // 티어색 그라디언트는 카드 배경으로만 넣는다.
          backgroundImage: `linear-gradient(150deg, ${result.tier.color}33 0%, rgba(255,255,255,0.07) 45%, rgba(255,255,255,0.02) 100%)`,
        }}
      >
        <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
          <img
            src={stats.avatarUrl}
            alt={`${stats.login}의 프로필 이미지`}
            width={96}
            height={96}
            loading="lazy"
            className="h-24 w-24 shrink-0 rounded-2xl object-cover"
          />

          <div className="flex-1 text-center sm:text-left">
            <h2 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              {stats.name ?? stats.login}
            </h2>
            <a
              href={stats.profileUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="mt-0.5 inline-block text-sm font-medium text-white/45 transition hover:text-white/80"
            >
              @{stats.login} ↗
            </a>

            {stats.bio ? (
              <p className="mt-3 text-sm leading-relaxed text-white/70">{stats.bio}</p>
            ) : null}

            <div className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-white/40 sm:justify-start">
              {stats.company ? <span>🏢 {stats.company}</span> : null}
              {stats.location ? <span>📍 {stats.location}</span> : null}
              <span>🗓 {formatJoinDate(stats.createdAt)} 가입</span>
            </div>
          </div>
        </div>

        <div className="mt-8 pt-8">
          <TierBadge result={result} />
        </div>
      </section>

      {/* 핵심 지표 */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          icon={<StarIcon />}
          label="받은 스타"
          value={stats.totalStars}
          hint={
            stats.repoStatsTruncated
              ? `최근 ${REPO_SCAN_LIMIT}개 저장소 기준 (일부 누락)`
              : '포크 저장소 제외'
          }
          accent="#f59e0b"
          delayMs={0}
        />
        <StatCard
          icon={<UsersIcon />}
          label="팔로워"
          value={stats.followers}
          hint={`팔로잉 ${stats.following.toLocaleString('ko-KR')}명`}
          accent="#38bdf8"
          delayMs={60}
        />
        <StatCard
          icon={<RepoIcon />}
          label="공개 저장소"
          value={stats.publicRepos}
          suffix="개"
          hint={`포크 ${stats.totalForks.toLocaleString('ko-KR')}회`}
          accent="#34d399"
          delayMs={120}
        />
        <StatCard
          icon={<PulseIcon />}
          label="최근 활동"
          value={stats.recentActivity}
          suffix={stats.activityUnavailable ? undefined : '건'}
          hint={
            stats.activityUnavailable
              ? '조회 실패 — 점수에서 제외됨'
              : `최근 ${ACTIVITY_WINDOW_DAYS}일 공개 이벤트`
          }
          unavailable={stats.activityUnavailable}
          accent="#c084fc"
          delayMs={180}
        />
      </section>

      {/* 점수 구성 */}
      <section
        className="animate-rise rounded-3xl bg-gradient-to-b from-white/[0.08] to-white/[0.025] p-6 sm:p-8"
        style={{ animationDelay: '240ms' }}
      >
        <h3 className="text-lg font-bold text-white">점수 구성</h3>

        {result.activityUnavailable ? (
          <p className="mt-3 rounded-xl bg-amber-400/15 px-3 py-2 text-xs text-amber-200">
            활동량을 가져오지 못해 나머지 항목만으로 환산한 점수입니다. 실제 티어와 다를 수 있어요.
          </p>
        ) : null}

        {stats.repoStatsTruncated ? (
          <p className="mt-3 rounded-xl bg-amber-400/15 px-3 py-2 text-xs text-amber-200">
            공개 저장소가 {stats.publicRepos.toLocaleString('ko-KR')}개라 최근 {REPO_SCAN_LIMIT}개만
            집계했습니다. 스타 합계와 언어 분포가 실제보다 적게 나올 수 있어요.
          </p>
        ) : null}

        <ul className="mt-6 space-y-4">
          {result.breakdown.map((item) => (
            <li key={item.key}>
              <div className="flex items-baseline justify-between gap-3">
                <div className="min-w-0">
                  <span className="text-sm font-semibold text-white/85">{item.label}</span>
                  <span className="ml-2 text-xs text-white/35">{item.hint}</span>
                </div>
                <span className="shrink-0 text-sm tabular-nums text-white/50">
                  <span className={`font-bold ${result.tier.text}`}>{item.points}</span>
                  <span className="text-white/25"> / {item.max}</span>
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/8">
                <div
                  className="h-full rounded-full transition-[width] duration-1000 ease-out"
                  style={{
                    width: `${(item.points / item.max) * 100}%`,
                    backgroundColor: result.tier.color,
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* 언어 분포 */}
      <section
        className="animate-rise rounded-3xl bg-gradient-to-b from-white/[0.08] to-white/[0.025] p-6 sm:p-8"
        style={{ animationDelay: '300ms' }}
      >
        <h3 className="text-lg font-bold text-white">주 사용 언어</h3>
        <div className="mt-6">
          <LanguageBar languages={stats.languages} />
        </div>
      </section>

      {/* 대표 저장소 */}
      {stats.repos.length > 0 ? (
        <section
          className="animate-rise rounded-3xl bg-gradient-to-b from-white/[0.08] to-white/[0.025] p-6 sm:p-8"
          style={{ animationDelay: '360ms' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-bold text-white">대표 저장소</h3>

            <div
              role="group"
              aria-label="저장소 정렬 기준"
              className="flex gap-1 rounded-full bg-white/[0.06] p-1"
            >
              {REPO_SORTS.map((sort) => (
                <button
                  key={sort.key}
                  type="button"
                  onClick={() => setRepoSort(sort.key)}
                  aria-pressed={repoSort === sort.key}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    repoSort === sort.key
                      ? 'bg-white/15 text-white'
                      : 'text-white/50 hover:text-white/85'
                  }`}
                >
                  {sort.label}
                </button>
              ))}
            </div>
          </div>

          <ul className="mt-6 space-y-3">
            {visibleRepos.map((repo) => (
              <li key={repo.name}>
                <a
                  href={repo.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="flex items-start justify-between gap-4 rounded-2xl bg-gradient-to-b from-white/[0.07] to-white/[0.02] p-4 transition hover:-translate-y-0.5 hover:from-white/[0.13] hover:to-white/[0.05]"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-white/90">{repo.name}</p>
                    {repo.description ? (
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-white/45">
                        {repo.description}
                      </p>
                    ) : null}
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {repo.language ? (
                        <span className="inline-block rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-medium text-white/60">
                          {repo.language}
                        </span>
                      ) : null}
                      {repo.archived ? (
                        <span className="inline-block rounded-full bg-amber-400/15 px-2 py-0.5 text-[11px] font-medium text-amber-300/80">
                          보관됨
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-3 text-xs tabular-nums text-white/50">
                    <span className="flex items-center gap-1 [&>svg]:h-3.5 [&>svg]:w-3.5">
                      <StarIcon />
                      {repo.stars.toLocaleString('ko-KR')}
                    </span>
                    <span className="flex items-center gap-1 [&>svg]:h-3.5 [&>svg]:w-3.5">
                      <ForkIcon />
                      {repo.forks.toLocaleString('ko-KR')}
                    </span>
                  </div>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <p className="pt-2 text-center text-[11px] leading-relaxed text-white/25">
        GitHub 공개 API 기준이며, 비공개 저장소와 조직 기여는 포함되지 않습니다.
        <br />
        티어는 이 서비스의 자체 점수 기준이며 GitHub 공식 지표가 아닙니다.
      </p>
    </div>
  )
}

export default Dashboard
