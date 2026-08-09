import type { GitHubStats } from './github'
// 확장자를 명시한 이유: tsconfig의 allowImportingTsExtensions가 켜져 있고,
// .omc/autopilot/verify-tier.ts 를 Node로 직접 실행해 점수 로직을 검증할 때
// 확장자 없는 경로는 Node ESM에서 해석되지 않기 때문이다.
import { ACTIVITY_MAX } from './github.ts'

/** 총점. TIERS의 경계값과 각 항목 배점의 합이 모두 이 값을 기준으로 한다. */
export const MAX_SCORE = 1000

/**
 * 각 항목의 "만점" 기준값.
 * 실제 데이터로 보정했다. 기준이 낮으면 상위 사용자가 전부 만점으로 뭉쳐서
 * 서로 구분이 안 되므로(예: 스타 3.9만과 69만이 동점) 상단을 넉넉히 잡았다.
 */
const FULL_MARK = {
  stars: 100_000,
  followers: 30_000,
  activity: ACTIVITY_MAX,
  repos: 150,
  ageYears: 10,
}

export type TierName =
  | 'Bronze'
  | 'Silver'
  | 'Gold'
  | 'Platinum'
  | 'Diamond'
  | 'Master'
  | 'Grandmaster'
  | 'Challenger'

export interface Tier {
  name: TierName
  label: string
  min: number
  /** 텍스트 강조색 */
  text: string
  /** 티어 대표색. 링 stroke·게이지·배지 배경·카드 배경 그라디언트에 함께 쓴다. */
  color: string
}

/** 점수 오름차순. 인덱스가 곧 티어 단계다. */
export const TIERS: Tier[] = [
  {
    name: 'Bronze',
    label: '브론즈',
    min: 0,
    text: 'text-amber-500',
    color: '#d97706',
  },
  {
    name: 'Silver',
    label: '실버',
    min: 150,
    text: 'text-slate-300',
    color: '#cbd5e1',
  },
  {
    name: 'Gold',
    label: '골드',
    min: 300,
    text: 'text-amber-300',
    color: '#fbbf24',
  },
  {
    name: 'Platinum',
    label: '플래티넘',
    min: 450,
    text: 'text-emerald-300',
    color: '#34d399',
  },
  {
    name: 'Diamond',
    label: '다이아몬드',
    min: 580,
    text: 'text-cyan-300',
    color: '#22d3ee',
  },
  {
    name: 'Master',
    label: '마스터',
    min: 700,
    text: 'text-fuchsia-300',
    color: '#e879f9',
  },
  {
    name: 'Grandmaster',
    label: '그랜드마스터',
    min: 800,
    text: 'text-rose-300',
    color: '#fb7185',
  },
  {
    name: 'Challenger',
    label: '챌린저',
    min: 900,
    text: 'text-sky-200',
    color: '#7dd3fc',
  },
]

export interface ScoreBreakdown {
  key: string
  label: string
  hint: string
  value: number
  points: number
  max: number
}

export interface TierResult {
  score: number
  tier: Tier
  nextTier: Tier | null
  /** 다음 티어까지의 진행률 0~1 (챌린저면 1) */
  progressToNext: number
  pointsToNext: number
  breakdown: ScoreBreakdown[]
  /** 활동량을 못 가져와 남은 항목만으로 환산한 점수인 경우 true */
  activityUnavailable: boolean
}

/**
 * 로그 스케일 정규화.
 * 스타·팔로워는 롱테일이 극심해서 선형으로 두면 상위 몇 명이 구간을 다 잠식한다.
 */
function logScore(value: number, fullMark: number, weight: number): number {
  if (value <= 0) return 0
  const ratio = Math.log10(value + 1) / Math.log10(fullMark + 1)
  return Math.min(1, ratio) * weight
}

export function tierForScore(score: number): Tier {
  let matched = TIERS[0]
  for (const tier of TIERS) {
    if (score >= tier.min) matched = tier
  }
  return matched
}

export function calculateTier(stats: GitHubStats): TierResult {
  const breakdown: ScoreBreakdown[] = [
    {
      key: 'stars',
      label: '총 스타',
      hint: '내 저장소가 받은 스타 (포크 제외)',
      value: stats.totalStars,
      points: logScore(stats.totalStars, FULL_MARK.stars, 350),
      max: 350,
    },
    {
      key: 'followers',
      label: '팔로워',
      hint: '나를 팔로우하는 사람 수',
      value: stats.followers,
      points: logScore(stats.followers, FULL_MARK.followers, 250),
      max: 250,
    },
    {
      key: 'activity',
      label: '최근 활동',
      hint: '최근 90일 공개 활동 이벤트',
      value: stats.recentActivity,
      points: logScore(stats.recentActivity, FULL_MARK.activity, 200),
      max: 200,
    },
    {
      key: 'repos',
      label: '공개 저장소',
      hint: '공개된 저장소 개수',
      value: stats.publicRepos,
      points: logScore(stats.publicRepos, FULL_MARK.repos, 150),
      max: 150,
    },
    {
      key: 'age',
      label: '계정 연차',
      hint: '가입 후 지난 기간 (10년 만점)',
      value: Math.round(stats.accountAgeYears * 10) / 10,
      points: Math.min(1, stats.accountAgeYears / FULL_MARK.ageYears) * 50,
      max: 50,
    },
  ]

  // 활동량 조회가 실패했을 때 그 항목을 0점 처리하면 티어가 최대 2단계까지
  // 부당하게 낮아진다. 대신 해당 항목을 빼고 남은 배점으로 환산한다.
  const counted = stats.activityUnavailable
    ? breakdown.filter((item) => item.key !== 'activity')
    : breakdown

  const countedMax = counted.reduce((sum, item) => sum + item.max, 0)
  const rawPoints = counted.reduce((sum, item) => sum + item.points, 0)
  const score = countedMax > 0 ? Math.round((rawPoints / countedMax) * MAX_SCORE) : 0

  const tier = tierForScore(score)
  const tierIndex = TIERS.indexOf(tier)
  const nextTier = TIERS[tierIndex + 1] ?? null

  const progressToNext = nextTier
    ? Math.min(1, Math.max(0, (score - tier.min) / (nextTier.min - tier.min)))
    : 1

  return {
    score,
    tier,
    nextTier,
    progressToNext,
    pointsToNext: nextTier ? Math.max(0, nextTier.min - score) : 0,
    breakdown: counted.map((item) => ({ ...item, points: Math.round(item.points) })),
    activityUnavailable: stats.activityUnavailable,
  }
}
