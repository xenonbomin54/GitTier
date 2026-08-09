import type { ReactNode } from 'react'

interface StatCardProps {
  icon: ReactNode
  label: string
  value: number
  suffix?: string
  hint?: string
  /** 값을 못 가져온 경우. 0으로 보여 주면 "0건"과 구분이 안 된다. */
  unavailable?: boolean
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
      className="animate-rise group relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-xl transition duration-300 hover:-translate-y-1 hover:border-white/20 hover:bg-white/[0.07]"
      style={{ animationDelay: `${delayMs}ms` }}
    >
      <div
        className={`pointer-events-none absolute -top-12 -right-10 h-28 w-28 rounded-full bg-gradient-to-br opacity-20 blur-2xl transition duration-300 group-hover:opacity-40 ${accent}`}
      />

      <div className="relative flex items-center gap-2 text-white/50">
        <span className="[&>svg]:h-4 [&>svg]:w-4">{icon}</span>
        <span className="text-xs font-semibold tracking-wide">{label}</span>
      </div>

      <p
        className={`relative mt-3 text-3xl font-black tracking-tight tabular-nums ${
          unavailable ? 'text-white/25' : 'text-white'
        }`}
      >
        {unavailable ? '—' : formatCount(value)}
        {suffix ? <span className="ml-1 text-base font-bold text-white/40">{suffix}</span> : null}
      </p>

      {hint ? (
        <p
          className={`relative mt-1.5 text-[11px] ${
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
