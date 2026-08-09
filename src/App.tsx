import { useCallback, useEffect, useState } from 'react'
import Username from './components/username'
import Dashboard from './components/Dashboard'
import TokenModal from './components/TokenModal'
import { fetchGitHubStats, GitHubError } from './lib/github'
import type { GitHubStats } from './lib/github'
import { readToken } from './lib/token'

/** 검색 전/후 모두 같은 제목을 쓴다. 결과 화면에서는 버튼으로 감싸 처음으로 돌아간다. */
const TITLE = (
  <>
    즉석에서 보는
    <br />
    <span className="text-violet-400">내 GITHUB 티어</span>
  </>
)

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

  /** 결과 화면에서 제목을 눌렀을 때. 검색 전 상태로 되돌린다. */
  const handleReset = useCallback(() => {
    setStats(null)
    setError(null)
    setPendingUsername(null)
    window.scrollTo({ top: 0 })
  }, [])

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

      {/* 토큰 상태 · 관리.
          제목 바로 위에 두면 헤드라인과 크기 경쟁을 하므로 우측 상단 유틸리티 자리로 뺀다. */}
      <div className="absolute top-4 right-4 z-20 sm:top-5 sm:right-6">
        <button
          type="button"
          onClick={() => {
            setModalFromRateLimit(false)
            setModalOpen(true)
          }}
          className="group inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-2 text-xs font-semibold text-white/75 transition hover:bg-white/20 hover:text-white active:scale-[0.97]"
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              hasToken ? 'bg-emerald-400' : 'animate-pulse bg-amber-400'
            }`}
          />
          <span>{hasToken ? '토큰 관리하기' : '토큰 연결하기'}</span>
          <span aria-hidden="true" className="transition group-hover:translate-x-0.5">
            →
          </span>
        </button>
      </div>

      {/* 검색 전에는 제목·입력창 묶음을 화면 정중앙에 둔다.
          결과가 나오면 대시보드가 아래로 이어지므로 일반적인 상단 헤더로 돌아간다. */}
      <header
        className={`mx-auto flex w-full max-w-3xl flex-col justify-center px-4 text-center ${
          stats ? 'pt-20 pb-10' : 'min-h-dvh py-24'
        }`}
      >
        <h1
          className={`font-black tracking-tighter text-white ${
            stats ? 'text-3xl sm:text-4xl' : 'text-5xl sm:text-7xl'
          }`}
        >
          {stats ? (
            <button
              type="button"
              onClick={handleReset}
              title="처음 화면으로 돌아가기"
              className="rounded-2xl text-center transition hover:opacity-70 active:scale-[0.98]"
            >
              {TITLE}
            </button>
          ) : (
            TITLE
          )}
        </h1>

        <p className="mt-4 text-sm text-white/45 sm:text-base">
          깃허브 사용자명만으로 쉽고 간단하게 분석! 브론즈부터 챌린저까지, 내 티어는?
        </p>

        <div className="mt-10">
          <Username onSubmit={runSearch} loading={loading} />
        </div>

        {/* 첫 화면은 헤더가 화면 전체를 차지하므로, 이 안내를 헤더 밖에 두면
            스크롤해야 보인다. 입력창과 같은 묶음에 둔다. */}
        {loading && !stats ? (
          <p className="mt-6 text-sm text-white/40">GitHub에서 데이터를 가져오는 중...</p>
        ) : null}

        {error ? (
          <div
            role="alert"
            className="animate-rise mx-auto mt-6 flex max-w-xl items-center gap-3 rounded-2xl bg-rose-500/15 px-5 py-4 text-left text-sm text-rose-200"
          >
            <span className="text-lg">⚠️</span>
            <span>{error}</span>
          </div>
        ) : null}
      </header>

      <main>{stats ? <Dashboard key={stats.login} stats={stats} /> : null}</main>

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
