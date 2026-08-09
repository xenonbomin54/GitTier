import { defineConfig } from 'vite'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * 프로덕션 빌드에만 CSP를 주입한다.
 *
 * 방문자 토큰이 localStorage에 있으므로, XSS가 생기면 곧바로 자격 증명 탈취가 된다.
 * 지금 코드에는 raw HTML 싱크가 없지만 `connect-src`로 유출 경로 자체를 막아 두면
 * 나중에 실수가 생겨도 토큰을 외부로 보낼 수 없다.
 *
 * dev에 걸지 않는 이유: Vite HMR이 인라인 스크립트와 websocket을 쓰기 때문에
 * 같은 정책을 개발 서버에 적용하면 동작하지 않는다.
 *
 * 참고: frame-ancestors는 meta 태그에서 무시된다. 클릭재킹까지 막으려면
 * 호스팅 쪽에서 응답 헤더로 내려 주어야 한다.
 */
function productionCsp(): Plugin {
  const policy = [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'", // React의 인라인 style prop 때문에 필요
    "img-src 'self' https://avatars.githubusercontent.com data:",
    "connect-src 'self' https://api.github.com",
    "font-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ')

  return {
    name: 'inject-production-csp',
    apply: 'build',
    transformIndexHtml() {
      return [
        {
          tag: 'meta',
          attrs: { 'http-equiv': 'Content-Security-Policy', content: policy },
          injectTo: 'head-prepend',
        },
        {
          tag: 'meta',
          attrs: { name: 'referrer', content: 'no-referrer' },
          injectTo: 'head-prepend',
        },
      ]
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), productionCsp()],
})
