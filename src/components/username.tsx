import { useState } from 'react'
import type { FormEvent } from 'react'

interface UsernameProps {
  onSubmit: (username: string) => void
  loading: boolean
}

function Username({ onSubmit, loading }: UsernameProps) {
  const [value, setValue] = useState('')

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = value.trim()
    if (!trimmed || loading) return
    onSubmit(trimmed)
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto flex w-full max-w-xl flex-col gap-3 sm:flex-row"
    >
      <div className="relative flex-1">
        <span className="pointer-events-none absolute top-1/2 left-5 -translate-y-1/2 text-white/30">
          @
        </span>
        <input
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="깃허브 아이디를 입력하세요..."
          aria-label="깃허브 아이디"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          disabled={loading}
          className="h-14 w-full rounded-full border border-white/15 bg-white/8 pr-5 pl-10 text-base text-white placeholder-white/30 backdrop-blur-xl transition outline-none focus:border-violet-400/60 focus:bg-white/12 focus:ring-4 focus:ring-violet-500/20 disabled:opacity-50"
        />
      </div>

      <button
        type="submit"
        disabled={loading || value.trim().length === 0}
        className="h-14 shrink-0 rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 px-8 font-bold text-white shadow-lg shadow-violet-500/30 transition hover:scale-[1.03] hover:shadow-violet-500/50 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100"
      >
        {loading ? (
          <span className="flex items-center gap-2">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            분석 중...
          </span>
        ) : (
          '분석 시작!'
        )}
      </button>
    </form>
  )
}

export default Username
