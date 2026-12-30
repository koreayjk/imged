import { UI_LANGS, setUiLang, useUiLang, isUiLang } from './i18n'

/** 화면 언어 선택 — 미얀마어·태국어·영어·한국어 */
export default function LangSelect({ className = '' }: { className?: string }) {
  const lang = useUiLang()
  return (
    <select
      className={`lang-select ${className}`}
      aria-label="Language"
      value={lang}
      onChange={(e) => { if (isUiLang(e.target.value)) setUiLang(e.target.value) }}
    >
      {UI_LANGS.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
    </select>
  )
}
