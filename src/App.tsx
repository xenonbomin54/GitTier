import { useCallback, useEffect, useState } from 'react'
import Username from './components/username'
import Dashboard from './components/Dashboard'
import TokenModal from './components/TokenModal'
import { fetchGitHubStats, GitHubError } from './lib/github'
import type { GitHubStats } from './lib/github'
import { readToken } from './lib/token'

function App() {
  const [stats, setStats] = useState<GitHubStats | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const [modalOpen, setModalOpen] = useState(false)
  const [modalFromRateLimit, setModalFromRateLimit] = useState(false)
  const [hasToken, setHasToken] = useState(false)

  /** 한도 초과로 실패한 검색어. 토큰 저장 직후 자동으로 다시 시도한다. */
  const [pendingUsername, setPendingUsername] = useState<string | null>(null)

  useEffect(() => {
    setHasToken(readToken() !== null)
  }, [])

  const runSearch = useCallback(async (username: string) => {
    setLoading(true)
    setError(null)

    try {
      setStats(await fetchGitHubStats(username))
      setPendingUsername(null)
    } catch (caught) {
      setStats(null)

      // 한도 초과와 잘못된 토큰은 사용자가 직접 해결할 수 있는 문제다.
      // 막다른 에러 배너 대신 토큰 입력 모달로 안내한다.
      if (
        caught instanceof GitHubError &&
        (caught.kind === 'rate_limit' || caught.kind === 'bad_token')
      ) {
        setPendingUsername(username)
        setModalFromRateLimit(caught.kind === 'rate_limit')
        setModalOpen(true)
        setError(null)
        return
      }

      setError(
        caught instanceof GitHubError
          ? caught.message
          : '알 수 없는 오류가 생겼어요. 잠시 뒤에 다시 시도해 주세요.',
      )
    } finally {
      setLoading(false)
    }
  }, [])

  const handleTokenSaved = useCallback(() => {
    setModalOpen(false)
    setHasToken(true)
    // 토큰을 넣은 이유가 이 검색이었으니 바로 이어서 처리한다.
    if (pendingUsername) void runSearch(pendingUsername)
  }, [pendingUsername, runSearch])

  const handleModalClose = useCallback(() => {
    setModalOpen(false)
    setHasToken(readToken() !== null)

    // 한도 초과로 자동으로 열린 모달을 그냥 닫으면 화면에 아무 설명이 없다.
    // 이때만 실패 사유를 남긴다. 상단 배지로 직접 연 경우에는 남기지 않는다.
    if (modalFromRateLimit && pendingUsername) {
      setError(
        'GitHub API 요청 한도를 넘었어요. 잠시 뒤에 다시 시도하거나 개인 토큰을 등록해 주세요.',
      )
    }
  }, [modalFromRateLimit, pendingUsername])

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
        <button
          type="button"
          onClick={() => {
            setModalFromRateLimit(false)
            setModalOpen(true)
          }}
          className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-xs font-medium text-white/50 backdrop-blur-xl transition hover:border-white/20 hover:text-white/80"
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              hasToken ? 'bg-emerald-400' : 'animate-pulse bg-amber-400'
            }`}
          />
          {hasToken ? '토큰 적용됨 · 시간당 5,000회' : '비인증 · 시간당 60회 (토큰 등록)'}
        </button>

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
          <Username onSubmit={runSearch} loading={loading} />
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

        {!stats && !loading && !error && !modalOpen ? (
          <p className="pb-24 text-center text-sm text-white/25">
            예시로 <span className="font-semibold text-white/40">torvalds</span> 를 입력해 보세요
          </p>
        ) : null}
      </main>

      <TokenModal
        open={modalOpen}
        triggeredByRateLimit={modalFromRateLimit}
        onClose={handleModalClose}
        onSaved={handleTokenSaved}
      />
    </div>
  )
}

export default App
