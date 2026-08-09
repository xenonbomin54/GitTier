import { useEffect, useState } from 'react'
import type { TierResult } from '../lib/tier'
import { MAX_SCORE } from '../lib/tier'

const RADIUS = 78
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

interface TierBadgeProps {
  result: TierResult
}

function TierBadge({ result }: TierBadgeProps) {
  const { score, tier, nextTier, progressToNext, pointsToNext } = result

  // 마운트 직후 0 → 실제 값으로 흘러가게 해서 링이 차오르는 느낌을 준다.
  const [filled, setFilled] = useState(0)
  useEffect(() => {
    const id = requestAnimationFrame(() => setFilled(Math.min(1, score / MAX_SCORE)))
    return () => cancelAnimationFrame(id)
  }, [score])

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:gap-10">
      <div className="relative h-48 w-48 shrink-0">
        <svg viewBox="0 0 200 200" className="h-full w-full -rotate-90">
          <circle
            cx="100"
            cy="100"
            r={RADIUS}
            fill="none"
            stroke="currentColor"
            strokeWidth="12"
            className="text-white/8"
          />
          <circle
            cx="100"
            cy="100"
            r={RADIUS}
            fill="none"
            stroke={tier.ring}
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={CIRCUMFERENCE * (1 - filled)}
            className="transition-[stroke-dashoffset] duration-1000 ease-out"
            style={{ filter: `drop-shadow(0 0 10px ${tier.ring}90)` }}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-5xl font-black tabular-nums tracking-tight text-white">
            {score}
          </span>
          <span className="mt-0.5 text-xs font-medium tracking-widest text-white/40">
            / {MAX_SCORE} 점
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col items-center text-center sm:items-start sm:text-left">
        <span className="text-xs font-semibold tracking-[0.25em] text-white/40 uppercase">
          Your Tier
        </span>

        <div
          className={`mt-2 inline-flex items-center gap-3 rounded-2xl bg-gradient-to-r px-5 py-2.5 shadow-lg ${tier.gradient} ${tier.glow}`}
        >
          <span className="text-2xl font-black tracking-tight text-black/80 drop-shadow-sm sm:text-3xl">
            {tier.name}
          </span>
          <span className="text-sm font-bold text-black/50">{tier.label}</span>
        </div>

        {nextTier ? (
          <div className="mt-5 w-full max-w-xs">
            <div className="flex items-baseline justify-between text-xs text-white/50">
              <span>
                다음 티어까지 <span className="font-bold text-white/80">{pointsToNext}점</span>
              </span>
              <span className="font-semibold">{nextTier.name}</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
              <div
                className={`h-full rounded-full bg-gradient-to-r transition-[width] duration-1000 ease-out ${nextTier.gradient}`}
                style={{ width: `${Math.round(progressToNext * 100)}%` }}
              />
            </div>
          </div>
        ) : (
          <p className="mt-5 max-w-xs text-sm font-semibold text-sky-200">
            최고 티어예요. 더 오를 곳이 없습니다 🏆
          </p>
        )}
      </div>
    </div>
  )
}

export default TierBadge
