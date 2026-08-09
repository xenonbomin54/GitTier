import type { LanguageStat } from '../lib/github'

const LANGUAGE_COLORS: Record<string, string> = {
  TypeScript: '#3178c6',
  JavaScript: '#f1e05a',
  Python: '#3572A5',
  Java: '#b07219',
  'C++': '#f34b7d',
  C: '#555555',
  'C#': '#178600',
  Go: '#00ADD8',
  Rust: '#dea584',
  Ruby: '#701516',
  PHP: '#4F5D95',
  Swift: '#F05138',
  Kotlin: '#A97BFF',
  Dart: '#00B4AB',
  HTML: '#e34c26',
  CSS: '#563d7c',
  Shell: '#89e051',
  Vue: '#41b883',
  Svelte: '#ff3e00',
  Jupyter: '#DA5B0B',
}

const FALLBACK_COLORS = ['#8b5cf6', '#06b6d4', '#f43f5e', '#22c55e', '#f59e0b', '#ec4899']

function colorFor(name: string, index: number): string {
  // 일반 객체는 'constructor', 'toString' 같은 키에서 프로토타입 값을 돌려주므로
  // ?? 폴백이 동작하지 않는다. 소유 프로퍼티만 본다.
  return Object.hasOwn(LANGUAGE_COLORS, name)
    ? LANGUAGE_COLORS[name]
    : FALLBACK_COLORS[index % FALLBACK_COLORS.length]
}

interface LanguageBarProps {
  languages: LanguageStat[]
}

function LanguageBar({ languages }: LanguageBarProps) {
  if (languages.length === 0) {
    return (
      <p className="text-sm text-white/40">언어를 판별할 수 있는 공개 저장소가 없어요.</p>
    )
  }

  return (
    <div>
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-white/10">
        {languages.map((language, index) => (
          <div
            key={language.name}
            className="h-full transition-[width] duration-700 ease-out first:rounded-l-full last:rounded-r-full"
            style={{
              width: `${language.ratio * 100}%`,
              backgroundColor: colorFor(language.name, index),
            }}
            title={`${language.name} · ${Math.round(language.ratio * 100)}%`}
          />
        ))}
      </div>

      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
        {languages.map((language, index) => (
          <li key={language.name} className="flex items-center gap-2 text-sm">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: colorFor(language.name, index) }}
            />
            <span className="font-medium text-white/80">{language.name}</span>
            <span className="tabular-nums text-white/40">
              {Math.round(language.ratio * 100)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default LanguageBar
