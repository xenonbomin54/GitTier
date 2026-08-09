import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { GitHubError, verifyToken } from '../lib/github'
import { clearToken, isStorageAvailable, looksLikeToken, maskToken, readToken, saveToken } from '../lib/token'

const TOKEN_SETTINGS_URL = 'https://github.com/settings/tokens/new?description=GitTier&scopes='

interface TokenModalProps {
  open: boolean
  /** 한도 초과로 자동으로 열렸는지. 안내 문구가 달라진다. */
  triggeredByRateLimit: boolean
  onClose: () => void
  /** 토큰 저장이 끝난 뒤. 실패했던 검색을 재시도하는 데 쓴다. */
  onSaved: () => void
}

function TokenModal({ open, triggeredByRateLimit, onClose, onSaved }: TokenModalProps) {
  const [value, setValue] = useState('')
  const [reveal, setReveal] = useState(false)
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [stored, setStored] = useState<string | null>(null)

  const inputId = useId()
  const titleId = useId()
  const inputRef = useRef<HTMLInputElement>(null)

  const storageAvailable = isStorageAvailable()

  // 열릴 때 입력 상태를 초기화하고, 닫힐 때 평문 토큰을 state에서 지운다.
  // 이 컴포넌트는 항상 마운트된 채 null만 반환하므로, 정리하지 않으면
  // 저장이 끝난 뒤에도 평문 토큰이 계속 메모리에 남는다.
  useEffect(() => {
    if (!open) {
      setValue('')
      setStored(null)
      setReveal(false)
      return
    }

    setValue('')
    setError(null)
    setReveal(false)
    setStored(readToken())
    inputRef.current?.focus()
  }, [open])

  // Escape로 닫기. 모달이 열려 있을 때만 리스너를 단다.
  useEffect(() => {
    if (!open) return

    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }

    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  // 모달 뒤 본문이 스크롤되는 것을 막는다.
  useEffect(() => {
    if (!open) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [open])

  if (!open) return null

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (checking) return

    const candidate = value.trim()
    if (!looksLikeToken(candidate)) {
      setError('토큰 형식이 올바르지 않아요. 공백 없이 전체를 붙여넣었는지 확인해 주세요.')
      return
    }

    setChecking(true)
    setError(null)

    try {
      // 저장 전에 실제로 동작하는지 확인한다. 틀린 토큰을 저장해 두면
      // 이후 모든 요청이 401로 실패해서 원인을 찾기 어려워진다.
      await verifyToken(candidate)
      saveToken(candidate)
      onSaved()
    } catch (caught) {
      setError(
        caught instanceof GitHubError
          ? caught.message
          : '토큰을 확인하지 못했어요. 잠시 뒤에 다시 시도해 주세요.',
      )
    } finally {
      setChecking(false)
    }
  }

  function handleClear() {
    clearToken()
    setStored(null)
    setValue('')
    setError(null)
    setReveal(false)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      // 배경 클릭으로 닫기. 내용 클릭은 버블링을 막아 유지한다.
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
        className="animate-rise relative w-full max-w-lg rounded-3xl border border-white/12 bg-[#0d0d18]/95 p-6 shadow-2xl backdrop-blur-xl sm:p-8"
      >
        <div className="pointer-events-none absolute -top-20 -right-12 h-48 w-48 rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-500 opacity-20 blur-3xl" />

        <div className="relative">
          <span className="text-xs font-semibold tracking-[0.2em] text-white/40 uppercase">
            {triggeredByRateLimit ? 'Rate limit reached' : 'Personal access token'}
          </span>

          <h2 id={titleId} className="mt-2 text-2xl font-black tracking-tight text-white">
            {triggeredByRateLimit
              ? 'GitHub 개인 토큰(PAT)을 입력하여 한도를 해제하세요'
              : 'GitHub 개인 토큰 관리'}
          </h2>

          <p className="mt-3 text-sm leading-relaxed text-white/55">
            {triggeredByRateLimit
              ? '비인증 요청은 IP 기준 시간당 60회까지만 가능해요. 개인 토큰을 입력하면 시간당 5,000회로 늘어납니다.'
              : '토큰을 등록하면 시간당 요청 한도가 60회에서 5,000회로 늘어납니다.'}
          </p>

          {/* 사용자가 무엇에 동의하는지 명확히 알 수 있어야 한다 */}
          <ul className="mt-4 space-y-1.5 rounded-2xl border border-white/8 bg-white/[0.03] p-4 text-xs leading-relaxed text-white/50">
            <li>
              · <strong className="font-semibold text-white/75">권한(scope)은 선택하지 마세요.</strong>{' '}
              공개 정보만 읽으므로 스코프 없는 토큰으로 충분합니다.
            </li>
            <li>
              · 토큰은 <strong className="font-semibold text-white/75">이 브라우저에만</strong>{' '}
              저장되며 서버로 전송되지 않습니다. (localStorage)
            </li>
            <li>· 공용 PC에서는 사용 후 아래 &lsquo;토큰 삭제&rsquo;를 눌러 주세요.</li>
          </ul>

          {stored ? (
            <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-emerald-400/25 bg-emerald-400/10 px-4 py-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-emerald-200">현재 저장된 토큰</p>
                <p className="mt-0.5 truncate font-mono text-xs text-emerald-100/70">
                  {maskToken(stored)}
                </p>
              </div>
              <button
                type="button"
                onClick={handleClear}
                className="shrink-0 rounded-full border border-white/15 px-3 py-1.5 text-xs font-semibold text-white/70 transition hover:border-rose-400/40 hover:bg-rose-500/10 hover:text-rose-200"
              >
                토큰 삭제
              </button>
            </div>
          ) : null}

          {!storageAvailable ? (
            <p className="mt-4 rounded-2xl border border-amber-400/25 bg-amber-400/10 px-4 py-3 text-xs text-amber-200">
              이 브라우저는 저장소 접근이 차단되어 있어 토큰을 기억할 수 없어요. 시크릿 모드라면
              일반 창에서 다시 시도해 주세요.
            </p>
          ) : null}

          <form onSubmit={handleSubmit} className="mt-5">
            <label htmlFor={inputId} className="text-xs font-semibold text-white/60">
              토큰 붙여넣기
            </label>

            <div className="relative mt-2">
              <input
                id={inputId}
                ref={inputRef}
                type={reveal ? 'text' : 'password'}
                value={value}
                onChange={(event) => setValue(event.target.value)}
                placeholder="ghp_… 또는 github_pat_…"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                disabled={checking}
                className="h-12 w-full rounded-xl border border-white/15 bg-white/8 pr-16 pl-4 font-mono text-sm text-white placeholder-white/25 outline-none transition focus:border-violet-400/60 focus:bg-white/12 focus:ring-4 focus:ring-violet-500/20 disabled:opacity-50"
              />
              <button
                type="button"
                onClick={() => setReveal((prev) => !prev)}
                className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-medium text-white/40 transition hover:text-white/80"
                aria-label={reveal ? '토큰 가리기' : '토큰 표시'}
              >
                {reveal ? '가리기' : '표시'}
              </button>
            </div>

            {error ? (
              <p role="alert" className="mt-3 text-xs leading-relaxed text-rose-300">
                {error}
              </p>
            ) : null}

            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              <button
                type="submit"
                disabled={checking || value.trim().length === 0}
                className="h-12 flex-1 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 font-bold text-white shadow-lg shadow-violet-500/25 transition hover:scale-[1.02] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100"
              >
                {checking ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    확인 중...
                  </span>
                ) : (
                  '토큰 저장하고 계속하기'
                )}
              </button>

              <button
                type="button"
                onClick={onClose}
                className="h-12 rounded-xl border border-white/15 px-5 font-semibold text-white/60 transition hover:bg-white/5 hover:text-white/90"
              >
                나중에
              </button>
            </div>
          </form>

          <a
            href={TOKEN_SETTINGS_URL}
            target="_blank"
            rel="noreferrer noopener"
            className="mt-4 inline-block text-xs font-medium text-violet-300/80 transition hover:text-violet-200"
          >
            토큰 발급하러 가기 (스코프 미선택 상태로 열립니다) ↗
          </a>
        </div>
      </div>
    </div>
  )
}

export default TokenModal
