/**
 * GitHub 개인 토큰(PAT)을 브라우저에 보관한다.
 *
 * 이 앱은 백엔드가 없어서 토큰을 서버에 둘 수 없다. 대신 방문자가 각자
 * 자기 토큰을 자기 브라우저에만 저장한다. 번들에는 어떤 토큰도 들어가지 않는다.
 *
 * 보안상 알아 둘 점:
 * - localStorage는 같은 출처의 JS라면 무엇이든 읽을 수 있다. 즉 XSS가 생기면
 *   토큰도 함께 털린다. 그래서 이 앱은 사용자 입력을 innerHTML로 렌더하지 않는다.
 * - 공개 데이터만 읽으므로 토큰에 스코프를 하나도 주지 않아도 된다.
 *   스코프 없는 토큰은 유출되어도 공개 정보 조회 한도밖에 못 쓴다.
 */

const STORAGE_KEY = 'gittier:github-token'

/**
 * localStorage는 사파리 프라이빗 모드나 저장소 차단 설정에서 접근만 해도
 * 예외를 던진다. 한 번만 탐지해서 캐싱한다. (null = 사용 불가)
 */
let cachedStorage: Storage | null | undefined

function getStorage(): Storage | null {
  if (cachedStorage !== undefined) return cachedStorage

  try {
    const probeKey = '__gittier_probe__'
    window.localStorage.setItem(probeKey, '1')
    window.localStorage.removeItem(probeKey)
    cachedStorage = window.localStorage
  } catch {
    cachedStorage = null
  }

  return cachedStorage
}

/** 저장소 자체를 쓸 수 있는지. false면 UI에서 "이 브라우저에는 저장할 수 없다"고 알린다. */
export function isStorageAvailable(): boolean {
  return getStorage() !== null
}

export function readToken(): string | null {
  const value = getStorage()?.getItem(STORAGE_KEY)?.trim()
  return value ? value : null
}

export function saveToken(token: string): void {
  getStorage()?.setItem(STORAGE_KEY, token.trim())
}

export function clearToken(): void {
  getStorage()?.removeItem(STORAGE_KEY)
}

/**
 * 화면 표시용 마스킹. 토큰 전체를 다시 보여 줄 이유가 없다.
 * 예: ghp_XXXX…XXXXX
 *
 * 주의: 예시에 실제 토큰 값을 쓰지 말 것. 마스킹된 형태라도 접두/접미가
 * 그대로 남아 저장소에 영구히 공개된다.
 */
export function maskToken(token: string): string {
  if (token.length <= 12) return '•'.repeat(token.length)
  return `${token.slice(0, 8)}…${token.slice(-5)}`
}

/**
 * 붙여넣기 사고를 줄이기 위한 가벼운 형식 검사.
 * 최종 판정은 실제 API 호출로 하므로 여기서는 명백한 오류만 거른다.
 */
export function looksLikeToken(input: string): boolean {
  const value = input.trim()
  if (value.length < 20) return false
  // 공백이 섞였다면 잘못 붙여넣은 것이다.
  return !/\s/.test(value)
}
