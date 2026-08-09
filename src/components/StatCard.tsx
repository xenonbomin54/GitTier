import type { ReactNode } from 'react'

interface StatCardProps {
  icon: ReactNode
  label: string
  value: number
  suffix?: string
  hint?: string
  /** 값을 못 가져온 경우. 0으로 보여 주면 "0건"과 구분이 안 된다. */
  unavailable?: boolean
  /** 카드 배경 그라디언트에 섞을 강조색 (hex) */
  accent: string
  delayMs?: number
}

function formatCount(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`
  if (value >= 10_000) return `${(value / 1000).toFixed(1)}k`
  return value.toLocaleString('ko-KR')
}

function StatCard({
  icon,
  label,
  value,
  suffix,
  hint,
  unavailable = false,
  accent,
  delayMs = 0,
}: StatCardProps) {
  return (
    <div
      className="animate-rise rounded-2xl p-5"
      style={{
        animationDelay: `${delayMs}ms`,
        // 그라디언트는 카드 배경에만. 위에 떠 있는 블러 요소를 쓰지 않는다.
        backgroundImage: `linear-gradient(150deg, ${accent}33 0%, rgba(255,255,255,0.07) 55%, rgba(255,255,255,0.025) 100%)`,
      }}
    >
      <div className="flex items-center gap-2 text-white/50">
        <span className="[&>svg]:h-4 [&>svg]:w-4">{icon}</span>
        <span className="text-xs font-semibold tracking-wide">{label}</span>
      </div>

      <p
        className={`mt-3 text-3xl font-black tracking-tight tabular-nums ${
          unavailable ? 'text-white/25' : 'text-white'
        }`}
      >
        {unavailable ? '—' : formatCount(value)}
        {suffix ? <span className="ml-1 text-base font-bold text-white/40">{suffix}</span> : null}
      </p>

      {hint ? (
        <p
          className={`mt-1.5 text-[11px] ${
            unavailable ? 'text-amber-300/70' : 'text-white/35'
          }`}
        >
          {hint}
        </p>
      ) : null}
    </div>
  )
}

export default StatCard
