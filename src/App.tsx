import { useState } from 'react'
import Username from './components/username'
import Dashboard from './components/Dashboard'
import { fetchGitHubStats, GitHubError } from './lib/github'
import type { GitHubStats } from './lib/github'

function App() {
  const [stats, setStats] = useState<GitHubStats | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSearch(username: string) {
    setLoading(true)
    setError(null)

    try {
      setStats(await fetchGitHubStats(username))
    } catch (caught) {
      setStats(null)
      setError(
        caught instanceof GitHubError
          ? caught.message
          : '알 수 없는 오류가 생겼어요. 잠시 뒤에 다시 시도해 주세요.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#06060c]">
      {/* 배경 그라디언트 메시 */}
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="animate-drift absolute -top-40 -left-32 h-[38rem] w-[38rem] rounded-full bg-violet-600/25 blur-[120px]" />
        <div
          className="animate-drift absolute -right-40 -bottom-32 h-[34rem] w-[34rem] rounded-full bg-fuchsia-600/20 blur-[120px]"
          style={{ animationDelay: '-6s' }}
        />
        <div
          className="animate-drift absolute top-1/3 left-1/2 h-[26rem] w-[26rem] -translate-x-1/2 rounded-full bg-sky-500/15 blur-[110px]"
          style={{ animationDelay: '-12s' }}
        />
      </div>

      <header
        className={`mx-auto w-full max-w-3xl px-4 text-center transition-all duration-500 ${
          stats ? 'pt-14 pb-10' : 'pt-24 pb-16 sm:pt-32'
        }`}
      >
        <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-xs font-medium text-white/50 backdrop-blur-xl">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
          GitHub 공개 API 기반 · 로그인 불필요
        </span>

        <h1
          className={`mt-6 font-black tracking-tighter text-white ${
            stats ? 'text-3xl sm:text-4xl' : 'text-5xl sm:text-7xl'
          }`}
        >
          즉석에서 보는
          <br />
          <span className="animate-shimmer bg-gradient-to-r from-violet-300 via-fuchsia-300 to-sky-300 bg-clip-text text-transparent">
            내 GITHUB 분석
          </span>
        </h1>

        <p className="mt-4 text-sm text-white/45 sm:text-base">
          깃허브 사용자명만으로 쉽고 간단하게 분석! 브론즈부터 챌린저까지, 내 티어는?
        </p>

        <div className="mt-10">
          <Username onSubmit={handleSearch} loading={loading} />
        </div>

        {error ? (
          <div
            role="alert"
            className="animate-rise mx-auto mt-6 flex max-w-xl items-center gap-3 rounded-2xl border border-rose-500/25 bg-rose-500/10 px-5 py-4 text-left text-sm text-rose-200 backdrop-blur-xl"
          >
            <span className="text-lg">⚠️</span>
            <span>{error}</span>
          </div>
        ) : null}
      </header>

      <main>
        {loading && !stats ? (
          <p className="pb-24 text-center text-sm text-white/40">
            GitHub에서 데이터를 가져오는 중...
          </p>
        ) : null}

        {stats ? <Dashboard key={stats.login} stats={stats} /> : null}

        {!stats && !loading && !error ? (
          <p className="pb-24 text-center text-sm text-white/25">
            예시로 <span className="font-semibold text-white/40">torvalds</span> 를 입력해 보세요
          </p>
        ) : null}
      </main>
    </div>
  )
}

export default App
